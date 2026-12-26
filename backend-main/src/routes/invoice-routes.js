const express = require('express');
const {
  createInvoiceHandler,
  dashboard,
  deleteInvoice,
  duplicateInvoiceHandler,
  getInvoice,
  getInvoiceConfig,
  listInvoices,
  updateInvoiceHandler,
} = require('../controllers/invoice-controller');
const { asyncHandler } = require('../lib/errors');
const { requireAdmin, requireTrustedOrigin } = require('../middleware/auth');

const router = express.Router();

router.use(requireAdmin);

router.get('/dashboard', asyncHandler(dashboard));
router.get('/config', getInvoiceConfig);
router.get('/', asyncHandler(listInvoices));
router.post('/', requireTrustedOrigin, asyncHandler(createInvoiceHandler));
router.get('/:invoiceId', asyncHandler(getInvoice));
router.put('/:invoiceId', requireTrustedOrigin, asyncHandler(updateInvoiceHandler));
router.post('/:invoiceId/duplicate', requireTrustedOrigin, asyncHandler(duplicateInvoiceHandler));
router.delete('/:invoiceId', requireTrustedOrigin, asyncHandler(deleteInvoice));

module.exports = router;
