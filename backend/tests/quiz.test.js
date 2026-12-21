import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { createAuthService } from '../src/services/auth.service.js';
import { createQuizService } from '../src/services/quiz.service.js';
import { createTestSession, cookieJar, jsonRequest } from './auth-helpers.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const QUIZ_ID = '22222222-2222-4222-8222-222222222222';
const ATTEMPT_ID = '33333333-3333-4333-8333-333333333333';
const QUESTION_ID = '44444444-4444-4444-8444-444444444444';
const OPTION_ID = '55555555-5555-4555-8555-555555555555';
const OTHER_USER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

const quizSnapshot = {
  quizId: QUIZ_ID,
  title: 'Safe browsing basics',
  description: 'Recognise unsafe browsing patterns.',
  difficulty: 'beginner',
  passingScore: 70,
  questions: [{
    questionId: QUESTION_ID,
    questionText: 'What should you check before entering credentials?',
    explanation: 'Check the exact domain and the reason for the request.',
    points: 2,
    displayOrder: 1,
    options: [
      { optionId: OPTION_ID, optionText: 'The exact domain', isCorrect: true },
      { optionId: '66666666-6666-4666-8666-666666666666', optionText: 'The page colour', isCorrect: false }
    ]
  }]
};

function setup(t) {
  let attemptedOwnerId;
  let savedAttempt = null;
  const users = [
    {
      user_id: USER_ID,
      name: 'Quiz User',
      email: 'quiz.user@example.test',
      password_hash: 'hashed:CorrectHorse9',
      is_active: true,
      role_name: 'user'
    },
    {
      user_id: OTHER_USER_ID,
      name: 'Other User',
      email: 'other.user@example.test',
      password_hash: 'hashed:CorrectHorse9',
      is_active: true,
      role_name: 'user'
    }
  ];
  const userRepository = {
    async findByEmailWithHash(email) {
      return users.find((user) => user.email === email) || null;
    },
    async findById(id) {
      return users.find((user) => user.user_id === id) || null;
    }
  };
  const quizRepository = {
    async listPublishedQuizzes() {
      return { quizzes: [{ ...quizSnapshot, questionCount: 1 }], total: 1 };
    },
    async findPublishedQuiz(quizId) {
      return quizId === QUIZ_ID ? quizSnapshot : null;
    },
    async createAttempt({ quizId, userId }) {
      return quizId === QUIZ_ID
        ? { attemptId: ATTEMPT_ID, userId, quizId, quizSnapshot, startedAt: '2026-12-21T00:00:00Z' }
        : null;
    },
    async submitAttempt({ userId }) {
      savedAttempt = {
        attemptId: ATTEMPT_ID,
        userId,
        quizSnapshot,
        score: 100,
        correctAnswers: 1,
        totalQuestions: 1,
        completedAt: '2026-12-21T00:01:00Z',
        answers: [{
          questionId: QUESTION_ID,
          selectedOptionSnapshot: { optionId: OPTION_ID, optionText: 'The exact domain' },
          isCorrect: true
        }]
      };
      return savedAttempt;
    },
    async listUserAttempts({ userId }) {
      const attempts = savedAttempt?.userId === userId ? [{
        attemptId: savedAttempt.attemptId,
        title: quizSnapshot.title,
        score: savedAttempt.score,
        correctAnswers: savedAttempt.correctAnswers,
        totalQuestions: savedAttempt.totalQuestions,
        completedAt: savedAttempt.completedAt
      }] : [];
      return { attempts, total: attempts.length };
    },
    async findUserAttempt(attemptId, userId) {
      attemptedOwnerId = userId;
      return attemptId === ATTEMPT_ID && savedAttempt?.userId === userId ? savedAttempt : null;
    }
  };
  const quizService = createQuizService({ quizRepository });
  const authService = createAuthService({
    userRepository,
    hashPassword: async (value) => `hashed:${value}`,
    comparePassword: async (plain, hash) => hash === `hashed:${plain}`
  });
  const app = createApp({
    checkDatabase: async () => true,
    userRepository,
    authService,
    quizService,
    sessionMiddleware: createTestSession(),
    findUserById: userRepository.findById
  });
  const server = app.listen(0);
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return {
    base: `http://127.0.0.1:${server.address().port}`,
    getAttemptOwner: () => attemptedOwnerId
  };
}

async function loggedInClient(base, email = 'quiz.user@example.test') {
  const client = cookieJar();
  await jsonRequest(client, base, '/api/auth/csrf', 'GET');
  await jsonRequest(client, base, '/api/auth/login', 'POST', {
    email,
    password: 'CorrectHorse9'
  });
  return client;
}

test('published quiz reads and active attempts never expose answer keys or explanations', async (t) => {
  const { base } = setup(t);
  const client = await loggedInClient(base);
  const list = await jsonRequest(client, base, '/api/quizzes', 'GET');
  const detail = await jsonRequest(client, base, `/api/quizzes/${QUIZ_ID}`, 'GET');
  const start = await jsonRequest(client, base, `/api/quizzes/${QUIZ_ID}/attempts`, 'POST', {});

  for (const response of [list, detail, start]) {
    assert.equal(response.status, response === start ? 201 : 200);
    assert.doesNotMatch(await response.clone().text(), /is_correct|isCorrect|explanation|answerKey|correctOptionId/i);
  }
});

test('quiz routes require authentication and user attempts are owner-scoped', async (t) => {
  const ctx = setup(t);
  const { base } = ctx;
  const anonymous = cookieJar();
  const protectedList = await jsonRequest(anonymous, base, '/api/quizzes', 'GET');
  assert.equal(protectedList.status, 401);

  const client = await loggedInClient(base);
  const start = await jsonRequest(client, base, `/api/quizzes/${QUIZ_ID}/attempts`, 'POST', {});
  const attempt = (await start.json()).data.attempt;
  await jsonRequest(client, base, `/api/quiz-attempts/${attempt.attemptId}/submit`, 'POST', {
    answers: [{ questionId: QUESTION_ID, selectedOptionId: OPTION_ID }]
  });
  const otherClient = await loggedInClient(base, 'other.user@example.test');
  const foreignAttempt = await jsonRequest(otherClient, base, `/api/quiz-attempts/${ATTEMPT_ID}`, 'GET');
  assert.equal(foreignAttempt.status, 404);
  assert.equal(ctx.getAttemptOwner(), OTHER_USER_ID);
});

test('client-supplied scores and duplicate question answers are rejected', async (t) => {
  const { base } = setup(t);
  const client = await loggedInClient(base);
  const start = await jsonRequest(client, base, `/api/quizzes/${QUIZ_ID}/attempts`, 'POST', {});
  const attempt = (await start.json()).data.attempt;
  const score = await jsonRequest(client, base, `/api/quiz-attempts/${attempt.attemptId}/submit`, 'POST', {
    score: 100,
    answers: []
  });
  const duplicate = await jsonRequest(client, base, `/api/quiz-attempts/${attempt.attemptId}/submit`, 'POST', {
    answers: [
      { questionId: QUESTION_ID, selectedOptionId: OPTION_ID },
      { questionId: QUESTION_ID, selectedOptionId: OPTION_ID }
    ]
  });

  assert.equal(score.status, 400);
  assert.equal(duplicate.status, 400);
});

test('submitted attempt results include feedback only after submission', async (t) => {
  const { base } = setup(t);
  const client = await loggedInClient(base);
  const start = await jsonRequest(client, base, `/api/quizzes/${QUIZ_ID}/attempts`, 'POST', {});
  const attempt = (await start.json()).data.attempt;
  const result = await jsonRequest(client, base, `/api/quiz-attempts/${attempt.attemptId}/submit`, 'POST', {
    answers: [{ questionId: QUESTION_ID, selectedOptionId: OPTION_ID }]
  });
  const body = await result.json();

  assert.equal(result.status, 200);
  assert.equal(body.data.result.score, 100);
  assert.equal(body.data.result.questions[0].explanation, quizSnapshot.questions[0].explanation);
  assert.equal(body.data.result.questions[0].correctOptionId, OPTION_ID);
  const saved = await jsonRequest(client, base, `/api/quiz-attempts/${attempt.attemptId}`, 'GET');
  assert.equal(saved.status, 200);
  assert.equal((await saved.json()).data.result.score, 100);
});

test('quiz and admin quiz pages are served by the frontend shell', async (t) => {
  const { base } = setup(t);
  for (const path of ['/quizzes.html', '/quiz.html', '/admin/quizzes.html']) {
    const response = await fetch(`${base}${path}`);
    assert.equal(response.status, 200);
  }
});
