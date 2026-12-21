import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import {
  ApiClient,
  createAdminAccount,
  deleteUser,
  pool,
  runLiveE2E,
  uniqueEmail
} from './e2e-support.js';

test('quiz publication, safe attempt, server score, and result history work end to end', {
  skip: !runLiveE2E
}, async () => {
  const adminEmail = uniqueEmail();
  const userEmail = uniqueEmail();
  const title = `E2E quiz ${randomUUID()}`;
  let quizId;

  try {
    await createAdminAccount(adminEmail);
    const admin = new ApiClient();
    await admin.login(adminEmail);
    const learner = new ApiClient(admin.baseUrl);
    await learner.register({ name: 'E2E Learner', email: userEmail });

    await assert.rejects(
      () => learner.request('/admin/quizzes'),
      (error) => error.status === 403
    );

    const { quiz } = await admin.request('/admin/quizzes', {
      method: 'POST',
      body: { title, description: 'Temporary end-to-end quiz', difficulty: 'beginner', passingScore: 60 }
    });
    quizId = quiz.quizId;

    const { question } = await admin.request(`/admin/quizzes/${encodeURIComponent(quizId)}/questions`, {
      method: 'POST',
      body: {
        questionText: 'Which option is correct?',
        explanation: 'The correct selection is stored and disclosed only after submission.',
        points: 2,
        displayOrder: 1,
        options: [
          { optionText: 'Correct option', isCorrect: true },
          { optionText: 'Incorrect option', isCorrect: false }
        ]
      }
    });
    const correctOption = question.options.find((option) => option.isCorrect);

    await admin.request(`/admin/quizzes/${encodeURIComponent(quizId)}/publish`, { method: 'PATCH' });
    const { quiz: publicQuiz } = await learner.request(`/quizzes/${encodeURIComponent(quizId)}`);
    assert.equal(publicQuiz.questions[0].explanation, undefined);
    assert.equal(publicQuiz.questions[0].options.some((option) => 'isCorrect' in option), false);

    const { attempt } = await learner.request(`/quizzes/${encodeURIComponent(quizId)}/attempts`, {
      method: 'POST',
      body: {}
    });
    assert.equal(attempt.quiz.questions[0].explanation, undefined);
    assert.equal(attempt.quiz.questions[0].options.some((option) => 'isCorrect' in option), false);

    const { result } = await learner.request(`/quiz-attempts/${encodeURIComponent(attempt.attemptId)}/submit`, {
      method: 'POST',
      body: {
        answers: [{
          questionId: question.questionId,
          selectedOptionId: correctOption.optionId
        }]
      }
    });
    assert.equal(result.score, 100);
    assert.equal(result.questions[0].explanation, 'The correct selection is stored and disclosed only after submission.');
    assert.equal(result.questions[0].options.find((option) => option.optionId === correctOption.optionId).isCorrect, true);

    const history = await learner.request('/quiz-attempts?limit=20&offset=0');
    assert.ok(history.attempts.some((item) => item.attemptId === attempt.attemptId));
    const saved = await learner.request(`/quiz-attempts/${encodeURIComponent(attempt.attemptId)}`);
    assert.equal(saved.result.score, 100);
  } finally {
    await deleteUser(userEmail);
    if (quizId) await pool.query('DELETE FROM quizzes WHERE quiz_id = $1', [quizId]);
    await deleteUser(adminEmail);
  }
});
