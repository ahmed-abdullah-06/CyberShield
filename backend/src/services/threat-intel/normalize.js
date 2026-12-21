const ALLOWED_RESULTS = new Set(['malicious', 'no_match', 'unknown', 'error']);

export function normalizeThreatResult(value) {
  return ALLOWED_RESULTS.has(value) ? value : 'unknown';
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
