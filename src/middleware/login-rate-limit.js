'use strict';

const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 20;

/** ip -> { count, resetAt }. Single process, so an in-memory bucket is enough. */
const attempts = new Map();

function clientKey(req) {
  return req.ip || 'unknown';
}

/**
 * Small fixed-window limiter for the login route: 20 attempts per IP per
 * 10 minutes, then a 429 with Retry-After. Keeps credential stuffing slow
 * without needing an external store.
 */
function loginRateLimit(req, res, next) {
  const key = clientKey(req);
  const now = Date.now();
  const bucket = attempts.get(key);

  if (!bucket || bucket.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return next();
  }

  bucket.count += 1;
  if (bucket.count <= MAX_ATTEMPTS) {
    return next();
  }

  const retryAfter = Math.ceil((bucket.resetAt - now) / 1000);
  res.setHeader('Retry-After', String(retryAfter));
  res.locals.retryAfter = retryAfter;

  if (req.path.startsWith('/api/')) {
    return res.status(429).json({ error: 'too many attempts', retryAfter });
  }

  return res.status(429).render('login', {
    title: 'Sign in',
    values: { email: typeof req.body.email === 'string' ? req.body.email : '' },
    errors: {},
    formError: `Too many sign-in attempts. Try again in about ${Math.ceil(retryAfter / 60)} minutes.`,
    demo: require('../constants').DEMO_ACCOUNT,
  });
}

/** Test helper: forget all buckets. */
function resetRateLimit() {
  attempts.clear();
}

module.exports = { loginRateLimit, resetRateLimit };
