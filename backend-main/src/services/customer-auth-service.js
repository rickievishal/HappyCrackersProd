const bcrypt = require('bcryptjs');
const { OAuth2Client } = require('google-auth-library');
const User = require('../../models/Users');
const { config } = require('../config/env');
const { AppError } = require('../lib/errors');
const { createCustomerSessionToken } = require('../middleware/customer-auth');

const PASSWORD_HASH_COST = 10;

function normalizeEmail(value) {
  const email = value.trim().toLowerCase();
  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw new AppError(400, 'email must be a valid email address');
  }
  return email;
}

function safeUser(user) {
  return {
    _id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

async function hashPassword(password) {
  return bcrypt.hash(password, PASSWORD_HASH_COST);
}

async function verifyPassword(password, passwordHash) {
  return typeof passwordHash === 'string' && bcrypt.compare(password, passwordHash);
}

function issueSession(user) {
  return { token: createCustomerSessionToken(user._id), user: safeUser(user) };
}

function isDuplicateKeyError(error) {
  return error?.code === 11000;
}

async function registerCustomer({ name, email, password }) {
  const normalizedEmail = normalizeEmail(email);
  const passwordHash = await hashPassword(password);

  try {
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'customer',
    });
    return issueSession(user);
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError(409, 'An account with this email already exists');
    }
    throw error;
  }
}

async function loginCustomer({ email, password }) {
  const normalizedEmail = normalizeEmail(email);
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
  if (!user || !user.passwordHash || !(await verifyPassword(password, user.passwordHash))) {
    throw new AppError(401, 'Invalid email or password');
  }
  if (user.role !== 'customer') {
    throw new AppError(403, 'Customer access required');
  }
  return issueSession(user);
}

async function verifyGoogleCredential(credential) {
  if (!config.googleClientId) {
    throw new AppError(503, 'Google sign-in is not configured');
  }

  try {
    const client = new OAuth2Client(config.googleClientId);
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: config.googleClientId,
    });
    const payload = ticket.getPayload();
    if (
      !payload?.sub ||
      !payload.email ||
      payload.email_verified !== true ||
      typeof payload.name !== 'string' ||
      !payload.name.trim()
    ) {
      throw new AppError(401, 'Google account must have a verified email and name');
    }
    return {
      googleId: payload.sub,
      email: normalizeEmail(payload.email),
      name: payload.name.trim().slice(0, 120),
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(401, 'Google credential is invalid or expired');
  }
}

async function loginWithGoogle(credential) {
  const identity = await verifyGoogleCredential(credential);
  let user = await User.findOne({ googleId: identity.googleId });

  if (user) {
    if (user.role !== 'customer') throw new AppError(403, 'Customer access required');
    return issueSession(user);
  }

  user = await User.findOne({ email: identity.email });
  if (user) {
    if (user.role !== 'customer') throw new AppError(403, 'Customer access required');
    user.googleId = identity.googleId;
    try {
      await user.save();
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new AppError(409, 'This Google account is already linked to another account');
      }
      throw error;
    }
    return issueSession(user);
  }

  try {
    user = await User.create({
      name: identity.name,
      email: identity.email,
      googleId: identity.googleId,
      role: 'customer',
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError(409, 'An account with this email already exists');
    }
    throw error;
  }
  return issueSession(user);
}

module.exports = {
  hashPassword,
  loginCustomer,
  loginWithGoogle,
  normalizeEmail,
  registerCustomer,
  safeUser,
  verifyGoogleCredential,
  verifyPassword,
};
