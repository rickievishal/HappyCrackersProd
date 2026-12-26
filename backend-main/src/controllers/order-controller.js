const Order = require('../../models/Orders');
const { AppError } = require('../lib/errors');
const { requireMongoId, requireObject, requireString, validateOrderInput } = require('../lib/validation');
const { createOrder, statusFields } = require('../services/order-service');

async function createPublicOrder(req, res) {
  const input = validateOrderInput(req.body);
  const order = await createOrder({ ...input, customerId: req.user?._id });
  res.status(201).json({
    msg: 'order sent',
    orderId: order.id,
    orderTotal: order.orderDetails.orderTotal,
  });
}

async function listCustomerOrders(req, res) {
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
  const orders = await Order.find({ customerId: req.user._id })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
  res.json(orders);
}

async function listOrders(req, res) {
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
  const orders = await Order.find({}).sort({ createdAt: -1 }).limit(limit).lean();
  res.json(orders);
}

async function updateOrderStatus(req, res) {
  requireObject(req.body, 'body');
  const orderId = requireMongoId(req.params.orderId, 'orderId');
  const status = requireString(req.body.status, 'status', { max: 20 });
  if (!['pending', 'closed'].includes(status)) {
    throw new AppError(400, 'status must be pending or closed');
  }

  const order = await Order.findByIdAndUpdate(orderId, statusFields(status), {
    new: true,
    runValidators: true,
  });
  if (!order) throw new AppError(404, 'Order not found');
  res.json(order);
}

async function deleteOrder(req, res) {
  const order = await Order.findByIdAndDelete(requireMongoId(req.params.orderId, 'orderId'));
  if (!order) throw new AppError(404, 'Order not found');
  res.status(204).end();
}

async function updateStatusCompatibility(req, res) {
  const status = req.params.status;
  if (!['pending', 'close'].includes(status)) {
    throw new AppError(400, 'Invalid status');
  }

  const orderId = requireMongoId(req.body.orderId, 'orderId');
  const order = await Order.findByIdAndUpdate(
    orderId,
    statusFields(status === 'close' ? 'closed' : 'pending'),
    { new: true, runValidators: true }
  );
  if (!order) throw new AppError(404, 'Order not found');
  res.json(order);
}

async function deleteCompatibility(req, res) {
  const order = await Order.findByIdAndDelete(requireMongoId(req.body.orderId, 'orderId'));
  if (!order) throw new AppError(404, 'Order not found');
  res.status(204).end();
}

module.exports = {
  createPublicOrder,
  deleteCompatibility,
  deleteOrder,
  listCustomerOrders,
  listOrders,
  updateOrderStatus,
  updateStatusCompatibility,
};
