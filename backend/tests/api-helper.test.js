import test from 'node:test';
import assert from 'node:assert/strict';
import { apiRequest } from '../../frontend/assets/js/api.js';

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' }
  });
}

function mockBrowser(t, { cookie = '', documentObject, fetchImpl }) {
  const documentDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const fetchDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'fetch');

  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: documentObject || { cookie }
  });
  Object.defineProperty(globalThis, 'fetch', {
    configurable: true,
    writable: true,
    value: fetchImpl
  });

  t.after(() => {
    if (documentDescriptor) {
      Object.defineProperty(globalThis, 'document', documentDescriptor);
    } else {
      delete globalThis.document;
    }
    if (fetchDescriptor) {
      Object.defineProperty(globalThis, 'fetch', fetchDescriptor);
    } else {
      delete globalThis.fetch;
    }
  });
}

test('apiRequest uses the CSRF cookie without an extra bootstrap request', async (t) => {
  const calls = [];
  mockBrowser(t, {
    cookie: 'XSRF-TOKEN=cookie-token',
    async fetchImpl(url, options) {
      calls.push({ url, options });
      return jsonResponse({ success: true, data: { ok: true } });
    }
  });

  const data = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'user@example.test' }
  });

  assert.deepEqual(data, { ok: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].options.headers['X-CSRF-Token'], 'cookie-token');
});

test('apiRequest bootstraps a missing cookie and uses the JSON CSRF token', async (t) => {
  const calls = [];
  mockBrowser(t, {
    async fetchImpl(url, options) {
      calls.push({ url, options });
      if (url === '/api/auth/csrf') {
        return jsonResponse({ success: true, data: { csrfToken: 'body-token' } });
      }
      return jsonResponse({ success: true, data: { ok: true } });
    }
  });

  const data = await apiRequest('/auth/register', {
    method: 'POST',
    body: { name: 'New User' }
  });

  assert.deepEqual(data, { ok: true });
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, '/api/auth/csrf');
  assert.equal(calls[0].options.credentials, 'same-origin');
  assert.equal(calls[1].options.headers['X-CSRF-Token'], 'body-token');
});

test('apiRequest uses the cookie set during CSRF bootstrap when JSON has no token', async (t) => {
  const calls = [];
  const document = { cookie: '' };
  mockBrowser(t, {
    documentObject: document,
    async fetchImpl(url, options) {
      calls.push({ url, options });
      if (url === '/api/auth/csrf') {
        document.cookie = 'XSRF-TOKEN=bootstrap-cookie';
        return jsonResponse({ success: true, data: {} });
      }
      return jsonResponse({ success: true, data: { ok: true } });
    }
  });

  await apiRequest('/auth/logout', { method: 'POST', body: {} });

  assert.equal(calls[1].options.headers['X-CSRF-Token'], 'bootstrap-cookie');
});
