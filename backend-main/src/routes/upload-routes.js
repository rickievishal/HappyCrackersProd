const express = require('express');
const multer = require('multer');
const { getImage, uploadImage } = require('../controllers/upload-controller');
const { AppError, asyncHandler } = require('../lib/errors');
const { requireAdmin, requireTrustedOrigin } = require('../middleware/auth');

const allowedMimeTypes = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/avif', '.avif'],
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!allowedMimeTypes.has(file.mimetype)) {
      return callback(new AppError(400, 'Only JPEG, PNG, WebP, and AVIF images are allowed'));
    }
    callback(null, true);
  },
});

const router = express.Router();

router.get('/files/:id', asyncHandler(getImage));
router.post(
  '/',
  requireTrustedOrigin,
  requireAdmin,
  upload.single('image'),
  asyncHandler(uploadImage)
);

module.exports = router;
