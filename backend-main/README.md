# HappyCrackers API

Express and MongoDB API for the public product catalog, customer enquiries, and
authenticated administration.

## Security Model

- `GET /products`, `GET /products/:productId`, `POST /order`, and `GET /health`
  are public.
- Product creation, image upload, order listing, order status changes, and
  deletion require an authenticated admin cookie.
- `POST /auth/login` creates a signed, HttpOnly session cookie.
- Authenticated mutation requests must come from an origin listed in
  `ALLOWED_ORIGINS`.
- Order prices, tax, status, timestamps, names, and bundle content are calculated
  or loaded by the server. Browser-supplied totals are ignored.

## Setup

1. Copy `.env.example` to `.env` and replace every placeholder.
2. Rotate any MongoDB credential that was previously committed.
3. Install dependencies with `npm install`.
4. Run `npm test`.
5. Run `npm start`.

This backend uses npm and requires Node.js 22.12 or newer.

The frontend must send `credentials: "include"` with admin authentication and
admin API requests.

## Authentication Endpoints

- `POST /auth/login` with `{ "username": "...", "password": "..." }`
- `GET /auth/me`
- `POST /auth/logout`

## Admin Endpoints

- `POST /products`
- `POST /upload-image`
- `GET /orders`
- `PATCH /orders/:orderId/status` with `{ "status": "pending" | "closed" }`
- `DELETE /orders/:orderId`

The previous order status and delete POST endpoints remain temporarily available
for frontend migration, but now require authentication.
