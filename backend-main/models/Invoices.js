const mongoose = require('mongoose');

const invoiceCustomerSchema = new mongoose.Schema(
  {
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' },
    partyName: { type: String, required: true, trim: true, maxlength: 200 },
    gstin: { type: String, trim: true, uppercase: true, maxlength: 20 },
    billingAddress: { type: String, trim: true, maxlength: 1000 },
    city: { type: String, trim: true, maxlength: 120 },
    state: { type: String, trim: true, maxlength: 120 },
    pincode: { type: String, trim: true, maxlength: 20 },
    phoneNumber: { type: String, trim: true, maxlength: 20 },
    email: { type: String, trim: true, lowercase: true, maxlength: 200 },
    contactPerson: { type: String, trim: true, maxlength: 200 },
    placeOfSupply: { type: String, trim: true, maxlength: 120 },
  },
  { _id: false }
);

const invoiceItemSchema = new mongoose.Schema(
  {
    productId: { type: String, trim: true, maxlength: 100 },
    productCode: { type: String, trim: true, maxlength: 100 },
    productName: { type: String, required: true, trim: true, maxlength: 200 },
    hsnCode: { type: String, trim: true, maxlength: 20 },
    cases: { type: Number, min: 0, default: 0 },
    quantity: { type: Number, required: true, min: 0 },
    rate: { type: Number, required: true, min: 0 },
    unit: { type: String, trim: true, maxlength: 30, default: 'UNIT' },
    gstPercent: { type: Number, min: 0, max: 100, default: 18 },
    amount: { type: Number, required: true, min: 0 },
    taxableValue: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const taxBreakupSchema = new mongoose.Schema(
  {
    gstPercent: { type: Number, required: true },
    taxableValue: { type: Number, required: true },
    cgst: { type: Number, required: true, default: 0 },
    sgst: { type: Number, required: true, default: 0 },
    igst: { type: Number, required: true, default: 0 },
  },
  { _id: false }
);

const invoiceSchema = new mongoose.Schema(
  {
    isTaxed: { type: Boolean, required: true, default: true },
    cgstEnabled: { type: Boolean, required: true, default: true },
    sgstEnabled: { type: Boolean, required: true, default: true },
    cgstPercent: { type: Number, required: true, min: 0, max: 100, default: 9 },
    sgstPercent: { type: Number, required: true, min: 0, max: 100, default: 9 },
    invoiceNumber: { type: String, required: true, unique: true, index: true },
    invoiceDate: { type: Date, required: true },
    customer: { type: invoiceCustomerSchema, required: true },
    items: { type: [invoiceItemSchema], required: true },
    dispatchFrom: { type: String, trim: true, maxlength: 200 },
    dispatchTo: { type: String, trim: true, maxlength: 200 },
    hsnSacNo: { type: String, trim: true, maxlength: 20 },
    transport: { type: String, trim: true, maxlength: 200 },
    lrNumber: { type: String, trim: true, maxlength: 100 },
    lrDate: { type: Date },
    vehicleNumber: { type: String, trim: true, maxlength: 100 },
    preparedBy: { type: String, trim: true, maxlength: 120 },
    checkedBy: { type: String, trim: true, maxlength: 120 },
    notes: { type: String, trim: true, maxlength: 1000 },
    status: { type: String, enum: ['draft', 'saved', 'cancelled'], default: 'saved', index: true },
    totals: {
      cases: { type: Number, required: true, default: 0 },
      basicValue: { type: Number, required: true, default: 0 },
      discountPercent: { type: Number, required: true, default: 0 },
      discountAmount: { type: Number, required: true, default: 0 },
      packagingPercent: { type: Number, required: true, default: 0 },
      packagingAmount: { type: Number, required: true, default: 0 },
      taxableValue: { type: Number, required: true, default: 0 },
      cgst: { type: Number, required: true, default: 0 },
      sgst: { type: Number, required: true, default: 0 },
      igst: { type: Number, required: true, default: 0 },
      taxAmount: { type: Number, required: true, default: 0 },
      roundOff: { type: Number, required: true, default: 0 },
      grandTotal: { type: Number, required: true, default: 0 },
      amountInWords: { type: String, required: true },
      taxMode: { type: String, enum: ['intra-state', 'inter-state'], required: true },
      taxBreakup: { type: [taxBreakupSchema], required: true },
    },
    
  },
  { timestamps: true }
);

module.exports = mongoose.models.Invoice || mongoose.model('Invoice', invoiceSchema);
