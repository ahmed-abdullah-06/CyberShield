import test from 'node:test';
import assert from 'node:assert/strict';
import { createThreatCheckRepository } from '../src/repositories/threat-check.repository.js';

const CHECK = {
  scanId: 'scan-1',
  userId: 'user-1',
  provider: 'google_safe_browsing',
  status: 'malicious',
  summary: 'A provider threat match was reported.',
  lookupUrlRedacted: 'https://example.test/path',
  durationMs: 32,
  sourceReference: null,
  errorMessage: null
};

test('insert is parameterized and selects only a scan owned by the user', async () => {
  const calls = [];
  const pool = {
    async query(sql, params) {
      calls.push({ sql, params });
      return {
        rows: [{
          check_id: 'check-1',
          provider: CHECK.provider,
          result: CHECK.status,
          summary: CHECK.summary,
          duration_ms: CHECK.durationMs,
          checked_at: '2026-01-01T00:00:00Z'
        }]
      };
    }
  };
  const repository = createThreatCheckRepository({ pool });

  const inserted = await repository.insertForScan(CHECK);
  assert.equal(inserted.check_id, 'check-1');
  assert.match(calls[0].sql, /FROM url_scans s\s+WHERE s\.scan_id = \$1 AND s\.user_id = \$2/);
  assert.match(calls[0].sql, /INSERT INTO threat_checks/);
  assert.deepEqual(calls[0].params, [
    CHECK.scanId, CHECK.userId, CHECK.provider, CHECK.status, CHECK.summary,
    CHECK.lookupUrlRedacted, CHECK.durationMs, null, null
  ]);
});

test('insert rejects a scan that is not owned by the user', async () => {
  const repository = createThreatCheckRepository({
    pool: { query: async () => ({ rows: [] }) }
  });
  await assert.rejects(() => repository.insertForScan(CHECK), { code: 'THREAT_CHECK_NOT_SAVED' });
});

test('list joins scan ownership and uses bound scan and user ids', async () => {
  const calls = [];
  const pool = {
    async query(sql, params) {
      calls.push({ sql, params });
      return { rows: [{ provider: CHECK.provider, result: CHECK.status }] };
    }
  };
  const repository = createThreatCheckRepository({ pool });

  const rows = await repository.listForScanForUser(CHECK.scanId, CHECK.userId);
  assert.equal(rows[0].result, 'malicious');
  assert.match(calls[0].sql, /JOIN url_scans s ON s\.scan_id = tc\.scan_id/);
  assert.match(calls[0].sql, /s\.user_id = \$2/);
  assert.deepEqual(calls[0].params, [CHECK.scanId, CHECK.userId]);
});
