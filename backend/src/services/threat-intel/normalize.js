const ALLOWED_RESULTS = new Set(['malicious', 'no_match', 'unknown', 'error']);

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export function normalizeThreatResult(value) {
  return ALLOWED_RESULTS.has(value) ? value : 'unknown';
}

export function normalizeGoogleSafeBrowsingPayload(payload) {
  if (!isPlainObject(payload)) {
    return {
      status: 'error',
      summary: 'Google Safe Browsing returned an invalid response.'
    };
  }

  if (payload.threats === undefined || (Array.isArray(payload.threats) && payload.threats.length === 0)) {
    return {
      status: 'no_match',
      summary: 'No threats matched in Google Safe Browsing.'
    };
  }

  if (!Array.isArray(payload.threats)) {
    return {
      status: 'error',
      summary: 'Google Safe Browsing returned an invalid response.'
    };
  }

  const threatTypes = [...new Set(payload.threats.flatMap((threat) => (
    threat && typeof threat === 'object' && !Array.isArray(threat) && Array.isArray(threat.threatTypes)
      ? threat.threatTypes.filter((type) => typeof type === 'string' && /^[A-Z][A-Z0-9_]{0,63}$/.test(type))
      : []
  )))];

  return {
    status: 'malicious',
    summary: threatTypes.length
      ? `Google Safe Browsing reports a known threat match (${threatTypes.join(', ')}).`
      : 'Google Safe Browsing reports a known threat match.'
  };
}

export function normalizeThreatOutcome(outcome = {}) {
  const status = normalizeThreatResult(outcome.status);
  return {
    provider: typeof outcome.provider === 'string' ? outcome.provider : 'unknown',
    status,
    state: outcome.state === 'not_configured' ? 'not_configured' : 'configured',
    summary: typeof outcome.summary === 'string' ? outcome.summary : 'External reputation result is unavailable.',
    sourceReference: typeof outcome.sourceReference === 'string' ? outcome.sourceReference : null,
    durationMs: Number.isInteger(outcome.durationMs) && outcome.durationMs >= 0 ? outcome.durationMs : 0
  };
}
