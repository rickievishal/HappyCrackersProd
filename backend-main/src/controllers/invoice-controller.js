const Invoice = require('../../models/Invoices');
const { config } = require('../config/env');
const { AppError } = require('../lib/errors');
const { createInvoice, duplicateInvoice, updateInvoice } = require('../services/invoice-service');

async function dashboard(req, res) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

  const [todayStats, monthStats, recentInvoices, topCustomers, topProducts] = await Promise.all([
    Invoice.aggregate([
      { $match: { invoiceDate: { $gte: today }, status: { $ne: 'cancelled' } } },
      { $group: { _id: null, sales: { $sum: '$totals.grandTotal' }, count: { $sum: 1 } } },
    ]),
    Invoice.aggregate([
      { $match: { invoiceDate: { $gte: monthStart }, status: { $ne: 'cancelled' } } },
      { $group: { _id: null, sales: { $sum: '$totals.grandTotal' }, count: { $sum: 1 } } },
    ]),
    Invoice.find({}).sort({ invoiceDate: -1 }).limit(8).lean(),
    Invoice.aggregate([
      { $match: { status: { $ne: 'cancelled' } } },
      {
        $group: {
          _id: '$customer.partyName',
          totalBilled: { $sum: '$totals.grandTotal' },
          invoiceCount: { $sum: 1 },
        },
      },
      { $sort: { totalBilled: -1 } },
      { $limit: 5 },
    ]),
    Invoice.aggregate([
      { $unwind: '$items' },
      { $group: { _id: '$items.productName', quantity: { $sum: '$items.quantity' } } },
      { $sort: { quantity: -1 } },
      { $limit: 5 },
    ]),
  ]);

  res.json({
    todaySales: todayStats[0]?.sales || 0,
    todayInvoiceCount: todayStats[0]?.count || 0,
    monthlySales: monthStats[0]?.sales || 0,
    monthlyInvoiceCount: monthStats[0]?.count || 0,
    pendingPayments: 0,
    recentInvoices,
    topCustomers,
    topProducts,
  });
}

async function listInvoices(req, res) {
  const search = String(req.query.search || '').trim();
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
  const filter = search
    ? {
        $or: [
          { invoiceNumber: new RegExp(search, 'i') },
          { 'customer.partyName': new RegExp(search, 'i') },
          { 'customer.gstin': new RegExp(search, 'i') },
          { 'items.productName': new RegExp(search, 'i') },
        ],
      }
    : {};

  const invoices = await Invoice.find(filter).sort({ invoiceDate: -1 }).limit(limit).lean();
  res.json(invoices);
}

function getInvoiceConfig(_req, res) {
  res.json({ sellerState: config.sellerState });
}

async function getInvoice(req, res) {
  const invoice = await Invoice.findById(req.params.invoiceId).lean();
  if (!invoice) throw new AppError(404, 'Invoice not found');
  res.json({ invoice, company: config.company });
}

async function createInvoiceHandler(req, res) {
  const invoice = await createInvoice(req.body);
  res.status(201).json(invoice);
}

async function updateInvoiceHandler(req, res) {
  const invoice = await updateInvoice(req.params.invoiceId, req.body);
  res.json(invoice);
}

async function duplicateInvoiceHandler(req, res) {
  const invoice = await duplicateInvoice(req.params.invoiceId);
  res.status(201).json(invoice);
}

async function deleteInvoice(req, res) {
  const invoice = await Invoice.findByIdAndDelete(req.params.invoiceId);
  if (!invoice) throw new AppError(404, 'Invoice not found');
  res.status(204).end();
}

module.exports = {
  createInvoiceHandler,
  dashboard,
  deleteInvoice,
  duplicateInvoiceHandler,
  getInvoice,
  getInvoiceConfig,
  listInvoices,
  updateInvoiceHandler,
};
