const assert = require('node:assert/strict');
const test = require('node:test');

process.env.NODE_ENV = 'test';
process.env.MONGODB_CONNECT_URI = 'mongodb://127.0.0.1:27017/happycrackers-test';
process.env.ADMIN_USERNAME = 'admin';
process.env.ADMIN_PASSWORD = 'a-secure-test-password';
process.env.SESSION_SECRET = 'a-secure-test-session-secret-with-32-characters';
process.env.SELLER_STATE = 'Tamil Nadu';

const { amountInWords } = require('../src/services/amount-in-words');
const { calculateInvoiceTotals } = require('../src/services/invoice-service');

test('amount in words uses Indian currency wording', () => {
  assert.equal(
    amountInWords(82765),
    'Rupees Eighty Two Thousand Seven Hundred Sixty Five Only'
  );
});

test('invoice totals split GST for Tamil Nadu customers', () => {
  const result = calculateInvoiceTotals({
    customer: { state: 'Tamil Nadu', placeOfSupply: 'Tamil Nadu' },
    discountPercent: 0,
    packagingPercent: 0,
    items: [
      {
        productName: 'Rocket Bomb',
        cases: 5,
        quantity: 100,
        rate: 121,
        unit: 'UNIT',
        gstPercent: 18,
        amount: 12100,
      },
    ],
  });

  assert.equal(result.totals.taxMode, 'intra-state');
  assert.equal(result.totals.cgst, 1089);
  assert.equal(result.totals.sgst, 1089);
  assert.equal(result.totals.igst, 0);
  assert.equal(result.totals.grandTotal, 14278);
});

test('invoice totals use IGST for interstate customers', () => {
  const result = calculateInvoiceTotals({
    customer: { state: 'Kerala', placeOfSupply: 'Kerala' },
    items: [
      {
        productName: 'Rocket Bomb',
        cases: 5,
        quantity: 100,
        rate: 121,
        unit: 'UNIT',
        gstPercent: 18,
        amount: 12100,
      },
    ],
  });

  assert.equal(result.totals.taxMode, 'inter-state');
  assert.equal(result.totals.cgst, 0);
  assert.equal(result.totals.sgst, 0);
  assert.equal(result.totals.igst, 2178);
  assert.equal(result.totals.grandTotal, 14278);
});

test('untaxed invoices exclude GST from totals', () => {
  const result = calculateInvoiceTotals({
    customer: { state: 'Tamil Nadu', placeOfSupply: 'Tamil Nadu' },
    isTaxed: false,
    items: [
      {
        productName: 'Rocket Bomb',
        cases: 1,
        quantity: 1,
        rate: 1000,
        unit: 'UNIT',
        gstPercent: 18,
        amount: 1000,
      },
    ],
  });

  assert.equal(result.totals.cgst, 0);
  assert.equal(result.totals.sgst, 0);
  assert.equal(result.totals.igst, 0);
  assert.equal(result.totals.taxAmount, 0);
  assert.equal(result.totals.grandTotal, 1000);
});

test('intra-state invoices use independently configurable CGST and SGST rates', () => {
  const result = calculateInvoiceTotals({
    customer: { state: 'Tamil Nadu', placeOfSupply: 'Tamil Nadu' },
    cgstPercent: 2.5,
    sgstPercent: 5.5,
    items: [
      {
        productName: 'Rocket Bomb',
        cases: 1,
        quantity: 1,
        rate: 1000,
        unit: 'UNIT',
        gstPercent: 18,
        amount: 1000,
      },
    ],
  });

  assert.equal(result.totals.cgst, 25);
  assert.equal(result.totals.sgst, 55);
  assert.equal(result.totals.grandTotal, 1080);
});

test('intra-state invoices can disable CGST independently of SGST', () => {
  const result = calculateInvoiceTotals({
    customer: { state: 'Tamil Nadu', placeOfSupply: 'Tamil Nadu' },
    cgstEnabled: false,
    cgstPercent: 9,
    sgstEnabled: true,
    sgstPercent: 9,
    items: [
      {
        productName: 'Rocket Bomb',
        cases: 1,
        quantity: 1,
        rate: 1000,
        unit: 'UNIT',
        gstPercent: 18,
        amount: 1000,
      },
    ],
  });

  assert.equal(result.totals.cgst, 0);
  assert.equal(result.totals.sgst, 90);
  assert.equal(result.totals.grandTotal, 1090);
});

test('intra-state invoices can disable SGST independently of CGST', () => {
  const result = calculateInvoiceTotals({
    customer: { state: 'Tamil Nadu', placeOfSupply: 'Tamil Nadu' },
    cgstEnabled: true,
    cgstPercent: 9,
    sgstEnabled: false,
    sgstPercent: 9,
    items: [
      {
        productName: 'Rocket Bomb',
        cases: 1,
        quantity: 1,
        rate: 1000,
        unit: 'UNIT',
        gstPercent: 18,
        amount: 1000,
      },
    ],
  });

  assert.equal(result.totals.cgst, 90);
  assert.equal(result.totals.sgst, 0);
  assert.equal(result.totals.grandTotal, 1090);
});
