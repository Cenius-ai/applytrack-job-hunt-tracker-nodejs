'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const { useTempDatabase, bootApp, signedInAgent, tokenFor, signIn, csrfFrom } = require('./helpers');
const { computeStats } = require('../src/stats');
const { hashPassword } = require('../src/auth');

useTempDatabase('stats');
const { app, db, cleanup } = bootApp();

test.after(() => cleanup());

function demoUserId() {
  return db.prepare('SELECT id FROM users WHERE email = ?').get('cenius@cenius.ai').id;
}

test('the seeded demo data reports 12 applications, 8 responses and 67%', async () => {
  const stats = computeStats(db, demoUserId());

  assert.equal(stats.total, 12);
  assert.equal(stats.responded, 8);
  assert.equal(stats.responseRate, 67);
  assert.equal(stats.interviews, 4);
  assert.equal(stats.companies.length, 5);

  const summed = stats.stages.reduce((total, stage) => total + stage.count, 0);
  assert.equal(summed, 12);
  assert.deepEqual(
    stats.stages.map((stage) => stage.stage),
    ['applied', 'screening', 'interview', 'offer', 'rejected'],
  );
});

test('moving an application out of Applied raises the response count once', async () => {
  const agent = await signedInAgent(app);
  const applied = db
    .prepare("SELECT id FROM applications WHERE user_id = ? AND stage = 'applied' LIMIT 1")
    .get(demoUserId());
  const before = computeStats(db, demoUserId());

  const csrf = await tokenFor(agent);
  const moved = await agent
    .post(`/api/applications/${applied.id}/stage`)
    .set('x-csrf-token', csrf)
    .send({ stage: 'screening' });
  assert.equal(moved.status, 200);

  const after = computeStats(db, demoUserId());
  assert.equal(after.responded, before.responded + 1);
  assert.equal(after.responseRate, Math.round(((before.responded + 1) / before.total) * 100));

  // Moving it again must not count twice.
  await agent
    .post(`/api/applications/${applied.id}/stage`)
    .set('x-csrf-token', csrf)
    .send({ stage: 'interview' });
  const afterSecond = computeStats(db, demoUserId());
  assert.equal(afterSecond.responded, after.responded);
});

test('the per-company table matches the stored rows', async () => {
  const stats = computeStats(db, demoUserId());
  const meridian = stats.companies.find((company) => company.name === 'Meridian Health');

  assert.ok(meridian);
  assert.equal(meridian.applications, 2);
  assert.equal(meridian.responded, 0);
  assert.equal(meridian.rate, 0);

  const totalApplications = stats.companies.reduce((sum, company) => sum + company.applications, 0);
  assert.equal(totalApplications, stats.total);
});

test('GET /stats renders the numbers, the stages and the per-company table', async () => {
  const agent = await signedInAgent(app);
  const stats = computeStats(db, demoUserId());
  const response = await agent.get('/stats');

  assert.equal(response.status, 200);
  assert.match(response.text, new RegExp(`>${stats.total}<`));
  assert.match(response.text, new RegExp(`>${stats.responseRate}%<`));
  assert.match(response.text, /Meridian Health/);
  assert.match(response.text, /Response rate/);
  assert.doesNotMatch(response.text, /NaN/);
  assert.doesNotMatch(response.text, /undefined/);
});

test('an account with no applications sees 0% and the empty state', async () => {
  db.prepare('INSERT INTO users (email, username, password_hash) VALUES (?, ?, ?)').run(
    'fresh@example.com',
    'fresh',
    hashPassword('freshpass'),
  );

  const agent = request.agent(app);
  const page = await agent.get('/login');
  const login = await agent
    .post('/login')
    .type('form')
    .send({ _csrf: csrfFrom(page.text), email: 'fresh@example.com', password: 'freshpass' });
  assert.equal(login.status, 302);

  const empty = await agent.get('/stats');
  assert.equal(empty.status, 200);
  assert.match(empty.text, /No applications yet — add one on the board\./);
  assert.match(empty.text, /0%/);
  assert.doesNotMatch(empty.text, /NaN/);

  const board = await agent.get('/');
  assert.equal(board.status, 200);
  assert.match(board.text, /No applications yet — add your first one above\./);
});

test('every board column header carries a live count', async () => {
  const agent = await signedInAgent(app);
  const board = await agent.get('/');

  const counts = [...board.text.matchAll(/<span class="count" data-count>(\d+)<\/span>/g)].map((m) => Number(m[1]));
  assert.equal(counts.length, 5);
  assert.equal(
    counts.reduce((sum, n) => sum + n, 0),
    computeStats(db, demoUserId()).total,
  );
});
