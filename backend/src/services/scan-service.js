// Orchestrates parse -> detect -> score -> persist. Express routes stay thin.

import { AppError } from '../utils/app-error.js';
import { ANALYZER_VERSION, DEFAULT_ANALYZER_CONFIG } from '../config/analyzer-rules.js';
import { createUrlParser } from './url-parser.js';
import { createDetectionEngine } from './detection-engine.js';
import { calculateRisk, classifyScore, HEURISTIC_NOTICE } from './risk-scoring.js';
import { createScanRepository } from '../repositories/scan.repository.js';
import { createThreatCheckRepository } from '../repositories/threat-check.repository.js';
import { createThreatIntelAdapter } from './threat-intel/index.js';
import { buildPrivacySafeLookupUrl } from './threat-intel/privacy.js';
import { normalizeThreatOutcome } from './threat-intel/normalize.js';

function externalIntelState() {
  return {
    provider: 'none',
    status: 'unknown',
    state: 'unavailable',
    message: 'External reputation result is unavailable for this saved scan.',
    attribution: null
  };
}

function externalIntelFromRow(row) {
  if (!row) {
    return externalIntelState();
  }
  const status = normalizeThreatOutcome({
    provider: row.provider,
    status: row.result,
    summary: row.summary,
    durationMs: row.duration_ms
  });
  const isGoogle = row.provider === 'google_safe_browsing';
  return {
    provider: status.provider,
    status: status.status,
    state: row.provider === 'none' ? 'not_configured' : 'configured',
    message: status.summary,
    checkedAt: row.checked_at,
    durationMs: status.durationMs,
    attribution: isGoogle ? 'Advisory provided by Google' : null
  };
}

function reportFromSavedScan(scan, indicators, config, externalIntel) {
  const { label } = classifyScore(scan.risk_score, config);
  return {
    scanId: scan.scan_id,
    submittedUrl: scan.submitted_url,
    normalizedUrl: scan.normalized_url,
    riskScore: scan.risk_score,
    classification: scan.classification,
    scoreLabel: label,
    summary: scan.risk_score === 0
      ? 'No major suspicious indicators detected.'
      : `${indicators.length} suspicious indicator${indicators.length === 1 ? '' : 's'} detected in the URL text.`,
    notice: HEURISTIC_NOTICE,
    analysisStatus: scan.analysis_status,
    scheme: scan.scheme,
    hostname: scan.hostname,
    urlLength: scan.url_length,
    analysisVersion: scan.analysis_version || ANALYZER_VERSION,
    createdAt: scan.created_at,
    externalIntel,
    indicators
  };
}

export function createScanService({
  config = DEFAULT_ANALYZER_CONFIG,
  urlParser = createUrlParser(config),
  detectionEngine = createDetectionEngine(config),
  riskScorer = (indicators) => calculateRisk(indicators, config),
  scanRepository = createScanRepository(),
  threatIntelAdapter = createThreatIntelAdapter(),
  threatCheckRepository = createThreatCheckRepository()
} = {}) {
  return {
    async analyzeAndSave({ userId, url }) {
      const parsed = urlParser(url);
      const indicators = detectionEngine(parsed);
      const risk = riskScorer(indicators);

      const saved = await scanRepository.createScan({
        userId,
        submittedUrl: parsed.displayUrl,
        normalizedUrl: parsed.normalizedUrl,
        riskScore: risk.score,
        classification: risk.classification,
        scheme: parsed.scheme,
        hostname: parsed.hostname,
        urlLength: parsed.length,
        analysisVersion: config.analyzerVersion,
        indicators
      });

      const lookupUrlRedacted = buildPrivacySafeLookupUrl(parsed);
      let outcome;
      try {
        outcome = normalizeThreatOutcome(await threatIntelAdapter.check(lookupUrlRedacted));
      } catch (error) {
        console.error('[threat-intel] Provider adapter failed', { code: error?.code || 'PROVIDER_ERROR' });
        outcome = normalizeThreatOutcome({
          provider: 'unknown',
          status: 'error',
          summary: 'External reputation check failed.'
        });
      }

      let externalIntel;
      try {
        const check = await threatCheckRepository.insertForScan({
          scanId: saved.scanId,
          userId,
          provider: outcome.provider,
          status: outcome.status,
          summary: outcome.summary,
          lookupUrlRedacted,
          durationMs: outcome.durationMs,
          sourceReference: outcome.sourceReference,
          errorMessage: outcome.status === 'error' ? outcome.summary : null
        });
        externalIntel = externalIntelFromRow(check);
      } catch (error) {
        console.error('[threat-intel] Result persistence failed', { code: error?.code || 'PERSISTENCE_ERROR' });
        externalIntel = {
          provider: outcome.provider,
          status: 'error',
          state: outcome.state,
          message: 'External reputation result could not be saved; the local analysis is available.',
          attribution: outcome.provider === 'google_safe_browsing' ? 'Advisory provided by Google' : null
        };
      }

      return {
        scanId: saved.scanId,
        submittedUrl: parsed.displayUrl,
        riskScore: risk.score,
        classification: risk.classification,
        scoreLabel: risk.label,
        summary: risk.summary,
        notice: risk.notice,
        analysisStatus: saved.analysisStatus,
        createdAt: saved.createdAt,
        externalIntel,
        indicators
      };
    },

    list({ userId, limit, offset }) {
      return scanRepository.listForUser(userId, { limit, offset });
    },

    async getReport({ userId, scanId }) {
      const scan = await scanRepository.findByIdForUser(scanId, userId);
      if (!scan) {
        throw new AppError('Scan not found', 404, 'SCAN_NOT_FOUND');
      }

      const indicators = await scanRepository.listIndicators(scan.scan_id);
      const checks = await threatCheckRepository.listForScanForUser(scanId, userId);
      return reportFromSavedScan(scan, indicators, config, externalIntelFromRow(checks[0]));
    }
  };
}
