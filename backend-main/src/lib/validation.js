const mongoose = require('mongoose');
const { AppError } = require('./errors');

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function requireObject(value, name) {
  if (!isObject(value)) {
    throw new AppError(400, `${name} must be an object`);
  }
  return value;
}

function requireString(value, name, { min = 1, max = 500 } = {}) {
  if (typeof value !== 'string') {
    throw new AppError(400, `${name} must be a string`);
  }

  const normalized = value.trim();
  if (normalized.length < min || normalized.length > max) {
    throw new AppError(400, `${name} must be between ${min} and ${max} characters`);
  }
  return normalized;
}

function requireNumber(value, name, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const number = typeof value === 'string' && value.trim() ? Number(value) : value;
  if (!Number.isFinite(number) || number < min || number > max) {
    throw new AppError(400, `${name} must be a number between ${min} and ${max}`);
  }
  return number;
}

function requireArray(value, name, { min = 0, max = 100 } = {}) {
  if (!Array.isArray(value) || value.length < min || value.length > max) {
    throw new AppError(400, `${name} must contain between ${min} and ${max} items`);
  }
  return value;
}

function requireMongoId(value, name = 'id') {
  if (!mongoose.isValidObjectId(value)) {
    throw new AppError(400, `${name} is invalid`);
  }
  return value;
}

function validateProductInput(body) {
  requireObject(body, 'body');
  const offer = requireObject(body.productOffer, 'productOffer');

  const optionalString = (value, name, max, fallback = '') =>
    typeof value === 'string' ? requireString(value, name, { min: 0, max }) : fallback;

  const gstPercent = body.gstPercent === undefined
    ? 18
    : requireNumber(body.gstPercent, 'gstPercent', { min: 0, max: 100 });
  const productPrice = requireNumber(body.productPrice, 'productPrice');
  const offerPercent = requireNumber(offer.offerPercent, 'productOffer.offerPercent', {
    min: 0,
    max: 100,
  });
  const productCost = Math.round((productPrice * (1 - offerPercent / 100) + Number.EPSILON) * 100) / 100;

  return {
    productId: requireString(body.productId, 'productId', { max: 100 }),
    productName: requireString(body.productName, 'productName', { max: 200 }),
    productCode: optionalString(body.productCode, 'productCode', 100),
    hsnCode: optionalString(body.hsnCode, 'hsnCode', 20, '3604'),
    gstPercent,
    unit: optionalString(body.unit, 'unit', 30, 'UNIT'),
    packetSize: optionalString(body.packetSize, 'packetSize', 100),
    caseSize: body.caseSize === undefined ? 0 : requireNumber(body.caseSize, 'caseSize', { min: 0 }),
    category: optionalString(body.category, 'category', 120),
    status: body.status === 'inactive' ? 'inactive' : 'active',
    productDescription: requireString(body.productDescription, 'productDescription', {
      max: 3000,
    }),
    productCost,
    productPrice,
    productContent: requireArray(body.productContent, 'productContent', { min: 1, max: 100 }).map(
      (item, index) => {
        requireObject(item, `productContent[${index}]`);
        return {
          item: requireString(item.item, `productContent[${index}].item`, { max: 200 }),
          quantity: requireNumber(item.quantity, `productContent[${index}].quantity`, {
            min: 1,
            max: 10000,
          }),
        };
      }
    ),
    productOffer: {
      isOffer: offerPercent > 0,
      offerPercent,
    },
    productImages: requireArray(body.productImages, 'productImages', { min: 1, max: 10 }).map(
      (image, index) => requireString(image, `productImages[${index}]`, { max: 500000 })
    ),
  };
}

function validateOrderInput(body) {
  requireObject(body, 'body');
  const userDetails = requireObject(body.userDetails, 'userDetails');
  const sourceItems = body.items || body.orderDetails?.orderContent;

  return {
    userDetails: {
      userName: requireString(userDetails.userName, 'userDetails.userName', { max: 120 }),
      phoneNumber: requireString(userDetails.phoneNumber, 'userDetails.phoneNumber', {
        min: 7,
        max: 20,
      }),
      userCity: requireString(userDetails.userCity, 'userDetails.userCity', { max: 120 }),
      userAddress: requireString(userDetails.userAddress, 'userDetails.userAddress', {
        min: 5,
        max: 1000,
      }),
    },
    items: requireArray(sourceItems, 'items', { min: 1, max: 50 }).map((item, index) => {
      requireObject(item, `items[${index}]`);
      return {
        productId: requireString(item.productId, `items[${index}].productId`, { max: 100 }),
        quantity: requireNumber(item.quantity, `items[${index}].quantity`, {
          min: 1,
          max: 100,
        }),
      };
    }),
  };
}

module.exports = {
  requireMongoId,
  requireObject,
  requireString,
  validateOrderInput,
  validateProductInput,
};
