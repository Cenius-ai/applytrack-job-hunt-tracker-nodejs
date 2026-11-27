'use strict';

const crypto = require('node:crypto');

const TOKEN_BYTES = 32;

/** Issue a per-session CSRF token and expose it to every rendered view. */
function attachCsrfToken(req, res, next) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(TOKEN_BYTES).toString('hex');
  }
  res.locals.csrfToken = req.session.csrfToken;
  next();
}

function tokensMatch(provided, expected) {
  if (typeof provided !== 'string' || typeof expected !== 'string') return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Reject any state-changing request that does not carry the session token. */
function verifyCsrf(req, res, next) {
  if (req.method !== 'POST') return next();

  const provided = (req.body && req.body._csrf) || req.get('x-csrf-token');
  if (tokensMatch(provided, req.session.csrfToken)) {
    return next();
  }
  return res.status(403).render('error', {
    title: 'Session expired',
    status: 403,
    heading: 'Your session expired',
    message: 'This form was submitted without a valid session token. Reload the page and try again.',
  });
}

module.exports = { attachCsrfToken, verifyCsrf };
