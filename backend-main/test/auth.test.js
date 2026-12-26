const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');

process.env.NODE_ENV = 'test';
process.env.MONGODB_CONNECT_URI = 'mongodb://127.0.0.1:27017/happycrackers-test';
process.env.ADMIN_USERNAME = 'admin';
process.env.ADMIN_PASSWORD = 'a-secure-test-password';
process.env.SESSION_SECRET = 'test-session-secret-with-at-least-32-characters';
process.env.ALLOWED_ORIGINS = 'http://localhost:3000';

const { createApp } = require('../src/app');

let server;
let baseUrl;

before(async () => {
  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test('health check is public', async () => {
  const response = await fetch(`${baseUrl}/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok' });
});

test('admin identity requires a valid session cookie', async () => {
  const response = await fetch(`${baseUrl}/auth/me`);
  assert.equal(response.status, 401);
});

test('customer identity and order history require a customer session', async () => {
  const identityResponse = await fetch(`${baseUrl}/auth/customer/me`);
  const ordersResponse = await fetch(`${baseUrl}/orders/mine`);

  assert.equal(identityResponse.status, 401);
  assert.equal(ordersResponse.status, 401);
});

test('guest order submission remains public while validating its payload', async () => {
  const response = await fetch(`${baseUrl}/orders`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({}),
  });

  assert.equal(response.status, 400);
});

test('login rejects untrusted origins', async () => {
  const response = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://attacker.example' },
    body: JSON.stringify({ username: 'admin', password: 'a-secure-test-password' }),
  });
  assert.equal(response.status, 403);
});

test('login allows same-origin and non-browser local requests', async () => {
  const response = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'a-secure-test-password' }),
  });

  assert.equal(response.status, 200);
});

test('login sets an HttpOnly cookie that authenticates subsequent requests', async () => {
  const loginResponse = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
    body: JSON.stringify({ username: 'admin', password: 'a-secure-test-password' }),
  });

  assert.equal(loginResponse.status, 200);
  const cookie = loginResponse.headers.get('set-cookie');
  assert.match(cookie, /happycrackers_admin_session=/);
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Lax/i);

  const meResponse = await fetch(`${baseUrl}/auth/me`, {
    headers: { cookie: cookie.split(';')[0] },
  });
  assert.equal(meResponse.status, 200);
  assert.deepEqual(await meResponse.json(), {
    user: { username: 'admin', role: 'admin' },
  });
});
