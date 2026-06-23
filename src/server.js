/**
 * Sample API gateway: API-key auth → Redis-backed rate limiting → routing,
 * plus an HMAC-verified webhook endpoint.
 *
 * Mirrors the classic "poker gateway" shape: authentication, rate limiting,
 * routing, and signed inbound events.
 * @module server
 */
import express from 'express';
import { apiKeyAuth } from './auth.js';
import { check } from './rateLimit.js';
import { verify } from './hmac.js';
import { createMemoryStore } from './redisStore.js';

/**
 * Build the gateway app.
 * @param {{store?:object, policy?:{throttleMs:number,dailyCap:number}}} [opts]
 * @returns {{app:import('express').Express, store:object}}
 */
export function createGateway(opts = {}) {
  const store = opts.store || createMemoryStore();
  const policy = opts.policy || {
    throttleMs: Number(process.env.THROTTLE_MS || 0),
    dailyCap: Number(process.env.DAILY_CAP || 0),
  };
  const app = express();

  // Liveness.
  app.get('/health', (_req, res) => res.json({ ok: true }));

  // Inbound webhook: read the RAW body, verify the HMAC signature, then handle.
  app.post('/webhook', express.raw({ type: '*/*' }), (req, res) => {
    const sig = req.header('x-signature');
    if (!verify(req.body, sig, process.env.WEBHOOK_SECRET || '')) {
      return res.status(401).json({ error: 'bad_signature' });
    }
    // const event = JSON.parse(req.body.toString('utf8')); // handle event here
    res.json({ ok: true });
  });

  // Rate-limited API behind key auth.
  const api = express.Router();
  api.use(express.json());
  api.use(apiKeyAuth({ keys: process.env.API_KEYS || '' }));
  api.use(async (req, res, next) => {
    try {
      const key = `rl:${req.apiKey}`;
      const decision = check(await store.getJSON(key), Date.now(), policy);
      await store.setJSON(key, decision.record);
      if (!decision.ok) {
        if (decision.retryAfterMs) res.set('Retry-After', String(Math.ceil(decision.retryAfterMs / 1000)));
        return res.status(decision.status || 429).json({ error: decision.reason, retryAfterMs: decision.retryAfterMs || 0 });
      }
      next();
    } catch (err) {
      next(err);
    }
  });
  api.get('/ping', (_req, res) => res.json({ pong: true }));

  app.use('/api', api);
  return { app, store };
}
