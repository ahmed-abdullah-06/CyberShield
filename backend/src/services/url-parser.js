// Hostile-input URL parser. This module only inspects strings.
// It never fetches, resolves, redirects, or contacts a submitted destination.

import { AppError } from '../utils/app-error.js';
import { DEFAULT_ANALYZER_CONFIG } from '../config/analyzer-rules.js';

function reject(message, code = 'INVALID_URL') {
  throw new AppError(message, 400, code);
}

function redact(parsed) {
  const host = `${parsed.hostname}${parsed.port ? `:${parsed.port}` : ''}`;
  const credentials = parsed.username || parsed.password ? '[redacted]@' : '';
  const safeParams = new URLSearchParams();

  for (const [name] of parsed.searchParams) {
    safeParams.append(name, '[redacted]');
  }

  const query = safeParams.toString();
  // Fragments and query values can contain tokens; they are not retained.
  return `${parsed.protocol}//${credentials}${host}${parsed.pathname}${query ? `?${query}` : ''}`;
}

export function parseUrlString(input, config = DEFAULT_ANALYZER_CONFIG) {
  if (typeof input !== 'string') {
    reject('URL must be a string');
  }

  const raw = input.trim();
  if (!raw) {
    reject('URL is required');
  }
  if (raw.length > config.maxUrlLength) {
    reject(`URL must be ${config.maxUrlLength} characters or fewer`, 'URL_TOO_LONG');
  }
  if (/[\u0000-\u001f\u007f]/.test(raw)) {
    reject('URL contains control characters');
  }
  if (!/^https?:\/\//i.test(raw)) {
    reject('Only HTTP and HTTPS URLs are supported', 'UNSUPPORTED_SCHEME');
  }

  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    reject('URL is malformed');
  }

  if (!config.supportedSchemes.has(parsed.protocol)) {
    reject('Only HTTP and HTTPS URLs are supported', 'UNSUPPORTED_SCHEME');
  }
  if (!parsed.hostname || /\s/.test(parsed.hostname)) {
    reject('URL must contain a valid hostname');
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  const displayUrl = redact(parsed);

  return Object.freeze({
    raw,
    displayUrl,
    normalizedUrl: displayUrl,
    scheme: parsed.protocol.slice(0, -1),
    hostname,
    port: parsed.port,
    pathname: parsed.pathname,
    queryNames: [...new Set([...parsed.searchParams].map(([name]) => name))],
    hasFragment: parsed.hash.length > 1,
    length: raw.length
  });
}

export function createUrlParser(config = DEFAULT_ANALYZER_CONFIG) {
  return (input) => parseUrlString(input, config);
}
