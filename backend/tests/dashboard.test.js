import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { createAuthService } from '../src/services/auth.service.js';
import { calculateAwarenessScore, createDashboardService } from '../src/services/dashboard.service.js';
import { createTestSession, cookieJar, jsonRequest } from './auth-helpers.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const ADMIN_ID = '22222222-2222-4222-8222-222222222222';
const OTHER_ID = '33333333-3333-4333-8333-333333333333';

function makeUserRepository() {
  const users = [
    { user_id: USER_ID, name: 'Dashboard User', email: 'user@example.test', password_hash: 'hashed:CorrectHorse9', is_active: true, role_name: 'user' },
    { user_id: ADMIN_ID, name: 'Dashboard Admin', email: 'admin@example.test', password_hash: 'hashed:CorrectHorse9', is_active: true, role_name: 'admin' }
  ];
  return {
    async findByEmailWithHash(email) {
      return users.find((user) => user.email === email) || null;
    },
    async findById(userId) {
      return users.find((user) => user.user_id === userId) || null;
    }
  };
}

async function setup(t, { role = 'user' } = {}) {
  const userRepository = makeUserRepository();
  const authService = createAuthService({
    userRepository,
    hashPassword: async (value) => `hashed:${value}`,
    comparePassword: async (plain, hash) => hash === `hashed:${plain}`
  });
  const requests = [];
  const dashboardService = {
    async getUserSummary(input) {
      requests.push(['summary', input]);
      return { metrics: {}, learningProgress: {}, achievements: [] };
    },
    async getUserActivity(input) {
      requests.push(['activity', input]);
      return { recentScans: [], recentQuizAttempts: [] };
    },
    async getAdminDashboard() {
      requests.push(['admin-dashboard']);
      return { totalUsers: 2 };
    },
    async getAdminAnalytics() {
      requests.push(['admin-analytics']);
      return { mostCommonIndicators: [], providerOperationalStatus: [] };
    }
  };
  const app = createApp({
    userRepository,
    authService,
    dashboardService,
    sessionMiddleware: createTestSession(),
    findUserById: userRepository.findById
  });
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const client = cookieJar();
  const base = `http://127.0.0.1:${server.address().port}`;
  await jsonRequest(client, base, '/api/auth/csrf', 'GET');
  if (role !== 'anonymous') {
    await jsonRequest(client, base, '/api/auth/login', 'POST', {
      email: role === 'admin' ? 'admin@example.test' : 'user@example.test',
      password: 'CorrectHorse9'
    });
  }
  return { client, base, requests };
}

test('awareness score uses the specified weighted formula and has no fabricated empty score', () => {
  assert.deepEqual(calculateAwarenessScore({
    averageQuizScore: 80,
    lessonCompletionPercentage: 50,
    completedQuizAttempts: 2
  }), { score: 71, state: 'available' });
  assert.deepEqual(calculateAwarenessScore({
    averageQuizScore: 100,
    lessonCompletionPercentage: 100,
    completedQuizAttempts: 0
  }), { score: null, state: 'not_enough_activity' });
});

test('dashboard summary and activity use only the authenticated user identity', async (t) => {
  const { client, base, requests } = await setup(t);
  const summary = await jsonRequest(client, base, `/api/dashboard/summary?userId=${OTHER_ID}`, 'GET');
  const activity = await jsonRequest(client, base, '/api/dashboard/activity', 'GET');

  assert.equal(summary.status, 200);
  assert.equal(activity.status, 200);
  assert.deepEqual(requests, [
    ['summary', { userId: USER_ID }],
    ['activity', { userId: USER_ID }]
  ]);
});

test('dashboard endpoints require authentication', async (t) => {
  const { client, base } = await setup(t, { role: 'anonymous' });
  const response = await jsonRequest(client, base, '/api/dashboard/summary', 'GET');
  assert.equal(response.status, 401);
});

test('administrator dashboard and analytics reject normal users and allow admins', async (t) => {
  const normal = await setup(t);
  const forbidden = await jsonRequest(normal.client, normal.base, '/api/admin/dashboard', 'GET');
  assert.equal(forbidden.status, 403);

  const admin = await setup(t, { role: 'admin' });
  const dashboard = await jsonRequest(admin.client, admin.base, '/api/admin/dashboard', 'GET');
  const analytics = await jsonRequest(admin.client, admin.base, '/api/admin/analytics', 'GET');
  assert.equal(dashboard.status, 200);
  assert.equal(analytics.status, 200);
  assert.deepEqual(admin.requests, [['admin-dashboard'], ['admin-analytics']]);
});

test('dashboard service calculates percentages and exposes only user-scoped records', async () => {
  const repositoryCalls = [];
  const dashboardRepository = {
    async getUserMetrics(userId) {
      repositoryCalls.push(userId);
      return {
        total_scans: 4,
        high_risk_scans: 1,
        completed_lessons: 2,
        published_lessons: 4,
        completed_quiz_attempts: 1,
        average_quiz_score: '80.00'
      };
    },
    async getUserLearningProgress() {
      return [{ category_id: 1, category_name: 'Phishing', total_lessons: 4, completed_lessons: 2 }];
    },
    async listAchievementsForUser() {
      return [];
    },
    async listRecentScansForUser(userId) {
      repositoryCalls.push(userId);
      return [];
    },
    async listRecentQuizAttemptsForUser(userId) {
      repositoryCalls.push(userId);
      return [];
    }
  };
  const achievementService = {
    async awardEligible({ userId }) {
      repositoryCalls.push(userId);
      return [];
    }
  };
  const service = createDashboardService({ dashboardRepository, achievementService });
  const result = await service.getUserSummary({ userId: USER_ID });

  assert.equal(result.metrics.lessonCompletionPercentage, 50);
  assert.equal(result.metrics.awarenessScore, 71);
  assert.equal(result.metrics.awarenessState, 'available');
  assert.deepEqual(repositoryCalls, [USER_ID, USER_ID]);
});
