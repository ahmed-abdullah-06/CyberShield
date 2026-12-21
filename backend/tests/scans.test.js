import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { createAuthService } from '../src/services/auth.service.js';
import { createScanService } from '../src/services/scan-service.js';
import { createTestSession, cookieJar, jsonRequest } from './auth-helpers.js';

function makeUser(id, email) {
  return {
    user_id: id,
    name: `User ${id}`,
    email,
    password_hash: 'hashed:CorrectHorse9',
    is_active: true,
    role_name: 'user',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z'
  };
}

function makeUserRepository(users) {
  return {
    users,
    async findByEmailWithHash(email) {
      return users.find((user) => user.email === String(email).toLowerCase()) || null;
    },
    async findById(id) {
      return users.find((user) => user.user_id === id) || null;
    }
  };
}

function makeScanRepository() {
  let nextId = 1;
  const scans = [];
  const indicators = new Map();

  return {
    scans,
    async createScan(data) {
      const scanId = `scan-${nextId++}`;
      scans.push({
        scan_id: scanId,
        user_id: data.userId,
        submitted_url: data.submittedUrl,
        normalized_url: data.normalizedUrl,
        risk_score: data.riskScore,
        classification: data.classification,
        analysis_status: 'completed',
        scheme: data.scheme,
        hostname: data.hostname,
        url_length: data.urlLength,
        analysis_version: data.analysisVersion,
        created_at: new Date(Date.now() + nextId).toISOString()
      });
      indicators.set(scanId, data.indicators);
      return { scanId, analysisStatus: 'completed', createdAt: scans.at(-1).created_at };
    },
    async listForUser(userId, { limit, offset }) {
      const owned = scans.filter((scan) => scan.user_id === userId).reverse();
      return {
        scans: owned.slice(offset, offset + limit).map((scan) => ({
          scanId: scan.scan_id,
          submittedUrl: scan.submitted_url,
          riskScore: scan.risk_score,
          classification: scan.classification,
          hostname: scan.hostname,
          urlLength: scan.url_length,
          analysisStatus: scan.analysis_status,
          createdAt: scan.created_at
        })),
        total: owned.length
      };
    },
    async findByIdForUser(scanId, userId) {
      return scans.find((scan) => scan.scan_id === scanId && scan.user_id === userId) || null;
    },
    async listIndicators(scanId) {
      return indicators.get(scanId) || [];
    }
  };
}

function makeThreatCheckRepository(scanRepository) {
  const checks = new Map();
  return {
    async insertForScan(data) {
      const scan = scanRepository.scans.find((item) => item.scan_id === data.scanId && item.user_id === data.userId);
      if (!scan) {
        return null;
      }
      const row = {
        check_id: `check-${data.scanId}`,
        provider: data.provider,
        result: data.status,
        summary: data.summary,
        duration_ms: data.durationMs,
        checked_at: new Date().toISOString(),
        scan_id: data.scanId,
        user_id: data.userId
      };
      checks.set(data.scanId, row);
      return row;
    },
    async listForScanForUser(scanId, userId) {
      const row = checks.get(scanId);
      return row && row.user_id === userId ? [row] : [];
    }
  };
}

async function setup() {
  const users = [makeUser('user-a', 'a@example.test'), makeUser('user-b', 'b@example.test')];
  const userRepository = makeUserRepository(users);
  const scanRepository = makeScanRepository();
  const threatCheckRepository = makeThreatCheckRepository(scanRepository);
  const authService = createAuthService({
    userRepository,
    hashPassword: async (value) => `hashed:${value}`,
    comparePassword: async (plain, stored) => stored === `hashed:${plain}`
  });
  const scanService = createScanService({ scanRepository, threatCheckRepository });
  const app = createApp({
    checkDatabase: async () => true,
    userRepository,
    authService,
    scanService,
    sessionMiddleware: createTestSession(),
    findUserById: userRepository.findById
  });
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));

  return {
    base: `http://127.0.0.1:${server.address().port}`,
    scanRepository,
    threatCheckRepository,
    close: () => new Promise((resolve) => server.close(resolve))
  };
}

async function login(client, base, email) {
  await jsonRequest(client, base, '/api/auth/csrf', 'GET');
  return jsonRequest(client, base, '/api/auth/login', 'POST', {
    email,
    password: 'CorrectHorse9'
  });
}

test('scan endpoints reject unauthenticated users', async (t) => {
  const ctx = await setup();
  t.after(ctx.close);
  const client = cookieJar();

  const list = await jsonRequest(client, ctx.base, '/api/scans', 'GET');
  const create = await jsonRequest(client, ctx.base, '/api/scans', 'POST', { url: 'https://example.test/' });

  assert.equal(list.status, 401);
  assert.equal(create.status, 401);
  assert.equal(ctx.scanRepository.scans.length, 0);
});

test('POST /api/scans analyses and saves a local report with a redacted URL', async (t) => {
  const ctx = await setup();
  t.after(ctx.close);
  const client = cookieJar();
  assert.equal((await login(client, ctx.base, 'a@example.test')).status, 200);

  const response = await jsonRequest(client, ctx.base, '/api/scans', 'POST', {
    url: 'https://user:secret@example.test/login?token=abc123#frag'
  });
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.success, true);
  assert.ok(body.data.report.scanId);
  assert.ok(!body.data.report.submittedUrl.includes('secret'));
  assert.ok(!body.data.report.submittedUrl.includes('abc123'));
  assert.ok(!body.data.report.submittedUrl.includes('frag'));
  assert.match(body.data.report.notice, /not a probability or guarantee/);
  assert.equal(body.data.report.externalIntel.status, 'unknown');
  assert.equal(body.data.report.externalIntel.state, 'not_configured');
  assert.equal(ctx.scanRepository.scans.length, 1);
  assert.equal(ctx.scanRepository.scans[0].user_id, 'user-a');
});

test('invalid, unsupported, and overlong URLs are rejected without saving a scan', async (t) => {
  const ctx = await setup();
  t.after(ctx.close);
  const client = cookieJar();
  await login(client, ctx.base, 'a@example.test');

  const malformed = await jsonRequest(client, ctx.base, '/api/scans', 'POST', { url: 'not a url' });
  const unsupported = await jsonRequest(client, ctx.base, '/api/scans', 'POST', { url: 'file:///etc/passwd' });
  const overlong = await jsonRequest(client, ctx.base, '/api/scans', 'POST', {
    url: `https://example.test/${'a'.repeat(3000)}`
  });

  assert.equal(malformed.status, 400);
  assert.equal(unsupported.status, 400);
  assert.equal(overlong.status, 400);
  assert.equal((await unsupported.json()).code, 'UNSUPPORTED_SCHEME');
  assert.equal(ctx.scanRepository.scans.length, 0);
});

test('GET /api/scans is paginated and only lists the caller scans', async (t) => {
  const ctx = await setup();
  t.after(ctx.close);
  const clientA = cookieJar();
  const clientB = cookieJar();
  await login(clientA, ctx.base, 'a@example.test');
  await login(clientB, ctx.base, 'b@example.test');

  await jsonRequest(clientA, ctx.base, '/api/scans', 'POST', { url: 'https://first.example.test/' });
  await jsonRequest(clientA, ctx.base, '/api/scans', 'POST', { url: 'https://second.example.test/' });
  await jsonRequest(clientB, ctx.base, '/api/scans', 'POST', { url: 'https://other.example.test/' });

  const page = await jsonRequest(clientA, ctx.base, '/api/scans?limit=1&offset=1', 'GET');
  const body = await page.json();

  assert.equal(page.status, 200);
  assert.equal(body.data.total, 2);
  assert.equal(body.data.scans.length, 1);
  assert.equal(body.data.pagination.limit, 1);
  assert.equal(body.data.pagination.offset, 1);
  assert.ok(body.data.scans.every((scan) => scan.submittedUrl.includes('example.test')));
});

test('scan reports are retrievable by owner and hidden from other users', async (t) => {
  const ctx = await setup();
  t.after(ctx.close);
  const owner = cookieJar();
  const attacker = cookieJar();
  await login(owner, ctx.base, 'a@example.test');
  await login(attacker, ctx.base, 'b@example.test');

  const created = await jsonRequest(owner, ctx.base, '/api/scans', 'POST', {
    url: 'http://bit.ly/login?verify=1'
  });
  const { report } = (await created.json()).data;
  const scanId = report.scanId;

  const own = await jsonRequest(owner, ctx.base, `/api/scans/${scanId}`, 'GET');
  const stolen = await jsonRequest(attacker, ctx.base, `/api/scans/${scanId}`, 'GET');

  assert.equal(own.status, 200);
  const ownBody = await own.json();
  assert.equal(ownBody.data.report.scanId, scanId);
  assert.ok(ownBody.data.report.indicators.length >= 1);
  assert.equal(stolen.status, 404);
  assert.equal((await stolen.json()).code, 'SCAN_NOT_FOUND');
});

test('missing scan ids return the shared 404 response', async (t) => {
  const ctx = await setup();
  t.after(ctx.close);
  const client = cookieJar();
  await login(client, ctx.base, 'a@example.test');

  const response = await jsonRequest(client, ctx.base, '/api/scans/scan-does-not-exist', 'GET');
  assert.equal(response.status, 404);
  assert.equal((await response.json()).code, 'SCAN_NOT_FOUND');
});
