import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { createAuthService } from '../src/services/auth.service.js';
import { createTestSession, cookieJar, jsonRequest } from './auth-helpers.js';

const USERS = [
  {
    user_id: '11111111-1111-4111-8111-111111111111',
    name: 'Normal User',
    email: 'user@example.test',
    password_hash: 'hashed:CorrectHorse9',
    is_active: true,
    role_name: 'user'
  },
  {
    user_id: '22222222-2222-4222-8222-222222222222',
    name: 'Admin User',
    email: 'admin@example.test',
    password_hash: 'hashed:CorrectHorse9',
    is_active: true,
    role_name: 'admin'
  }
];

function setupLearningAdminService() {
  const categories = [];
  const lessons = [];
  return {
    categories,
    lessons,
    async listAdminCategories() {
      return categories;
    },
    async createCategory(data) {
      const category = { categoryId: categories.length + 1, ...data };
      categories.push(category);
      return category;
    },
    async getAdminCategory(categoryId) {
      return categories.find((item) => item.categoryId === categoryId) || null;
    },
    async updateCategory({ categoryId, data }) {
      const category = categories.find((item) => item.categoryId === categoryId);
      if (!category) throw new Error('missing category');
      Object.assign(category, data);
      return category;
    },
    async deleteCategory(categoryId) {
      const index = categories.findIndex((item) => item.categoryId === categoryId);
      if (index >= 0) categories.splice(index, 1);
    },
    async listAdminLessons() {
      return { lessons, total: lessons.length };
    },
    async createLesson(data) {
      const lesson = {
        lessonId: '33333333-3333-4333-8333-333333333333',
        ...data,
        categoryName: categories.find((item) => item.categoryId === data.categoryId)?.categoryName,
        isPublished: false
      };
      lessons.push(lesson);
      return lesson;
    },
    async getAdminLesson(lessonId) {
      return lessons.find((item) => item.lessonId === lessonId) || null;
    },
    async updateLesson({ lessonId, data }) {
      const lesson = lessons.find((item) => item.lessonId === lessonId);
      if (!lesson) throw new Error('missing lesson');
      Object.assign(lesson, data);
      return lesson;
    },
    async publishLesson({ lessonId, isPublished }) {
      const lesson = lessons.find((item) => item.lessonId === lessonId);
      if (!lesson) throw new Error('missing lesson');
      lesson.isPublished = isPublished;
      return lesson;
    },
    async deleteLesson(lessonId) {
      const index = lessons.findIndex((item) => item.lessonId === lessonId);
      if (index >= 0) lessons.splice(index, 1);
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
    },
    async list() {
      return [];
    }
  };
  const authService = createAuthService({
    userRepository,
    hashPassword: async (value) => `hashed:${value}`,
    comparePassword: async (plain, hash) => hash === `hashed:${plain}`
  });
  const learningService = setupLearningAdminService();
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
  return { base: `http://127.0.0.1:${server.address().port}`, learningService };
}

async function loggedInClient(base, email) {
  const client = cookieJar();
  await jsonRequest(client, base, '/api/auth/csrf', 'GET');
  await jsonRequest(client, base, '/api/auth/login', 'POST', { email, password: 'CorrectHorse9' });
  return client;
}

test('normal users cannot read or modify admin learning content', async (t) => {
  const ctx = await setup(t);
  const client = await loggedInClient(ctx.base, 'user@example.test');
  const read = await jsonRequest(client, ctx.base, '/api/admin/categories', 'GET');
  const create = await jsonRequest(client, ctx.base, '/api/admin/categories', 'POST', {
    categoryName: 'New category',
    description: 'Restricted'
  });
  const lesson = await jsonRequest(client, ctx.base, '/api/admin/lessons', 'POST', {
    categoryId: 1,
    title: 'Restricted lesson',
    content: 'No access'
  });

  assert.equal(read.status, 403);
  assert.equal(create.status, 403);
  assert.equal(lesson.status, 403);
  assert.equal(ctx.learningService.categories.length, 0);
});

test('administrators can manage categories and lesson publication state', async (t) => {
  const ctx = await setup(t);
  const client = await loggedInClient(ctx.base, 'admin@example.test');
  const create = await jsonRequest(client, ctx.base, '/api/admin/categories', 'POST', {
    categoryName: 'Web Security',
    description: 'Learn safe web practices.'
  });
  const read = await jsonRequest(client, ctx.base, '/api/admin/categories', 'GET');
  const detail = await jsonRequest(client, ctx.base, '/api/admin/categories/1', 'GET');
  const updatedCategory = await jsonRequest(client, ctx.base, '/api/admin/categories/1', 'PATCH', {
    categoryName: 'Web Security Updated',
    description: 'Updated description'
  });
  const createdLesson = await jsonRequest(client, ctx.base, '/api/admin/lessons', 'POST', {
    categoryId: 1,
    title: 'Safe lesson',
    description: 'A short description',
    content: 'Original learning content.',
    difficulty: 'beginner',
    estimatedMinutes: 3
  });
  const lessonBody = await createdLesson.json();
  const lessonId = lessonBody.data.lesson.lessonId;
  const lessonRead = await jsonRequest(client, ctx.base, `/api/admin/lessons/${lessonId}`, 'GET');
  const lessonUpdate = await jsonRequest(client, ctx.base, `/api/admin/lessons/${lessonId}`, 'PATCH', {
    title: 'Edited safe lesson'
  });
  const published = await jsonRequest(client, ctx.base, `/api/admin/lessons/${lessonId}/publish`, 'PATCH');
  const unpublished = await jsonRequest(client, ctx.base, `/api/admin/lessons/${lessonId}/unpublish`, 'PATCH');
  const deletedLesson = await jsonRequest(client, ctx.base, `/api/admin/lessons/${lessonId}`, 'DELETE');
  const deletedCategory = await jsonRequest(client, ctx.base, '/api/admin/categories/1', 'DELETE');

  assert.equal(create.status, 201);
  assert.equal(read.status, 200);
  assert.equal(detail.status, 200);
  assert.equal((await read.json()).data.categories.length, 1);
  assert.equal(updatedCategory.status, 200);
  assert.equal(createdLesson.status, 201);
  assert.equal(lessonRead.status, 200);
  assert.equal(lessonUpdate.status, 200);
  assert.equal(published.status, 200);
  assert.equal(unpublished.status, 200);
  assert.equal(deletedLesson.status, 200);
  assert.equal(deletedCategory.status, 200);
});
