const Customer = require('../../models/Customers');
const Invoice = require('../../models/Invoices');
const InvoiceCounter = require('../../models/InvoiceCounter');
const Product = require('../../models/Products');
const { config } = require('../config/env');
const { AppError } = require('../lib/errors');
const { amountInWords } = require('./amount-in-words');

function roundCurrency(value) {
  return Math.round(((Number(value) || 0) + Number.EPSILON) * 100) / 100;
}

function normalizeState(value) {
  return String(value || '').trim().toLowerCase();
}

function validateTaxPercent(value, fieldName) {
  const percent = Number(value);
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
    throw new AppError(400, `${fieldName} must be between 0 and 100`);
  }
  return percent;
}

async function getNextInvoiceNumber(date = new Date()) {
  const year = date.getFullYear();
  const counter = await InvoiceCounter.findOneAndUpdate(
    { year },
    { $inc: { sequence: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  return `HC-${year}-${String(counter.sequence).padStart(6, '0')}`;
}

function calculateInvoiceTotals({
  items,
  discountPercent = 0,
  packagingPercent = 0,
  customer,
  isTaxed = true,
  cgstEnabled = true,
  sgstEnabled = true,
  cgstPercent = 9,
  sgstPercent = 9,
}) {
  const basicValue = roundCurrency(items.reduce((sum, item) => sum + item.amount, 0));
  const discountAmount = roundCurrency((basicValue * discountPercent) / 100);
  const subtotalAfterDiscount = roundCurrency(basicValue - discountAmount);
  const packagingAmount = roundCurrency((subtotalAfterDiscount * packagingPercent) / 100);
  const taxableValue = roundCurrency(subtotalAfterDiscount + packagingAmount);
  const taxMode =
    normalizeState(customer.placeOfSupply || customer.state) === normalizeState(config.sellerState)
      ? 'intra-state'
      : 'inter-state';

  const taxGroups = new Map();
  const totalCases = roundCurrency(items.reduce((sum, item) => sum + item.cases, 0));

  const itemsWithTaxableValue = items.map((item) => {
    const share = basicValue ? item.amount / basicValue : 0;
    const itemTaxableValue = roundCurrency(item.amount - discountAmount * share + packagingAmount * share);
    const key = String(item.gstPercent);
    const current = taxGroups.get(key) || { gstPercent: item.gstPercent, taxableValue: 0 };
    current.taxableValue = roundCurrency(current.taxableValue + itemTaxableValue);
    taxGroups.set(key, current);
    return { ...item, taxableValue: itemTaxableValue };
  });

  const taxBreakup = [...taxGroups.values()].map((group) => {
    if (taxMode === 'intra-state') {
      const cgstAmount =
        isTaxed && cgstEnabled
          ? roundCurrency((group.taxableValue * cgstPercent) / 100)
          : 0;
      const sgstAmount =
        isTaxed && sgstEnabled
          ? roundCurrency((group.taxableValue * sgstPercent) / 100)
          : 0;
      return {
        gstPercent:
          (isTaxed && cgstEnabled ? cgstPercent : 0) +
          (isTaxed && sgstEnabled ? sgstPercent : 0),
        taxableValue: group.taxableValue,
        cgst: cgstAmount,
        sgst: sgstAmount,
        igst: 0,
      };
    }
    const taxAmount = isTaxed
      ? roundCurrency((group.taxableValue * group.gstPercent) / 100)
      : 0;
    return {
      gstPercent: group.gstPercent,
      taxableValue: group.taxableValue,
      cgst: 0,
      sgst: 0,
      igst: taxAmount,
    };
  });

  const cgst = roundCurrency(taxBreakup.reduce((sum, group) => sum + group.cgst, 0));
  const sgst = roundCurrency(taxBreakup.reduce((sum, group) => sum + group.sgst, 0));
  const igst = roundCurrency(taxBreakup.reduce((sum, group) => sum + group.igst, 0));
  const taxAmount = roundCurrency(cgst + sgst + igst);
  const beforeRoundOff = roundCurrency(taxableValue + taxAmount);
  const grandTotal = Math.round(beforeRoundOff);
  const roundOff = roundCurrency(grandTotal - beforeRoundOff);

  return {
    items: itemsWithTaxableValue,
    totals: {
      cases: totalCases,
      basicValue,
      discountPercent,
      discountAmount,
      packagingPercent,
      packagingAmount,
      taxableValue,
      cgst,
      sgst,
      igst,
      taxAmount,
      roundOff,
      grandTotal,
      amountInWords: amountInWords(grandTotal),
      taxMode,
      taxBreakup,
    },
  };
}

async function hydrateInvoiceItems(inputItems) {
  const productIds = inputItems.map((item) => item.productId).filter(Boolean);
  const products = await Product.find({ productId: { $in: [...new Set(productIds)] } }).lean();
  const productsById = new Map(products.map((product) => [product.productId, product]));

  return inputItems.map((item, index) => {
    const product = item.productId ? productsById.get(item.productId) : null;
    if (item.productId && !product) {
      throw new AppError(400, `Unknown product at row ${index + 1}`);
    }

    const productName = product ? product.productName : item.productName;
    if (!productName) throw new AppError(400, `Product name is required at row ${index + 1}`);

    const quantity = Number(item.quantity);
    const rate = Number(product ? product.productCost : item.rate);
    const cases = Number(item.cases || 0);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new AppError(400, `Quantity must be positive at row ${index + 1}`);
    }
    if (!Number.isFinite(rate) || rate < 0) {
      throw new AppError(400, `Rate must be valid at row ${index + 1}`);
    }
    if (!Number.isFinite(cases) || cases < 0) {
      throw new AppError(400, `Cases must be valid at row ${index + 1}`);
    }
    const gstPercent = Number(product ? product.gstPercent : item.gstPercent ?? 18);
    if (!Number.isFinite(gstPercent) || gstPercent < 0 || gstPercent > 100) {
      throw new AppError(400, `GST percent must be between 0 and 100 at row ${index + 1}`);
    }

    return {
      productId: product?.productId,
      productCode: product ? product.productCode : item.productCode,
      productName,
      hsnCode: product ? product.hsnCode || '3604' : item.hsnCode || '3604',
      cases,
      quantity,
      rate,
      unit: product ? product.unit || 'UNIT' : item.unit || 'UNIT',
      gstPercent,
      amount: roundCurrency(quantity * rate),
      taxableValue: 0,
    };
  });
}

async function resolveInvoiceCustomer(input) {
  if (input.customerId) {
    const customer = await Customer.findById(input.customerId).lean();
    if (!customer || customer.status === 'inactive') {
      throw new AppError(400, 'Customer not found or is inactive');
    }
    return {
      customerId: customer._id,
      partyName: customer.partyName,
      gstin: customer.gstin,
      billingAddress: customer.billingAddress,
      city: customer.city,
      state: customer.state,
      pincode: customer.pincode,
      phoneNumber: customer.phoneNumber,
      email: customer.email,
      contactPerson: customer.contactPerson,
      placeOfSupply: input.placeOfSupply || customer.placeOfSupply || customer.state,
    };
  }

  if (!input.partyName) throw new AppError(400, 'Customer party name is required');
  return {
    partyName: input.partyName,
    gstin: input.gstin,
    billingAddress: input.billingAddress,
    city: input.city,
    state: input.state || 'Tamil Nadu',
    pincode: input.pincode,
    phoneNumber: input.phoneNumber,
    email: input.email,
    contactPerson: input.contactPerson,
    placeOfSupply: input.placeOfSupply || input.state || 'Tamil Nadu',
  };
}

async function buildInvoicePayload(input, { preserveInvoiceNumber = false } = {}) {
  const invoiceDate = input.invoiceDate ? new Date(input.invoiceDate) : new Date();
  const customer = await resolveInvoiceCustomer(input.customer || {});
  const hydratedItems = await hydrateInvoiceItems(input.items || []);
  if (!hydratedItems.length) throw new AppError(400, 'At least one invoice item is required');
  const cgstPercent = validateTaxPercent(input.cgstPercent ?? 9, 'cgstPercent');
  const sgstPercent = validateTaxPercent(input.sgstPercent ?? 9, 'sgstPercent');
  const calculated = calculateInvoiceTotals({
    items: hydratedItems,
    discountPercent: Number(input.discountPercent || 0),
    packagingPercent: Number(input.packagingPercent || 0),
    customer,
    isTaxed: input.isTaxed !== false,
    cgstEnabled: input.cgstEnabled !== false,
    sgstEnabled: input.sgstEnabled !== false,
    cgstPercent,
    sgstPercent,
  });

  return {
  invoiceNumber:
    preserveInvoiceNumber && input.invoiceNumber
      ? input.invoiceNumber
      : await getNextInvoiceNumber(invoiceDate),
  invoiceDate,
  customer,
  items: calculated.items,
  dispatchFrom: input.dispatchFrom,
  dispatchTo: input.dispatchTo,
  hsnSacNo: input.hsnSacNo,
  transport: input.transport,
  lrNumber: input.lrNumber,
  lrDate: input.lrDate ? new Date(input.lrDate) : undefined,
  vehicleNumber: input.vehicleNumber,
  preparedBy: input.preparedBy,
  checkedBy: input.checkedBy,
  isTaxed: input.isTaxed !== false,
  cgstEnabled: input.cgstEnabled !== false,
  sgstEnabled: input.sgstEnabled !== false,
  cgstPercent,
  sgstPercent,
  notes: input.notes,
  status: input.status || 'saved',
  totals: calculated.totals,
};
}

async function createInvoice(input) {
  const payload = await buildInvoicePayload(input);
  return Invoice.create(payload);
}

async function updateInvoice(invoiceId, input) {
  const existing = await Invoice.findById(invoiceId);
  if (!existing) throw new AppError(404, 'Invoice not found');
  const payload = await buildInvoicePayload(
    { ...input, invoiceNumber: existing.invoiceNumber },
    { preserveInvoiceNumber: true }
  );
  Object.assign(existing, payload);
  return existing.save();
}

async function duplicateInvoice(invoiceId) {
  const existing = await Invoice.findById(invoiceId).lean();
  if (!existing) throw new AppError(404, 'Invoice not found');
  const payload = await buildInvoicePayload({
    customer: existing.customer,
    isTaxed: existing.isTaxed,
    cgstEnabled: existing.cgstEnabled ?? true,
    sgstEnabled: existing.sgstEnabled ?? true,
    cgstPercent: existing.cgstPercent ?? 9,
    sgstPercent: existing.sgstPercent ?? 9,
    items: existing.items,
    discountPercent: existing.totals.discountPercent,
    packagingPercent: existing.totals.packagingPercent,
    dispatchFrom: existing.dispatchFrom,
    dispatchTo: existing.dispatchTo,
    hsnSacNo: existing.hsnSacNo,
    transport: existing.transport,
    lrNumber: existing.lrNumber,
    lrDate: existing.lrDate,
    vehicleNumber: existing.vehicleNumber,
    preparedBy: existing.preparedBy,
    checkedBy: existing.checkedBy,
    notes: existing.notes,
    invoiceDate: new Date(),
  });
  return Invoice.create(payload);
}

module.exports = {
  buildInvoicePayload,
  calculateInvoiceTotals,
  createInvoice,
  duplicateInvoice,
  getNextInvoiceNumber,
  roundCurrency,
  updateInvoice,
};
