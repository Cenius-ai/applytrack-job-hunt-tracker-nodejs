'use strict';

/**
 * Single chokepoint for authentication: JSON callers get 401, browsers are sent
 * to /login with the page they asked for remembered so they land there after
 * signing in. Mounted on every route except GET/POST /login, /health and static
 * assets.
 */
function requireAuth(req, res, next) {
  if (req.session && req.session.userId) {
    return next();
  }

  const isApi = req.path === '/api' || req.path.startsWith('/api/');
  if (isApi) {
    return res.status(401).json({ error: 'authentication required' });
  }

  if (req.method === 'GET' && req.originalUrl && req.originalUrl !== '/login') {
    req.session.returnTo = req.originalUrl;
  }
  return res.redirect(302, '/login');
}

module.exports = { requireAuth };
