import { env } from '../../config/env.js';
import { createGoogleSafeBrowsingAdapter } from './google-safe-browsing.adapter.js';
import { normalizeThreatOutcome } from './normalize.js';

export function createThreatIntelAdapter({
  config = env.threatIntel,
  fetchImpl = globalThis.fetch
} = {}) {
  if (config.provider === 'none' || !config.apiKey) {
    return {
      async check() {
        return normalizeThreatOutcome({
          provider: 'none',
          status: 'unknown',
          state: 'not_configured',
          summary: 'External reputation check is not configured.'
        });
      }
    };
  }

  if (config.provider === 'google_safe_browsing') {
    return createGoogleSafeBrowsingAdapter({
      apiKey: config.apiKey,
      baseUrl: config.baseUrl,
      timeoutMs: config.timeoutMs,
      fetchImpl
    });
  }

  throw new Error('Unsupported threat intelligence provider');
}
