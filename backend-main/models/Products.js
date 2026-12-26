const mongoose = require('mongoose');

const productContentSchema = new mongoose.Schema(
  {
    item: { type: String, required: true, trim: true, maxlength: 200 },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true, unique: true, index: true, trim: true },
    productName: { type: String, required: true, trim: true, maxlength: 200 },
    productCode: { type: String, trim: true, maxlength: 100, index: true },
    hsnCode: { type: String, trim: true, maxlength: 20, default: '3604' },
    gstPercent: { type: Number, required: true, min: 0, max: 100, default: 18 },
    unit: { type: String, trim: true, maxlength: 30, default: 'UNIT' },
    packetSize: { type: String, trim: true, maxlength: 100 },
    caseSize: { type: Number, min: 0, default: 0 },
    category: { type: String, trim: true, maxlength: 120 },
    status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
    productDescription: { type: String, required: true, trim: true, maxlength: 3000 },
    productCost: { type: Number, required: true, min: 0 },
    productPrice: { type: Number, required: true, min: 0 },
    productContent: { type: [productContentSchema], required: true },
    productOffer: {
      isOffer: { type: Boolean, required: true, default: false },
      offerPercent: { type: Number, required: true, min: 0, max: 100, default: 0 },
    },
    productImages: {
      type: [{ type: String, trim: true, maxlength: 500000 }],
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Product || mongoose.model('Product', productSchema);
