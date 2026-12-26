---
name: mongodb-gridfs-images
description: "Use when documenting, debugging, extending, or migrating this project's product image upload, MongoDB GridFS storage, image-serving API, thumbnails, or frontend image URLs. Also use as a reference for adapting database-backed image storage to another JavaScript or TypeScript ecommerce project."
---

# MongoDB GridFS Image Storage

This skill documents how this repository uploads product artwork, stores image bytes in MongoDB,
serves image URLs to the storefront, and handles thumbnails and legacy Base64 data. Verify the
current code before changing or extending the flow. The project-specific stack below is descriptive,
not a requirement for another project.

## Current Implementation

### Upload from admin product form

1. The admin selects one JPEG, PNG, or WebP file in `client/src/components/admin/ImageUploader.tsx`.
   The picker accepts those formats; the uploader sends the first selected file at a time.
2. `client/src/services/uploadService.ts` places the file in `FormData` under the `image` field
   and posts it to `/upload` through the shared Axios API client. The client adds the stored auth
   token to API requests.
3. `POST /api/upload` applies `authenticate` and `requireAdmin` before its Multer middleware.
   Multer uses in-memory storage, checks the declared MIME type against JPEG, PNG, and WebP, and
   limits each file to 5 MiB. The route returns a 400 response when no file is present.
4. `imageStorageService.store()` writes the buffer to a MongoDB GridFS bucket named
   `productImages`. The stored GridFS metadata includes the content type. The service returns a
   relative API path such as `/api/upload/files/<24-character-object-id>`.
5. The upload response returns that path as `data.url`. `ImageUploader` adds it to the form's image
   list and previews it. Saving the product sends the image paths as strings in the product JSON;
   the Product document stores them in its `images` array. The image bytes are not embedded in
   that new product write.

### MongoDB representation and image retrieval

- GridFS stores file metadata and binary chunks in MongoDB's `productImages.files` and
  `productImages.chunks` collections. The application opens the bucket through the active Mongoose
  connection; MongoDB must be connected before image operations.
- Product `images` values are paths/URLs, not binary data. Order items also keep an image URL
  snapshot so past orders can render artwork independently of later catalog changes.
- `GET /api/upload/files/:id` is intentionally public so storefront product artwork can load
  without a customer/admin session. It validates the ID through the storage service, returns 404
  when the file is absent, and streams the GridFS file rather than buffering it all in application
  memory.
- The response sets an allowlisted `Content-Type` from GridFS metadata (otherwise
  `application/octet-stream`), `Content-Disposition: inline`, `X-Content-Type-Options: nosniff`,
  and `Cache-Control: public, max-age=31536000, immutable`. Image IDs are treated as immutable
  content identifiers, so replacing an image should store a new file and update the reference.
- Upload access and read access are deliberately different: only authenticated admins can upload,
  while image reads are public. Keep this distinction intentional when changing routes, CORS, or
  CDN behavior.

### Frontend URL handling and display

- `client/src/utils/imageUrl.ts` is the shared URL normalizer used by image components. Data URLs
  and absolute external URLs pass through. Relative API paths are resolved against the API origin:
  the configured `VITE_API_URL` origin is used when applicable, otherwise development uses
  `http://localhost:5001` and production falls back to the deployed API host.
- Admin upload previews and storefront product cards, product galleries, cart/checkout, order
  detail, inventory, and print-job views use this helper. Keep image URL handling centralized; do
  not construct hostnames differently in individual components.
- The API client base URL (`VITE_API_URL` or `/api`) is distinct from the image URL origin. Check
  both settings when debugging a page that successfully loads JSON but cannot load artwork.

### Listing thumbnails

- `productService.getAll()` returns a reduced image list for catalog listings. It uses a hidden
  `thumbnail` field and `thumbnailVersion` field on Product, generating a thumbnail lazily when
  the stored version is stale.
- Thumbnail creation uses Sharp to auto-rotate, resize within 800 by 800 pixels without enlarging,
  and encode JPEG at quality 84. For a GridFS original, the generated JPEG is also written to
  GridFS and its URL is cached in the Product's hidden `thumbnail` field. The returned listing
  item uses that thumbnail URL.
- Product detail reads continue to provide the product's full image list. When images are updated,
  the service clears the cached thumbnail and resets the version so it can be regenerated.
- Legacy Base64 images can still be read by thumbnail generation, but the thumbnail fallback is
  also a Base64 data URL. Do not mistake this compatibility path for the current admin upload
  mechanism.

## Legacy Base64 Compatibility and Migration

The current upload UI uses multipart uploads to GridFS, but old product records and API payloads
may still contain Base64 data URLs:

- The product validator still accepts image strings and limits combined data-URL text to 14 MiB
  per product. The Express JSON parser is configured with a 15 MiB limit. These safeguards support
  legacy or direct-API data; they do not mean the normal upload UI stores new images as Base64.
- `parseImageDataUrl()` currently recognizes Base64 JPEG, PNG, and WebP data URLs.
- `server/src/scripts/migrateProductImagesToGridFS.ts` scans product `images` and hidden
  `thumbnail` values. Without `--apply`, it reports the number of Base64 images/products found
  without changing records. With `--apply`, it stores matching images in GridFS and replaces the
  product values with GridFS paths.
- Before running a migration, verify the database target, take an appropriate backup, run the dry
  run, and review the reported scope. Do not run migration or seed commands against production
  without explicit authorization and an operational plan.

## Data Lifecycle and Operational Caveats

- Product deletion removes the Product document; it does not currently delete referenced GridFS
  originals or thumbnails. Replacing/removing product image references also does not currently
  garbage-collect the previous GridFS files. Treat those files as potential orphans; do not add
  deletion casually, because image paths may be referenced by order snapshots or other records.
- If adding cleanup, determine all references and retention requirements first. Prefer a safe,
  auditable cleanup policy that checks references (including order history) rather than deleting
  a GridFS object merely because one product no longer points to it.
- Multer's current file-type filter checks the multipart MIME declaration; it does not inspect
  file signatures. If hardening uploads, inspect actual file bytes and preserve explicit error
  responses. Do not claim MIME metadata alone proves the file is a valid image.
- GridFS files and product document updates are separate operations. Uploading an image before
  saving a product can leave an orphan if the product form is abandoned; current code has no
  upload-session cleanup mechanism.
- Production durability, MongoDB availability, backups, storage limits, and CDN/proxy behavior are
  operational dependencies. Confirm image URLs are reachable from the deployed frontend and that
  the API host serves the public image route.

## Workflow for Changes

1. Trace the full path before editing: file picker, upload client, auth middleware, multipart
   parser, GridFS service, upload response, product model/API, image URL helper, and all relevant
   display components. Check listing-thumbnail and legacy migration behavior too.
2. Preserve existing product fields, order image snapshots, authorization boundaries, public image
   URLs, MIME behavior, response shape, and error handling unless the request explicitly requires
   changing them.
3. Do not change the stored representation or API contract based only on a frontend preference.
   Explain the current references and their consumers first; ask the user before a necessary
   schema/contract migration unless they explicitly authorized it. Include a migration and
   compatibility plan where existing products, orders, or clients are affected.
4. Keep byte storage, database references, and rendering URLs separate:
   - Store file bytes in the selected durable object store/GridFS layer.
   - Store a stable path or storage key in product/order data, not a large binary payload, for new
     uploads.
   - Resolve that reference consistently at the frontend/API boundary and serve with a safe,
     accurate content type and deliberate cache policy.
5. Validate both upload and retrieval paths, including unauthorized upload, disallowed type,
   oversized file, missing/invalid ID, missing file, successful browser rendering, and legacy
   records. Use the existing tests/build/lint approach; do not install new tools without need.
6. When adapting to another project, reuse its language, framework, storage service, API
   conventions, and deployment. GridFS is the implementation documented here, not a mandatory
   choice; object storage or another durable backend may better fit the target system.

## Source Files in This Repository

- Upload UI: `client/src/components/admin/ImageUploader.tsx`
- Upload API client: `client/src/services/uploadService.ts`
- API request client: `client/src/services/api.ts`
- Frontend image URL normalization: `client/src/utils/imageUrl.ts`
- Upload authorization and image-serving route: `server/src/routes/uploadRoutes.ts`
- Multipart type/size limits: `server/src/middleware/upload.ts`
- GridFS store, lookup, and stream operations: `server/src/services/imageStorageService.ts`
- Product image and hidden thumbnail fields: `server/src/models/Product.ts`
- Product listing and thumbnail generation: `server/src/services/productService.ts`
- Legacy Base64 validation: `server/src/validators/productValidator.ts`
- Base64-to-GridFS migration: `server/src/scripts/migrateProductImagesToGridFS.ts`
