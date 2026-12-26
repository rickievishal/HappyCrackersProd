---
name: slapit-auth-admin
description: "Use when documenting, reusing, extending, or debugging this project's authentication, customer and admin roles, Google OAuth, sign-in reminder, protected admin APIs, product catalog, inventory, orders, and print-job workflows. Also use as a reference template when implementing a similar ecommerce admin system in another app."
---

# Slap It Authentication and Admin System

This skill describes the implementation in this repository and provides a reusable architecture
for porting the same patterns to another ecommerce project. Treat the source code as authoritative:
verify it before changing this document because authentication, prompt timing, and admin workflows
may evolve.

## Current Stack and Main Files

This section identifies the implementation in this repository; it is **not** a requirement for
projects that reuse this skill. The architecture and adaptation steps below apply to plain
JavaScript projects too. TypeScript, React, Express, MongoDB, Mongoose, Zustand, and any particular
validation or authentication library are optional choices, not prerequisites. Use the target
project's existing language, framework, database, and conventions; translate the behavior rather
than copying project-specific imports or file paths.

- Client: React, React Router, Zustand, Axios, Google Identity Services via `@react-oauth/google`.
- API: Express, TypeScript, Mongoose, MongoDB, Zod, JWT, bcryptjs, Google `OAuth2Client`.
- Account model: `server/src/models/User.ts`.
- Auth rules and session issuance: `server/src/services/authService.ts`.
- Auth routes/controllers/validation: `server/src/routes/authRoutes.ts`,
  `server/src/controllers/authController.ts`, `server/src/validators/authValidator.ts`.
- API authorization middleware: `server/src/middleware/auth.ts`.
- Client session state and startup validation: `client/src/store/authStore.ts`,
  `client/src/App.tsx`, `client/src/services/api.ts`.
- Sign-in screens and timed storefront prompt: `client/src/components/auth/AuthPage.tsx`,
  `client/src/components/auth/SignInPrompt.tsx`.
- Admin route protection and navigation: `client/src/routes/ProtectedRoute.tsx`,
  `client/src/routes/index.tsx`, `client/src/components/admin/AdminSidebar.tsx`.
- Admin APIs: `server/src/routes/productRoutes.ts`, `server/src/routes/orderRoutes.ts`,
  `server/src/routes/categoryRoutes.ts`, `server/src/routes/uploadRoutes.ts`.

## User and Role Data

MongoDB's `users` collection stores:

- `name`
- normalized, unique `email`
- optional `passwordHash` (excluded from ordinary queries)
- optional unique/sparse `googleId`
- `role`, constrained to `customer` or `admin`, defaulting to `customer`
- Mongoose timestamps

Passwords are hashed with bcryptjs at cost 10 in the User model's save hook. Login compares the
provided password against the hash. Never store or return a raw password or password hash.

Public registration always creates a `customer`; the request cannot choose a role. Admin creation
is a privileged provisioning task, not public registration. This repository's seed script clears
existing users, products, and categories before recreating demo data, including a hard-coded demo
admin credential. **Do not run the seed script against production.** Do not reuse its demo
credential or the development JWT fallback in a deployed environment.

## Sign-In and Session Lifecycle

### Email and password

1. The client submits email and password to `POST /api/auth/login`.
2. The API validates the input with Zod, trims/lowercases the email, loads the hidden password hash,
   and verifies the password.
3. The API returns a signed JWT and a safe user projection (`_id`, name, email, role).
4. The JWT currently expires after seven days.

Customer registration calls `POST /api/auth/register`; it validates name/email and a minimum
six-character password, creates a customer account, and returns a session immediately.

### Google sign-in

1. `GoogleOAuthProvider` wraps the client when `VITE_GOOGLE_CLIENT_ID` is configured.
2. Google returns an ID-token credential to the client. The client sends that credential and an
   explicit `audience` (`customer` or `admin`) to `POST /api/auth/google`.
3. The API verifies the token with Google's library and the server-side `GOOGLE_CLIENT_ID`; it
   requires a Google subject, email, and `email_verified === true`.
4. A matching `googleId` is used first. Otherwise, an existing normalized email can be linked to
   that Google ID only if its role matches the requested audience.
5. A new customer can be created from a verified Google identity. Google sign-in never creates an
   admin: an admin must already exist and match the requested audience/email.
6. The API returns the same kind of seven-day JWT session as password login.

The admin and customer UI uses the same Google credential flow, with the audience supplied by the
screen. A client-side role mismatch logs out and reports the mismatch; the API independently
enforces role matching. Google in the recurring prompt is a normal explicit Google button, not
automatic One Tap.

### Client session persistence

- JWT is kept in `localStorage` as `slapit_auth_token`; the older
  `slapit_admin_token` key is accepted for migration compatibility.
- Axios attaches it as `Authorization: Bearer <token>` on API requests.
- On app startup `checkAuth()` calls `GET /api/auth/me`. A failed check clears both token keys.
- The server verifies the JWT, loads the current User from MongoDB, and attaches that user to the
  request. Authorization checks the current database role rather than trusting a client-supplied
  role.
- Logout removes both token keys and clears client auth state.

### Timed sign-in reminder

`SignInPrompt` is mounted in the storefront layout. It only runs on `/`, `/posters`, and
`/posters/:slug`, waits for auth checking to finish, and does not prompt authenticated visitors.
Dismissal, Escape, or clicking the backdrop closes the dialog and starts another timer. Successful
Google sign-in closes it and navigates to `/account/orders`. Customer login remains available at
`/account/login`; closing the prompt does not block guest browsing or checkout.

The current source sets `PROMPT_DELAY_MS = 20_000` (20 seconds). The interval is a UI constant;
change it deliberately and keep this documentation synchronized. The prompt does not persist a
"dismissed forever" flag in the current implementation.

## Authorization and Route Boundaries

The UI's `ProtectedRoute` is a navigation/UX guard, not the security boundary. The API must enforce
authentication and role checks on every protected endpoint:

- `authenticate`: requires a Bearer JWT, verifies it, and reloads the account.
- `requireAdmin`: permits only a currently stored `admin`.
- `requireCustomer`: permits only a currently stored `customer`.
- `optionalAuthenticate`: allows guest checkout but validates a supplied token and attaches its
  user when present.

The following is an Express illustration, written in ordinary JavaScript. It shows the ordering
and separation of concerns; adapt it to the target framework (or its existing route-handler style)
instead of adding Express or TypeScript just to match this example:

```js
router.get('/admin/resource', authenticate, requireAdmin, controller.getResource);
router.post('/orders', optionalAuthenticate, controller.createOrder);
router.get('/mine', authenticate, requireCustomer, controller.getMyOrders);
```

Never rely only on hidden admin links or React route guards. Do not let a public payload set a
user's role or ownership identifier.

## Admin Features in This Project

### Admin shell and page layout

The admin UI is a protected, shared shell rather than separate full-page layouts:

- `/admin/login` is outside the shell. The `/admin` route is wrapped in the client-side
  `ProtectedRoute`; its index redirects to `/admin/dashboard`.
- `AdminLayout` provides a full-height neutral canvas, a persistent 16rem dark sidebar, and a
  centered content column capped at `max-w-7xl`.
- The sidebar groups the store identity and portal label at the top, primary navigation in the
  middle (Dashboard, Products, Inventory, Orders, Print Jobs, Customers, Analytics, Settings), and
  View Store / Logout actions at the bottom. The active route is visibly highlighted.
- Each operational page follows a consistent content pattern: page title and short purpose
  statement, task-relevant filters or actions, summary/status information where useful, then the
  main table or work cards. Tables scroll horizontally on narrow screens instead of silently
  dropping columns. Loading, empty, validation, and request-error states should be explicit.
- This visual structure is a reference, not a framework requirement. Reuse an existing app shell,
  navigation, component library, and responsive conventions when adapting it.

### Dashboard

`GET /api/orders/admin/stats` is admin-only. It summarizes revenue (excluding cancelled orders),
order count, product count, and distinct customer emails. The dashboard layout places a title/date
row above four metric cards, then a wide recent-orders table beside a narrower product-status and
category panel. It requests the metrics and five recent orders in parallel.

Important source-accuracy caveat: the dashboard currently uses hard-coded fallback metric values
when an API metric is zero, and its product-status/category panels contain static example values.
Do not treat those widgets as reliable live analytics or copy their fallback behavior into a new
store. Verify data provenance before adding or redesigning KPI cards.

### Product catalog and categories

Admin product operations are protected by `authenticate` + `requireAdmin`:

- Create, edit, delete, publish, and draft products.
- The catalog is paginated at 20 products per page and exposes product artwork, category, price,
  sizes, status, and row actions.
- Product fields include name/slug, description, price, category, image URLs, tags, sizes,
  featured flag, and publication status.
- Product and category request payloads are validated with Zod.
- Category list/detail endpoints are public; create/update/delete endpoints are admin-only.

### Product image uploads

`POST /api/upload` requires an admin token and accepts one JPEG, PNG, or WebP up to 5 MiB. The
binary is written to MongoDB GridFS; the product stores the returned API URL, not Base64 image
bytes. `GET /api/upload/files/:id` streams the stored image. When moving this design to another
project, configure durable database storage and preserve private authorization on upload while
serving public product artwork appropriately.

### Inventory

- `GET /api/products/admin/inventory` returns a row per product size, including the on-hand count.
- `PATCH /api/products/admin/:id/inventory` validates a nonnegative integer count and upserts that
  product-size value.
- The Product record owns the stock subdocuments: `inventory` is a list of `{ size, quantity }`
  entries. It is hidden from normal product reads. A Product validation hook aligns this list to
  the product's configured `sizes`, preserving existing counts and initializing new sizes at zero.
  The admin inventory endpoint flattens that model into a display row per product-size variant;
  it does not introduce a separate inventory collection.
- The inventory page layout starts with a purpose note and search field, followed by summary cards
  for tracked variants, units on hand, placed-order demand, and extra copies to print. A low-stock
  count/status note precedes the searchable table. Each row shows product/category/publication
  state, size, editable on-hand count, ordered copies, already-printed copies, additional copies
  required, stock state, and an explicit Save action. Errors provide a retry; successful changes
  provide a status message.
- For this poster-print workflow, order demand is grouped by product ID and size and includes
  ordered, printed/completed, remaining-to-print, and order-count values. Only `placed` orders
  contribute to the inventory demand view. Remaining print demand is
  `max(ordered copies - completed copies, 0)`. The UI's additional print requirement is
  `max(remaining print demand - on-hand stock, 0)`. On-hand stock is displayed and editable
  separately; updating it does not mutate order quantities or print progress.
- These are domain-specific rules, not universal ecommerce defaults. A store selling stocked
  goods, made-to-order goods, reservations, or digital products may need a different variant key,
  demand lifecycle, fulfillment state, or no stock count at all. First map the target store's
  actual order and fulfillment lifecycle; do not copy the `placed`-only rule or poster size model
  blindly.

### Orders and customer history

- Guest checkout is supported. If an authenticated customer checks out, the API links the order to
  that user's ID; it still accepts the customer/shipping details needed to fulfill it.
- The server reloads products and derives prices, names, sizes, and totals itself. Never trust
  prices or totals supplied by the browser.
- Customer order list/detail endpoints require both authentication and the customer role, and query
  by the authenticated user's ID.
- Admins can list/filter orders, open details, and update status through protected endpoints.
- Supported order progression values are `placed`, `paid`, `printing`, `packed`, `shipped`,
  `delivered`, and `cancelled`. Payment status is a separate field.
- Public order-number tracking exists; keep its response scoped to safe tracking data if extending
  the model or endpoint.

### Print jobs

- Admin print jobs group qualifying order items by product and size, include order references, and
  track cumulative completed quantities.
- The order item is the persisted source for production progress: it stores `printedQuantity`,
  `printTracked`, and `printStatus` alongside product ID/name/image snapshots, selected size, and
  quantity. Print jobs are a derived grouped view, not an independent job collection.
- Active non-cancelled work and items with retained print tracking/history can appear in the jobs
  list. Completed history remains editable.
- Saving a completed-copy total distributes that count across matching orders in chronological
  order. The API rejects values above the total ordered quantity.
- The inventory demand report is intentionally narrower than print-job history: only `placed`
  orders contribute to current extra-print demand.
- The UI summarizes batch count, copies remaining, and copies completed; splits pending work from
  completed print history; and shows poster image, product, size, progress, source order numbers,
  and a bounded completed-copy editor. This workflow is specifically useful for a printing store.
  For another ecommerce business, adapt the fulfillment work queue to its real operation (such as
  picking, packing, shipping, or digital delivery) without pretending it has physical print jobs.

### Admin surfaces that are placeholders

The current `/admin/customers`, `/admin/analytics`, and `/admin/settings` screens are informational
placeholders, not full customer-management, reporting, or settings systems. Do not describe them
as implemented capabilities without checking the latest source.

## Reuse This Pattern in Another Ecommerce Project

These are behavior-level requirements, not a prescribed language or package list. They can be
implemented in JavaScript or TypeScript, with the project's current framework and persistence
layer; use its established patterns for middleware, validation, data access, and tests.

### Preserve behavior and data contracts when adapting

This skill is a guide to reusing proven patterns, not permission to redesign an existing
application:

- Do not remove, rename, weaken, or silently change existing user-visible behavior, API behavior,
  authorization rules, calculations, workflow states, or persisted data while applying a layout
  or admin-UI pattern. A visual redesign should change presentation only unless the user explicitly
  requests a behavior change.
- Before touching a data structure, inspect and explain how the current models/documents, API
  payloads, validation, read/write paths, and UI depend on it. Prefer mapping the existing data
  into a view model or adapting the layout to the existing contract over changing stored schema.
- If a requirement cannot be met without a persisted schema, API contract, or workflow-state
  change, explain why and ask the user before implementing that structural change. Make such a
  change only when it is necessary and the user has approved it. Include a migration/backfill and
  compatibility plan where existing records or clients are affected.
- Keep industry-specific workflow separate from reusable admin layout. For example, the shared
  pattern is a role-protected admin shell, summary-first work pages, searchable variant rows,
  explicit loading/error/empty states, validated mutations, and status history. Product-size stock
  and print batches are Slap It poster-printing domain choices, not a default schema for every shop.

1. Inspect the target project's language, framework, data model, routes, environment configuration,
   and UI. Identify existing auth/session helpers to reuse before adding dependencies.
2. Define a user record with normalized unique email, a securely stored password hash when
   password login is supported, optional OAuth subject, and a server-controlled role.
3. Hash passwords in the existing model or service layer; validate registration and login
   separately using the project's current validation approach.
4. Create distinct customer and admin provisioning policies. Never expose role assignment through
   public registration.
5. Verify OAuth credentials on the server against the configured client audience. Require a
   verified email and an explicit account type; do not let an OAuth login create privileged users.
6. Issue a signed session with a documented lifetime and return only a safe user projection.
7. Integrate with the project's existing client/session mechanism for startup validation,
   authorization headers or cookies, and logout/expiry handling.
8. Protect frontend routes for usability, then enforce authentication and roles again at the API
   or server action boundary.
9. For commerce, keep guest checkout optional but derive product availability, price, totals, and
   ownership on the server.
10. Build admin features as independently guarded capabilities (catalog, inventory, orders,
    fulfillment), validating every mutation.
11. Add sign-in reminders only as optional UX: scope them to public browsing routes, wait until
    auth status is known, provide a clear dismiss path, avoid blocking guest checkout, and tune the
    repeat interval with user experience in mind.
12. Add tests using the project's existing test setup for password hashing, role mismatch, OAuth
    verification failures, access-control denial, guest checkout, customer-owned order isolation,
    and admin mutations.
13. Configure production secrets and OAuth origins using environment variables or the platform's
    secret manager. Never commit credentials, demo passwords, production database URIs, or JWT
    secrets.

Before adapting this skill, inspect the target project's data model, routes, environment
configuration, and UI. Port the architecture, not Slap It's domain names, route paths, product
fields, timing, or demo behavior.
