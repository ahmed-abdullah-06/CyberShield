// Converts rule points into a bounded heuristic score and plain-language report.
// This is not a probability, safety guarantee, or external reputation result.

import { DEFAULT_ANALYZER_CONFIG } from '../config/analyzer-rules.js';

export const HEURISTIC_NOTICE =
  'This is a local heuristic based only on URL text. It is an estimate, not a probability or guarantee of safety. HTTPS does not prove legitimacy, and a low score does not prove a site is safe.';

export function classifyScore(score, config = DEFAULT_ANALYZER_CONFIG) {
  const band = config.scoreBands.find((entry) => score <= entry.max) || config.scoreBands.at(-1);
  return { classification: band.classification, label: band.label };
}

export function calculateRisk(indicators, config = DEFAULT_ANALYZER_CONFIG) {
  const rawScore = indicators.reduce((total, item) => total + item.points, 0);
  const score = Math.min(100, Math.max(0, rawScore));
  const { classification, label } = classifyScore(score, config);

  const summary = indicators.length === 0
    ? 'No major suspicious indicators detected.'
    : `${indicators.length} suspicious indicator${indicators.length === 1 ? '' : 's'} detected in the URL text.`;

  return Object.freeze({
    score,
    classification,
    label,
    summary,
    notice: HEURISTIC_NOTICE,
    capped: rawScore > 100
  });
}

export function createRiskScorer(config = DEFAULT_ANALYZER_CONFIG) {
  return (indicators) => calculateRisk(indicators, config);
}
