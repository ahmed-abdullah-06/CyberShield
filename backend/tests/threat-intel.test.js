import test from 'node:test';
import assert from 'node:assert/strict';
import { parseUrlString } from '../src/services/url-parser.js';
import { buildPrivacySafeLookupUrl } from '../src/services/threat-intel/privacy.js';
import { normalizeThreatOutcome } from '../src/services/threat-intel/normalize.js';
import { createGoogleSafeBrowsingAdapter } from '../src/services/threat-intel/google-safe-browsing.adapter.js';
import { createThreatIntelAdapter } from '../src/services/threat-intel/index.js';

const LOOKUP_URL = 'https://example.test/private/path';
const CONFIG = {
  provider: 'google_safe_browsing',
  apiKey: 'test-key-not-for-network',
  baseUrl: 'https://safebrowsing.googleapis.com/v5',
  timeoutMs: 1000
};

function response(status, payload, jsonError = false) {
  return {
    status,
    ok: status >= 200 && status < 300,
    async json() {
      if (jsonError) {
        throw new SyntaxError('invalid JSON');
      }
      return payload;
    }
  };
}

test('privacy lookup uses origin and pathname only', () => {
  const parsed = parseUrlString('https://user:secret@example.test/private/path?token=private#fragment');
  assert.equal(buildPrivacySafeLookupUrl(parsed), LOOKUP_URL);
});

test('normalization allows only malicious, no_match, unknown, and error', () => {
  assert.deepEqual(normalizeThreatOutcome({ status: 'malicious' }).status, 'malicious');
  assert.equal(normalizeThreatOutcome({ status: 'no_match' }).status, 'no_match');
  assert.equal(normalizeThreatOutcome({ status: 'unknown' }).status, 'unknown');
  assert.equal(normalizeThreatOutcome({ status: 'error' }).status, 'error');
  assert.equal(normalizeThreatOutcome({ status: 'safe' }).status, 'unknown');
});

test('Google adapter maps empty and non-empty threat lists and keeps the key in a header', async () => {
  const calls = [];
  const responses = [
    response(200, { threats: [] }),
    response(200, { threats: [{ url: LOOKUP_URL, threatTypes: ['MALWARE'] }] })
  ];
  const adapter = createGoogleSafeBrowsingAdapter({
    ...CONFIG,
    fetchImpl: async (url, options) => {
      calls.push({ url: new URL(url), options });
      return responses.shift();
    }
  });

  assert.equal((await adapter.check(LOOKUP_URL)).status, 'no_match');
  assert.equal((await adapter.check(LOOKUP_URL)).status, 'malicious');
  assert.equal(calls[0].url.pathname, '/v5/urls:search');
  assert.equal(calls[0].url.searchParams.get('urls'), LOOKUP_URL);
  assert.equal(calls[0].options.method, 'GET');
  assert.equal(calls[0].options.headers['x-goog-api-key'], CONFIG.apiKey);
  assert.equal(calls[0].url.searchParams.has('key'), false);
  assert.ok(calls[0].options.signal instanceof AbortSignal);
});

test('Google adapter maps quota, server, malformed JSON, and invalid payload responses to error', async () => {
  const responses = [
    response(429, {}),
    response(503, {}),
    response(200, null, true),
    response(200, { unexpected: [] })
  ];
  const adapter = createGoogleSafeBrowsingAdapter({
    ...CONFIG,
    fetchImpl: async () => responses.shift()
  });

  for (let index = 0; index < 4; index += 1) {
    assert.equal((await adapter.check(LOOKUP_URL)).status, 'error');
  }
});

test('Google adapter returns an error on timeout without exposing provider exception text', async () => {
  const adapter = createGoogleSafeBrowsingAdapter({
    ...CONFIG,
    timeoutMs: 10,
    fetchImpl: async (_url, { signal }) => new Promise((_resolve, reject) => {
      assert.ok(signal instanceof AbortSignal);
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    })
  });

  const result = await adapter.check(LOOKUP_URL);
  assert.equal(result.status, 'error');
  assert.match(result.summary, /timed out/);
  assert.doesNotMatch(result.summary, /secret URL/);
});

test('unconfigured factory is an explicit no-op and never calls fetch', async () => {
  let fetchCalls = 0;
  const adapter = createThreatIntelAdapter({
    config: { ...CONFIG, apiKey: '' },
    fetchImpl: async () => {
      fetchCalls += 1;
      throw new Error('must not fetch');
    }
  });

  const result = await adapter.check(LOOKUP_URL);
  assert.equal(result.status, 'unknown');
  assert.equal(result.state, 'not_configured');
  assert.equal(result.provider, 'none');
  assert.equal(fetchCalls, 0);
});
