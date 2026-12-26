const crypto = require('crypto');
const { config } = require('../config/env');
const { AppError } = require('../lib/errors');

const COOKIE_NAME = 'happycrackers_admin_session';

function encode(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function sign(value) {
  return crypto.createHmac('sha256', config.sessionSecret).update(value).digest('base64url');
}

function safeEqual(left, right) {
  const leftBuffer = Buffer.from(String(left));
  const rightBuffer = Buffer.from(String(right));
  return leftBuffer.length === rightBuffer.length && crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

function createSessionToken(username) {
  const payload = encode({
    sub: username,
    role: 'admin',
    exp: Math.floor(Date.now() / 1000) + config.sessionTtlSeconds,
  });
  return `${payload}.${sign(payload)}`;
}

function verifySessionToken(token) {
  if (!token || typeof token !== 'string') {
    return null;
  }

  const [payload, signature, extra] = token.split('.');
  if (!payload || !signature || extra || !safeEqual(signature, sign(payload))) {
    return null;
  }

  try {
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (session.role !== 'admin' || session.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader = '') {
  return cookieHeader.split(';').reduce((cookies, part) => {
    const separator = part.indexOf('=');
    if (separator === -1) return cookies;
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (key) cookies[key] = decodeURIComponent(value);
    return cookies;
  }, {});
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: config.isProduction ? 'none' : 'lax',
    maxAge: config.sessionTtlSeconds * 1000,
    path: '/',
  };
}

function setSessionCookie(res, username) {
  res.cookie(COOKIE_NAME, createSessionToken(username), cookieOptions());
}

function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, cookieOptions());
}

function authenticateCredentials(username, password) {
  const usernameMatches = safeEqual(
    username,
    config.adminUsername
  );

  const passwordMatches = safeEqual(
    password,
    config.adminPassword
  );

  return usernameMatches && passwordMatches;
}

function requireAdmin(req, _res, next) {
  const session = verifySessionToken(parseCookies(req.headers.cookie)[COOKIE_NAME]);
  if (!session) {
    return next(new AppError(401, 'Authentication required'));
  }
  req.admin = session;
  next();
}

function requireTrustedOrigin(req, _res, next) {
  const origin = req.headers.origin;
  if (origin && !config.allowedOrigins.includes(origin)) {
    return next(new AppError(403, 'Origin is not allowed'));
  }
  next();
}

module.exports = {
  authenticateCredentials,
  clearSessionCookie,
  createSessionToken,
  parseCookies,
  requireAdmin,
  requireTrustedOrigin,
  setSessionCookie,
  verifySessionToken,
};
