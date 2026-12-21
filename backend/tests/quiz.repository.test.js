import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuizRepository } from '../src/repositories/quiz.repository.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const ATTEMPT_ID = '22222222-2222-4222-8222-222222222222';
const Q1 = '33333333-3333-4333-8333-333333333333';
const Q2 = '44444444-4444-4444-8444-444444444444';
const A1 = '55555555-5555-4555-8555-555555555555';
const A2 = '66666666-6666-4666-8666-666666666666';
const B1 = '77777777-7777-4777-8777-777777777777';
const B2 = '88888888-8888-4888-8888-888888888888';

function fixture() {
  const attempt = {
    attempt_id: ATTEMPT_ID,
    user_id: USER_ID,
    quiz_id: '99999999-9999-4999-8999-999999999999',
    score: null,
    quiz_snapshot: {
      quizId: '99999999-9999-4999-8999-999999999999',
      title: 'Snapshot quiz',
      passingScore: 60,
      questions: [
        {
          questionId: Q1,
          questionText: 'First question',
          explanation: 'First explanation',
          points: 2,
          options: [
            { optionId: A1, optionText: 'Correct A', isCorrect: true },
            { optionId: A2, optionText: 'Wrong A', isCorrect: false }
          ]
        },
        {
          questionId: Q2,
          questionText: 'Second question',
          explanation: 'Second explanation',
          points: 1,
          options: [
            { optionId: B1, optionText: 'Wrong B', isCorrect: false },
            { optionId: B2, optionText: 'Correct B', isCorrect: true }
          ]
        }
      ]
    }
  };
  const calls = [];
  const savedAnswers = [];
  let committed = false;
  let transactionAnswerStart = 0;
  const client = {
    async query(sql, params = []) {
      calls.push({ sql, params });
      if (sql === 'BEGIN') {
        transactionAnswerStart = savedAnswers.length;
        return { rows: [] };
      }
      if (sql === 'COMMIT') {
        committed = true;
        return { rows: [] };
      }
      if (sql === 'ROLLBACK') {
        savedAnswers.length = transactionAnswerStart;
        committed = false;
        return { rows: [] };
      }
      if (sql.includes('FROM quiz_attempts') && sql.includes('FOR UPDATE')) {
        return { rows: [attempt] };
      }
      if (sql.includes('FROM options') && sql.includes('ANY')) {
        const selected = params[0];
        return { rows: selected.filter((id) => [A1, A2, B1, B2].includes(id)).map((option_id) => ({ option_id })) };
      }
      if (sql.includes('INSERT INTO quiz_answers')) {
        savedAnswers.push(params);
        return { rows: [] };
      }
      if (sql.includes('UPDATE quiz_attempts')) {
        attempt.score = params[0];
        attempt.correct_answers = params[1];
        attempt.completed_at = '2026-12-21T00:01:00Z';
        return { rows: [attempt] };
      }
      throw new Error(`Unexpected SQL in fake pool: ${sql}`);
    },
    release() {}
  };
  const repository = createQuizRepository({
    pool: {
      async connect() {
        return client;
      }
    }
  });
  return { repository, calls, savedAnswers, isCommitted: () => committed, attempt };
}

test('backend scoring is weighted and attempt answers commit together', async () => {
  const state = fixture();
  const result = await state.repository.submitAttempt({
    attemptId: ATTEMPT_ID,
    userId: USER_ID,
    answers: [
      { questionId: Q1, selectedOptionId: A1 },
      { questionId: Q2, selectedOptionId: B1 }
    ]
  });

  assert.equal(result.score, 66.67);
  assert.equal(result.correctAnswers, 1);
  assert.equal(result.totalQuestions, 2);
  assert.equal(state.savedAnswers.length, 2);
  assert.equal(state.isCommitted(), true);
  assert.equal(state.calls[0].sql, 'BEGIN');
  assert.equal(state.calls.at(-1).sql, 'COMMIT');
  assert.ok(state.savedAnswers.every((answer) => typeof answer[3] === 'boolean'));
});

test('public quiz reads filter drafts and never select key or explanation columns', async () => {
  const calls = [];
  const repository = createQuizRepository({
    pool: {
      async query(sql, params) {
        calls.push({ sql, params });
        if (sql.includes('COUNT(*)')) return { rows: [{ total_count: 0 }] };
        return { rows: [] };
      }
    }
  });

  const list = await repository.listPublishedQuizzes({ limit: 20, offset: 0 });
  const detail = await repository.findPublishedQuiz('99999999-9999-4999-8999-999999999999');

  assert.equal(list.total, 0);
  assert.equal(detail, null);
  assert.match(calls[0].sql, /is_published = TRUE/);
  assert.match(calls[1].sql, /z\.is_published = TRUE/);
  assert.match(calls[2].sql, /is_published = TRUE/);
  assert.doesNotMatch(calls[1].sql, /is_correct|explanation/i);
  assert.doesNotMatch(calls[2].sql, /is_correct|explanation/i);
});

test('an option from a different question is rejected and the transaction rolls back', async () => {
  const state = fixture();
  await assert.rejects(
    state.repository.submitAttempt({
      attemptId: ATTEMPT_ID,
      userId: USER_ID,
      answers: [
        { questionId: Q1, selectedOptionId: B2 },
        { questionId: Q2, selectedOptionId: B1 }
      ]
    }),
    { code: 'OPTION_NOT_IN_QUESTION' }
  );
  assert.equal(state.savedAnswers.length, 0);
  assert.equal(state.isCommitted(), false);
  assert.equal(state.calls.at(-1).sql, 'ROLLBACK');
});

test('an option not present in the attempt snapshot is rejected', async () => {
  const state = fixture();
  await assert.rejects(
    state.repository.submitAttempt({
      attemptId: ATTEMPT_ID,
      userId: USER_ID,
      answers: [
        { questionId: Q1, selectedOptionId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' },
        { questionId: Q2, selectedOptionId: B1 }
      ]
    }),
    { code: 'OPTION_NOT_IN_QUESTION' }
  );
  assert.equal(state.savedAnswers.length, 0);
  assert.equal(state.calls.at(-1).sql, 'ROLLBACK');
});

test('a submitted question outside the selected quiz is rejected', async () => {
  const state = fixture();
  await assert.rejects(
    state.repository.submitAttempt({
      attemptId: ATTEMPT_ID,
      userId: USER_ID,
      answers: [
        { questionId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', selectedOptionId: A1 },
        { questionId: Q2, selectedOptionId: B1 }
      ]
    }),
    { code: 'QUESTION_NOT_IN_QUIZ' }
  );
  assert.equal(state.savedAnswers.length, 0);
  assert.equal(state.calls.at(-1).sql, 'ROLLBACK');
});

test('duplicate answers for a question are rejected before any insert', async () => {
  const state = fixture();
  await assert.rejects(
    state.repository.submitAttempt({
      attemptId: ATTEMPT_ID,
      userId: USER_ID,
      answers: [
        { questionId: Q1, selectedOptionId: A1 },
        { questionId: Q1, selectedOptionId: A2 }
      ]
    }),
    { code: 'DUPLICATE_QUESTION_ANSWER' }
  );
  assert.equal(state.savedAnswers.length, 0);
  assert.equal(state.calls.at(-1).sql, 'ROLLBACK');
});

test('incomplete submissions roll back without persisting an answer', async () => {
  const state = fixture();
  await assert.rejects(
    state.repository.submitAttempt({
      attemptId: ATTEMPT_ID,
      userId: USER_ID,
      answers: [{ questionId: Q1, selectedOptionId: A1 }]
    }),
    { code: 'INCOMPLETE_ANSWERS' }
  );
  assert.equal(state.savedAnswers.length, 0);
  assert.equal(state.calls.at(-1).sql, 'ROLLBACK');
});

test('a submitted attempt cannot be scored a second time', async () => {
  const state = fixture();
  const answers = [
    { questionId: Q1, selectedOptionId: A1 },
    { questionId: Q2, selectedOptionId: B1 }
  ];
  await state.repository.submitAttempt({ attemptId: ATTEMPT_ID, userId: USER_ID, answers });
  await assert.rejects(
    state.repository.submitAttempt({ attemptId: ATTEMPT_ID, userId: USER_ID, answers }),
    { code: 'ATTEMPT_ALREADY_SUBMITTED' }
  );
  assert.equal(state.savedAnswers.length, 2);
  assert.equal(state.calls.at(-1).sql, 'ROLLBACK');
});

test('attempt history queries are scoped to the authenticated user and submitted attempts only', async () => {
  let call;
  const repository = createQuizRepository({
    pool: {
      async query(sql, params) {
        call = { sql, params };
        return { rows: [] };
      }
    }
  });
  const result = await repository.findUserAttempt(ATTEMPT_ID, USER_ID);

  assert.equal(result, null);
  assert.match(call.sql, /user_id = \$2 AND score IS NOT NULL/);
  assert.deepEqual(call.params, [ATTEMPT_ID, USER_ID]);
});
