const express = require('express');
const {
  createProduct,
  deleteProduct,
  getAdminProduct,
  getProduct,
  listAllProducts,
  listProducts,
  updateProduct,
} = require('../controllers/product-controller');
const { asyncHandler } = require('../lib/errors');
const { requireAdmin, requireTrustedOrigin } = require('../middleware/auth');

const router = express.Router();

router.get('/', asyncHandler(listProducts));
router.get('/admin/all', requireAdmin, asyncHandler(listAllProducts));
router.get('/admin/:productId', requireAdmin, asyncHandler(getAdminProduct));

router.get('/:productId', asyncHandler(getProduct));

router.post('/', requireTrustedOrigin, requireAdmin, asyncHandler(createProduct));
router.put('/:productId', requireTrustedOrigin, requireAdmin, asyncHandler(updateProduct));
router.delete('/:productId', requireTrustedOrigin, requireAdmin, asyncHandler(deleteProduct));

module.exports = router;
