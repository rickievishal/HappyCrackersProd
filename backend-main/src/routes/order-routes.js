const express = require('express');
const {
  createPublicOrder,
  deleteCompatibility,
  deleteOrder,
  listCustomerOrders,
  listOrders,
  updateOrderStatus,
  updateStatusCompatibility,
} = require('../controllers/order-controller');
const { asyncHandler } = require('../lib/errors');
const { requireAdmin, requireTrustedOrigin } = require('../middleware/auth');
const {
  optionalAuthenticate,
  authenticateCustomer,
  requireCustomer,
} = require('../middleware/customer-auth');
const { createRateLimiter } = require('../middleware/rate-limit');

const router = express.Router();
const createOrderRateLimit = createRateLimiter({ windowMs: 10 * 60 * 1000, max: 20 });

router.post('/', requireTrustedOrigin, createOrderRateLimit, optionalAuthenticate, asyncHandler(createPublicOrder));

router.get('/mine', authenticateCustomer, requireCustomer, asyncHandler(listCustomerOrders));

router.get('/', requireAdmin, asyncHandler(listOrders));

router.patch('/:orderId/status', requireTrustedOrigin, requireAdmin, asyncHandler(updateOrderStatus));

router.delete('/:orderId', requireTrustedOrigin, requireAdmin, asyncHandler(deleteOrder));

// Temporary compatibility endpoints for the existing admin frontend.
router.post(
  '/update-status/:status',
  requireTrustedOrigin,
  requireAdmin,
  asyncHandler(updateStatusCompatibility)
);

router.post('/delete', requireTrustedOrigin, requireAdmin, asyncHandler(deleteCompatibility));

module.exports = router;
