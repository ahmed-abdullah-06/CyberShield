import test from 'node:test';
import assert from 'node:assert/strict';
import { createScanService } from '../src/services/scan-service.js';

function setup({ adapterResult, adapterError } = {}) {
  const events = [];
  const checks = new Map();
  const scan = {
    scan_id: 'scan-phase4',
    user_id: 'user-1',
    submitted_url: 'https://example.test/path',
    normalized_url: 'https://example.test/path',
    risk_score: 0,
    classification: 'low',
    analysis_status: 'completed',
    scheme: 'https',
    hostname: 'example.test',
    url_length: 25,
    analysis_version: 'local-heuristic-1.0',
    created_at: '2026-01-01T00:00:00Z'
  };
  const scanRepository = {
    async createScan() {
      events.push('local-scan-saved');
      return { scanId: scan.scan_id, analysisStatus: 'completed', createdAt: scan.created_at };
    },
    async findByIdForUser(scanId, userId) {
      return scanId === scan.scan_id && userId === scan.user_id ? scan : null;
    },
    async listIndicators() {
      return [];
    }
  };
  const threatIntelAdapter = {
    async check(lookupUrl) {
      events.push(`provider-check:${lookupUrl}`);
      if (adapterError) {
        throw adapterError;
      }
      return adapterResult || {
        provider: 'google_safe_browsing',
        status: 'no_match',
        state: 'configured',
        summary: 'No match.',
        durationMs: 12
      };
    }
  };
  const threatCheckRepository = {
    async insertForScan(data) {
      events.push('threat-check-saved');
      const row = {
        provider: data.provider,
        result: data.status,
        summary: data.summary,
        duration_ms: data.durationMs,
        checked_at: '2026-01-01T00:00:01Z'
      };
      checks.set(data.scanId, row);
      return row;
    },
    async listForScanForUser(scanId, userId) {
      events.push('threat-check-read');
      return userId === scan.user_id && checks.has(scanId) ? [checks.get(scanId)] : [];
    }
  };

  return {
    events,
    checks,
    service: createScanService({ scanRepository, threatIntelAdapter, threatCheckRepository })
  };
}

test('saves local scan before external check and hydrates saved reports without rechecking provider', async () => {
  const ctx = setup({
    adapterResult: {
      provider: 'google_safe_browsing',
      status: 'malicious',
      state: 'configured',
      summary: 'A threat match was reported.',
      durationMs: 14
    }
  });

  const created = await ctx.service.analyzeAndSave({
    userId: 'user-1',
    url: 'https://person:secret@example.test/path?token=hidden#frag'
  });
  assert.deepEqual(ctx.events.slice(0, 3), [
    'local-scan-saved',
    'provider-check:https://example.test/path',
    'threat-check-saved'
  ]);
  assert.equal(created.externalIntel.status, 'malicious');
  assert.equal(created.externalIntel.attribution, 'Advisory provided by Google');
  assert.equal(ctx.checks.get('scan-phase4').result, 'malicious');

  const report = await ctx.service.getReport({ userId: 'user-1', scanId: 'scan-phase4' });
  assert.equal(report.externalIntel.status, 'malicious');
  assert.equal(ctx.events.filter((event) => event.startsWith('provider-check:')).length, 1);
  assert.ok(ctx.events.includes('threat-check-read'));
});

test('provider failure preserves the saved local scan and persists an error result', async () => {
  const ctx = setup({ adapterError: new Error('sensitive provider transport detail') });
  const report = await ctx.service.analyzeAndSave({
    userId: 'user-1',
    url: 'https://example.test/path?token=hidden'
  });

  assert.equal(report.scanId, 'scan-phase4');
  assert.equal(report.externalIntel.status, 'error');
  assert.equal(ctx.checks.get('scan-phase4').result, 'error');
  assert.ok(ctx.events.includes('local-scan-saved'));
  assert.ok(ctx.events.includes('threat-check-saved'));
});
