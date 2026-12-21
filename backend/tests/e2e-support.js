import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before } from 'node:test';
import bcrypt from 'bcrypt';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { checkDatabase, closePool, getPool } from '../src/config/database.js';
import { createSessionMiddleware } from '../src/config/session.js';

export const runLiveE2E = process.env.RUN_LIVE_E2E === 'true';
export const pool = getPool();
export const E2E_PASSWORD = 'CyberShield-E2E-Password-24!';

let server;

before(async () => {
  if (!runLiveE2E) return;
  assert.equal(env.isProduction, false, 'Live E2E tests must not use a production database');
  assert.ok(env.databaseUrl, 'DATABASE_URL is required for live E2E tests');
  assert.equal(await checkDatabase(), true, 'PostgreSQL must be reachable');

  const app = createApp({
    checkDatabase,
    sessionMiddleware: createSessionMiddleware(),
    threatIntelAdapter: {
      async check() {
        return {
          provider: 'none',
          status: 'unknown',
          state: 'not_configured',
          summary: 'External reputation check is not configured.'
        };
      }
    }
  });
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
  await closePool();
});

export function getBaseUrl() {
  assert.ok(server, 'Live E2E server was not started');
  return `http://127.0.0.1:${server.address().port}`;
}

export class ApiClient {
  constructor(baseUrl = getBaseUrl()) {
    this.baseUrl = baseUrl;
    this.cookies = new Map();
    this.csrfToken = '';
  }

  async request(path, { method = 'GET', body } = {}) {
    const upperMethod = method.toUpperCase();
    if (!['GET', 'HEAD'].includes(upperMethod) && !this.csrfToken) {
      await this.request('/auth/csrf');
    }

    const headers = {};
    if (this.cookies.size) {
      headers.cookie = [...this.cookies.values()].join('; ');
    }
    if (!['GET', 'HEAD'].includes(upperMethod)) {
      headers['x-csrf-token'] = this.csrfToken;
    }
    if (body !== undefined) {
      headers['content-type'] = 'application/json';
    }

    const response = await fetch(`${this.baseUrl}/api${path}`, {
      method: upperMethod,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    });

    for (const cookie of response.headers.getSetCookie()) {
      const pair = cookie.split(';', 1)[0];
      const separator = pair.indexOf('=');
      if (separator < 0) continue;
      const name = pair.slice(0, separator);
      if (!pair.slice(separator + 1) || /;\s*max-age=0/i.test(cookie)) {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, pair);
      }
    }

    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new Error(`API returned invalid JSON (${response.status})`);
    }

    if (!response.ok || payload.success === false) {
      const error = new Error(payload.message || `API request failed (${response.status})`);
      error.status = response.status;
      error.code = payload.code;
      throw error;
    }

    const data = payload.data;
    if (path === '/auth/csrf') {
      this.csrfToken = data.csrfToken;
    }
    return data;
  }

  async register({ name, email }) {
    await this.request('/auth/csrf');
    return this.request('/auth/register', {
      method: 'POST',
      body: { name, email, password: E2E_PASSWORD }
    });
  }

  async login(email) {
    await this.request('/auth/csrf');
    return this.request('/auth/login', {
      method: 'POST',
      body: { email, password: E2E_PASSWORD }
    });
  }
}

export function uniqueEmail() {
  return `e2e-${randomUUID()}@cybershield.test`;
}

export async function createAdminAccount(email) {
  await pool.query(
    `INSERT INTO roles (role_name)
     VALUES ('visitor'), ('user'), ('admin')
     ON CONFLICT (role_name) DO NOTHING`
  );
  const passwordHash = await bcrypt.hash(E2E_PASSWORD, 4);
  const { rows } = await pool.query(
    `INSERT INTO users (name, email, password_hash, role_id)
     VALUES ('CyberShield E2E Admin', $1, $2,
       (SELECT role_id FROM roles WHERE role_name = 'admin'))
     RETURNING user_id`,
    [email, passwordHash]
  );
  return rows[0].user_id;
}

export async function deleteUser(email) {
  await pool.query('DELETE FROM users WHERE email = $1', [email]);
}
