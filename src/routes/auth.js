'use strict';

const crypto = require('node:crypto');
const express = require('express');

const { getDb } = require('../db');
const { findUserByIdentifier, verifyPassword } = require('../auth');
const { validateLogin } = require('../validate');
const { DEMO_ACCOUNT } = require('../constants');
const { verifyCsrf } = require('../middleware/csrf');
const { loginRateLimit } = require('../middleware/login-rate-limit');

const router = express.Router();
const SESSION_COOKIE = 'applytrack.sid';

const GENERIC_LOGIN_ERROR = 'Email or password is incorrect.';

/** Only same-origin, relative paths are accepted as a post-login destination. */
function safeReturnTo(value) {
  if (typeof value !== 'string') return '/';
  if (!value.startsWith('/') || value.startsWith('//')) return '/';
  return value;
}

function renderLogin(res, { status = 200, email = '', errors = {}, formError = null } = {}) {
  return res.status(status).render('login', {
    title: 'Sign in',
    values: { email: email },
    errors,
    formError,
    demo: DEMO_ACCOUNT,
  });
}

router.get('/login', (req, res) => {
  if (req.session && req.session.userId) {
    return res.redirect(302, '/');
  }
  return renderLogin(res);
});

router.post('/login', verifyCsrf, loginRateLimit, (req, res, next) => {
  const { values, errors } = validateLogin(req.body);
  if (Object.keys(errors).length > 0) {
    return renderLogin(res, { status: 400, email: values.identifier, errors });
  }

  const db = getDb();
  const user = findUserByIdentifier(db, values.identifier);
  const passwordOk = user ? verifyPassword(values.password, user.password_hash) : false;
  if (!user || !passwordOk) {
    // One non-enumerating message, whether the account exists or not.
    return renderLogin(res, { status: 401, email: values.identifier, formError: GENERIC_LOGIN_ERROR });
  }

  const destination = safeReturnTo(req.session.returnTo);
  // Rotate the session id on login to defeat session fixation.
  return req.session.regenerate((regenerateError) => {
    if (regenerateError) return next(regenerateError);
    req.session.userId = user.id;
    req.session.userEmail = user.email;
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
    return req.session.save((saveError) => {
      if (saveError) return next(saveError);
      return res.redirect(302, destination);
    });
  });
});

router.post('/logout', verifyCsrf, (req, res, next) => {
  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie(SESSION_COOKIE);
    return res.redirect(302, '/login');
  });
});

module.exports = router;
