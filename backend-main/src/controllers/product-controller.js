const Product = require('../../models/Products');
const { AppError } = require('../lib/errors');
const { validateProductInput } = require('../lib/validation');

const STORE_PAGE_SIZE = 14;
const STORE_PRICE_RANGES = {
  all: null,
  'under-5000': { $lt: 5000 },
  '5000-9999': { $gte: 5000, $lt: 10000 },
  '10000-19999': { $gte: 10000, $lt: 20000 },
  '20000-plus': { $gte: 20000 },
};

function readStorePage(value) {
  if (value === undefined) return 1;
  const page = Number(value);
  if (!Number.isSafeInteger(page) || page < 1 || page > 1000000) {
    throw new AppError(400, 'page must be a positive whole number');
  }
  return page;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function listProducts(req, res) {
  const page = readStorePage(req.query.page);
  const priceRange = req.query.priceRange || 'all';
  if (!Object.hasOwn(STORE_PRICE_RANGES, priceRange)) {
    throw new AppError(400, 'priceRange is invalid');
  }

  const filters = [{ status: { $ne: 'inactive' } }];
  const search = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
  if (search) {
    const expression = new RegExp(escapeRegex(search), 'i');
    filters.push({ $or: [
      { productName: expression },
      { productId: expression },
      { category: expression },
    ] });
  }
  if (STORE_PRICE_RANGES[priceRange]) {
    filters.push({ productCost: STORE_PRICE_RANGES[priceRange] });
  }

  const query = filters.length === 1 ? filters[0] : { $and: filters };
  const [products, total] = await Promise.all([
    Product.find(query)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * STORE_PAGE_SIZE)
      .limit(STORE_PAGE_SIZE)
      .lean(),
    Product.countDocuments(query),
  ]);

  res.json({
    products,
    pagination: {
      page,
      perPage: STORE_PAGE_SIZE,
      total,
      totalPages: Math.ceil(total / STORE_PAGE_SIZE),
    },
  });
}

async function listAllProducts(_req, res) {
  const products = await Product.find({}).sort({ createdAt: -1 }).lean();
  res.json(products);
}

async function getProduct(req, res) {
  const product = await Product.findOne({
    productId: req.params.productId,
    status: { $ne: 'inactive' },
  }).lean();
  if (!product) throw new AppError(404, 'Product not found');
  res.json(product);
}

async function getAdminProduct(req, res) {
  const product = await Product.findOne({ productId: req.params.productId }).lean();
  if (!product) throw new AppError(404, 'Product not found');
  res.json(product);
}

async function createProduct(req, res) {
  const input = validateProductInput(req.body);
  const product = await Product.create(input);
  res.status(201).json(product);
}

async function updateProduct(req, res) {
  const input = validateProductInput(req.body);
  const product = await Product.findOneAndUpdate(
    { productId: req.params.productId },
    input,
    { new: true, runValidators: true }
  ).lean();
  if (!product) throw new AppError(404, 'Product not found');
  res.json(product);
}

async function deleteProduct(req, res) {
  const product = await Product.findOneAndDelete({ productId: req.params.productId }).lean();
  if (!product) throw new AppError(404, 'Product not found');
  res.status(204).end();
}

module.exports = {
  createProduct,
  deleteProduct,
  getAdminProduct,
  getProduct,
  listAllProducts,
  listProducts,
  updateProduct,
};
