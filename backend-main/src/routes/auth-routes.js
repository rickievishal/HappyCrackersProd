const express = require('express');
const {
  customerGoogleLogin,
  customerLogin,
  customerLogout,
  customerMe,
  customerRegister,
  login,
  logout,
  me,
} = require('../controllers/auth-controller');
const { asyncHandler } = require('../lib/errors');
const { requireAdmin, requireTrustedOrigin } = require('../middleware/auth');
const { authenticateCustomer, requireCustomer } = require('../middleware/customer-auth');
const { createRateLimiter } = require('../middleware/rate-limit');

const router = express.Router();
const loginRateLimit = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 10 });
const customerAuthRateLimit = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 10 });

router.post(
  '/login',
  requireTrustedOrigin,
  loginRateLimit,
  asyncHandler(login)
);

router.post('/logout', requireTrustedOrigin, logout);
router.post('/customer/logout', requireTrustedOrigin, customerLogout);

router.get('/me', requireAdmin, me);

router.post(
  '/customer/register',
  requireTrustedOrigin,
  customerAuthRateLimit,
  asyncHandler(customerRegister)
);
router.post(
  '/customer/login',
  requireTrustedOrigin,
  customerAuthRateLimit,
  asyncHandler(customerLogin)
);
router.post(
  '/customer/google',
  requireTrustedOrigin,
  customerAuthRateLimit,
  asyncHandler(customerGoogleLogin)
);
router.get('/customer/me', authenticateCustomer, requireCustomer, customerMe);

module.exports = router;
