import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiClient, deleteUser, runLiveE2E, uniqueEmail } from './e2e-support.js';

test('registration, login, scan, history, and saved report work end to end', {
  skip: !runLiveE2E
}, async () => {
  const email = uniqueEmail();
  const registrationClient = new ApiClient();

  try {
    const anonymous = await fetch(`${registrationClient.baseUrl}/api/scans`);
    assert.equal(anonymous.status, 401);

    const { user } = await registrationClient.register({ name: 'E2E Learner', email });
    assert.equal(user.email, email);
    await registrationClient.request('/auth/logout', { method: 'POST', body: {} });

    const client = new ApiClient(registrationClient.baseUrl);
    const { user: loggedInUser } = await client.login(email);
    assert.equal(loggedInUser.email, email);

    const { report: created } = await client.request('/scans', {
      method: 'POST',
      body: { url: 'https://user:private-password@example.test/private/path?token=private-value#private-fragment' }
    });
    assert.ok(created.scanId);
    assert.equal(created.externalIntel.state, 'not_configured');
    assert.equal(created.externalIntel.status, 'unknown');
    assert.doesNotMatch(created.submittedUrl, /private-password|private-value|private-fragment/);

    const { report: saved } = await client.request(`/scans/${encodeURIComponent(created.scanId)}`);
    assert.equal(saved.scanId, created.scanId);
    assert.equal(saved.submittedUrl, created.submittedUrl);
    assert.equal(saved.externalIntel.status, 'unknown');

    const history = await client.request('/scans?limit=20&offset=0');
    assert.ok(history.scans.some((scan) => scan.scanId === created.scanId));
    assert.ok(history.total >= 1);

    const { summary } = await client.request('/dashboard/summary');
    assert.ok(summary.metrics.totalScans >= 1);
  } finally {
    await deleteUser(email);
  }
});
