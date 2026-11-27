'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

/** Point DB_PATH at a throwaway SQLite file before any module touches the DB. */
function useTempDatabase(label) {
  const file = path.join(os.tmpdir(), `applytrack-${label}-${process.pid}-${Date.now()}.sqlite`);
  process.env.DB_PATH = file;
  process.env.SESSION_SECRET = 'cenius-dev-test-session-secret-0123456789abcdef';
  return file;
}

/** Open the temp database, seed the demo data and build the Express app. */
function bootApp() {
  const { getDb, closeDb } = require('../src/db');
  const { seed } = require('../src/seed');
  const { createApp } = require('../src/app');

  const db = getDb();
  const seedResult = seed(db);
  const app = createApp();

  const cleanup = () => {
    const file = process.env.DB_PATH;
    closeDb();
    for (const suffix of ['', '-wal', '-shm']) {
      try {
        fs.unlinkSync(file + suffix);
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
  };

  return { app, db, seedResult, cleanup };
}

function csrfFrom(html) {
  const match = /name="_csrf" value="([^"]+)"/.exec(html);
  if (!match) throw new Error('no CSRF token found in the rendered page');
  return match[1];
}

/** Fetch a page, pull its CSRF token, then submit the login form. */
async function signIn(agent, { email = 'cenius@cenius.ai', password = 'cenius' } = {}) {
  const page = await agent.get('/login');
  const token = csrfFrom(page.text);
  return agent.post('/login').type('form').send({ _csrf: token, email, password });
}

/** Signed-in supertest agent, ready to request authenticated pages. */
async function signedInAgent(app, credentials) {
  const agent = require('supertest').agent(app);
  const response = await signIn(agent, credentials);
  if (response.status !== 302) {
    throw new Error(`login failed with status ${response.status}`);
  }
  return agent;
}

/** Current CSRF token for an already authenticated agent. */
async function tokenFor(agent, url = '/') {
  const page = await agent.get(url);
  return csrfFrom(page.text);
}

module.exports = { useTempDatabase, bootApp, csrfFrom, signIn, signedInAgent, tokenFor };
