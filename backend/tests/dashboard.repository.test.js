import test from 'node:test';
import assert from 'node:assert/strict';
import { createDashboardRepository } from '../src/repositories/dashboard.repository.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';

test('user dashboard repository scopes every personal query by the supplied user id', async () => {
  const calls = [];
  const repository = createDashboardRepository({
    pool: {
      async query(sql, params = []) {
        calls.push({ sql, params });
        return { rows: [] };
      }
    }
  });

  await repository.getUserMetrics(USER_ID);
  await repository.getUserLearningProgress(USER_ID);
  await repository.listRecentScansForUser(USER_ID);
  await repository.listRecentQuizAttemptsForUser(USER_ID);
  await repository.listAchievementsForUser(USER_ID);

  assert.equal(calls.length, 5);
  for (const call of calls) {
    assert.equal(call.params[0], USER_ID);
    assert.match(call.sql, /\$1/);
  }
});

test('admin aggregate queries never select private URL contents or hostnames', async () => {
  const calls = [];
  const repository = createDashboardRepository({
    pool: {
      async query(sql, params = []) {
        calls.push({ sql, params });
        return { rows: [] };
      }
    }
  });

  await repository.getAdminMetrics();
  const analytics = await repository.getAdminAnalytics();
  assert.equal(calls.length, 3);
  for (const call of calls) {
    assert.doesNotMatch(call.sql, /submitted_url|normalized_url|lookup_url_redacted|hostname/i);
    assert.doesNotMatch(call.sql, /SELECT\s+[^;]*(?:user_id|scan_id)\s*(?:,|FROM)/i);
  }
  assert.deepEqual(analytics, { mostCommonIndicators: [], providerOperationalStatus: [] });
});

test('personal recent scan projection contains no submitted URL', async () => {
  let query;
  const repository = createDashboardRepository({
    pool: {
      async query(sql, params) {
        query = { sql, params };
        return { rows: [] };
      }
    }
  });
  await repository.listRecentScansForUser(USER_ID);
  assert.match(query.sql, /hostname, risk_score, classification/);
  assert.doesNotMatch(query.sql, /submitted_url|normalized_url/);
  assert.deepEqual(query.params, [USER_ID, 5]);
});
