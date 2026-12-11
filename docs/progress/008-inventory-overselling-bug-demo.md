# Day 8: `inventory-service` & Deliberate Overselling Bug Demo

- **Commit SHA:** `<pending-user-approval>`
- **Date:** 2026-12-11
- **Video Timestamp:** Episode 08 (`00:00 - 04:00`)
- **Cost:** $0 (local Docker Postgres + `grafana/k6` container + NestJS)

## What we built
- Extended `@workspace/db` (`packages/db/src/prisma/contract.prisma`) with `InventoryItem` (`inventory_items` with `availableQty`, `reservedQty`, `version`), synced `inventory_db`, `catalog_db`, `user_vendor_db`, and `auth_db`, and rebuilt `@workspace/db`.
- Scaffolded `apps/inventory-service` (port `3004`) via `nest new inventory-service --package-manager pnpm --skip-git --strict` (without test/spec files).
- Implemented `InventoryService` & `InventoryController`:
  - `POST /inventory/stock` (initializes/updates physical product stock)
  - `GET /inventory/:productId`
  - `POST /inventory/reserve-naive` (deliberate read-modify-write race condition)
- Wired `InventoryProxyController` in `apps/api-gateway` and created `infra/k6/oversell-demo.js` (20 concurrent VUs vs 5 items in stock).

## Observed Failure Numbers (`k6` Concurrent Spike)
- **Initial Stock:** `availableQty: 5`, `reservedQty: 0`
- **Concurrent Attack:** 20 VUs, 20 shared iterations against `POST /inventory/reserve-naive`
- **Result:** `successful_reservations = 20 / 20` (**15 oversells!**), `http_req_failed = 0.00%`
- **Final DB State:** `availableQty: 2`, `reservedQty: 3` (lost updates from concurrent overwrites)

## Why (the decision)
- **Baseline -> Break -> Fix -> Re-Benchmark:** Reproducing the exact race condition under `k6` concurrency proves *why* naive `SELECT -> check -> UPDATE` fails in production before we fix it in Day 9.

## System design concept used
- **Read-Modify-Write Race Condition & Lost Updates:** Multiple transactions read the same snapshot before any commit lands, causing both overselling and corrupted counters.

## Key files changed
- `packages/db/src/prisma/contract.prisma`
- `apps/inventory-service/src/prisma/*`, `src/health/health.controller.ts`, `src/inventory/*`, `src/app.module.ts`, `src/main.ts`
- `apps/api-gateway/src/inventory/inventory-proxy.controller.ts`, `apps/api-gateway/src/app.module.ts`
- `infra/k6/oversell-demo.js`, `.env.example`

## Problems hit and fixes
- None — reproduced the overselling bug cleanly on the first run.

## What's next
- **Day 9:** Fix the overselling bug with **PostgreSQL locking + TTL reservations + atomic Redis Lua script**, and re-run `infra/k6/oversell-demo.js` to prove **5 successes, 15 rejections, 0 oversells**.
