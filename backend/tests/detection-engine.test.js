import test from 'node:test';
import assert from 'node:assert/strict';
import { parseUrlString } from '../src/services/url-parser.js';
import { runDetection } from '../src/services/detection-engine.js';
import { calculateRisk } from '../src/services/risk-scoring.js';

const codes = (indicators) => indicators.map((item) => item.code);

test('a clean HTTPS URL produces no indicators and a cautious low summary', () => {
  const parsed = parseUrlString('https://example.test/');
  const indicators = runDetection(parsed);
  const risk = calculateRisk(indicators);

  assert.deepEqual(indicators, []);
  assert.equal(risk.score, 0);
  assert.equal(risk.classification, 'low');
  assert.equal(risk.summary, 'No major suspicious indicators detected.');
  assert.match(risk.notice, /not a probability or guarantee/);
});

test('detects the specified local rules on fabricated strings', () => {
  const parsed = parseUrlString('http://a.b.c.d.example.test/login?verify=1%2e');
  const indicators = runDetection(parsed);
  const found = codes(indicators);

  assert.ok(found.includes('HTTP_SCHEME'));
  assert.ok(found.includes('MANY_SUBDOMAINS'));
  assert.ok(found.includes('SUSPICIOUS_KEYWORDS'));
  assert.ok(found.includes('SUSPICIOUS_ENCODING'));
});

test('detects IP hostnames, shorteners, punycode, and long URLs', () => {
  const ip = runDetection(parseUrlString('http://192.0.2.10/'));
  assert.ok(codes(ip).includes('IP_HOSTNAME'));

  const shortener = runDetection(parseUrlString('https://bit.ly/abc'));
  assert.ok(codes(shortener).includes('KNOWN_SHORTENER'));
  assert.match(shortener.find((item) => item.code === 'KNOWN_SHORTENER').description, /not automatically malicious/);

  const punycode = runDetection(parseUrlString('https://xn--bcher-kva.example/'));
  assert.ok(codes(punycode).includes('PUNYCODE_HOSTNAME'));

  const long = runDetection(parseUrlString(`https://example.test/${'a'.repeat(200)}`));
  assert.ok(codes(long).includes('LONG_URL'));
});

test('hostname patterns do not also count as path keyword indicators', () => {
  const indicators = runDetection(parseUrlString('https://secure-paypal-login.example.test/'));
  assert.ok(codes(indicators).includes('DECEPTIVE_DOMAIN_PATTERN'));
  assert.ok(!codes(indicators).includes('SUSPICIOUS_KEYWORDS'));
});

test('risk score is capped at 100 and uses the defined bands', () => {
  const indicators = Array.from({ length: 8 }, () => ({ points: 25 }));
  const capped = calculateRisk(indicators);
  assert.equal(capped.score, 100);
  assert.equal(capped.classification, 'high');
  assert.equal(capped.capped, true);

  assert.equal(calculateRisk([{ points: 30 }]).classification, 'medium');
  assert.equal(calculateRisk([{ points: 29 }]).classification, 'low');
});

test('each indicator is explainable and carries a stable code', () => {
  const indicators = runDetection(parseUrlString('http://bit.ly/login?verify=1'));
  for (const item of indicators) {
    assert.ok(item.code);
    assert.ok(item.title);
    assert.ok(item.description);
    assert.ok(['low', 'medium', 'high'].includes(item.severity));
    assert.ok(Number.isInteger(item.points));
  }
});
