// Reusable fake session middleware for unit/integration auth tests.
// It mimics express-session without touching PostgreSQL.

import crypto from 'node:crypto';

export function createTestSession() {
  return function testSession(req, res, next) {
    const cookies = Object.fromEntries(
      (req.headers.cookie || '').split(';').filter(Boolean).map((part) => {
        const index = part.indexOf('=');
        return [part.slice(0, index).trim(), decodeURIComponent(part.slice(index + 1))];
      })
    );
    const sid = cookies['cybershield.sid'];
    const store = globalThis.__testSessions || (globalThis.__testSessions = new Map());
    const session = (sid && store.get(sid)) || { cookie: {} };
    session.cookie = session.cookie || {};

    req.session = session;
    req.session.regenerate = (callback) => {
      const newSid = crypto.randomUUID();
      req.session.cookie = session.cookie;
      store.set(newSid, req.session);
      res.setHeader('Set-Cookie', `cybershield.sid=${newSid}; Path=/; HttpOnly; SameSite=Lax`);
      callback(null);
    };
    req.session.save = (callback) => callback(null);
    req.session.destroy = (callback) => {
      if (sid) store.delete(sid);
      req.session = null;
      callback(null);
    };

    if (!sid) {
      const newSid = crypto.randomUUID();
      store.set(newSid, session);
      res.setHeader('Set-Cookie', `cybershield.sid=${newSid}; Path=/; HttpOnly; SameSite=Lax`);
    }
    next();
  };
}

export function cookieJar() {
  const jar = new Map();

  return {
    async request(base, path, options = {}) {
      const headers = { ...(options.headers || {}) };
      if (jar.size) {
        headers.cookie = [...jar].map(([name, value]) => `${name}=${value}`).join('; ');
      }
      const response = await fetch(`${base}${path}`, { ...options, headers });
      const setCookies = response.headers.getSetCookie?.() || [];
      for (const header of setCookies) {
        const [pair] = header.split(';');
        const index = pair.indexOf('=');
        const name = pair.slice(0, index).trim();
        const value = pair.slice(index + 1).trim();
        if (!value) jar.delete(name);
        else jar.set(name, value);
      }
      return response;
    },
    get(name) {
      return jar.get(name);
    }
  };
}

export async function jsonRequest(client, base, path, method, body, extraHeaders = {}) {
  const csrf = client.get('XSRF-TOKEN');
  const headers = { 'content-type': 'application/json' };
  if (csrf && !['GET', 'HEAD'].includes(method)) {
    headers['x-csrf-token'] = csrf;
  }
  // Explicit test headers win, so a deliberately wrong token stays wrong.
  Object.assign(headers, extraHeaders);
  return client.request(base, path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
}
