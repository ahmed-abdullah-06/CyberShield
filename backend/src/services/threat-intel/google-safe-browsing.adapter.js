import { performance } from 'node:perf_hooks';
import { normalizeThreatOutcome } from './normalize.js';

const PROVIDER = 'google_safe_browsing';

function elapsedMs(startedAt) {
  return Math.max(0, Math.round(performance.now() - startedAt));
}

function result(status, summary, durationMs) {
  return normalizeThreatOutcome({
    provider: PROVIDER,
    status,
    state: 'configured',
    summary,
    durationMs
  });
}

export function createGoogleSafeBrowsingAdapter({
  apiKey,
  baseUrl = 'https://safebrowsing.googleapis.com/v5',
  timeoutMs = 5000,
  fetchImpl = globalThis.fetch
}) {
  if (typeof fetchImpl !== 'function') {
    throw new Error('A fetch implementation is required for Google Safe Browsing');
  }

  return {
    async check(lookupUrl) {
      const startedAt = performance.now();
      const endpoint = new URL(`${baseUrl.replace(/\/$/, '')}/urls:search`);
      endpoint.searchParams.set('urls', lookupUrl);

      try {
        const response = await fetchImpl(endpoint, {
          method: 'GET',
          headers: {
            'x-goog-api-key': apiKey,
            accept: 'application/json'
          },
          signal: AbortSignal.timeout(timeoutMs)
        });

        if (response.status === 429) {
          return result('error', 'Google Safe Browsing quota limit reached; try again later.', elapsedMs(startedAt));
        }
        if (response.status >= 500) {
          return result('error', 'Google Safe Browsing is temporarily unavailable.', elapsedMs(startedAt));
        }
        if (!response.ok) {
          return result('error', 'Google Safe Browsing could not complete the reputation check.', elapsedMs(startedAt));
        }

        let payload;
        try {
          payload = await response.json();
        } catch {
          return result('error', 'Google Safe Browsing returned an unreadable response.', elapsedMs(startedAt));
        }

        if (!payload || !Array.isArray(payload.threats)) {
          return result('error', 'Google Safe Browsing returned an invalid response.', elapsedMs(startedAt));
        }
        if (payload.threats.length > 0) {
          return result('malicious', 'Google Safe Browsing reports a known threat match.', elapsedMs(startedAt));
        }
        return result('no_match', 'Google Safe Browsing found no known threat match.', elapsedMs(startedAt));
      } catch (error) {
        const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
        return result(
          'error',
          timedOut
            ? 'Google Safe Browsing check timed out.'
            : 'Google Safe Browsing is unavailable.',
          elapsedMs(startedAt)
        );
      }
    }
  };
}
