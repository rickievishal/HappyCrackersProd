# Happy Crackers Billing Integration Audit

Date: 2026-08-09

## Current Project

- Framework: Next.js 15 App Router frontend in `happycrackers2.0/`, Express and
  MongoDB backend in `backend-main/`.
- Frontend structure: routes live under `happycrackers2.0/app`; reusable UI is
  split between `components/ui` and `app/componets/*`; Redux cart state lives in
  `lib/reduxStore`; API access now has a central client in `lib/api.js`.
- Backend structure: backend has been moved toward a simple MVC shape:
  `models/`, `src/controllers/`, `src/routes/`, `src/middleware/`,
  `src/services/`, `src/config/`.
- Database: MongoDB via Mongoose. Existing collections are products and orders.
- Routing: public storefront routes under `/store`; admin routes under `/admin`;
  backend exposes `/products`, `/order`, `/orders`, `/auth`, `/upload-image`.
- Existing relevant modules: product model, order model, admin auth, product
  APIs, order APIs, upload API, cart reducer, product listing/detail pages,
  checkout page, admin product/order pages.

## Current Health

- Working or repaired:
  - Backend now starts only after DB connection.
  - Admin APIs use signed HttpOnly cookie authentication.
  - Admin mutations validate trusted origins.
  - Product creation, order listing, status update, delete, and upload are
    protected.
  - Public product listing/detail and public enquiry order creation exist.
  - Server recalculates order totals from product IDs and quantities.
  - Backend tests cover cookie auth and validation.
- Broken or incomplete:
  - Billing/invoice module does not exist yet.
  - No customer/party model exists.
  - Product model is storefront-oriented and lacks billing fields like HSN code,
    GST percentage, unit, packet size, case size, status, and product code.
  - No invoice model, invoice number sequence, payment status, invoice history,
    duplication, print view, or PDF/export flow exists.
  - Cart state is still fragile for reloads and is not the right foundation for
    invoice billing.
  - Frontend build/lint still need broader cleanup outside the backend work.
  - Repo hygiene is still messy: tracked `node_modules`, tracked `.env`, runtime
    uploads, nested frontend Git repo, and OS files.
- Backend/database risks:
  - The old MongoDB credential was previously committed and must be rotated.
  - Production DB connection depends on a valid `MONGODB_CONNECT_URI`.
  - Billing should reuse the repaired backend, not create a second API.
- Frontend/backend communication:
  - Frontend now has a central API client and can send admin cookies.
  - Billing should use the same API client and cookie auth.

## Billing Integration

- Location:
  - Frontend billing UI should live under `happycrackers2.0/app/admin/billing`
    or `happycrackers2.0/app/admin/invoices`, because billing is an admin-only
    workflow.
  - Shared billing UI/helpers should live under
    `happycrackers2.0/app/componets/billing-components` and
    `happycrackers2.0/lib/billing`.
  - Backend billing code should extend the existing MVC backend:
    `backend-main/models`, `backend-main/src/controllers`,
    `backend-main/src/routes`, `backend-main/src/services`.
- Existing components to reuse:
  - `InputComp`, `ButtonComp`, `CheckBox`, and `components/ui/table`.
  - Existing admin page style: simple black/white borders, compact tables,
    Tailwind utility layout.
  - `lib/api.js` for backend calls.
- Existing backend to reuse:
  - Cookie admin authentication middleware.
  - Trusted-origin middleware.
  - Error handling and validation style.
  - Product model, extended with billing-specific fields.
- Needs to be added:
  - Customer/party model and APIs.
  - Invoice model and APIs.
  - Sequential invoice number service.
  - Billing product fields.
  - GST calculation service.
  - Amount-in-Indian-words utility.
  - Billing dashboard.
  - Create invoice workflow with customer autocomplete and product autocomplete.
  - Invoice preview matching the provided physical invoice structure.
  - A4 print CSS and client-side PDF/download path.
  - Invoice history, view, edit, duplicate, delete.
- Needs to be fixed first:
  - Keep backend/API shape stable.
  - Remove reliance on storefront cart for billing.
  - Ensure products contain billing fields or seed realistic billing products.
  - Add admin navigation links for Billing.

## Implementation Plan

1. Add backend customer, invoice, and invoice-sequence models.
2. Add billing services: GST totals, invoice number generation, amount in words,
   duplication defaults.
3. Add admin-protected customer and invoice controllers/routes.
4. Extend product schema for billing fields while preserving storefront fields.
5. Add frontend billing API wrapper and centralized demo seed/fallback only if
   the backend is unavailable.
6. Build Billing Dashboard, Customer Management, Create Invoice, Preview, and
   Invoice History routes under admin.
7. Implement keyboard-friendly customer/product autocomplete.
8. Implement invoice preview faithful to the provided physical invoice.
9. Add print-only A4 CSS and PDF/download button using browser print first.
10. Test backend endpoints, frontend admin cookie auth, invoice creation,
    preview, save, history, duplicate, and print.

## Major Files To Modify

- `backend-main/models/Products.js`
- `backend-main/src/app.js`
- `backend-main/src/lib/validation.js`
- `backend-main/README.md`
- `happycrackers2.0/app/admin/page.js`
- `happycrackers2.0/lib/api.js`
- `happycrackers2.0/app/Header.js` or admin navigation if added
- Existing shared inputs/tables only if small reuse improvements are needed

## Major Files To Create

- `backend-main/models/Customers.js`
- `backend-main/models/Invoices.js`
- `backend-main/models/InvoiceCounter.js`
- `backend-main/src/controllers/customer-controller.js`
- `backend-main/src/controllers/invoice-controller.js`
- `backend-main/src/routes/customer-routes.js`
- `backend-main/src/routes/invoice-routes.js`
- `backend-main/src/services/invoice-service.js`
- `backend-main/src/services/amount-in-words.js`
- `backend-main/test/billing.test.js`
- `happycrackers2.0/lib/billing/calculations.js`
- `happycrackers2.0/lib/billing/amountInWords.js`
- `happycrackers2.0/app/admin/billing/page.js`
- `happycrackers2.0/app/admin/billing/customers/page.js`
- `happycrackers2.0/app/admin/billing/invoices/page.js`
- `happycrackers2.0/app/admin/billing/invoices/new/page.js`
- `happycrackers2.0/app/admin/billing/invoices/[invoiceId]/page.js`
- `happycrackers2.0/app/componets/billing-components/*`

## Invoice Image Notes

The physical invoice layout contains:

- Top centered title and company block.
- GSTIN in the top-right.
- Customer block on the left and invoice number/date/HSN block on the right.
- Product table with `Cases`, `Particulars`, `Quantity`, `Rate`, `Per`,
  `Amount`.
- Transport/LR/case details below the item table.
- GST split table at the bottom-left.
- Basic value, discount, packaging, subtotal, GST, round-off, and bill amount
  totals on the bottom-right.
- Amount in words strip.
- Prepared/checked/signature footer.

The printable invoice should reproduce that structure for A4 print, while the
application screens can remain modern and compact.

