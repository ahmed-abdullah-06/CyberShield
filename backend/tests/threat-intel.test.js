import test from 'node:test';
import assert from 'node:assert/strict';
import { parseUrlString } from '../src/services/url-parser.js';
import { buildPrivacySafeLookupUrl } from '../src/services/threat-intel/privacy.js';
import {
  normalizeGoogleSafeBrowsingPayload,
  normalizeThreatOutcome
} from '../src/services/threat-intel/normalize.js';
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

test('Google payload normalization accepts empty objects and extracts non-empty threat types', () => {
  assert.deepEqual(normalizeGoogleSafeBrowsingPayload({}), {
    status: 'no_match',
    summary: 'No threats matched in Google Safe Browsing.'
  });
  assert.deepEqual(normalizeGoogleSafeBrowsingPayload({ threats: [] }), {
    status: 'no_match',
    summary: 'No threats matched in Google Safe Browsing.'
  });
  assert.deepEqual(normalizeGoogleSafeBrowsingPayload({
    threats: [{ threatTypes: ['SOCIAL_ENGINEERING'] }]
  }), {
    status: 'malicious',
    summary: 'Google Safe Browsing reports a known threat match (SOCIAL_ENGINEERING).'
  });
});

test('Google adapter maps empty and non-empty threat lists and keeps the trimmed key in a header', async () => {
  const calls = [];
  const responses = [
    response(200, {}),
    response(200, { threats: [] }),
    response(200, { threats: [{ url: LOOKUP_URL, threatTypes: ['SOCIAL_ENGINEERING'] }] })
  ];
  const adapter = createGoogleSafeBrowsingAdapter({
    ...CONFIG,
    apiKey: `  ${CONFIG.apiKey}  `,
    fetchImpl: async (url, options) => {
      calls.push({ url: new URL(url), options });
      return responses.shift();
    }
  });

  const emptyObject = await adapter.check(LOOKUP_URL);
  const emptyArray = await adapter.check(LOOKUP_URL);
  const threatMatch = await adapter.check(LOOKUP_URL);
  assert.equal(emptyObject.status, 'no_match');
  assert.equal(emptyObject.summary, 'No threats matched in Google Safe Browsing.');
  assert.equal(emptyArray.status, 'no_match');
  assert.equal(threatMatch.status, 'malicious');
  assert.match(threatMatch.summary, /SOCIAL_ENGINEERING/);
  assert.equal(calls[0].url.pathname, '/v5/urls:search');
  assert.equal(calls[0].url.searchParams.get('alt'), 'json');
  assert.equal(calls[0].url.searchParams.get('urls'), LOOKUP_URL);
  assert.equal(calls[0].options.method, 'GET');
  assert.equal(calls[0].options.headers['x-goog-api-key'], CONFIG.apiKey);
  assert.equal(calls[0].url.searchParams.has('key'), false);
  assert.ok(calls[0].options.signal instanceof AbortSignal);
});

test('Google adapter includes safe HTTP statuses for non-200 and malformed responses', async () => {
  const responses = [
    response(400, { error: { message: 'Bad request detail' } }),
    response(403, { error: { message: 'Forbidden detail' } }),
    response(429, {}),
    response(503, {}),
    response(200, null, true),
    response(200, { threats: null })
  ];
  const adapter = createGoogleSafeBrowsingAdapter({
    ...CONFIG,
    fetchImpl: async () => responses.shift()
  });

  const results = [];
  const resultCount = responses.length;
  for (let index = 0; index < resultCount; index += 1) {
    results.push(await adapter.check(LOOKUP_URL));
  }
  assert.ok(results.every((result) => result.status === 'error'));
  for (const [result, status] of results.slice(0, 4).map((value, index) => [value, [400, 403, 429, 503][index]])) {
    assert.match(result.summary, new RegExp(`HTTP ${status}`));
    assert.doesNotMatch(result.summary, /test-key-not-for-network/);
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
