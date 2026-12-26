const { AppError } = require('../lib/errors');
const { requireObject, requireString } = require('../lib/validation');
const {
  authenticateCredentials,
  clearSessionCookie,
  setSessionCookie,
} = require('../middleware/auth');
const {
  loginCustomer,
  loginWithGoogle,
  registerCustomer,
  safeUser,
} = require('../services/customer-auth-service');
const {
  clearCustomerSessionCookie,
  setCustomerSessionCookie,
} = require('../middleware/customer-auth');

function createCustomerSessionResponse(res, session, status = 200) {
  setCustomerSessionCookie(res, session.user._id);
  res.status(status).json({ user: session.user });
}

async function login(req, res) {
  requireObject(req.body, 'body');
  const username = requireString(req.body.username, 'username', { max: 120 });
  const password = requireString(req.body.password, 'password', { max: 500 });

  if (!authenticateCredentials(username, password)) {
    throw new AppError(401, 'Invalid username or password');
  }

  setSessionCookie(res, username);
  res.json({ user: { username, role: 'admin' } });
}

function logout(_req, res) {
  clearSessionCookie(res);
  res.status(204).end();
}

function me(req, res) {
  res.json({ user: { username: req.admin.sub, role: req.admin.role } });
}

async function customerRegister(req, res) {
  requireObject(req.body, 'body');
  const name = requireString(req.body.name, 'name', { max: 120 });
  const email = requireString(req.body.email, 'email', { max: 254 });
  const password = requireString(req.body.password, 'password', { min: 8, max: 72 });
  if (Buffer.byteLength(password, 'utf8') > 72) {
    throw new AppError(400, 'password must be no more than 72 bytes');
  }
  const session = await registerCustomer({ name, email, password });
  createCustomerSessionResponse(res, session, 201);
}

async function customerLogin(req, res) {
  requireObject(req.body, 'body');
  const email = requireString(req.body.email, 'email', { max: 254 });
  const password = requireString(req.body.password, 'password', { max: 72 });
  if (Buffer.byteLength(password, 'utf8') > 72) {
    throw new AppError(400, 'password must be no more than 72 bytes');
  }
  createCustomerSessionResponse(res, await loginCustomer({ email, password }));
}

async function customerGoogleLogin(req, res) {
  requireObject(req.body, 'body');
  const credential = requireString(req.body.credential, 'credential', { max: 10000 });
  createCustomerSessionResponse(res, await loginWithGoogle(credential));
}

function customerMe(req, res) {
  // Also upgrades sessions issued before customer auth moved to HttpOnly cookies.
  setCustomerSessionCookie(res, req.user._id);
  res.json({ user: safeUser(req.user) });
}

function customerLogout(_req, res) {
  clearCustomerSessionCookie(res);
  res.status(204).end();
}

module.exports = {
  customerGoogleLogin,
  customerLogin,
  customerLogout,
  customerMe,
  customerRegister,
  login,
  logout,
  me,
};
