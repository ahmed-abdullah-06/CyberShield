import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { createTestSession } from './auth-helpers.js';

async function listen(app) {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  return {
    base: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())))
  };
}

test('GET /api/health returns 200 when the database is connected', async (t) => {
  const { base, close } = await listen(createApp({ checkDatabase: async () => true, sessionMiddleware: createTestSession() }));
  t.after(close);

  const response = await fetch(`${base}/api/health`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.data.status, 'ok');
  assert.equal(body.data.database, 'connected');
});

test('GET /api/health returns 503 when the database check is false', async (t) => {
  const { base, close } = await listen(createApp({ checkDatabase: async () => false, sessionMiddleware: createTestSession() }));
  t.after(close);

  const response = await fetch(`${base}/api/health`);
  const body = await response.json();

  assert.equal(response.status, 503);
  assert.equal(body.success, false);
  assert.equal(body.code, 'DATABASE_UNAVAILABLE');
});

test('GET /api/health degrades gracefully when the database check throws', async (t) => {
  const { base, close } = await listen(createApp({
    checkDatabase: async () => { throw new Error('connection refused'); },
    sessionMiddleware: createTestSession()
  }));
  t.after(close);

  const response = await fetch(`${base}/api/health`);
  const body = await response.json();

  assert.equal(response.status, 503);
  assert.equal(body.details.database, 'unavailable');
});

test('unknown API routes return the shared 404 JSON shape', async (t) => {
  const { base, close } = await listen(createApp({ checkDatabase: async () => true, sessionMiddleware: createTestSession() }));
  t.after(close);

  const response = await fetch(`${base}/api/nope`);
  const body = await response.json();

  assert.equal(response.status, 404);
  assert.equal(body.success, false);
  assert.equal(body.code, 'NOT_FOUND');
});

test('the frontend shell is served from the same origin', async (t) => {
  const { base, close } = await listen(createApp({ checkDatabase: async () => true, sessionMiddleware: createTestSession() }));
  t.after(close);

  const response = await fetch(`${base}/`);
  const html = await response.text();

  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/html/);
  assert.match(html, /CyberShield/);
});

test('login, register, profile, and learning pages are served', async (t) => {
  const { base, close } = await listen(createApp({ checkDatabase: async () => true, sessionMiddleware: createTestSession() }));
  t.after(close);

  for (const page of [
    'login.html',
    'register.html',
    'profile.html',
    'learning.html',
    'lesson.html',
    'admin/learning.html',
    'dashboard.html',
    'admin/dashboard.html'
  ]) {
    const response = await fetch(`${base}/${page}`);
    assert.equal(response.status, 200, page);
    assert.match(response.headers.get('content-type'), /text\/html/, page);
  }
});
