// Deterministic, explainable URL text rules. No network calls and no DNS lookups.

import net from 'node:net';
import { DEFAULT_ANALYZER_CONFIG } from '../config/analyzer-rules.js';

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function indicator(code, evidence, config) {
  const rule = config.rules[code];
  return Object.freeze({
    code,
    title: rule.title,
    description: rule.description,
    severity: rule.severity,
    points: rule.points,
    evidence: evidence ?? null
  });
}

function detectSuspiciousKeywords(parsed, config) {
  const text = `${parsed.pathname} ${parsed.queryNames.join(' ')}`.toLowerCase();
  const found = [...config.suspiciousTerms].filter((term) => {
    const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegExp(term)}([^a-z0-9]|$)`, 'i');
    return pattern.test(text);
  });
  return found.length >= config.suspiciousKeywordMinDistinct ? found : [];
}

function detectDeceptivePattern(parsed, config) {
  const host = parsed.hostname.toLowerCase();
  const terms = [...config.suspiciousTerms].filter((term) => host.includes(term));
  if (terms.length === 0) return null;

  const brands = [...config.brandTokens].filter((brand) => host.includes(brand));
  const hyphenCount = (host.match(/-/g) || []).length;
  if (brands.length === 0 && hyphenCount < 2) return null;

  return `hostname mixes account-like terms with brand-like or hyphenated labels (${terms.join(', ')})`;
}

export function runDetection(parsed, config = DEFAULT_ANALYZER_CONFIG) {
  const indicators = [];

  if (net.isIP(parsed.hostname) !== 0) {
    indicators.push(indicator('IP_HOSTNAME', `hostname is an IP address (${parsed.hostname})`, config));
  }

  if (parsed.scheme === 'http') {
    indicators.push(indicator('HTTP_SCHEME', 'scheme is http', config));
  }

  const labels = parsed.hostname.split('.').filter(Boolean);
  const subdomainCount = net.isIP(parsed.hostname) === 0 ? Math.max(0, labels.length - 2) : 0;
  if (subdomainCount >= config.manySubdomainsThreshold) {
    indicators.push(indicator('MANY_SUBDOMAINS', `${subdomainCount} subdomain labels`, config));
  }

  if (parsed.length > config.longUrlThreshold) {
    indicators.push(indicator('LONG_URL', `URL length is ${parsed.length} characters`, config));
  }

  const encoded = parsed.raw.match(/%[0-9a-fA-F]{2}/g) || [];
  const encodedDelimiters = encoded.filter((value) => config.encodedDelimiters.has(value.toLowerCase()));
  if (encoded.length >= config.suspiciousEncodingMinSequences || encodedDelimiters.length > 0) {
    indicators.push(indicator(
      'SUSPICIOUS_ENCODING',
      `${encoded.length} percent-encoded sequence(s); ${encodedDelimiters.length} encoded delimiter(s)`,
      config
    ));
  }

  // Keywords are checked only in path/query names. Deceptive hostnames are a
  // separate rule, so the same hostname term is not counted twice.
  const keywords = detectSuspiciousKeywords(parsed, config);
  if (keywords.length > 0) {
    indicators.push(indicator('SUSPICIOUS_KEYWORDS', `terms found: ${keywords.join(', ')}`, config));
  }

  const shortenerHost = parsed.hostname.replace(/^www\./, '');
  if (config.knownShorteners.has(shortenerHost)) {
    indicators.push(indicator('KNOWN_SHORTENER', `host is ${shortenerHost}`, config));
  }

  if (parsed.hostname.includes('xn--')) {
    indicators.push(indicator('PUNYCODE_HOSTNAME', `hostname contains punycode (${parsed.hostname})`, config));
  }

  const deceptiveEvidence = detectDeceptivePattern(parsed, config);
  if (deceptiveEvidence) {
    indicators.push(indicator('DECEPTIVE_DOMAIN_PATTERN', deceptiveEvidence, config));
  }

  return indicators;
}

export function createDetectionEngine(config = DEFAULT_ANALYZER_CONFIG) {
  return (parsed) => runDetection(parsed, config);
}
