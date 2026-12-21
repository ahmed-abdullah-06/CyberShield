// Validates and normalises configuration once, at startup.
// Rule: never log configuration values — they may contain credentials.

import crypto from 'node:crypto';

const ALLOWED_NODE_ENVS = new Set(['development', 'test', 'production']);
const ALLOWED_PROVIDERS = new Set(['none', 'google_safe_browsing']);
const GOOGLE_SAFE_BROWSING_BASE_URL = 'https://safebrowsing.googleapis.com/v5';
const DEFAULT_THREAT_INTEL_TIMEOUT_MS = 5000;

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function requireHttpUrl(value, name) {
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${name} must be a valid absolute URL`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`${name} must use http or https`);
  }
  return parsed;
}

function resolveSessionSecret(source, nodeEnv) {
  const configured = text(source.SESSION_SECRET);

  if (nodeEnv === 'production') {
    if (configured.length < 32) {
      throw new Error('SESSION_SECRET must be at least 32 characters in production');
    }
    if (/replace_with|change_me|example/i.test(configured)) {
      throw new Error('SESSION_SECRET must be replaced with a real random secret in production');
    }
    return configured;
  }

  // Development and test may use a temporary, in-memory secret.
  // It is never written to disk and invalidates sessions on restart.
  return configured || crypto.randomBytes(48).toString('hex');
}

export function loadEnv(source = process.env) {
  const nodeEnv = text(source.NODE_ENV) || 'development';
  if (!ALLOWED_NODE_ENVS.has(nodeEnv)) {
    throw new Error('Invalid NODE_ENV: expected development, test, or production');
  }

  const portRaw = text(source.PORT) || '5000';
  const port = Number(portRaw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Invalid PORT: expected an integer between 1 and 65535');
  }

  const databaseUrl = text(source.DATABASE_URL);
  if (!databaseUrl && nodeEnv === 'production') {
    throw new Error('DATABASE_URL is required in production');
  }

  const frontendOrigin = text(source.FRONTEND_ORIGIN) || `http://localhost:${port}`;
  requireHttpUrl(frontendOrigin, 'FRONTEND_ORIGIN');

  const provider = text(source.THREAT_INTEL_PROVIDER) || 'none';
  if (!ALLOWED_PROVIDERS.has(provider)) {
    throw new Error('Invalid THREAT_INTEL_PROVIDER');
  }

  const apiKey = text(source.THREAT_INTEL_API_KEY);
  const configuredBaseUrl = text(source.THREAT_INTEL_BASE_URL);
  let baseUrl = GOOGLE_SAFE_BROWSING_BASE_URL;
  if (configuredBaseUrl) {
    const parsedBaseUrl = requireHttpUrl(configuredBaseUrl, 'THREAT_INTEL_BASE_URL');
    const isGoogleEndpoint = parsedBaseUrl.protocol === 'https:'
      && parsedBaseUrl.hostname === 'safebrowsing.googleapis.com'
      && parsedBaseUrl.pathname.replace(/\/$/, '') === '/v5'
      && !parsedBaseUrl.username
      && !parsedBaseUrl.password
      && !parsedBaseUrl.port
      && !parsedBaseUrl.search
      && !parsedBaseUrl.hash;
    const isTestOverride = nodeEnv === 'test'
      && (parsedBaseUrl.hostname === 'localhost' || parsedBaseUrl.hostname === '127.0.0.1')
      && parsedBaseUrl.pathname.replace(/\/$/, '') === '/v5'
      && !parsedBaseUrl.username
      && !parsedBaseUrl.password
      && !parsedBaseUrl.search
      && !parsedBaseUrl.hash;
    if (!isGoogleEndpoint && !isTestOverride) {
      throw new Error('THREAT_INTEL_BASE_URL must use the documented Google Safe Browsing v5 host; only test may override it locally');
    }
    baseUrl = configuredBaseUrl.replace(/\/$/, '');
  }

  const timeoutRaw = text(source.THREAT_INTEL_TIMEOUT_MS) || String(DEFAULT_THREAT_INTEL_TIMEOUT_MS);
  const timeoutMs = Number(timeoutRaw);
  if (!Number.isInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 30000) {
    throw new Error('THREAT_INTEL_TIMEOUT_MS must be an integer between 100 and 30000');
  }

  const seedDemoAccounts = text(source.SEED_DEMO_ACCOUNTS).toLowerCase() === 'true';
  if (nodeEnv === 'production' && seedDemoAccounts) {
    throw new Error('Demo accounts must not be seeded in production');
  }
  const demoAccountPassword = text(source.DEMO_ACCOUNT_PASSWORD);
  if (seedDemoAccounts && !demoAccountPassword) {
    throw new Error('DEMO_ACCOUNT_PASSWORD is required when SEED_DEMO_ACCOUNTS is true');
  }

  return Object.freeze({
    nodeEnv,
    port,
    databaseUrl,
    frontendOrigin,
    isProduction: nodeEnv === 'production',
    sessionSecret: resolveSessionSecret(source, nodeEnv),
    cookieSecure: nodeEnv === 'production',
    seedDemoAccounts,
    demoAccountPassword,
    threatIntel: Object.freeze({ provider, apiKey, baseUrl, timeoutMs })
  });
}

export const env = loadEnv();
