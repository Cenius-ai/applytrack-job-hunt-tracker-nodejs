'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const { useTempDatabase, bootApp, signedInAgent, tokenFor } = require('./helpers');

useTempDatabase('companies');
const { app, db, cleanup } = bootApp();

test.after(() => cleanup());

function companyIdByName(name) {
  return db.prepare('SELECT id FROM companies WHERE name = ? COLLATE NOCASE').get(name).id;
}

test('the company page lists its applications and shared contacts', async () => {
  const agent = await signedInAgent(app);
  const id = companyIdByName('Northwind Labs');

  const response = await agent.get(`/companies/${id}`);
  assert.equal(response.status, 200);
  assert.match(response.text, /Northwind Labs/);
  assert.match(response.text, /Staff Engineer, Payments/);
  assert.match(response.text, /Dana Ruiz/);
});

test('a company with no contacts shows the inviting empty state', async () => {
  const agent = await signedInAgent(app);
  const id = db
    .prepare('SELECT id FROM companies WHERE id NOT IN (SELECT DISTINCT company_id FROM contacts) LIMIT 1')
    .get().id;

  const response = await agent.get(`/companies/${id}`);
  assert.equal(response.status, 200);
  assert.match(response.text, /No contacts yet — add the recruiter or hiring manager you spoke to\./);
});

test('adding a contact persists and is visible from every application at that company', async () => {
  const agent = await signedInAgent(app);
  const id = companyIdByName('Aurora Systems');

  const created = await agent
    .post(`/companies/${id}/contacts`)
    .type('form')
    .send({
      _csrf: await tokenFor(agent, `/companies/${id}`),
      name: 'Dana Ruiz',
      role: 'Recruiter',
      email: 'dana@acme.test',
      linkedin_url: 'https://www.linkedin.com/in/dana-ruiz',
    });

  assert.equal(created.status, 302);
  assert.equal(created.headers.location, `/companies/${id}#contacts`);

  const page = await agent.get(`/companies/${id}`);
  assert.match(page.text, /Dana Ruiz/);
  assert.match(page.text, /dana@acme\.test/);

  const count = db.prepare('SELECT COUNT(*) AS c FROM contacts WHERE company_id = ?').get(id).c;
  assert.equal(count, 3);

  // Two applications at the same employer share the one company row and its list.
  const applications = db.prepare('SELECT id FROM applications WHERE company_id = ? LIMIT 2').all(id);
  assert.equal(applications.length, 2);
  const detail = await agent.get(`/applications/${applications[0].id}`);
  assert.match(detail.text, /Dana Ruiz/);
});

test('an invalid email is a field error and nothing is saved', async () => {
  const agent = await signedInAgent(app);
  const id = companyIdByName('Bright Harbor');
  const before = db.prepare('SELECT COUNT(*) AS c FROM contacts WHERE company_id = ?').get(id).c;

  const response = await agent
    .post(`/companies/${id}/contacts`)
    .type('form')
    .send({
      _csrf: await tokenFor(agent, `/companies/${id}`),
      name: 'Broken Email',
      role: 'Recruiter',
      email: 'not-an-email',
    });

  assert.equal(response.status, 400);
  assert.match(response.text, /That does not look like an email address\./);
  assert.match(response.text, /value="Broken Email"/);
  assert.equal(db.prepare('SELECT COUNT(*) AS c FROM contacts WHERE company_id = ?').get(id).c, before);
});

test('a missing name is rejected', async () => {
  const agent = await signedInAgent(app);
  const id = companyIdByName('Bright Harbor');

  const response = await agent
    .post(`/companies/${id}/contacts`)
    .type('form')
    .send({ _csrf: await tokenFor(agent, `/companies/${id}`), name: '   ', email: '' });

  assert.equal(response.status, 400);
  assert.match(response.text, /Name is required\./);
});

test('removing a contact deletes it and returns to the company page', async () => {
  const agent = await signedInAgent(app);
  const id = companyIdByName('Kestrel Analytics');
  const contact = db.prepare('SELECT id, name FROM contacts WHERE company_id = ? LIMIT 1').get(id);

  const removed = await agent
    .post(`/contacts/${contact.id}/delete`)
    .type('form')
    .send({ _csrf: await tokenFor(agent, `/companies/${id}`) });

  assert.equal(removed.status, 302);
  assert.equal(removed.headers.location, `/companies/${id}#contacts`);
  assert.equal(db.prepare('SELECT COUNT(*) AS c FROM contacts WHERE id = ?').get(contact.id).c, 0);

  const page = await agent.get(`/companies/${id}`);
  // The name may still appear in the "Removed …" flash, but the row is gone.
  assert.doesNotMatch(page.text, /yuki\.tanaka@kestrelanalytics\.example/);
  assert.match(page.text, /No contacts yet — add the recruiter or hiring manager you spoke to\./);
});

test('an unknown company is a 404 inside the app layout', async () => {
  const agent = await signedInAgent(app);
  const response = await agent.get('/companies/999999');
  assert.equal(response.status, 404);
  assert.match(response.text, /Company not found/);
});
