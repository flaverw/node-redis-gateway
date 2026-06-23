import test from 'node:test';
import assert from 'node:assert/strict';
import { sign, verify } from '../src/hmac.js';

const secret = 'whsec_test_secret';
const body = JSON.stringify({ id: 'evt_1', type: 'payment.succeeded', amount: 999 });

test('sign + verify round-trips', () => {
  const sig = sign(body, secret);
  assert.equal(verify(body, sig, secret), true);
});

test('rejects a tampered body', () => {
  const sig = sign(body, secret);
  assert.equal(verify(body + ' ', sig, secret), false);
});

test('rejects a wrong secret', () => {
  const sig = sign(body, secret);
  assert.equal(verify(body, sig, 'whsec_other'), false);
});

test('rejects missing signature / secret', () => {
  assert.equal(verify(body, '', secret), false);
  assert.equal(verify(body, sign(body, secret), ''), false);
});
