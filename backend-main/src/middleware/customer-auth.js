const crypto = require('crypto');
const mongoose = require('mongoose');
const User = require('../../models/Users');
const { config } = require('../config/env');
const { AppError } = require('../lib/errors');
const { parseCookies } = require('./auth');

const CUSTOMER_SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
const CUSTOMER_COOKIE_NAME = 'happycrackers_customer_session';

function encode(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function sign(payload) {
  return crypto.createHmac('sha256', config.sessionSecret).update(payload).digest('base64url');
}

function safeEqual(left, right) {
  const leftBuffer = Buffer.from(String(left));
  const rightBuffer = Buffer.from(String(right));
  return leftBuffer.length === rightBuffer.length && crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

function createCustomerSessionToken(userId) {
  const payload = encode({
    sub: String(userId),
    aud: 'happycrackers-customer',
    exp: Math.floor(Date.now() / 1000) + CUSTOMER_SESSION_TTL_SECONDS,
  });
  return `${payload}.${sign(payload)}`;
}

function verifyCustomerSessionToken(token) {
  if (typeof token !== 'string') return null;

  const [payload, signature, extra] = token.split('.');
  if (!payload || !signature || extra || !safeEqual(signature, sign(payload))) return null;

  try {
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (
      session.aud !== 'happycrackers-customer' ||
      typeof session.sub !== 'string' ||
      !mongoose.isValidObjectId(session.sub) ||
      !Number.isSafeInteger(session.exp) ||
      session.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

function getBearerToken(req) {
  const authorization = req.headers.authorization;
  if (typeof authorization !== 'string') return null;
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : null;
}

function customerCookieOptions() {
  return {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: config.isProduction ? 'none' : 'lax',
    maxAge: CUSTOMER_SESSION_TTL_SECONDS * 1000,
    path: '/',
  };
}

function setCustomerSessionCookie(res, userId) {
  res.cookie(CUSTOMER_COOKIE_NAME, createCustomerSessionToken(userId), customerCookieOptions());
}

function clearCustomerSessionCookie(res) {
  res.clearCookie(CUSTOMER_COOKIE_NAME, customerCookieOptions());
}

function getCustomerToken(req) {
  return getBearerToken(req) || parseCookies(req.headers.cookie)[CUSTOMER_COOKIE_NAME] || null;
}

async function loadCustomer(token, req) {
  const session = verifyCustomerSessionToken(token);
  if (!session) throw new AppError(401, 'Authentication required');

  const user = await User.findById(session.sub);
  if (!user) throw new AppError(401, 'Authentication required');
  req.user = user;
}

function authenticateCustomer(req, _res, next) {
  Promise.resolve()
    .then(() => loadCustomer(getCustomerToken(req), req))
    .then(() => next())
    .catch(next);
}

function optionalAuthenticate(req, _res, next) {
  if (!getCustomerToken(req)) return next();

  Promise.resolve()
    .then(() => loadCustomer(getCustomerToken(req), req))
    .then(() => next())
    .catch(next);
}

function requireCustomer(req, _res, next) {
  if (req.user?.role !== 'customer') {
    return next(new AppError(403, 'Customer access required'));
  }
  next();
}

module.exports = {
  authenticateCustomer,
  clearCustomerSessionCookie,
  createCustomerSessionToken,
  optionalAuthenticate,
  requireCustomer,
  setCustomerSessionCookie,
  verifyCustomerSessionToken,
};
