/**
 * API-key authentication middleware (Express).
 * @module auth
 */

/**
 * @param {{keys?:string}} opts  Comma-separated list of accepted keys (from env).
 *                               Empty list = accept any non-empty key (dev mode).
 * @returns {import('express').RequestHandler}
 */
export function apiKeyAuth({ keys } = {}) {
  const allowed = new Set(String(keys || '').split(',').map((s) => s.trim()).filter(Boolean));
  return (req, res, next) => {
    const key = req.header('x-api-key');
    if (!key || (allowed.size > 0 && !allowed.has(key))) {
      return res.status(401).json({ error: 'invalid_api_key' });
    }
    req.apiKey = key;
    next();
  };
}
