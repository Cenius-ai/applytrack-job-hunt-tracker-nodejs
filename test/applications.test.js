'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const { useTempDatabase, bootApp, signedInAgent, tokenFor } = require('./helpers');
const { hashPassword } = require('../src/auth');

useTempDatabase('applications');
const { app, db, cleanup } = bootApp();

test.after(() => cleanup());

function countApplicationsFor(userEmail) {
  return db
    .prepare(
      `SELECT COUNT(*) AS count
         FROM applications a JOIN users u ON u.id = a.user_id
        WHERE u.email = ?`,
    )
    .get(userEmail).count;
}

test('creating an application reuses a trimmed, case-insensitive company', async () => {
  const agent = await signedInAgent(app);

  const first = await agent
    .post('/applications')
    .type('form')
    .send({
      _csrf: await tokenFor(agent),
      role: 'Backend Engineer',
      company: 'acme ',
      applied_date: '2025-03-01',
    });

  assert.equal(first.status, 302);
  const firstId = Number(first.headers.location.split('/').pop());
  assert.ok(firstId > 0);

  const second = await agent
    .post('/applications')
    .type('form')
    .send({
      _csrf: await tokenFor(agent),
      role: 'Platform Lead',
      company: 'ACME',
      applied_date: '2025-02-20',
    });

  assert.equal(second.status, 302);

  const companies = db
    .prepare("SELECT id, name FROM companies WHERE name LIKE '%cme%' COLLATE NOCASE")
    .all();
  assert.equal(companies.length, 1, 'acme and ACME must share one company row');

  const rows = db
    .prepare('SELECT company_id FROM applications WHERE role IN (?, ?)')
    .all('Backend Engineer', 'Platform Lead');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].company_id, rows[1].company_id);

  const board = await agent.get('/');
  assert.match(board.text, /Backend Engineer/);
  assert.match(board.text, /Platform Lead/);
});

test('a created application survives a reload and shows on its detail page', async () => {
  const agent = await signedInAgent(app);
  const created = await agent
    .post('/applications')
    .type('form')
    .send({
      _csrf: await tokenFor(agent),
      role: 'Staff Data Engineer',
      company: 'Harbour Metrics',
      location: 'Remote (EU)',
      job_url: 'https://harbourmetrics.example/jobs/staff-data-engineer',
      applied_date: '2025-03-04',
    });

  assert.equal(created.status, 302);
  const id = Number(created.headers.location.split('/').pop());

  const reload = await agent.get('/');
  assert.match(reload.text, /Staff Data Engineer/);

  const detail = await agent.get(`/applications/${id}`);
  assert.equal(detail.status, 200);
  assert.match(detail.text, /Harbour Metrics/);
  assert.match(detail.text, /Remote \(EU\)/);
  assert.match(detail.text, /4 Mar 2025/);
});

test('invalid input re-renders the board at 400 with values and field messages', async () => {
  const agent = await signedInAgent(app);
  const response = await agent
    .post('/applications')
    .type('form')
    .send({
      _csrf: await tokenFor(agent),
      role: '',
      company: 'Kestrel Analytics',
      location: 'Berlin',
      applied_date: '2025-13-45',
    });

  assert.equal(response.status, 400);
  assert.match(response.text, /Role is required\./);
  assert.match(response.text, /Use a real date in YYYY-MM-DD format\./);
  // Everything the user typed is still there.
  assert.match(response.text, /value="Kestrel Analytics"/);
  assert.match(response.text, /value="Berlin"/);
});

test('editing an application saves the new values and the stage', async () => {
  const agent = await signedInAgent(app);
  const created = await agent
    .post('/applications')
    .type('form')
    .send({
      _csrf: await tokenFor(agent),
      role: 'Frontend Engineer',
      company: 'Aurora Systems',
      applied_date: '2025-02-10',
    });
  const id = Number(created.headers.location.split('/').pop());

  const update = await agent
    .post(`/applications/${id}`)
    .type('form')
    .send({
      _csrf: await tokenFor(agent, `/applications/${id}`),
      role: 'Senior Frontend Engineer',
      company: 'Aurora Systems',
      location: 'Lisbon',
      applied_date: '2025-02-11',
      stage: 'screening',
      interview_date: '',
      interview_kind: '',
    });

  assert.equal(update.status, 302);
  assert.equal(update.headers.location, `/applications/${id}`);

  const detail = await agent.get(`/applications/${id}`);
  assert.match(detail.text, /Senior Frontend Engineer/);
  assert.match(detail.text, /Lisbon/);
  assert.match(detail.text, /Screening/);

  const row = db.prepare('SELECT stage, responded_at FROM applications WHERE id = ?').get(id);
  assert.equal(row.stage, 'screening');
  assert.ok(row.responded_at, 'leaving applied must stamp responded_at');
});

test('an interview date and kind are saved together and cleared together', async () => {
  const agent = await signedInAgent(app);
  const created = await agent
    .post('/applications')
    .type('form')
    .send({
      _csrf: await tokenFor(agent),
      role: 'SRE',
      company: 'Meridian Health',
      applied_date: '2025-02-01',
      stage: 'interview',
    });
  const id = Number(created.headers.location.split('/').pop());

  await agent
    .post(`/applications/${id}`)
    .type('form')
    .send({
      _csrf: await tokenFor(agent, `/applications/${id}`),
      role: 'SRE',
      company: 'Meridian Health',
      applied_date: '2025-02-01',
      stage: 'interview',
      interview_date: '2025-03-04',
      interview_kind: 'technical',
    });

  const scheduled = await agent.get(`/applications/${id}`);
  assert.match(scheduled.text, /Technical interview/);
  assert.match(scheduled.text, /4 Mar 2025/);

  await agent
    .post(`/applications/${id}`)
    .type('form')
    .send({
      _csrf: await tokenFor(agent, `/applications/${id}`),
      role: 'SRE',
      company: 'Meridian Health',
      applied_date: '2025-02-01',
      stage: 'interview',
      // The browser clears the kind (and disables it) when the date is emptied.
      interview_date: '',
      interview_kind: '',
    });

  const cleared = await agent.get(`/applications/${id}`);
  assert.match(cleared.text, /No interview scheduled/);
  const row = db.prepare('SELECT interview_date, interview_kind FROM applications WHERE id = ?').get(id);
  assert.equal(row.interview_date, null);
  assert.equal(row.interview_kind, null);
});

test('a kind without a date is a field error, not a write', async () => {
  const agent = await signedInAgent(app);
  const created = await agent
    .post('/applications')
    .type('form')
    .send({
      _csrf: await tokenFor(agent),
      role: 'QA Engineer',
      company: 'Bright Harbor',
      applied_date: '2025-02-02',
    });
  const id = Number(created.headers.location.split('/').pop());

  const response = await agent
    .post(`/applications/${id}`)
    .type('form')
    .send({
      _csrf: await tokenFor(agent, `/applications/${id}`),
      role: 'QA Engineer',
      company: 'Bright Harbor',
      applied_date: '2025-02-02',
      stage: 'applied',
      interview_date: '',
      interview_kind: 'onsite',
    });

  assert.equal(response.status, 400);
  assert.match(response.text, /Add the interview date before picking a kind\./);
  const row = db.prepare('SELECT interview_kind FROM applications WHERE id = ?').get(id);
  assert.equal(row.interview_kind, null);
});

test('deleting an application removes it and returns to the board', async () => {
  const agent = await signedInAgent(app);
  const created = await agent
    .post('/applications')
    .type('form')
    .send({
      _csrf: await tokenFor(agent),
      role: 'Temp Role To Delete',
      company: 'Kestrel Analytics',
      applied_date: '2025-01-05',
    });
  const id = Number(created.headers.location.split('/').pop());

  const removed = await agent
    .post(`/applications/${id}/delete`)
    .type('form')
    .send({ _csrf: await tokenFor(agent, `/applications/${id}`) });

  assert.equal(removed.status, 302);
  assert.equal(removed.headers.location, '/');
  assert.equal(db.prepare('SELECT COUNT(*) AS c FROM applications WHERE id = ?').get(id).c, 0);

  const board = await agent.get('/');
  assert.doesNotMatch(board.text, /Temp Role To Delete/);
});

test('a missing application is a 404 rendered inside the app layout', async () => {
  const agent = await signedInAgent(app);
  const response = await agent.get('/applications/999999');

  assert.equal(response.status, 404);
  assert.match(response.text, /Application not found/);
  assert.match(response.text, /Back to the board/);
});

test("another user's application is invisible (404, never a leaked row)", async () => {
  db.prepare('INSERT INTO users (email, username, password_hash) VALUES (?, ?, ?)').run(
    'other@example.com',
    'other',
    hashPassword('otherpass'),
  );
  const otherId = db.prepare('SELECT id FROM users WHERE email = ?').get('other@example.com').id;
  const companyId = db.prepare('SELECT id FROM companies LIMIT 1').get().id;
  db.prepare(
    `INSERT INTO applications (user_id, company_id, role, applied_date, stage)
     VALUES (?, ?, ?, ?, 'applied')`,
  ).run(otherId, companyId, 'Someone Elses Secret Role', '2025-01-01');
  const foreignId = db.prepare("SELECT id FROM applications WHERE role = 'Someone Elses Secret Role'").get().id;

  const agent = await signedInAgent(app);
  const read = await agent.get(`/applications/${foreignId}`);
  assert.equal(read.status, 404);

  const write = await agent
    .post(`/applications/${foreignId}`)
    .type('form')
    .send({
      _csrf: await tokenFor(agent),
      role: 'Hijacked',
      company: 'Northwind Labs',
      applied_date: '2025-01-01',
      stage: 'offer',
    });
  assert.equal(write.status, 404);

  const del = await agent
    .post(`/applications/${foreignId}/delete`)
    .type('form')
    .send({ _csrf: await tokenFor(agent) });
  assert.equal(del.status, 404);

  const row = db.prepare('SELECT role FROM applications WHERE id = ?').get(foreignId);
  assert.equal(row.role, 'Someone Elses Secret Role');
  assert.equal(countApplicationsFor('other@example.com'), 1);
});
