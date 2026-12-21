import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { createAuthService } from '../src/services/auth.service.js';
import { createLearningService } from '../src/services/learning.service.js';
import { createTestSession, cookieJar, jsonRequest } from './auth-helpers.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const PUBLISHED_ID = '22222222-2222-4222-8222-222222222222';
const DRAFT_ID = '33333333-3333-4333-8333-333333333333';

function makeLearningRepository() {
  const categories = [{ categoryId: 1, categoryName: 'Phishing', description: 'Recognise deceptive messages.' }];
  const lessons = [
    { lessonId: PUBLISHED_ID, categoryId: 1, title: 'Check the sender', content: 'Inspect the sender and context.', difficulty: 'beginner', estimatedMinutes: 3, isPublished: true },
    { lessonId: DRAFT_ID, categoryId: 1, title: 'Draft lesson', content: 'Not public.', difficulty: 'beginner', estimatedMinutes: 4, isPublished: false }
  ];
  const completions = new Map();

  return {
    async listCategories() {
      return categories;
    },
    async listPublishedLessons({ userId, categoryId }) {
      const visible = lessons.filter((lesson) => lesson.isPublished && (!categoryId || lesson.categoryId === categoryId));
      const result = visible.map((lesson) => ({
        ...lesson,
        completed: completions.has(`${userId}:${lesson.lessonId}`),
        completedAt: completions.get(`${userId}:${lesson.lessonId}`) || null
      }));
      return { lessons: result, total: result.length };
    },
    async findPublishedLessonForUser(lessonId, userId) {
      const lesson = lessons.find((item) => item.lessonId === lessonId && item.isPublished);
      if (!lesson) return null;
      return {
        ...lesson,
        categoryName: 'Phishing',
        completed: completions.has(`${userId}:${lessonId}`),
        completedAt: completions.get(`${userId}:${lessonId}`) || null
      };
    },
    async completePublishedLesson(lessonId, userId) {
      const lesson = lessons.find((item) => item.lessonId === lessonId && item.isPublished);
      if (!lesson) return null;
      const key = `${userId}:${lessonId}`;
      const existing = completions.get(key);
      if (existing) return { completedAt: existing, created: false };
      const completedAt = '2026-01-02T00:00:00Z';
      completions.set(key, completedAt);
      return { completedAt, created: true };
    },
    async getProgressForUser(userId) {
      return categories.map((category) => {
        const categoryLessons = lessons.filter((lesson) => lesson.categoryId === category.categoryId && lesson.isPublished);
        const completedLessons = categoryLessons.filter((lesson) => completions.has(`${userId}:${lesson.lessonId}`)).length;
        return {
          categoryId: category.categoryId,
          categoryName: category.categoryName,
          totalLessons: categoryLessons.length,
          completedLessons
        };
      });
    }
  };
}

function makeUserRepository() {
  const user = {
    user_id: USER_ID,
    name: 'Learning User',
    email: 'learner@example.test',
    password_hash: 'hashed:CorrectHorse9',
    is_active: true,
    role_name: 'user',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z'
  };
  return {
    async findByEmailWithHash(email) {
      return email === user.email ? user : null;
    },
    async findById(id) {
      return id === user.user_id ? user : null;
    }
  };
}

async function setup(t) {
  const userRepository = makeUserRepository();
  const authService = createAuthService({
    userRepository,
    hashPassword: async (value) => `hashed:${value}`,
    comparePassword: async (plain, hash) => hash === `hashed:${plain}`
  });
  const learningService = createLearningService({ learningRepository: makeLearningRepository() });
  const app = createApp({
    checkDatabase: async () => true,
    userRepository,
    authService,
    learningService,
    sessionMiddleware: createTestSession(),
    findUserById: userRepository.findById
  });
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const client = cookieJar();
  await jsonRequest(client, `http://127.0.0.1:${server.address().port}`, '/api/auth/csrf', 'GET');
  await jsonRequest(client, `http://127.0.0.1:${server.address().port}`, '/api/auth/login', 'POST', {
    email: 'learner@example.test',
    password: 'CorrectHorse9'
  });
  return { client, base: `http://127.0.0.1:${server.address().port}` };
}

test('learning endpoints show published lessons only and hide drafts by id', async (t) => {
  const { client, base } = await setup(t);
  const categories = await jsonRequest(client, base, '/api/categories', 'GET');
  const lessons = await jsonRequest(client, base, '/api/lessons', 'GET');
  const draft = await jsonRequest(client, base, `/api/lessons/${DRAFT_ID}`, 'GET');
  const draftCompletion = await jsonRequest(client, base, `/api/lessons/${DRAFT_ID}/complete`, 'POST', {});

  assert.equal(categories.status, 200);
  const categoryBody = await categories.json();
  assert.equal(categoryBody.data.categories[0].categoryName, 'Phishing');
  const lessonBody = await lessons.json();
  assert.equal(lessonBody.data.lessons.length, 1);
  assert.equal(lessonBody.data.lessons[0].lessonId, PUBLISHED_ID);
  assert.equal(draft.status, 404);
  assert.equal(draftCompletion.status, 404);
});

test('lesson completion persists once and progress reflects the completion', async (t) => {
  const { client, base } = await setup(t);
  const first = await jsonRequest(client, base, `/api/lessons/${PUBLISHED_ID}/complete`, 'POST', {});
  const duplicate = await jsonRequest(client, base, `/api/lessons/${PUBLISHED_ID}/complete`, 'POST', {});
  const progress = await jsonRequest(client, base, '/api/learning/progress', 'GET');
  const firstBody = await first.json();
  const duplicateBody = await duplicate.json();
  const progressBody = await progress.json();

  assert.equal(first.status, 201);
  assert.equal(duplicate.status, 200);
  assert.equal(firstBody.data.completion.alreadyCompleted, false);
  assert.equal(duplicateBody.data.completion.alreadyCompleted, true);
  assert.equal(progressBody.data.progress.completedLessons, 1);
  assert.equal(progressBody.data.progress.totalLessons, 1);
  assert.equal(progressBody.data.progress.percentage, 100);
});


