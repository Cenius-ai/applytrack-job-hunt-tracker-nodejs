'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { useTempDatabase } = require('./helpers');

useTempDatabase('seed');

const { getDb } = require('../src/db');
const { seed, isDatabaseEmpty } = require('../src/seed');

const db = getDb();

function counts() {
  return {
    users: db.prepare('SELECT COUNT(*) AS c FROM users').get().c,
    companies: db.prepare('SELECT COUNT(*) AS c FROM companies').get().c,
    applications: db.prepare('SELECT COUNT(*) AS c FROM applications').get().c,
    contacts: db.prepare('SELECT COUNT(*) AS c FROM contacts').get().c,
  };
}

test('an empty database is seeded with the demo user and the full demo dataset', () => {
  assert.equal(isDatabaseEmpty(db), true);

  const result = seed(db);
  assert.equal(result.skipped, false);

  const rows = counts();
  assert.equal(rows.users, 1);
  assert.equal(rows.companies, 5);
  assert.equal(rows.applications, 12);
  assert.equal(rows.contacts, 6);
});

test('the seeded applications cover all five stages with interviews and contacts', () => {
  const stages = db.prepare('SELECT DISTINCT stage FROM applications ORDER BY stage').all().map((r) => r.stage);
  assert.deepEqual(stages.sort(), ['applied', 'interview', 'offer', 'rejected', 'screening']);

  const interviews = db
    .prepare('SELECT COUNT(*) AS c FROM applications WHERE interview_date IS NOT NULL AND interview_kind IS NOT NULL')
    .get().c;
  assert.ok(interviews >= 3, 'at least three applications carry an interview date and kind');

  const companiesWithContacts = db
    .prepare('SELECT COUNT(DISTINCT company_id) AS c FROM contacts')
    .get().c;
  assert.ok(companiesWithContacts >= 2, 'contacts are spread over at least two companies');

  const orphanCompanies = db
    .prepare('SELECT COUNT(*) AS c FROM companies WHERE id NOT IN (SELECT DISTINCT company_id FROM applications)')
    .get().c;
  assert.equal(orphanCompanies, 0, 'every company is reachable from an application');
});

test('seeding twice is a no-op (the demo user is created once)', () => {
  const before = counts();
  const second = seed(db);

  assert.equal(second.skipped, true);
  assert.deepEqual(counts(), before);
  assert.equal(db.prepare('SELECT COUNT(*) AS c FROM users WHERE email = ?').get('cenius@cenius.ai').c, 1);
});

test('the guard also skips when a user exists but no applications do', () => {
  // Delete every application (users and companies stay) — the sole remaining
  // half of the all-or-nothing guard must still skip the demo rows.
  db.prepare('DELETE FROM applications').run();

  const before = counts();
  assert.equal(before.users, 1);
  assert.equal(before.applications, 0);

  const result = seed(db);

  assert.equal(result.skipped, true);
  assert.deepEqual(counts(), before);
});
