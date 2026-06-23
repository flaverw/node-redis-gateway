/**
 * Tiny JSON store with two interchangeable backends:
 *  - Redis (via ioredis) for production,
 *  - in-memory for tests / local dev.
 * Both expose the same async interface: getJSON, setJSON, close.
 * @module redisStore
 */

/**
 * Redis-backed store. ioredis is imported lazily so this module loads even when
 * the dependency is absent (e.g. while running the pure unit tests).
 * @param {string} [url=process.env.REDIS_URL]
 */
export async function createRedisStore(url = process.env.REDIS_URL) {
  const { default: Redis } = await import('ioredis');
  const redis = new Redis(url);
  return {
    async getJSON(key) {
      const v = await redis.get(key);
      return v ? JSON.parse(v) : null;
    },
    async setJSON(key, value, ttlSeconds) {
      const s = JSON.stringify(value);
      if (ttlSeconds) await redis.set(key, s, 'EX', ttlSeconds);
      else await redis.set(key, s);
    },
    async close() {
      await redis.quit();
    },
  };
}

/** In-memory store with the same interface — handy for tests and local runs. */
export function createMemoryStore() {
  const m = new Map();
  return {
    async getJSON(key) {
      return m.has(key) ? JSON.parse(m.get(key)) : null;
    },
    async setJSON(key, value) {
      m.set(key, JSON.stringify(value));
    },
    async close() {
      m.clear();
    },
  };
}
