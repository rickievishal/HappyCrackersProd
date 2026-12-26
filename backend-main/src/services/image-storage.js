const mongoose = require('mongoose');
const { GridFSBucket } = require('mongodb');
const { AppError } = require('../lib/errors');

const CONTENT_TYPES = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/avif', '.avif'],
]);

function getBucket() {
  const database = mongoose.connection.db;
  if (!database || mongoose.connection.readyState !== 1) {
    throw new AppError(503, 'Image storage is unavailable');
  }
  return new GridFSBucket(database, { bucketName: 'productImages' });
}

function storeImage(buffer, contentType) {
  const extension = CONTENT_TYPES.get(contentType);
  if (!extension) {
    throw new AppError(400, 'Unsupported image type');
  }

  const uploadStream = getBucket().openUploadStream(
    `${new mongoose.Types.ObjectId().toString()}${extension}`,
    { metadata: { contentType } }
  );

  return new Promise((resolve, reject) => {
    uploadStream.once('error', reject);
    uploadStream.once('finish', () => resolve(uploadStream.id.toString()));
    uploadStream.end(buffer);
  });
}

async function findImage(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(400, 'Image ID is invalid');
  }

  const bucket = getBucket();
  const fileId = new mongoose.Types.ObjectId(id);
  const file = await bucket.find({ _id: fileId }).limit(1).next();
  return file ? { file, stream: bucket.openDownloadStream(fileId) } : null;
}

function getImageContentType(file) {
  const contentType = file.metadata?.contentType;
  return CONTENT_TYPES.has(contentType) ? contentType : 'application/octet-stream';
}

module.exports = { findImage, getImageContentType, storeImage };
