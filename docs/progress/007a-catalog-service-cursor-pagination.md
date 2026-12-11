# Day 7A (Part 1): `catalog-service` (Physical + Digital Products & Cursor Pagination)

- **Commit SHA:** `<pending-user-approval>`
- **Date:** 2026-12-11
- **Video Timestamp:** Episode 07A (`00:00 - 04:00`)
- **Cost:** $0 (100% local Docker Postgres + NestJS + open-source CLIs)

## What we built
- Extended `@workspace/db` (`packages/db/src/prisma/contract.prisma`) with `ProductType` (`PHYSICAL` | `DIGITAL`), `Category` (`categories`), and `Product` (`products`), emitted contract, synced `catalog_db`, `user_vendor_db`, and `auth_db`, and rebuilt `@workspace/db`.
- Scaffolded `apps/catalog-service` (port `3003`) via `nest new catalog-service --package-manager pnpm --skip-git --strict` (without test/spec files).
- Implemented `CatalogService` & `CatalogController`:
  - `POST /catalog/categories` & `GET /catalog/categories`
  - `POST /catalog/products` (verifies vendor is `APPROVED` via `user-vendor-service` `/vendors/me`)
  - `GET /catalog/products` with **cursor pagination** (`cursor`, `limit`, `nextCursor`) using `id > cursor` + `limit(limit + 1)`
  - `GET /catalog/products/:id`
- Wired `CatalogProxyController` in `apps/api-gateway` enforcing `@Roles(Role.ADMIN)` on category creation and `@Roles(Role.VENDOR)` on product creation, with public reads.

## Why (the decision)
- **Cursor pagination over `OFFSET/LIMIT`:** Uses the primary-key B-tree index in `O(log N)` regardless of page depth and prevents duplicate/skipped items during concurrent writes.
- **Polymorphic `Product` model:** Stores shared attributes in one indexed table while supporting `PHYSICAL` (`sku`, `weightGrams`) and `DIGITAL` (`maxDownloads`) fields.

## System design concept used
- **Keyset / Cursor Pagination:** Constant-time deep pagination.
- **Cross-Service Verification:** `catalog-service` checks vendor approval status via `user-vendor-service` before permitting product creation.

## Key files changed
- `packages/db/src/prisma/contract.prisma`
- `apps/catalog-service/src/prisma/*`, `src/health/health.controller.ts`, `src/catalog/*`, `src/app.module.ts`, `src/main.ts`
- `apps/api-gateway/src/catalog/catalog-proxy.controller.ts`, `apps/api-gateway/src/app.module.ts`, `.env.example`

## Problems hit and fixes
- Prisma 8's collection builder uses `.limit(n)` instead of `.take(n)`; updated `CatalogService.listProducts()` accordingly.

## What's next
- **Day 7B:** Add MinIO S3-compatible media/digital-asset uploads to `catalog-service` + run a **k6** catalog read baseline benchmark.
