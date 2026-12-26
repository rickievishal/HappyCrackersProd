const mongoose = require('mongoose');

const orderItemContentSchema = new mongoose.Schema(
  {
    item: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true, trim: true },
    productName: { type: String, required: true, trim: true },
    productCost: { type: Number, required: true, min: 0 },
    productPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    productContent: { type: [orderItemContentSchema], required: true },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    userDetails: {
      userName: { type: String, required: true, trim: true, maxlength: 120 },
      phoneNumber: { type: String, required: true, trim: true, maxlength: 20 },
      userCity: { type: String, required: true, trim: true, maxlength: 120 },
      userAddress: { type: String, required: true, trim: true, maxlength: 1000 },
    },
    orderDetails: {
      subtotal: { type: Number, required: true, min: 0 },
      taxAmount: { type: Number, required: true, min: 0 },
      orderTotal: { type: Number, required: true, min: 0 },
      orderContent: { type: [orderItemSchema], required: true },
      status: {
        type: String,
        enum: ['pending', 'closed'],
        required: true,
        default: 'pending',
        index: true,
      },
      // Kept temporarily so the existing frontend can read old status fields.
      orderStatus: {
        pending: { type: Boolean, required: true, default: true },
        closed: { type: Boolean, required: true, default: false },
      },
      createdAt: { type: String, required: true },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Order || mongoose.model('Order', orderSchema);
