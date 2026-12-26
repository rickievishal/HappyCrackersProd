const { AppError } = require('../lib/errors');
const { findImage, getImageContentType, storeImage } = require('../services/image-storage');

async function uploadImage(req, res, next) {
  if (!req.file) return next(new AppError(400, 'No image uploaded'));
  const imageId = await storeImage(req.file.buffer, req.file.mimetype);
  res.status(201).json({ imageUrl: `/upload-image/files/${imageId}` });
}

async function getImage(req, res, next) {
  const image = await findImage(req.params.id);
  if (!image) return next(new AppError(404, 'Image not found'));

  res.set({
    'Content-Type': getImageContentType(image.file),
    'Content-Disposition': 'inline',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'public, max-age=31536000, immutable',
  });

  image.stream.once('error', (error) => {
    if (res.headersSent) {
      console.error(error);
      res.destroy(error);
      return;
    }
    next(error);
  });
  image.stream.pipe(res);
}

module.exports = { getImage, uploadImage };
