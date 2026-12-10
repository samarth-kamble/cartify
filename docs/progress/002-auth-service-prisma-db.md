# Day 2: Reusable `@workspace/db` (Prisma 8), `auth-service` & `auth_db` Connectivity

- **Commit SHA:** `<pending-user-approval>`
- **Date:** 2026-12-10
- **Video Timestamp:** Episode 02 (`00:00 - 04:00`)
- **Cost:** $0 (100% local Docker Postgres + open-source CLIs)

## What we built
- Shared `Role` enum (`CUSTOMER`, `VENDOR`, `ADMIN`) in `@workspace/common`.
- Centralized, reusable `@workspace/db` package (`packages/db`) initialized with `prisma orm init --target postgres --authoring psl -y` (Prisma 8) and a single `src/prisma/contract.prisma` schema file.
- `createDb(url?)` factory exported from `@workspace/db` so each microservice can connect to its own isolated PostgreSQL database (`AUTH_DATABASE_URL` -> `auth_db`) using one shared contract and client runtime.
- Scaffolded `apps/auth-service` via `nest new auth-service --package-manager pnpm --skip-git --strict` (without test/spec boilerplate) and wired `PrismaService`, `PrismaModule`, and `GET /health` on port `3001`.
- Emitted `contract.json` / `contract.d.ts` and pushed the `users` table (`Role` enum + `User` model) into `auth_db`.

## Why (the decision)
- **Centralized `@workspace/db` with a single `contract.prisma`:** Avoids duplicating Prisma CLI dependencies, config files, and client generation across 13 microservices, while `createDb(url)` still preserves **Database-per-Service** isolation at runtime by binding each service to its own database URL.
- **Prisma 8 PSL Contract:** Emits deterministic JSON contracts (`contract.json`) and TypeScript types (`contract.d.ts`) and validates PSL rules (e.g. `@onCreate(uuid())` for client-generated UUIDs).

## System design concept used
- **Shared Data Contract + Isolated Runtime Connections:** One typed schema package (`@workspace/db`), separate per-service database instances (`auth_db` with `auth_db_user`).
- **Graceful Lifecycle & Readiness Probes:** `PrismaService` implements `OnModuleDestroy` and `GET /health` runs a live query (`db.orm.public.User.first()`) against `auth_db`.

## Key files changed
- `packages/common/src/auth/roles.enum.ts`, `packages/common/src/index.ts`
- `packages/db/package.json`, `packages/db/prisma.config.ts`, `packages/db/src/prisma/contract.prisma`, `packages/db/src/prisma/db.ts`, `packages/db/src/index.ts`
- `apps/auth-service/src/prisma/prisma.service.ts`, `apps/auth-service/src/prisma/prisma.module.ts`, `apps/auth-service/src/health/health.controller.ts`, `apps/auth-service/src/app.module.ts`, `apps/auth-service/src/main.ts`
- `.env.example`

## Problems hit and fixes
- Prisma 8 (`8.0.0-rc.42`) enforces `@onCreate(uuid())` instead of `@default(uuid())` for client-generated UUIDs; updated `contract.prisma` and re-emitted `contract.json`.
- `packages/db` compiles ESM (`"type": "module"`) and imports `contract.json` at runtime, so the `build` script copies `src/prisma/contract.json` into `dist/prisma/contract.json` after `tsc`.

## What's next
- **Day 3:** Implement user registration (`POST /auth/register`), login (`POST /auth/login`), Argon2 password hashing, JWT access tokens, and `GET /auth/me` inside `auth-service`.
