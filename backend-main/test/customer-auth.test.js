const assert = require('node:assert/strict');
const { test } = require('node:test');

process.env.NODE_ENV = 'test';
process.env.MONGODB_CONNECT_URI = 'mongodb://127.0.0.1:27017/happycrackers-test';
process.env.ADMIN_USERNAME = 'admin';
process.env.ADMIN_PASSWORD = 'a-secure-test-password';
process.env.SESSION_SECRET = 'test-session-secret-with-at-least-32-characters';
process.env.ALLOWED_ORIGINS = 'http://localhost:3000';

const User = require('../models/Users');
const {
  hashPassword,
  normalizeEmail,
  verifyPassword,
} = require('../src/services/customer-auth-service');
const {
  createCustomerSessionToken,
  verifyCustomerSessionToken,
} = require('../src/middleware/customer-auth');

test('customer passwords are hashed and verified without storing plaintext', async () => {
  const password = 'a-customer-password';
  const passwordHash = await hashPassword(password);

  assert.notEqual(passwordHash, password);
  assert.equal(await verifyPassword(password, passwordHash), true);
  assert.equal(await verifyPassword('a-different-password', passwordHash), false);
});

test('customer email is normalized and malformed email is rejected', () => {
  assert.equal(normalizeEmail('  Person@Example.com  '), 'person@example.com');
  assert.throws(() => normalizeEmail('not-an-email'), {
    message: 'email must be a valid email address',
  });
});

test('public user records default to customer and do not select password hashes', () => {
  const user = new User({ name: 'Customer', email: 'customer@example.com' });
  assert.equal(user.role, 'customer');
  assert.equal(User.schema.path('passwordHash').selected, false);
});

test('customer session tokens are signed and reject modified credentials', () => {
  const token = createCustomerSessionToken('507f1f77bcf86cd799439011');
  assert.equal(verifyCustomerSessionToken(token).sub, '507f1f77bcf86cd799439011');

  const changedToken = `${token.slice(0, -1)}${token.endsWith('a') ? 'b' : 'a'}`;
  assert.equal(verifyCustomerSessionToken(changedToken), null);
});
