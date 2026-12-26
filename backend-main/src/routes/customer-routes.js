const express = require('express');
const {
  createCustomer,
  deleteCustomer,
  getCustomer,
  listCustomers,
  updateCustomer,
} = require('../controllers/customer-controller');
const { asyncHandler } = require('../lib/errors');
const { requireAdmin, requireTrustedOrigin } = require('../middleware/auth');

const router = express.Router();

router.use(requireAdmin);

router.get('/', asyncHandler(listCustomers));
router.post('/', requireTrustedOrigin, asyncHandler(createCustomer));
router.get('/:customerId', asyncHandler(getCustomer));
router.put('/:customerId', requireTrustedOrigin, asyncHandler(updateCustomer));
router.delete('/:customerId', requireTrustedOrigin, asyncHandler(deleteCustomer));

module.exports = router;
