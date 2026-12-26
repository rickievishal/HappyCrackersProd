const assert = require('node:assert/strict');
const { test } = require('node:test');
const Order = require('../models/Orders');

function makeOrder(overrides = {}) {
  return new Order({
    userDetails: {
      userName: 'Customer',
      phoneNumber: '9876543210',
      userCity: 'Sivakasi',
      userAddress: '1 Market Road',
    },
    orderDetails: {
      subtotal: 100,
      taxAmount: 18,
      orderTotal: 118,
      orderContent: [],
      createdAt: new Date().toISOString(),
    },
    ...overrides,
  });
}

test('guest orders remain valid without customer ownership', async () => {
  const order = makeOrder();
  await order.validate();
  assert.equal(order.customerId, undefined);
});

test('orders can store a verified customer reference', async () => {
  const customerId = '507f1f77bcf86cd799439011';
  const order = makeOrder({ customerId });
  await order.validate();
  assert.equal(String(order.customerId), customerId);
});
