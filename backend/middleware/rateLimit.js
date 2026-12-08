// Simple in-memory rate limiter for upload endpoints (additive, lightweight)
const windowMs = 60 * 1000; // 1 minute
const maxPerWindow = 20; // max requests per IP per window
const buckets = new Map();

function rateLimit(req, res, next) {
  try {
    const ip = req.ip || req.connection.remoteAddress || 'unknown';
    const now = Date.now();
    let state = buckets.get(ip);
    if (!state || now - state.start > windowMs) {
      state = { start: now, count: 0 };
      buckets.set(ip, state);
    }
    state.count++;
    if (state.count > maxPerWindow) {
      const err = new Error('RATE_LIMIT_EXCEEDED')
      err.status = 429
      return next(err)
    }
    next()
  } catch (e) { next(e) }
}

module.exports = rateLimit
