# HappyCrackers Architecture Audit

Date: 2026-06-11

## Executive Summary

The repository contains a functional prototype, not a production-ready system.
Its main risks are security, data integrity, deployability, and maintainability.
Visual cleanup and naming improvements should happen only after those risks are
controlled.

The application currently consists of:

- `happycrackers2.0/`: Next.js 15 storefront and unprotected admin UI.
- `backend-main/`: Express 4 and Mongoose API implemented mostly in one file.
- MongoDB: products and orders stored with Mongoose.
- Local disk: uploaded product images served by Express.

## Critical Findings

### P0: Immediate Security Work

1. A live MongoDB connection string with credentials is hard-coded in
   `backend-main/index.js`. Rotate the credential immediately, remove it from
   source and Git history, and load it from validated environment variables.
2. Every admin capability is public. Anyone can create products, upload files,
   read customer orders, change order status, or delete orders.
3. CORS allows every origin.
4. Uploads have no authentication, MIME allowlist, size limit, or safe generated
   filename. User-controlled filenames are exposed from a public directory.
5. Orders trust product names, prices, totals, statuses, and timestamps supplied
   by the browser. A caller can submit an arbitrary payable amount.
6. Customer names, phone numbers, and addresses are exposed through the public
   `GET /orders` endpoint.

### P1: Correctness and Deployment

1. The API starts listening before a successful database connection is required.
2. API handlers have no request validation, centralized error handling, stable
   error contract, pagination, rate limiting, or request logging.
3. Order status is represented by two booleans, allowing invalid states such as
   both `pending` and `closed`.
4. Dates are stored as browser-generated strings rather than server timestamps.
5. Product and order schemas lack constraints, indexes, normalization, and
   explicit timestamp/version behavior.
6. Product detail fetches every product and filters in the browser instead of
   requesting one product.
7. API and image hostnames are duplicated throughout the UI.
8. The price filter only changes local dropdown state and does not filter.
9. Cart totals and item counts are inconsistently derived. `addToCart` increments
   quantity without incrementing `totalItems`, while decrement logic can preserve
   an incorrect minimum count.
10. Checkout form validation treats `"not selected"` as a valid city and can
    submit an undefined payload.
11. The admin orders page contains a malformed `onClick` prop, so the Pending
    action does not work.
12. Firebase initialization runs twice and analytics is initialized without a
    browser guard. Firebase appears unused.
13. The Next.js config contains an unsupported `presets` option.
14. The frontend production build currently fails while fetching Google Fonts
    in the restricted environment and also encounters insufficient disk space.

### P1: Repository Hygiene

1. The root repository and frontend are separate nested Git repositories.
2. The root repository tracks 2,171 backend `node_modules` files, 12 runtime
   uploads, and `backend-main/.env`.
3. The backend has both `package-lock.json` and `yarn.lock`; the frontend uses a
   different lockfile convention.
4. Generated `.next`, dependency folders, uploads, and OS metadata occupy over
   1.3 GB locally.
5. The backend has no `.gitignore`.
6. Backend models were moved from `modules/` to `models/` in the working tree;
   this audit preserves that in-progress user change.

### P2: Maintainability and UX

1. Most pages are client components, limiting the value of the Next.js App
   Router and increasing client-side JavaScript.
2. Large pages mix data access, business rules, state, and presentation.
3. Naming and paths contain recurring spelling errors such as `componets`,
   `cart-componets`, `Prouduct`, `EnquiryFullfillment`, and `curretOrder`.
4. There are many unused imports, unused state values, commented-out blocks,
   debug logs, index keys, raw `<img>` elements, and placeholder products.
5. Loading, empty, error, success, and retry states are mostly absent.
6. Accessibility is weak: clickable non-buttons, missing labels/alt text, no
   dialog semantics, and incomplete keyboard/focus behavior.
7. There are no frontend, backend, integration, or end-to-end tests.
8. The lint script currently fails because TypeScript is missing from the
   installed toolchain. The backend test script intentionally exits with an
   error.
9. README files do not document architecture, setup, environment variables,
   deployment, operations, or testing.

## Recommended Target Architecture

Use a single repository and one package manager. Keep the current Next.js and
Express split initially to reduce migration risk.

```text
/
  apps/
    web/
      app/
        (storefront)/
        admin/
      components/
      features/
        cart/
        catalog/
        checkout/
        orders/
      lib/
        api/
        config/
    api/
      src/
        config/
        middleware/
        modules/
          auth/
          products/
          orders/
          uploads/
        app.js
        server.js
      tests/
  packages/
    contracts/
  docs/
  .github/workflows/
```

Each API module should own its route, controller, service, repository/model, and
validation schema. Controllers handle HTTP, services enforce business rules,
and repositories/models handle persistence. Shared contracts should define API
payloads without duplicating business logic.

## Delivery Plan

### Phase 0: Contain Risk

- Rotate the exposed MongoDB credential and purge it from Git history.
- Add authentication and authorization for all admin routes and pages.
- Restrict CORS, add secure headers, rate limits, and upload controls.
- Recalculate order prices on the server from product IDs and quantities.
- Stop exposing the orders endpoint publicly.

### Phase 1: Establish a Reliable Baseline

- Consolidate Git ownership and package management.
- Remove tracked dependencies, uploads, environment files, and generated files.
- Add `.env.example`, validated configuration, structured logs, and health
  checks.
- Fix lint/build scripts and add CI for install, lint, test, and build.
- Introduce focused API integration tests and cart reducer tests.

### Phase 2: Refactor by Feature

- Split the backend into product, order, upload, and auth modules.
- Add request schemas and a consistent error/response contract.
- Introduce a single frontend API client and environment-based base URL.
- Refactor catalog, product detail, cart, checkout, and admin into feature-owned
  components and hooks.
- Replace duplicated state with derived selectors and server-owned business
  rules.

### Phase 3: Production Readiness

- Move uploads to object storage with signed/admin-only upload flows.
- Add database indexes, pagination, backups, retention rules, and migrations.
- Add monitoring, error reporting, audit logs, and operational runbooks.
- Add end-to-end coverage for browse, cart, checkout, and admin order handling.
- Perform accessibility, performance, SEO, and security reviews.

## Quality Gates

The cleanup is complete only when:

- No secret or runtime artifact is tracked.
- All privileged operations require authorization.
- Server-calculated totals are the only accepted order totals.
- Fresh clone setup is documented and deterministic.
- Lint, unit tests, integration tests, and production build pass in CI.
- Core flows have end-to-end tests.
- API modules and frontend features have clear ownership boundaries.
- Error, loading, empty, success, and retry states are intentional.
- The production deployment has monitoring, backups, and a rollback procedure.

## Baseline Validation Results

- JavaScript/JSX syntax parse: passed for all source files.
- Frontend lint: failed because `typescript` is missing from the lint toolchain.
- Frontend build: failed on Google Fonts network access and insufficient disk;
  it also reported the invalid Next.js config option.
- Backend tests: failed because no tests are configured.

