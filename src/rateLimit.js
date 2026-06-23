/**
 * Rate limiting & daily quota — pure decision logic, decoupled from any store.
 *
 * The decision is a pure function of (current record, now, policy). The caller
 * persists the returned `record` wherever it likes (Redis, memory, …). This keeps
 * the core trivially testable and the storage swappable.
 * @module rateLimit
 */

/**
 * @typedef {Object} Record
 * @property {string} [lastSeenAt]   ISO timestamp of the previous accepted call.
 * @property {{day:string, count:number}} [usage]  Per-day counter.
 *
 * @typedef {Object} Policy
 * @property {number} [throttleMs=0]  Minimum delay between two accepted calls.
 * @property {number} [dailyCap=0]    Max accepted calls per day (0 = unlimited).
 *
 * @typedef {Object} Decision
 * @property {boolean} ok
 * @property {number} [status]        Suggested HTTP status when rejected.
 * @property {string} [reason]
 * @property {number} [retryAfterMs]
 * @property {Record} record          Record to persist (updated on accept).
 */

const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);

/**
 * Decide whether a call is allowed, and return the record to persist.
 * @param {Record|null} record
 * @param {number} nowMs
 * @param {Policy} policy
 * @returns {Decision}
 */
export function check(record, nowMs, policy = {}) {
  const throttleMs = policy.throttleMs || 0;
  const dailyCap = policy.dailyCap || 0;
  const rec = record ? { ...record } : {};

  // 1) Throttle: minimum delay between two accepted calls.
  if (throttleMs > 0 && rec.lastSeenAt) {
    const elapsed = nowMs - Date.parse(rec.lastSeenAt);
    if (elapsed >= 0 && elapsed < throttleMs) {
      return { ok: false, status: 429, reason: 'throttled', retryAfterMs: throttleMs - elapsed, record: rec };
    }
  }

  // 2) Daily quota.
  const today = dayOf(nowMs);
  if (!rec.usage || rec.usage.day !== today) rec.usage = { day: today, count: 0 };
  if (dailyCap > 0 && rec.usage.count >= dailyCap) {
    return { ok: false, status: 429, reason: 'daily_cap', record: rec };
  }

  // Accept: bump counters.
  rec.usage.count += 1;
  rec.lastSeenAt = new Date(nowMs).toISOString();
  return { ok: true, record: rec };
}
