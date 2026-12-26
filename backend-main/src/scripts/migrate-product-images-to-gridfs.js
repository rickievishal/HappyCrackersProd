const mongoose = require('mongoose');
const { config } = require('../config/env');
const Product = require('../../models/Products');
const { storeImage } = require('../services/image-storage');

const imageDataUrlPattern = /^data:(image\/(?:jpeg|png|webp|avif));base64,([A-Za-z0-9+/]+={0,2})$/;
const publicBaseUrl = config.publicBaseUrl.replace(/\/+$/, '');
const gridFsUrlPrefix = `${publicBaseUrl}/upload-image/files/`;
const gridFsUrlPattern = new RegExp(
  `^${gridFsUrlPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[a-f\\d]{24}$`,
  'i'
);

function parseImageDataUrl(value) {
  const match = imageDataUrlPattern.exec(value);
  if (!match) return null;

  const buffer = Buffer.from(match[2], 'base64');
  if (!buffer.length || buffer.toString('base64') !== match[2]) return null;

  return { buffer, contentType: match[1] };
}

async function main() {
  const apply = process.argv.includes('--apply');
  if (config.isProduction) {
    throw new Error('Image migration is disabled in production');
  }

  await mongoose.connect(config.mongoUri);
  try {
    const products = await Product.find({
      $or: [
        { productImages: { $elemMatch: { $regex: /^data:image\// } } },
        { productImages: { $elemMatch: { $regex: gridFsUrlPattern } } },
      ],
    });
    const migrations = products.map((product) => ({
      product,
      images: product.productImages.map((value) => {
        if (value.startsWith('data:image/')) {
          const image = parseImageDataUrl(value);
          return image ? { image } : { invalid: true };
        }
        if (gridFsUrlPattern.test(value)) {
          return { replacement: value.slice(publicBaseUrl.length) };
        }
        return null;
      }),
    }));
    const invalidCount = migrations.reduce(
      (count, migration) => count + migration.images.filter((entry) => entry?.invalid).length,
      0
    );
    if (invalidCount) {
      throw new Error(`Found ${invalidCount} unsupported or invalid Base64 images; no changes made`);
    }

    const referenceCount = migrations.reduce(
      (count, migration) => count + migration.images.filter(Boolean).length,
      0
    );
    console.log(
      `${apply ? 'Applying' : 'Dry run:'} ${referenceCount} image reference(s) across ${migrations.length} product(s)`
    );
    if (!apply) return;

    for (const migration of migrations) {
      const newImages = [];
      for (const [index, entry] of migration.images.entries()) {
        if (!entry?.image) {
          newImages.push(entry?.replacement || migration.product.productImages[index]);
        } else {
          const id = await storeImage(entry.image.buffer, entry.image.contentType);
          newImages.push(`/upload-image/files/${id}`);
        }
      }
      migration.product.productImages = newImages;
      await migration.product.save();
    }
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
