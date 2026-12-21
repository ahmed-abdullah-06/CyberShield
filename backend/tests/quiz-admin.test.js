import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { createAuthService } from '../src/services/auth.service.js';
import { createTestSession, cookieJar, jsonRequest } from './auth-helpers.js';

const USERS = [
  {
    user_id: '11111111-1111-4111-8111-111111111111',
    name: 'Regular User',
    email: 'user@example.test',
    password_hash: 'hashed:CorrectHorse9',
    is_active: true,
    role_name: 'user'
  },
  {
    user_id: '22222222-2222-4222-8222-222222222222',
    name: 'Quiz Admin',
    email: 'admin@example.test',
    password_hash: 'hashed:CorrectHorse9',
    is_active: true,
    role_name: 'admin'
  }
];

function makeQuizService() {
  const quizzes = [];
  let questionNumber = 0;
  let optionNumber = 0;
  return {
    quizzes,
    async listAdminQuizzes() {
      return { quizzes, total: quizzes.length };
    },
    async createQuiz(data) {
      const quiz = { quizId: '33333333-3333-4333-8333-333333333333', ...data, isPublished: false, questions: [] };
      quizzes.push(quiz);
      return quiz;
    },
    async getAdminQuiz(quizId) {
      return quizzes.find((quiz) => quiz.quizId === quizId) || null;
    },
    async updateQuiz({ quizId, data }) {
      const quiz = quizzes.find((item) => item.quizId === quizId);
      Object.assign(quiz, data);
      return quiz;
    },
    async deleteQuiz(quizId) {
      const index = quizzes.findIndex((quiz) => quiz.quizId === quizId);
      if (index >= 0) quizzes.splice(index, 1);
    },
    async setQuizPublished({ quizId, isPublished }) {
      const quiz = quizzes.find((item) => item.quizId === quizId);
      quiz.isPublished = isPublished;
      return quiz;
    },
    async createQuestion({ quizId, data }) {
      const quiz = quizzes.find((item) => item.quizId === quizId);
      const question = { questionId: `44444444-4444-4444-8444-${String(++questionNumber).padStart(12, '0')}`, ...data };
      quiz.questions.push(question);
      return question;
    },
    async updateQuestion({ questionId, data }) {
      const question = quizzes.flatMap((quiz) => quiz.questions).find((item) => item.questionId === questionId);
      Object.assign(question, data);
      return question;
    },
    async deleteQuestion(questionId) {
      for (const quiz of quizzes) quiz.questions = quiz.questions.filter((item) => item.questionId !== questionId);
    },
    async createOption({ questionId, data }) {
      const question = quizzes.flatMap((quiz) => quiz.questions).find((item) => item.questionId === questionId);
      const option = { optionId: `55555555-5555-4555-8555-${String(++optionNumber).padStart(12, '0')}`, ...data };
      question.options.push(option);
      return option;
    },
    async updateOption({ optionId, data }) {
      const option = quizzes.flatMap((quiz) => quiz.questions).flatMap((question) => question.options)
        .find((item) => item.optionId === optionId);
      Object.assign(option, data);
      return option;
    },
    async deleteOption(optionId) {
      for (const quiz of quizzes) {
        for (const question of quiz.questions) {
          question.options = question.options.filter((item) => item.optionId !== optionId);
        }
      }
    }
  };
}

async function setup(t) {
  const userRepository = {
    async findByEmailWithHash(email) {
      return USERS.find((user) => user.email === email) || null;
    },
    async findById(id) {
      return USERS.find((user) => user.user_id === id) || null;
    }
  };
  const authService = createAuthService({
    userRepository,
    hashPassword: async (value) => `hashed:${value}`,
    comparePassword: async (plain, hash) => hash === `hashed:${plain}`
  });
  const quizService = makeQuizService();
  const app = createApp({
    checkDatabase: async () => true,
    userRepository,
    authService,
    quizService,
    sessionMiddleware: createTestSession(),
    findUserById: userRepository.findById
  });
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return { base: `http://127.0.0.1:${server.address().port}`, quizService };
}

async function login(base, email) {
  const client = cookieJar();
  await jsonRequest(client, base, '/api/auth/csrf', 'GET');
  await jsonRequest(client, base, '/api/auth/login', 'POST', { email, password: 'CorrectHorse9' });
  return client;
}

test('normal users cannot read or change administrator quiz content', async (t) => {
  const ctx = await setup(t);
  const client = await login(ctx.base, 'user@example.test');
  const read = await jsonRequest(client, ctx.base, '/api/admin/quizzes', 'GET');
  const create = await jsonRequest(client, ctx.base, '/api/admin/quizzes', 'POST', {
    title: 'Restricted quiz',
    difficulty: 'beginner'
  });

  assert.equal(read.status, 403);
  assert.equal(create.status, 403);
  assert.equal(ctx.quizService.quizzes.length, 0);
});

test('administrators can manage quiz, question, option, and publication state', async (t) => {
  const ctx = await setup(t);
  const client = await login(ctx.base, 'admin@example.test');
  const created = await jsonRequest(client, ctx.base, '/api/admin/quizzes', 'POST', {
    title: 'Web safety',
    description: 'A practical check.',
    difficulty: 'beginner',
    passingScore: 70
  });
  const quiz = (await created.json()).data.quiz;
  const quizId = quiz.quizId;
  const detail = await jsonRequest(client, ctx.base, `/api/admin/quizzes/${quizId}`, 'GET');
  const updated = await jsonRequest(client, ctx.base, `/api/admin/quizzes/${quizId}`, 'PATCH', {
    title: 'Web safety updated'
  });
  const questionResponse = await jsonRequest(client, ctx.base, `/api/admin/quizzes/${quizId}/questions`, 'POST', {
    questionText: 'Check the exact domain?',
    explanation: 'The domain identifies the site.',
    points: 2,
    displayOrder: 1,
    options: [
      { optionText: 'Yes', isCorrect: true },
      { optionText: 'No', isCorrect: false }
    ]
  });
  const question = (await questionResponse.json()).data.question;
  const questionUpdate = await jsonRequest(client, ctx.base, `/api/admin/questions/${question.questionId}`, 'PATCH', {
    questionText: 'Check the full domain?'
  });
  const option = await jsonRequest(client, ctx.base, `/api/admin/questions/${question.questionId}/options`, 'POST', {
    optionText: 'Another incorrect choice',
    isCorrect: false
  });
  const optionId = (await option.json()).data.option.optionId;
  const optionUpdate = await jsonRequest(client, ctx.base, `/api/admin/options/${optionId}`, 'PATCH', {
    optionText: 'Updated choice'
  });
  const optionDelete = await jsonRequest(client, ctx.base, `/api/admin/options/${optionId}`, 'DELETE');
  const publish = await jsonRequest(client, ctx.base, `/api/admin/quizzes/${quizId}/publish`, 'PATCH');
  const unpublish = await jsonRequest(client, ctx.base, `/api/admin/quizzes/${quizId}/unpublish`, 'PATCH');
  const questionDelete = await jsonRequest(client, ctx.base, `/api/admin/questions/${question.questionId}`, 'DELETE');
  const quizDelete = await jsonRequest(client, ctx.base, `/api/admin/quizzes/${quizId}`, 'DELETE');

  assert.equal(created.status, 201);
  assert.equal(detail.status, 200);
  assert.equal(updated.status, 200);
  assert.equal(questionResponse.status, 201);
  assert.equal(questionUpdate.status, 200);
  assert.equal(option.status, 201);
  assert.equal(optionUpdate.status, 200);
  assert.equal(optionDelete.status, 200);
  assert.equal(publish.status, 200);
  assert.equal(unpublish.status, 200);
  assert.equal(questionDelete.status, 200);
  assert.equal(quizDelete.status, 200);
});
