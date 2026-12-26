const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema(
  {
    partyName: { type: String, required: true, trim: true, maxlength: 200, index: true },
    gstin: { type: String, trim: true, uppercase: true, maxlength: 20, index: true },
    billingAddress: { type: String, trim: true, maxlength: 1000 },
    city: { type: String, trim: true, maxlength: 120 },
    state: { type: String, trim: true, maxlength: 120, default: 'Tamil Nadu' },
    pincode: { type: String, trim: true, maxlength: 20 },
    phoneNumber: { type: String, trim: true, maxlength: 20 },
    email: { type: String, trim: true, lowercase: true, maxlength: 200 },
    contactPerson: { type: String, trim: true, maxlength: 200 },
    transportPreference: { type: String, trim: true, maxlength: 200 },
    placeOfSupply: { type: String, trim: true, maxlength: 120, default: 'Tamil Nadu' },
    notes: { type: String, trim: true, maxlength: 1000 },
    status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
  },
  { timestamps: true }
);

customerSchema.index({ partyName: 'text', gstin: 'text', phoneNumber: 'text' });

module.exports = mongoose.models.Customer || mongoose.model('Customer', customerSchema);
