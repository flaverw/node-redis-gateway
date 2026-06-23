/**
 * HMAC webhook signature verification — pure helpers on node:crypto.
 * No framework, no network: trivially unit-testable.
 * @module hmac
 */
import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Compute the hex HMAC-SHA256 of a raw payload.
 * @param {string|Buffer} rawBody  Exact bytes received (never the re-serialised object).
 * @param {string} secret
 * @returns {string} hex digest
 */
export function sign(rawBody, secret) {
  return createHmac('sha256', secret).update(rawBody).digest('hex');
}

/**
 * Constant-time verification of a webhook signature.
 * @param {string|Buffer} rawBody    Exact received bytes.
 * @param {string} signature         Signature sent by the provider (hex).
 * @param {string} secret            Shared secret.
 * @returns {boolean}
 */
export function verify(rawBody, signature, secret) {
  if (!signature || !secret) return false;
  const expected = sign(rawBody, secret);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(String(signature), 'utf8');
  if (a.length !== b.length) return false; // timingSafeEqual requires equal lengths
  return timingSafeEqual(a, b);
}
