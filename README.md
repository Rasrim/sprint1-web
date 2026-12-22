# SmartBill backend

NestJS REST API for SmartBill, using MongoDB/Mongoose. This structure follows
the requested NestJS resource layout and provides admin registration/login plus
transactional invoice creation.

## Local setup

1. Use Node.js 22+ and a MongoDB replica set. Transactions require replica-set
   mode; a standalone MongoDB instance is not sufficient.
2. Copy `.env.example` to `.env`. Set `JWT_SECRET` to a random value with at
   least 32 characters.
3. Install dependencies and start the API:

   ```bash
   npm install
   npm run dev
   ```

The default MongoDB URI expects a local single-node replica set named `rs0`.
Alternatively, start the included Docker setup:

```bash
docker compose up --build
```

### Postman demo without MongoDB

To test the Postman collection before configuring MongoDB, set
`POSTMAN_DEMO_IN_MEMORY=true` in `.env`, then run `npm run dev`. This mode skips
the MongoDB connection and supports the health check, registration, login,
category/product setup, and sale requests. Its data is held only in memory and
is lost whenever the server restarts; do not use this mode for production.
Set the flag back to `false` to return to MongoDB-backed operation.

The API listens on `http://localhost:3000`, uses the `/api/v1` prefix, and
exposes `GET /api/v1/health`.

## Test with Postman

1. Start the API and MongoDB as described above.
2. In Postman, choose **Import** and import both files from `postman/`:
   `SmartBill.postman_collection.json` and
   `SmartBill-Local.postman_environment.json`.
3. Select the **SmartBill Local** environment.
4. Run requests in this order: **Health Check**, **Register Admin**, **Login
   Admin**, **Create Category**, **Create Product**, and **Create Sale**. Each
   successful request saves IDs or the bearer token for the next request.

Registration emails and product SKUs are unique. If repeating the workflow,
change `adminEmail`, `categoryName`, and `productSku` in the environment first.
The sale request reuses its idempotency key on retries; clear the
`idempotencyKey` environment value before starting a new sale.

## Admin authentication

`POST /api/v1/users/register` creates a shop and its first admin in one
transaction. `shopName` is optional and defaults to the admin's name plus
`'s Shop`:

```json
{
  "shopName": "Smart Hardware",
  "name": "Shop Admin",
  "email": "admin@example.com",
  "password": "use-a-long-password",
  "shopAddress": "Kathmandu",
  "shopPhone": "9800000000"
}
```

Passwords are bcrypt-hashed and excluded from API responses. Log in with
`POST /api/v1/users/login` and `{ "email": "admin@example.com", "password":
"..." }`. Use the returned bearer token for protected routes.

## Transactional billing

`POST /api/v1/sales` requires an `Authorization: Bearer <token>` header and a
unique `Idempotency-Key` header. The body accepts `items` with product IDs and
quantities, and optional `customerId`, `discount`, and `tax`. Invoice creation,
sale items, stock decrements, and stock movement records are committed in one
MongoDB transaction. A repeated idempotency key returns the existing invoice;
using the same key with a different request is rejected.

## Data model and remaining features

The Mongoose schemas cover shops/admins, categories, suppliers, customers,
products, sales, sale items, payments, and stock movements. The current API
implements health checks, admin registration/login, category and product
creation/listing, and transactional sales. CRUD endpoints for customers and
suppliers, dashboard/reporting, PDF invoices, and payment recording remain
subsequent feature work.

## Development checks

```bash
npm run build
npm test
npm run lint
```
