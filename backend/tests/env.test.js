import test from 'node:test';
import assert from 'node:assert/strict';
import { loadEnv } from '../src/config/env.js';

const BASE = {
  NODE_ENV: 'test',
  PORT: '5000',
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/cybershield',
  FRONTEND_ORIGIN: 'http://localhost:5000',
  THREAT_INTEL_PROVIDER: 'none',
  THREAT_INTEL_API_KEY: '',
  THREAT_INTEL_BASE_URL: '',
  THREAT_INTEL_TIMEOUT_MS: '5000'
};

test('uses safe defaults when optional variables are absent', () => {
  const env = loadEnv({ NODE_ENV: 'test', PORT: '5000' });
  assert.equal(env.nodeEnv, 'test');
  assert.equal(env.port, 5000);
  assert.equal(env.frontendOrigin, 'http://localhost:5000');
  assert.equal(env.threatIntel.provider, 'none');
  assert.equal(env.threatIntel.baseUrl, 'https://safebrowsing.googleapis.com/v5');
  assert.equal(env.threatIntel.timeoutMs, 5000);
  assert.ok(env.sessionSecret.length >= 32);
  assert.equal(env.cookieSecure, false);
  assert.equal(env.seedDemoAccounts, false);
});

test('rejects unknown NODE_ENV', () => {
  assert.throws(() => loadEnv({ ...BASE, NODE_ENV: 'staging' }), /Invalid NODE_ENV/);
});

test('rejects invalid PORT values', () => {
  assert.throws(() => loadEnv({ ...BASE, PORT: '0' }), /Invalid PORT/);
  assert.throws(() => loadEnv({ ...BASE, PORT: 'abc' }), /Invalid PORT/);
});

test('requires DATABASE_URL in production', () => {
  assert.throws(() => loadEnv({ ...BASE, NODE_ENV: 'production', DATABASE_URL: '' }), /DATABASE_URL is required/);
});

test('rejects a non-http FRONTEND_ORIGIN', () => {
  assert.throws(() => loadEnv({ ...BASE, FRONTEND_ORIGIN: 'ftp://localhost' }), /must use http or https/);
});

test('rejects an invalid THREAT_INTEL_BASE_URL and unknown provider', () => {
  assert.throws(() => loadEnv({ ...BASE, THREAT_INTEL_BASE_URL: 'not-a-url' }), /valid absolute URL/);
  assert.throws(
    () => loadEnv({ ...BASE, THREAT_INTEL_BASE_URL: 'https://example.test/v5' }),
    /documented Google Safe Browsing v5 host/
  );
  assert.throws(() => loadEnv({ ...BASE, THREAT_INTEL_PROVIDER: 'unknown' }), /Invalid THREAT_INTEL_PROVIDER/);
});

test('allows only local test overrides and validates threat-intel timeout', () => {
  const env = loadEnv({ ...BASE, THREAT_INTEL_BASE_URL: 'http://127.0.0.1:8080/v5' });
  assert.equal(env.threatIntel.baseUrl, 'http://127.0.0.1:8080/v5');
  assert.throws(
    () => loadEnv({ ...BASE, NODE_ENV: 'development', THREAT_INTEL_BASE_URL: 'http://localhost:8080/v5' }),
    /documented Google Safe Browsing v5 host/
  );
  assert.throws(() => loadEnv({ ...BASE, THREAT_INTEL_TIMEOUT_MS: '50' }), /between 100 and 30000/);
});

test('does not expose the API key as a top-level config field', () => {
  const env = loadEnv({ ...BASE, THREAT_INTEL_API_KEY: 'secret-value' });
  assert.equal(env.threatIntelApiKey, undefined);
  assert.equal(env.threatIntel.apiKey, 'secret-value');
});

test('requires a long SESSION_SECRET in production and never prints it', () => {
  assert.throws(
    () => loadEnv({ ...BASE, NODE_ENV: 'production', SESSION_SECRET: 'short' }),
    /SESSION_SECRET must be at least 32 characters/
  );
  const env = loadEnv({ ...BASE, NODE_ENV: 'production', SESSION_SECRET: 'x'.repeat(40) });
  assert.equal(env.nodeEnv, 'production');
  assert.equal(env.cookieSecure, true);
  assert.ok(!String(env).includes('x'.repeat(40)));
  assert.throws(
    () => loadEnv({ ...BASE, NODE_ENV: 'production', SESSION_SECRET: 'replace_with_a_long_random_secret' }),
    /must be replaced/
  );
});

test('rejects demo seeding in production and requires a demo password', () => {
  assert.throws(
    () => loadEnv({ ...BASE, NODE_ENV: 'production', SESSION_SECRET: 'x'.repeat(40), SEED_DEMO_ACCOUNTS: 'true' }),
    /Demo accounts must not be seeded/
  );
  assert.throws(
    () => loadEnv({ ...BASE, SEED_DEMO_ACCOUNTS: 'true', DEMO_ACCOUNT_PASSWORD: '' }),
    /DEMO_ACCOUNT_PASSWORD/
  );
});
