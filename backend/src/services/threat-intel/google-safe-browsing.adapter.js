import { performance } from 'node:perf_hooks';
import { normalizeGoogleSafeBrowsingPayload, normalizeThreatOutcome } from './normalize.js';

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
  const trimmedApiKey = typeof apiKey === 'string' ? apiKey.trim() : '';

  return {
    async check(lookupUrl) {
      const startedAt = performance.now();
      const endpoint = new URL(`${baseUrl.replace(/\/$/, '')}/urls:search`);
      endpoint.searchParams.set('alt', 'json');
      endpoint.searchParams.append('urls', lookupUrl);

      try {
        const response = await fetchImpl(endpoint, {
          method: 'GET',
          headers: {
            'x-goog-api-key': trimmedApiKey,
            accept: 'application/json'
          },
          signal: AbortSignal.timeout(timeoutMs)
        });

        if (response.status !== 200) {
          if (response.status === 429) {
            return result('error', `Google Safe Browsing quota limit reached (HTTP ${response.status}); try again later.`, elapsedMs(startedAt));
          }
          if (response.status >= 500) {
            return result('error', `Google Safe Browsing is temporarily unavailable (HTTP ${response.status}).`, elapsedMs(startedAt));
          }
          if (response.status === 400) {
            return result('error', 'Google Safe Browsing rejected the request (HTTP 400).', elapsedMs(startedAt));
          }
          if (response.status === 403) {
            return result('error', 'Google Safe Browsing denied the request (HTTP 403).', elapsedMs(startedAt));
          }
          return result('error', `Google Safe Browsing returned HTTP ${response.status}.`, elapsedMs(startedAt));
        }

        let payload;
        try {
          payload = await response.json();
        } catch {
          return result('error', 'Google Safe Browsing returned an unreadable response.', elapsedMs(startedAt));
        }

        const normalized = normalizeGoogleSafeBrowsingPayload(payload);
        return result(normalized.status, normalized.summary, elapsedMs(startedAt));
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
