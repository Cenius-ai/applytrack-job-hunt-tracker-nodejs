'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const { useTempDatabase, bootApp, csrfFrom, signIn } = require('./helpers');

useTempDatabase('auth');
const { app, db, cleanup } = bootApp();

test.after(() => cleanup());

test('GET /login renders the form and the demo credentials', async () => {
  const response = await request(app).get('/login');

  assert.equal(response.status, 200);
  assert.match(response.text, /Demo: cenius@cenius\.ai \/ cenius/);
  assert.match(response.text, /Use demo account/);
  // Selectors promised by .cenius/auth_contract.json
  assert.match(response.text, /<input id="email" name="email"/);
  assert.match(response.text, /type="password"/);
  assert.match(response.text, /<button class="btn btn--primary btn--block" type="submit"/);
});

test('/ serves a real HTML landing page to signed-out visitors', async () => {
  for (const path of ['/', '/index.html', '/home', '/app']) {
    const response = await request(app).get(path);
    assert.equal(response.status, 200, `${path} must answer 200 for an anonymous visitor`);
    assert.match(response.headers['content-type'], /text\/html/);
    assert.match(response.text, /applytrack/);
    assert.match(response.text, /Sign in to your board/);
    assert.match(response.text, /cenius@cenius\.ai/);
  }
});

test('gated pages redirect a signed-out visitor to /login', async () => {
  const detail = await request(app).get('/applications/1');
  assert.equal(detail.status, 302);
  assert.equal(detail.headers.location, '/login');

  const stats = await request(app).get('/stats');
  assert.equal(stats.status, 302);
  assert.equal(stats.headers.location, '/login');
});

test('an unauthenticated /api request gets a 401 JSON error', async () => {
  const response = await request(app)
    .post('/api/applications/1/stage')
    .send({ stage: 'screening' });

  assert.equal(response.status, 401);
  assert.equal(response.body.error, 'authentication required');
});

test('a login missing its CSRF token is rejected', async () => {
  const response = await request(app)
    .post('/login')
    .type('form')
    .send({ email: 'cenius@cenius.ai', password: 'cenius' });

  assert.equal(response.status, 403);
});

test('empty credentials are rejected per field without a server round trip', async () => {
  const agent = request.agent(app);
  const page = await agent.get('/login');
  const response = await agent
    .post('/login')
    .type('form')
    .send({ _csrf: csrfFrom(page.text), email: '', password: '' });

  assert.equal(response.status, 400);
  assert.match(response.text, /Email is required\./);
  assert.match(response.text, /Password is required\./);
});

test('a wrong password gets one non-enumerating message and keeps the email', async () => {
  const agent = request.agent(app);
  const response = await signIn(agent, { password: 'nope' });

  assert.equal(response.status, 401);
  assert.match(response.text, /Email or password is incorrect\./);
  assert.match(response.text, /value="cenius@cenius\.ai"/);
  // The same message for an account that does not exist at all.
  const missing = await signIn(request.agent(app), { email: 'nobody@example.com' });
  assert.equal(missing.status, 401);
  assert.match(missing.text, /Email or password is incorrect\./);
});

test('the demo account signs in and lands on the board', async () => {
  const agent = request.agent(app);
  const login = await signIn(agent);

  assert.equal(login.status, 302);
  assert.equal(login.headers.location, '/');

  const board = await agent.get('/');
  assert.equal(board.status, 200);
  assert.match(board.text, /Application board/);
  assert.match(board.text, /cenius@cenius\.ai/);

  const stats = await agent.get('/stats');
  assert.equal(stats.status, 200);
});

test('the username also works as the login identifier', async () => {
  const response = await signIn(request.agent(app), { email: 'cenius' });
  assert.equal(response.status, 302);
});

test('logout destroys the session and re-walls the app', async () => {
  const agent = request.agent(app);
  await signIn(agent);
  const board = await agent.get('/');
  const token = csrfFrom(board.text);

  const logout = await agent.post('/logout').type('form').send({ _csrf: token });
  assert.equal(logout.status, 302);
  assert.equal(logout.headers.location, '/login');

  const after = await agent.get('/');
  assert.equal(after.status, 200);
  assert.match(after.text, /Sign in to your board/);

  const gated = await agent.get('/stats');
  assert.equal(gated.status, 302);
  assert.equal(gated.headers.location, '/login');
});

test('the session cookie is httpOnly and sameSite=lax', async () => {
  const agent = request.agent(app);
  const page = await agent.get('/login');
  const cookie = page.headers['set-cookie'].join(';');

  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Lax/i);
  assert.doesNotMatch(cookie, /Secure/i);
});

test('passwords are stored as salted scrypt hashes, never plaintext', () => {
  const user = db.prepare('SELECT email, password_hash FROM users WHERE email = ?').get('cenius@cenius.ai');
  assert.ok(user);
  assert.notEqual(user.password_hash, 'cenius');
  assert.match(user.password_hash, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
});
