import test from 'node:test';
import assert from 'node:assert/strict';
import { createAchievementRepository } from '../src/repositories/achievement.repository.js';
import { createAchievementService } from '../src/services/achievement.service.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';

test('achievement awards use one-time database uniqueness and milestone criteria', async () => {
  const calls = [];
  let awardCreated = false;
  const repository = createAchievementRepository({
    pool: {
      async query(sql, params) {
        calls.push({ sql, params });
        if (awardCreated) return { rows: [] };
        awardCreated = true;
        return { rows: [{ achievement_id: 'achievement-id' }] };
      }
    }
  });
  const service = createAchievementService({ achievementRepository: repository });

  assert.deepEqual(await service.awardEligible({ userId: USER_ID }), ['achievement-id']);
  assert.deepEqual(await service.awardEligible({ userId: USER_ID }), []);
  assert.equal(calls.length, 2);
  for (const call of calls) {
    assert.deepEqual(call.params, [USER_ID]);
    assert.match(call.sql, /ON CONFLICT \(user_id, achievement_id\) DO NOTHING/);
    assert.match(call.sql, /COUNT\(DISTINCT lp\.lesson_id\) >= 5/);
    assert.match(call.sql, /qa\.score > 80/);
    assert.match(call.sql, /lower\(c\.category_name\) = 'phishing'/);
    assert.match(call.sql, /EXISTS \([\s\S]*FROM url_scans s WHERE s\.user_id = \$1/);
  }
});
