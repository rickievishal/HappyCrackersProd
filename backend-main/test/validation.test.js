const assert = require('node:assert/strict');
const test = require('node:test');

process.env.NODE_ENV = 'test';
process.env.MONGODB_CONNECT_URI = 'mongodb://127.0.0.1:27017/happycrackers-test';
process.env.ADMIN_USERNAME = 'admin';
process.env.ADMIN_PASSWORD = 'a-secure-test-password';
process.env.SESSION_SECRET = 'a-secure-test-session-secret-with-32-characters';

const { validateOrderInput, validateProductInput } = require('../src/lib/validation');
const { roundCurrency, statusFields } = require('../src/services/order-service');

test('order input discards browser-supplied prices and totals', () => {
  const input = validateOrderInput({
    userDetails: {
      userName: 'Customer',
      phoneNumber: '9999999999',
      userCity: 'Chennai',
      userAddress: 'A valid delivery address',
    },
    orderDetails: {
      orderTotal: 1,
      orderContent: [
        {
          productId: 'product-1',
          quantity: 2,
          productCost: 1,
          productName: 'Tampered name',
        },
      ],
    },
  });

  assert.deepEqual(input.items, [{ productId: 'product-1', quantity: 2 }]);
  assert.equal(input.orderTotal, undefined);
});

test('product input validates nested content and offers', () => {
  const product = validateProductInput({
    productId: 'product-1',
    productName: 'Bundle',
    productDescription: 'A valid bundle',
    productCost: 100,
    productPrice: 120,
    productContent: [{ item: 'Sparkler', quantity: 2 }],
    productOffer: { isOffer: true, offerPercent: 20 },
    productImages: ['https://example.com/image.png'],
  });
  assert.equal(product.productContent[0].quantity, 2);
});

test('order status fields cannot represent conflicting states', () => {
  assert.deepEqual(statusFields('closed'), {
    'orderDetails.status': 'closed',
    'orderDetails.orderStatus.pending': false,
    'orderDetails.orderStatus.closed': true,
  });
});

test('currency values are rounded to two decimals', () => {
  assert.equal(roundCurrency(10.005), 10.01);
});
