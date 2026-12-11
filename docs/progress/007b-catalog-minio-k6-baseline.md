# Day 7B (Part 2): MinIO S3 Media Uploads & `k6` Baseline Benchmark

- **Commit SHA:** `<pending-user-approval>`
- **Date:** 2026-12-11
- **Video Timestamp:** Episode 07B (`00:00 - 04:00`)
- **Cost:** $0 (local Docker MinIO + `grafana/k6` container + AWS S3 SDK)

## What we built
- Extended `Product` in `@workspace/db` (`packages/db/src/prisma/contract.prisma`) with `imageKey` and `digitalAssetKey`, synced `catalog_db`, `user_vendor_db`, and `auth_db`, and rebuilt `@workspace/db`.
- Installed `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner` in `apps/catalog-service` via `pnpm` CLI.
- Created `StorageModule` & `StorageService` (`apps/catalog-service/src/storage/storage.service.ts`) ensuring `cartify-media` and `cartify-digital` buckets exist in MinIO on startup and generating `5m` presigned `PUT` URLs (`forcePathStyle: true`).
- Added `POST /catalog/uploads/presign` and `PATCH /catalog/products/:id/media` (with vendor ownership check) in `catalog-service` and wired `@Roles(Role.VENDOR)` proxy routes in `api-gateway`.
- Created `infra/k6/catalog-baseline.js` and ran a 20-VU, 20s read baseline via `grafana/k6`.

## Baseline Numbers (`k6`, Local Docker, Uncached Postgres)
- **Requests:** 1,958 (`97.60 req/s`)
- **Failure Rate:** `0.00%` (0 / 1,958)
- **Latency:** `avg = 11.82ms`, `p50 (med) = 7.42ms`, `p90 = 18.26ms`, `p95 = 28.96ms`, `max = 200.73ms`
- *(Note: Local benchmark on developer machine showing uncached baseline before Phase 2 Redis cache-aside.)*

## Why (the decision)
- **Presigned `PUT` URLs over NestJS multipart proxies:** Clients upload images and digital assets directly to MinIO, keeping NestJS event loops free of multi-megabyte binary streams.
- **Separate public/private buckets:** Product images live in `cartify-media`; paid digital downloads live in `cartify-digital` for signed `GET` delivery in Day 15.

## System design concept used
- **Direct-to-Object-Storage Presigned Uploads:** Offloads binary I/O from application servers.
- **Baseline Performance Benchmarking:** Captures real `p50`/`p95` latency before adding caching.

## Key files changed
- `packages/db/src/prisma/contract.prisma`
- `apps/catalog-service/src/storage/*`, `src/catalog/*`, `src/app.module.ts`
- `apps/api-gateway/src/catalog/catalog-proxy.controller.ts`
- `infra/k6/catalog-baseline.js`, `.env.example`

## Problems hit and fixes
- None — MinIO presigned `PUT`, product media attachment, and `k6` threshold checks all passed on the first run.

## What's next
- **Phase 2 — Day 8:** Build `inventory-service` and demonstrate the classic **concurrent overselling race condition** live before fixing it with locking + TTL reservations + Redis Lua.
