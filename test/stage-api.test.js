'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const { useTempDatabase, bootApp, signedInAgent, tokenFor } = require('./helpers');
const { hashPassword } = require('../src/auth');

useTempDatabase('stage-api');
const { app, db, cleanup } = bootApp();

test.after(() => cleanup());

async function createApplication(agent, overrides = {}) {
  const response = await agent
    .post('/applications')
    .type('form')
    .send({
      _csrf: await tokenFor(agent),
      role: 'API Test Role',
      company: 'Aurora Systems',
      applied_date: '2025-02-14',
      ...overrides,
    });
  assert.equal(response.status, 302);
  return Number(response.headers.location.split('/').pop());
}

test('POST /api/applications/:id/stage moves the card and stamps responded_at once', async () => {
  const agent = await signedInAgent(app);
  const id = await createApplication(agent);
  const csrf = await tokenFor(agent);

  const first = await agent
    .post(`/api/applications/${id}/stage`)
    .set('x-csrf-token', csrf)
    .send({ stage: 'screening' });

  assert.equal(first.status, 200);
  assert.equal(first.body.id, id);
  assert.equal(first.body.stage, 'screening');
  assert.ok(first.body.responded_at, 'leaving applied stamps a response date');
  const stampedAt = first.body.responded_at;

  const second = await agent
    .post(`/api/applications/${id}/stage`)
    .set('x-csrf-token', csrf)
    .send({ stage: 'interview' });

  assert.equal(second.status, 200);
  assert.equal(second.body.stage, 'interview');
  assert.equal(second.body.responded_at, stampedAt, 'responded_at is never overwritten');

  const board = await agent.get('/');
  assert.match(board.text, /API Test Role/);
  const row = db.prepare('SELECT stage FROM applications WHERE id = ?').get(id);
  assert.equal(row.stage, 'interview');
});

test('an unknown stage is a 400 and nothing changes', async () => {
  const agent = await signedInAgent(app);
  const id = await createApplication(agent, { role: 'Ghosted Role' });
  const before = db.prepare('SELECT stage FROM applications WHERE id = ?').get(id).stage;

  const response = await agent
    .post(`/api/applications/${id}/stage`)
    .set('x-csrf-token', await tokenFor(agent))
    .send({ stage: 'ghosted' });

  assert.equal(response.status, 400);
  assert.equal(response.body.error, 'Unknown stage.');
  assert.equal(db.prepare('SELECT stage FROM applications WHERE id = ?').get(id).stage, before);
});

test('the stage endpoint refuses a foreign row and a missing token', async () => {
  db.prepare('INSERT INTO users (email, username, password_hash) VALUES (?, ?, ?)').run(
    'other@example.com',
    'other',
    hashPassword('otherpass'),
  );
  const otherId = db.prepare('SELECT id FROM users WHERE email = ?').get('other@example.com').id;
  const companyId = db.prepare('SELECT id FROM companies LIMIT 1').get().id;
  db.prepare(
    "INSERT INTO applications (user_id, company_id, role, applied_date, stage) VALUES (?, ?, 'Foreign Role', '2025-01-01', 'applied')",
  ).run(otherId, companyId);
  const foreignId = db.prepare("SELECT id FROM applications WHERE role = 'Foreign Role'").get().id;

  const agent = await signedInAgent(app);
  const csrf = await tokenFor(agent);

  const forbidden = await agent
    .post(`/api/applications/${foreignId}/stage`)
    .set('x-csrf-token', csrf)
    .send({ stage: 'offer' });
  assert.equal(forbidden.status, 404);
  assert.equal(db.prepare('SELECT stage FROM applications WHERE id = ?').get(foreignId).stage, 'applied');

  const noToken = await agent
    .post(`/api/applications/${foreignId}/stage`)
    .send({ stage: 'offer' });
  assert.equal(noToken.status, 403);
});

test('the plain-form fallback moves a card without JavaScript', async () => {
  const agent = await signedInAgent(app);
  const id = await createApplication(agent, { role: 'No JS Role' });

  const response = await agent
    .post(`/applications/${id}/stage`)
    .type('form')
    .send({ _csrf: await tokenFor(agent), stage: 'offer' });

  assert.equal(response.status, 302);
  assert.equal(response.headers.location, '/');

  const board = await agent.get('/');
  assert.match(board.text, /No JS Role/);
  const row = db.prepare('SELECT stage FROM applications WHERE id = ?').get(id);
  assert.equal(row.stage, 'offer');
});
