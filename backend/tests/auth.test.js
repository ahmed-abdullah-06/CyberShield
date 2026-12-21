import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { createAuthService } from '../src/services/auth.service.js';
import { createTestSession, cookieJar, jsonRequest } from './auth-helpers.js';

function makeUser(overrides = {}) {
  return {
    user_id: '11111111-1111-4111-8111-111111111111',
    name: 'Test User',
    email: 'test.user@example.test',
    password_hash: 'fake-hash',
    is_active: true,
    role_name: 'user',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides
  };
}

function makeRepo(initial = []) {
  const users = [...initial];
  return {
    users,
    async findByEmailWithHash(email) {
      return users.find((user) => user.email.toLowerCase() === String(email).toLowerCase()) || null;
    },
    async findById(id) {
      return users.find((user) => user.user_id === id) || null;
    },
    async create(data) {
      const user = {
        ...data,
        password_hash: data.passwordHash,
        user_id: `generated-${users.length + 1}`,
        is_active: true,
        role_name: data.roleName || 'user',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z'
      };
      users.push(user);
      const { password_hash, passwordHash, ...safeUser } = user;
      return safeUser;
    },
    async list() {
      return users.map(({ password_hash, ...safe }) => safe);
    },
    async updateProfile(id, fields) {
      const user = users.find((item) => item.user_id === id);
      if (!user) return null;
      Object.assign(user, fields);
      return {
        user_id: user.user_id,
        name: user.name,
        email: user.email,
        is_active: user.is_active,
        role_name: user.role_name
      };
    },
    async setActive(id, value) {
      const user = users.find((item) => item.user_id === id);
      if (!user) return null;
      user.is_active = value;
      return user;
    }
  };
}

async function setup({ users = [], hash, passwordChecks } = {}) {
  const repo = makeRepo(users);
  const authService = createAuthService({
    userRepository: repo,
    hashPassword: hash || (async (value) => `hashed:${value}`),
    comparePassword: passwordChecks || (async (plain, stored) => stored === `hashed:${plain}`)
  });
  const app = createApp({
    checkDatabase: async () => true,
    userRepository: repo,
    authService,
    sessionMiddleware: createTestSession(),
    findUserById: repo.findById
  });
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  return {
    base: `http://127.0.0.1:${server.address().port}`,
    repo,
    close: () => new Promise((resolve) => server.close(resolve))
  };
}

test('valid registration creates a user, starts a session, and hides the hash', async (t) => {
  const ctx = await setup();
  t.after(ctx.close);
  const client = cookieJar();

  await jsonRequest(client, ctx.base, '/api/auth/csrf', 'GET');
  const response = await jsonRequest(client, ctx.base, '/api/auth/register', 'POST', {
    name: 'New User',
    email: 'New.User@Example.Test',
    password: 'CorrectHorse9'
  });
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.data.user.email, 'new.user@example.test');
  assert.equal(body.data.user.password_hash, undefined);
  assert.equal(ctx.repo.users.length, 1);
  assert.equal(ctx.repo.users[0].password_hash, 'hashed:CorrectHorse9');
  assert.ok(client.get('cybershield.sid'));
});

test('duplicate email is rejected without creating a second account', async (t) => {
  const existing = makeUser({ name: 'Original', email: 'duplicate@example.test' });
  const ctx = await setup({ users: [existing] });
  t.after(ctx.close);
  const client = cookieJar();

  await jsonRequest(client, ctx.base, '/api/auth/csrf', 'GET');
  const response = await jsonRequest(client, ctx.base, '/api/auth/register', 'POST', {
    name: 'Another',
    email: 'DUPLICATE@example.test',
    password: 'CorrectHorse9'
  });
  const body = await response.json();

  assert.equal(response.status, 409);
  assert.equal(body.code, 'EMAIL_IN_USE');
  assert.equal(ctx.repo.users.length, 1);
});

test('invalid login returns one neutral error and does not create a session', async (t) => {
  const ctx = await setup({ users: [makeUser({ password_hash: 'hashed:right' })] });
  t.after(ctx.close);
  const client = cookieJar();

  await jsonRequest(client, ctx.base, '/api/auth/csrf', 'GET');
  const response = await jsonRequest(client, ctx.base, '/api/auth/login', 'POST', {
    email: 'test.user@example.test',
    password: 'wrong-password'
  });
  const body = await response.json();

  assert.equal(response.status, 401);
  assert.equal(body.code, 'INVALID_CREDENTIALS');
  assert.doesNotMatch(JSON.stringify(body), /hash|password_hash/i);
});

test('protected endpoints reject unauthenticated users', async (t) => {
  const ctx = await setup();
  t.after(ctx.close);
  const client = cookieJar();

  const me = await jsonRequest(client, ctx.base, '/api/auth/me', 'GET');
  const profile = await jsonRequest(client, ctx.base, '/api/users/me/profile', 'GET');
  const admin = await jsonRequest(client, ctx.base, '/api/admin/users', 'GET');

  assert.equal(me.status, 401);
  assert.equal(profile.status, 401);
  assert.equal(admin.status, 401);
  assert.equal((await me.json()).code, 'UNAUTHENTICATED');
});

test('CSRF endpoint returns a token in JSON and the readable cookie', async (t) => {
  const ctx = await setup();
  t.after(ctx.close);
  const client = cookieJar();

  const response = await client.request(ctx.base, '/api/auth/csrf');
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.match(body.data.csrfToken, /^[a-f0-9]{64}$/);
  assert.equal(client.get('XSRF-TOKEN'), body.data.csrfToken);
});

test('trusts the single HTTPS proxy before running session middleware', async (t) => {
  let secureAtSessionMiddleware = false;
  const app = createApp({
    checkDatabase: async () => true,
    sessionMiddleware(req, res, next) {
      secureAtSessionMiddleware = req.secure;
      req.session = {};
      next();
    }
  });
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/csrf`, {
    headers: { 'x-forwarded-proto': 'https' }
  });

  assert.equal(response.status, 200);
  assert.equal(secureAtSessionMiddleware, true);
});

test('normal user cannot access admin routes', async (t) => {
  const ctx = await setup({ users: [makeUser()] });
  t.after(ctx.close);
  const client = cookieJar();

  await jsonRequest(client, ctx.base, '/api/auth/csrf', 'GET');
  const login = await jsonRequest(client, ctx.base, '/api/auth/login', 'POST', {
    email: 'test.user@example.test',
    password: 'right'
  });
  assert.equal(login.status, 401); // stored hash is deliberately wrong here

  // Log in using a matching hash for the authorization check.
  ctx.repo.users[0].password_hash = 'hashed:CorrectHorse9';
  const retry = await jsonRequest(client, ctx.base, '/api/auth/login', 'POST', {
    email: 'test.user@example.test',
    password: 'CorrectHorse9'
  });
  assert.equal(retry.status, 200);

  const admin = await jsonRequest(client, ctx.base, '/api/admin/users', 'GET');
  assert.equal(admin.status, 403);
  assert.equal((await admin.json()).code, 'FORBIDDEN');
});

test('admin user can access admin routes', async (t) => {
  const admin = makeUser({
    role_name: 'admin',
    password_hash: 'hashed:CorrectHorse9'
  });
  const ctx = await setup({ users: [admin] });
  t.after(ctx.close);
  const client = cookieJar();

  await jsonRequest(client, ctx.base, '/api/auth/csrf', 'GET');
  const login = await jsonRequest(client, ctx.base, '/api/auth/login', 'POST', {
    email: admin.email,
    password: 'CorrectHorse9'
  });
  assert.equal(login.status, 200);

  const users = await jsonRequest(client, ctx.base, '/api/admin/users', 'GET');
  assert.equal(users.status, 200);
  const body = await users.json();
  assert.ok(Array.isArray(body.data.users));
  assert.equal(body.data.users[0].password_hash, undefined);
});

test('suspended user cannot log in and loses access on later requests', async (t) => {
  const suspended = makeUser({ is_active: false, password_hash: 'hashed:CorrectHorse9' });
  const ctx = await setup({ users: [suspended] });
  t.after(ctx.close);
  const client = cookieJar();

  await jsonRequest(client, ctx.base, '/api/auth/csrf', 'GET');
  const login = await jsonRequest(client, ctx.base, '/api/auth/login', 'POST', {
    email: 'test.user@example.test',
    password: 'CorrectHorse9'
  });
  assert.equal(login.status, 403);
  assert.equal((await login.json()).code, 'ACCOUNT_SUSPENDED');

  // A previously issued session is rejected as soon as the account is suspended.
  ctx.repo.users[0].is_active = true;
  const goodClient = cookieJar();
  await jsonRequest(goodClient, ctx.base, '/api/auth/csrf', 'GET');
  await jsonRequest(goodClient, ctx.base, '/api/auth/login', 'POST', {
    email: 'test.user@example.test',
    password: 'CorrectHorse9'
  });
  ctx.repo.users[0].is_active = false;
  const me = await jsonRequest(goodClient, ctx.base, '/api/auth/me', 'GET');
  assert.equal(me.status, 403);
  assert.equal((await me.json()).code, 'ACCOUNT_SUSPENDED');
});

test('ownership middleware blocks reading another user by id', async (t) => {
  const me = makeUser({ user_id: 'user-a', password_hash: 'hashed:CorrectHorse9' });
  const other = makeUser({
    user_id: 'user-b',
    name: 'Other User',
    email: 'other@example.test',
    password_hash: 'hashed:CorrectHorse9'
  });
  const ctx = await setup({ users: [me, other] });
  t.after(ctx.close);
  const client = cookieJar();

  await jsonRequest(client, ctx.base, '/api/auth/csrf', 'GET');
  await jsonRequest(client, ctx.base, '/api/auth/login', 'POST', {
    email: me.email,
    password: 'CorrectHorse9'
  });

  const own = await jsonRequest(client, ctx.base, '/api/users/user-a', 'GET');
  const stolen = await jsonRequest(client, ctx.base, '/api/users/user-b', 'GET');
  assert.equal(own.status, 200);
  assert.equal(stolen.status, 403);
});

test('logout destroys the session and stale cookies cannot access /me', async (t) => {
  const ctx = await setup({ users: [makeUser({ password_hash: 'hashed:CorrectHorse9' })] });
  t.after(ctx.close);
  const client = cookieJar();

  await jsonRequest(client, ctx.base, '/api/auth/csrf', 'GET');
  await jsonRequest(client, ctx.base, '/api/auth/login', 'POST', {
    email: 'test.user@example.test',
    password: 'CorrectHorse9'
  });
  assert.equal((await jsonRequest(client, ctx.base, '/api/auth/me', 'GET')).status, 200);

  const logout = await jsonRequest(client, ctx.base, '/api/auth/logout', 'POST', {});
  assert.equal(logout.status, 200);
  const stale = await jsonRequest(client, ctx.base, '/api/auth/me', 'GET');
  assert.equal(stale.status, 401);
});

test('missing or wrong CSRF token blocks state-changing requests', async (t) => {
  const ctx = await setup();
  t.after(ctx.close);
  const client = cookieJar();

  const account = { name: 'Test User', email: 'a@example.test', password: 'CorrectHorse9' };
  const missing = await jsonRequest(client, ctx.base, '/api/auth/register', 'POST', account);
  const wrong = await jsonRequest(client, ctx.base, '/api/auth/register', 'POST', account, {
    'x-csrf-token': 'wrong-token'
  });

  assert.equal(missing.status, 403);
  assert.equal(wrong.status, 403);
  assert.equal((await missing.json()).code, 'CSRF_FAILED');
  assert.equal(ctx.repo.users.length, 0);
});

test('profile update validates input and never returns a password hash', async (t) => {
  const ctx = await setup({ users: [makeUser({ password_hash: 'hashed:CorrectHorse9' })] });
  t.after(ctx.close);
  const client = cookieJar();

  await jsonRequest(client, ctx.base, '/api/auth/csrf', 'GET');
  await jsonRequest(client, ctx.base, '/api/auth/login', 'POST', {
    email: 'test.user@example.test',
    password: 'CorrectHorse9'
  });

  const invalid = await jsonRequest(client, ctx.base, '/api/users/me/profile', 'PATCH', { name: '' });
  assert.equal(invalid.status, 400);

  const updated = await jsonRequest(client, ctx.base, '/api/users/me/profile', 'PATCH', {
    name: 'Renamed User'
  });
  const body = await updated.json();
  assert.equal(updated.status, 200);
  assert.equal(body.data.user.name, 'Renamed User');
  assert.equal(body.data.user.password_hash, undefined);
});

test('session fixation is prevented by rotating the session id on login', async (t) => {
  const ctx = await setup({ users: [makeUser({ password_hash: 'hashed:CorrectHorse9' })] });
  t.after(ctx.close);
  const client = cookieJar();

  await jsonRequest(client, ctx.base, '/api/auth/csrf', 'GET');
  const before = client.get('cybershield.sid');
  await jsonRequest(client, ctx.base, '/api/auth/login', 'POST', {
    email: 'test.user@example.test',
    password: 'CorrectHorse9'
  });
  assert.notEqual(client.get('cybershield.sid'), before);
});

