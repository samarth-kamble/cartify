# Day 6: Vendor Onboarding & Admin Approval (`user-vendor-service`)

- **Commit SHA:** `<pending-user-approval>`
- **Date:** 2026-12-11
- **Video Timestamp:** Episode 06 (`00:00 - 04:00`)
- **Cost:** $0 (100% local Docker Postgres + NestJS + open-source CLIs)

## What we built
- Extended `@workspace/db` (`packages/db/src/prisma/contract.prisma`) with `VendorStatus` enum (`PENDING`, `APPROVED`, `REJECTED`, `SUSPENDED`) and `VendorProfile` model (`vendor_profiles`), pushed to `user_vendor_db` and synced to `auth_db`.
- Scaffolded `apps/user-vendor-service` (port `3002`) via `nest new user-vendor-service --package-manager pnpm --skip-git --strict` (without test/spec boilerplate).
- Implemented `VendorsService` & `VendorsController`:
  - `POST /vendors/apply` (creates `PENDING` profile for `x-user-id`, blocks duplicate user or slug with `409`)
  - `GET /vendors/me` (returns vendor's own profile)
  - `GET /admin/vendors/pending` (lists `PENDING` applications)
  - `PATCH /admin/vendors/:id/approve` & `PATCH /admin/vendors/:id/reject` (enforces `PENDING` -> `APPROVED | REJECTED` state machine with `reviewedBy` & `reviewedAt` audit fields)
- Wired `VendorProxyController` in `apps/api-gateway` enforcing `@Roles(Role.VENDOR)` on `/vendors/*` and `@Roles(Role.ADMIN)` on `/admin/vendors/*`, propagating `x-user-id`, `x-user-role`, and `x-correlation-id`.

## Why (the decision)
- **Gateway Identity Propagation (`x-user-id`, `x-user-role`):** `api-gateway` verifies JWT + RBAC once at the edge and forwards trusted identity headers downstream.
- **Explicit State-Machine Guard:** Prevents double-approval or approving a rejected vendor (`409 Conflict`).

## System design concept used
- **Service-Owned Data Boundaries (`user_vendor_db`):** Vendor profiles live in `user_vendor_db`, isolated from `auth_db`.
- **RBAC at Edge + Domain State Machine in Service:** Role enforcement at gateway; business state transitions inside `user-vendor-service`.

## Key files changed
- `packages/db/src/prisma/contract.prisma`
- `apps/user-vendor-service/src/prisma/*`, `src/health/health.controller.ts`, `src/vendors/*`, `src/app.module.ts`, `src/main.ts`
- `apps/api-gateway/src/vendors/vendor-proxy.controller.ts`, `apps/api-gateway/src/app.module.ts`, `.env.example`

## Problems hit and fixes
- Updating the shared `contract.prisma` in `@workspace/db` changed the contract `storageHash`, causing `auth_db` to return `CONTRACT.SIGNATURE_MISMATCH` until we ran `prisma db init --db $AUTH_DATABASE_URL`. Remember to sync all active service databases whenever `contract.prisma` changes.

## What's next
- **Day 7:** Build `catalog-service` (physical + digital products, MinIO media upload, cursor pagination) + k6 baseline.
