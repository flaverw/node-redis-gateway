import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../src/rateLimit.js';

const t0 = Date.parse('2026-06-23T10:00:00.000Z');

test('first call is accepted and stamps the record', () => {
  const d = check(null, t0, { throttleMs: 25000, dailyCap: 5 });
  assert.equal(d.ok, true);
  assert.equal(d.record.usage.count, 1);
  assert.ok(d.record.lastSeenAt);
});

test('a second call within the throttle window is rejected (429)', () => {
  const first = check(null, t0, { throttleMs: 25000 });
  const second = check(first.record, t0 + 5000, { throttleMs: 25000 });
  assert.equal(second.ok, false);
  assert.equal(second.status, 429);
  assert.equal(second.reason, 'throttled');
  assert.equal(second.retryAfterMs, 20000);
});

test('a call after the throttle window is accepted', () => {
  const first = check(null, t0, { throttleMs: 25000 });
  const later = check(first.record, t0 + 25000, { throttleMs: 25000 });
  assert.equal(later.ok, true);
});

test('daily cap blocks further calls the same day', () => {
  let rec = null;
  const policy = { dailyCap: 3 };
  for (let i = 0; i < 3; i++) rec = check(rec, t0 + i * 1000, policy).record;
  const blocked = check(rec, t0 + 4000, policy);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'daily_cap');
});

test('the daily counter resets on a new day', () => {
  let rec = null;
  const policy = { dailyCap: 3 };
  for (let i = 0; i < 3; i++) rec = check(rec, t0 + i * 1000, policy).record;
  const nextDay = check(rec, t0 + 24 * 3600 * 1000, policy);
  assert.equal(nextDay.ok, true);
  assert.equal(nextDay.record.usage.count, 1);
});
