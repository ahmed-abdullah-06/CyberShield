import test from 'node:test';
import assert from 'node:assert/strict';
import { parseUrlString } from '../src/services/url-parser.js';

test('parses a valid HTTPS URL without contacting it', () => {
  const parsed = parseUrlString('https://example.test/path');
  assert.equal(parsed.scheme, 'https');
  assert.equal(parsed.hostname, 'example.test');
  assert.equal(parsed.pathname, '/path');
  assert.equal(parsed.displayUrl, 'https://example.test/path');
});

test('accepts HTTP while recording the scheme for a weak indicator', () => {
  const parsed = parseUrlString('http://example.test/');
  assert.equal(parsed.scheme, 'http');
});

test('rejects malformed and unsupported URLs', () => {
  assert.throws(() => parseUrlString('not a url'), /Only HTTP and HTTPS/);
  assert.throws(() => parseUrlString('http:example.test'), /Only HTTP and HTTPS/);
  assert.throws(() => parseUrlString('file:///etc/passwd'), /Only HTTP and HTTPS/);
  assert.throws(() => parseUrlString('https://'), /URL is malformed|valid hostname/);
});

test('rejects non-strings, empty input, and overlong input', () => {
  assert.throws(() => parseUrlString(null), /URL must be a string/);
  assert.throws(() => parseUrlString('   '), /URL is required/);
  assert.throws(() => parseUrlString(`https://example.test/${'a'.repeat(3000)}`), /2048 characters or fewer/);
});

test('recognises IPv4 and IPv6 hostnames as strings only', () => {
  assert.equal(parseUrlString('http://192.0.2.10/').hostname, '192.0.2.10');
  assert.equal(parseUrlString('http://[2001:db8::1]/').hostname, '2001:db8::1');
});

test('redacts credentials, query values, and fragments from stored display text', () => {
  const parsed = parseUrlString('https://user:secret@sub.example.test/login?token=abc123#section');
  assert.ok(!parsed.displayUrl.includes('secret'));
  assert.ok(!parsed.displayUrl.includes('abc123'));
  assert.ok(!parsed.displayUrl.includes('section'));
  assert.match(parsed.displayUrl, /token=/);
  assert.match(parsed.displayUrl, /\[redacted\]@/);
});

test('records punycode hostnames for the IDN rule', () => {
  const parsed = parseUrlString('https://xn--bcher-kva.example/');
  assert.match(parsed.hostname, /^xn--/);
});
