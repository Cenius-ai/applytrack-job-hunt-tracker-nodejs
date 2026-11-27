'use strict';

const path = require('node:path');
const express = require('express');
const session = require('express-session');

const { PROJECT_ROOT } = require('./db');
const { securityHeaders } = require('./middleware/security-headers');
const { requireAuth } = require('./middleware/require-auth');
const { attachCsrfToken, verifyCsrf } = require('./middleware/csrf');
const { STAGES, STAGE_LABELS, INTERVIEW_KINDS, INTERVIEW_KIND_LABELS, DEMO_ACCOUNT, stageLabel, interviewKindLabel } = require('./constants');
const { formatDate, percent } = require('./format');
const { safeHttpUrl } = require('./validate');

// A single dev-only fallback so a fresh clone (no .env) boots. install.sh writes
// a real random SESSION_SECRET into .env for any real deployment.
const DEV_SESSION_SECRET = 'cenius-dev-3f7a91c4b2d8e605';
const SESSION_COOKIE = 'applytrack.sid';
const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function createApp() {
  const app = express();

  app.set('view engine', 'ejs');
  app.set('views', path.join(PROJECT_ROOT, 'views'));
  app.disable('x-powered-by');

  app.use(securityHeaders);
  app.use(
    express.static(path.join(PROJECT_ROOT, 'public'), {
      maxAge: '1h',
      fallthrough: true,
    }),
  );
  // The Hanken Grotesk woff2 files ship with the app via @fontsource (declared
  // dependency) so typography works with no network access at runtime.
  app.use(
    '/fonts',
    express.static(path.join(PROJECT_ROOT, 'node_modules', '@fontsource', 'hanken-grotesk', 'files'), {
      maxAge: '30d',
      immutable: true,
      fallthrough: true,
    }),
  );

  app.use(express.urlencoded({ extended: false, limit: '64kb' }));
  app.use(express.json({ limit: '64kb' }));

  app.use(
    session({
      name: SESSION_COOKIE,
      secret: process.env.SESSION_SECRET || DEV_SESSION_SECRET,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        // The app is used over plain HTTP when self-hosted behind a proxy that
        // terminates TLS; a Secure cookie would be silently dropped there.
        secure: false,
        maxAge: ONE_WEEK_MS,
      },
    }),
  );

  app.locals.STAGES = STAGES;
  app.locals.STAGE_LABELS = STAGE_LABELS;
  app.locals.INTERVIEW_KINDS = INTERVIEW_KINDS;
  app.locals.INTERVIEW_KIND_LABELS = INTERVIEW_KIND_LABELS;
  app.locals.DEMO_ACCOUNT = DEMO_ACCOUNT;
  app.locals.stageLabel = stageLabel;
  app.locals.interviewKindLabel = interviewKindLabel;
  app.locals.formatDate = formatDate;
  app.locals.percent = percent;
  app.locals.safeHttpUrl = safeHttpUrl;
  app.locals.productName = 'Applytrack';

  // Per-request view context: the signed-in identity, the active nav item and
  // any one-shot flash message.
  app.use((req, res, next) => {
    const userId = req.session && req.session.userId;
    res.locals.currentUser = userId ? { id: userId, email: req.session.userEmail } : null;
    res.locals.currentPath = req.path;
    res.locals.flash = (req.session && req.session.flash) || null;
    if (req.session && req.session.flash) delete req.session.flash;
    next();
  });

  app.use(attachCsrfToken);

  app.get('/health', (req, res) => res.type('text/plain').send('ok'));

  // Login/logout verify their own CSRF token so that an unauthenticated request
  // to an /api route answers 401 before any token check.
  // Public entry points: a real HTML page for signed-out visitors (the board
  // lives behind /login), aliases that resolve to the same page, and the board
  // itself once a session exists.
  const ENTRY_PATHS = ['/', '/index.html', '/home', '/app'];
  app.get(ENTRY_PATHS, (req, res, next) => {
    const signedIn = Boolean(req.session && req.session.userId);
    if (signedIn) {
      return req.path === '/' ? next() : res.redirect(302, '/');
    }
    return res.render('landing', { title: 'Track your job hunt' });
  });

  app.use('/', require('./routes/auth'));
  app.use('/', requireAuth);
  app.use(verifyCsrf);
  app.use('/', require('./routes/board'));
  app.use('/', require('./routes/applications'));
  app.use('/', require('./routes/api-applications'));
  app.use('/', require('./routes/companies'));
  app.use('/', require('./routes/stats'));

  app.use((req, res) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'not found' });
    }
    return res.status(404).render('error', {
      title: 'Page not found',
      status: 404,
      heading: 'Page not found',
      message: 'That page does not exist. Head back to the board to keep tracking your applications.',
    });
  });

  // eslint-disable-next-line no-unused-vars -- Express identifies error handlers by arity.
  app.use((error, req, res, next) => {
    console.error(`[applytrack] ${req.method} ${req.originalUrl} failed:`, error && error.stack ? error.stack : error);
    if (res.headersSent) return next(error);
    if (req.path === '/api' || req.path.startsWith('/api/')) {
      return res.status(500).json({ error: 'internal server error' });
    }
    return res.status(500).render('error', {
      title: 'Something went wrong',
      status: 500,
      heading: 'Something went wrong',
      message: 'The page could not be loaded. Try again in a moment.',
    });
  });

  return app;
}

module.exports = { createApp };
