const Product = require('../../models/Products');
const Order = require('../../models/Orders');
const { config } = require('../config/env');
const { AppError } = require('../lib/errors');

function roundCurrency(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

async function createOrder({ userDetails, items, customerId }) {
  const uniqueProductIds = [...new Set(items.map((item) => item.productId))];
  const products = await Product.find({ productId: { $in: uniqueProductIds } }).lean();
  const productsById = new Map(products.map((product) => [product.productId, product]));

  if (products.length !== uniqueProductIds.length) {
    const missing = uniqueProductIds.filter((id) => !productsById.has(id));
    throw new AppError(400, `Unknown product IDs: ${missing.join(', ')}`);
  }

  const orderContent = items.map(({ productId, quantity }) => {
    const product = productsById.get(productId);
    return {
      productId: product.productId,
      productName: product.productName,
      productCost: product.productCost,
      productPrice: product.productPrice,
      productContent: product.productContent,
      quantity,
    };
  });

  const subtotal = roundCurrency(
    orderContent.reduce((total, item) => total + item.productCost * item.quantity, 0)
  );
  const taxAmount = roundCurrency(subtotal * config.taxRate);
  const orderTotal = roundCurrency(subtotal + taxAmount);
  const createdAt = new Date().toISOString();

  return Order.create({
    ...(customerId ? { customerId } : {}),
    userDetails,
    orderDetails: {
      subtotal,
      taxAmount,
      orderTotal,
      orderContent,
      status: 'pending',
      orderStatus: { pending: true, closed: false },
      createdAt,
    },
  });
}

function statusFields(status) {
  return {
    'orderDetails.status': status,
    'orderDetails.orderStatus.pending': status === 'pending',
    'orderDetails.orderStatus.closed': status === 'closed',
  };
}

module.exports = { createOrder, roundCurrency, statusFields };
