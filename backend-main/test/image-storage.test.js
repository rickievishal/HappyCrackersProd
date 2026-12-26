const assert = require('node:assert/strict');
const test = require('node:test');
const {
  findImage,
  getImageContentType,
  storeImage,
} = require('../src/services/image-storage');

test('GridFS image content type is restricted to supported raster formats', () => {
  assert.equal(getImageContentType({ metadata: { contentType: 'image/webp' } }), 'image/webp');
  assert.equal(
    getImageContentType({ metadata: { contentType: 'image/svg+xml' } }),
    'application/octet-stream'
  );
});

test('GridFS upload rejects unsupported image types', () => {
  assert.throws(() => storeImage(Buffer.from('not an image'), 'text/html'), {
    name: 'AppError',
    statusCode: 400,
  });
});

test('GridFS lookup rejects malformed image IDs', async () => {
  await assert.rejects(findImage('invalid-id'), {
    name: 'AppError',
    statusCode: 400,
  });
});
