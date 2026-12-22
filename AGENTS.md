# SmartBill backend

- Keep this project on NestJS, TypeScript, and Mongoose.
- Shop-owned queries must use the authenticated admin's `shopId`; do not trust
  shop IDs from request bodies.
- Keep invoice, sale-item, stock, and stock-movement writes in one MongoDB
  transaction. MongoDB must run as a replica set for transaction support.
- Use `Decimal128` for persisted currency and integer cents for calculations.
- Add class-validator decorators to request DTOs; global validation is enabled
  with whitelist and unknown-field rejection.
- Run `npm run build`, `npm test`, and `npm run lint` after backend changes.
