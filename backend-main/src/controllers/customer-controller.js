const Customer = require('../../models/Customers');
const Invoice = require('../../models/Invoices');
const { AppError } = require('../lib/errors');

function customerPayload(body) {
  if (!body?.partyName?.trim()) throw new AppError(400, 'Party name is required');
  return {
    partyName: body.partyName.trim(),
    gstin: body.gstin?.trim(),
    billingAddress: body.billingAddress?.trim(),
    city: body.city?.trim(),
    state: body.state?.trim() || 'Tamil Nadu',
    pincode: body.pincode?.trim(),
    phoneNumber: body.phoneNumber?.trim(),
    email: body.email?.trim(),
    contactPerson: body.contactPerson?.trim(),
    transportPreference: body.transportPreference?.trim(),
    placeOfSupply: body.placeOfSupply?.trim() || body.state?.trim() || 'Tamil Nadu',
    notes: body.notes?.trim(),
    status: body.status || 'active',
  };
}

async function listCustomers(req, res) {
  const search = String(req.query.search || '').trim();
  const limit = Math.min(Math.max(Number(req.query.limit) || 25, 1), 100);
  const filter = { status: { $ne: 'inactive' } };
  if (search) {
    filter.$or = [
      { partyName: new RegExp(search, 'i') },
      { gstin: new RegExp(search, 'i') },
      { phoneNumber: new RegExp(search, 'i') },
    ];
  }

  const customers = await Customer.find(filter).sort({ partyName: 1 }).limit(limit).lean();
  res.json(customers);
}

async function createCustomer(req, res) {
  const customer = await Customer.create(customerPayload(req.body));
  res.status(201).json(customer);
}

async function getCustomer(req, res) {
  const customer = await Customer.findById(req.params.customerId).lean();
  if (!customer) throw new AppError(404, 'Customer not found');

  const invoices = await Invoice.find({ 'customer.customerId': customer._id })
    .sort({ invoiceDate: -1 })
    .limit(10)
    .select('invoiceNumber invoiceDate totals.grandTotal status')
    .lean();

  const totals = await Invoice.aggregate([
    { $match: { 'customer.customerId': customer._id } },
    {
      $group: {
        _id: null,
        invoiceCount: { $sum: 1 },
        totalBilled: { $sum: '$totals.grandTotal' },
        lastInvoiceDate: { $max: '$invoiceDate' },
      },
    },
  ]);

  res.json({
    customer,
    history: totals[0] || { invoiceCount: 0, totalBilled: 0, lastInvoiceDate: null },
    recentInvoices: invoices,
  });
}

async function updateCustomer(req, res) {
  const customer = await Customer.findByIdAndUpdate(req.params.customerId, customerPayload(req.body), {
    new: true,
    runValidators: true,
  });
  if (!customer) throw new AppError(404, 'Customer not found');
  res.json(customer);
}

async function deleteCustomer(req, res) {
  const customer = await Customer.findByIdAndUpdate(
    req.params.customerId,
    { status: 'inactive' },
    { new: true }
  );
  if (!customer) throw new AppError(404, 'Customer not found');
  res.status(204).end();
}

module.exports = {
  createCustomer,
  deleteCustomer,
  getCustomer,
  listCustomers,
  updateCustomer,
};
