import test from 'node:test';
import assert from 'node:assert/strict';
import { createScanRepository } from '../src/repositories/scan.repository.js';

const DATA = {
  userId: 'user-1',
  submittedUrl: 'https://example.test/path?token=%5Bredacted%5D',
  normalizedUrl: 'https://example.test/path?token=%5Bredacted%5D',
  riskScore: 15,
  classification: 'low',
  scheme: 'https',
  hostname: 'example.test',
  urlLength: 42,
  analysisVersion: 'local-heuristic-1.0',
  indicators: [
    {
      code: 'LONG_URL',
      title: 'Unusually long URL',
      description: 'Long URLs can hide parts of the destination.',
      severity: 'low',
      points: 5,
      evidence: null
    }
  ]
};

function fakeClient({ failIndicator = false } = {}) {
  const calls = [];
  return {
    calls,
    async query(sql, params) {
      calls.push({ sql, params });
      if (failIndicator && sql.includes('INSERT INTO scan_indicators')) {
        throw new Error('simulated indicator failure');
      }
      if (sql.includes('INSERT INTO url_scans')) {
        return {
          rows: [{
            scan_id: 'scan-1',
            analysis_status: 'completed',
            created_at: '2026-01-01T00:00:00Z'
          }]
        };
      }
      return { rows: [] };
    },
    release() {
      calls.push({ release: true });
    }
  };
}

test('createScan writes the scan and indicators in one transaction', async () => {
  const client = fakeClient();
  const repository = createScanRepository({ pool: { connect: async () => client } });

  const result = await repository.createScan(DATA);

  assert.equal(result.scanId, 'scan-1');
  const sql = client.calls.map((call) => call.sql || '');
  assert.ok(sql[0].includes('BEGIN'));
  assert.ok(sql.some((text) => text.includes('INSERT INTO url_scans')));
  assert.ok(sql.some((text) => text.includes('INSERT INTO scan_indicators')));
  assert.ok(sql.includes('COMMIT'));
  assert.ok(!sql.includes('ROLLBACK'));
  assert.ok(client.calls.some((call) => call.release));

  const scanParams = client.calls.find((call) => call.sql?.includes('INSERT INTO url_scans')).params;
  assert.equal(scanParams[0], DATA.userId);
  assert.equal(scanParams[1], DATA.submittedUrl);
});

test('createScan rolls back if an indicator insert fails', async () => {
  const client = fakeClient({ failIndicator: true });
  const repository = createScanRepository({ pool: { connect: async () => client } });

  await assert.rejects(() => repository.createScan(DATA), /simulated indicator failure/);

  const sql = client.calls.map((call) => call.sql || '');
  assert.ok(sql.includes('ROLLBACK'));
  assert.ok(!sql.includes('COMMIT'));
});

test('read queries always include the authenticated user id', async () => {
  const calls = [];
  const pool = {
    async query(sql, params) {
      calls.push({ sql, params });
      if (sql.includes('COUNT(*) OVER()')) {
        return { rows: [{ scan_id: 'scan-1', total_count: '1' }] };
      }
      return { rows: [] };
    }
  };
  const repository = createScanRepository({ pool });

  await repository.listForUser('user-1', { limit: 10, offset: 20 });
  await repository.findByIdForUser('scan-1', 'user-1');
  await repository.listIndicators('scan-1');

  assert.deepEqual(calls[0].params, ['user-1', 10, 20]);
  assert.deepEqual(calls[1].params, ['scan-1', 'user-1']);
  assert.deepEqual(calls[2].params, ['scan-1']);
});
