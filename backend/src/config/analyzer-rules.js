// Central, configurable rules for the local heuristic analyzer.
// These are teaching/demonstration values, not validated probabilities.

export const ANALYZER_VERSION = 'local-heuristic-1.0';

export const MAX_URL_LENGTH = 2048;
export const LONG_URL_THRESHOLD = 180;
export const MANY_SUBDOMAINS_THRESHOLD = 3;
export const SUSPICIOUS_ENCODING_MIN_SEQUENCES = 3;
export const SUSPICIOUS_KEYWORD_MIN_DISTINCT = 2;

export const SUPPORTED_SCHEMES = new Set(['http:', 'https:']);

export const SUSPICIOUS_TERMS = new Set([
  'login', 'signin', 'verify', 'secure', 'account', 'confirm',
  'password', 'update', 'recover', 'banking'
]);

export const BRAND_TOKENS = new Set([
  'paypal', 'apple', 'google', 'microsoft', 'amazon',
  'netflix', 'instagram', 'facebook', 'chase'
]);

export const KNOWN_SHORTENERS = new Set([
  'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly',
  'is.gd', 'buff.ly', 'rebrand.ly', 'cutt.ly', 's.id'
]);

export const ENCODED_DELIMITERS = new Set(['%2e', '%2f', '%5c', '%40', '%3f', '%23']);

export const RULES = Object.freeze({
  IP_HOSTNAME: Object.freeze({
    points: 25,
    severity: 'high',
    title: 'IP address used as hostname',
    description: 'The hostname is a raw IP address rather than a named domain. This can be used to hide the real identity of a site, but it is not proof of malicious intent.'
  }),
  HTTP_SCHEME: Object.freeze({
    points: 10,
    severity: 'low',
    title: 'Unencrypted HTTP scheme',
    description: 'The URL uses HTTP rather than HTTPS. This is a weak signal only: HTTP is not proof of malicious intent, and HTTPS is not proof of legitimacy.'
  }),
  MANY_SUBDOMAINS: Object.freeze({
    points: 10,
    severity: 'medium',
    title: 'Many subdomain labels',
    description: 'The hostname contains several subdomain labels, which can be used to make a link look more official than it is.'
  }),
  LONG_URL: Object.freeze({
    points: 5,
    severity: 'low',
    title: 'Unusually long URL',
    description: 'The submitted URL exceeds the configured length threshold. Long URLs can hide important parts of the destination.'
  }),
  SUSPICIOUS_ENCODING: Object.freeze({
    points: 10,
    severity: 'medium',
    title: 'Unusual percent encoding',
    description: 'The URL contains repeated percent-encoded characters or encoded delimiters, which can obscure the real structure of the link.'
  }),
  SUSPICIOUS_KEYWORDS: Object.freeze({
    points: 5,
    severity: 'low',
    title: 'Suspicious term combination',
    description: 'The path or query contains multiple account-related terms. Single keywords are not treated as suspicious, and combinations are only weak signals.'
  }),
  KNOWN_SHORTENER: Object.freeze({
    points: 5,
    severity: 'low',
    title: 'Known URL shortener',
    description: 'The hostname is a known URL shortener. Shorteners hide the final destination but are not automatically malicious.'
  }),
  PUNYCODE_HOSTNAME: Object.freeze({
    points: 10,
    severity: 'medium',
    title: 'Punycode/IDN hostname',
    description: 'The hostname uses punycode, which represents international characters. This can be legitimate but can also make lookalike domains harder to notice.'
  }),
  DECEPTIVE_DOMAIN_PATTERN: Object.freeze({
    points: 20,
    severity: 'high',
    title: 'Potentially deceptive hostname structure',
    description: 'The hostname mixes account or brand-like terms with hyphenated labels. This is a conservative structural signal, not proof of phishing.'
  })
});

export const SCORE_BANDS = Object.freeze([
  Object.freeze({ max: 29, classification: 'low', label: 'Low number of suspicious indicators' }),
  Object.freeze({ max: 59, classification: 'medium', label: 'Medium number of suspicious indicators' }),
  Object.freeze({ max: 100, classification: 'high', label: 'High number of suspicious indicators' })
]);

export const DEFAULT_ANALYZER_CONFIG = Object.freeze({
  analyzerVersion: ANALYZER_VERSION,
  maxUrlLength: MAX_URL_LENGTH,
  longUrlThreshold: LONG_URL_THRESHOLD,
  manySubdomainsThreshold: MANY_SUBDOMAINS_THRESHOLD,
  suspiciousEncodingMinSequences: SUSPICIOUS_ENCODING_MIN_SEQUENCES,
  suspiciousKeywordMinDistinct: SUSPICIOUS_KEYWORD_MIN_DISTINCT,
  supportedSchemes: SUPPORTED_SCHEMES,
  suspiciousTerms: SUSPICIOUS_TERMS,
  brandTokens: BRAND_TOKENS,
  knownShorteners: KNOWN_SHORTENERS,
  encodedDelimiters: ENCODED_DELIMITERS,
  rules: RULES,
  scoreBands: SCORE_BANDS
});
