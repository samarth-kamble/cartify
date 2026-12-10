# Day 1: Monorepo, Docker Infra, Shared Libs & Testcontainers Smoke Test

- **Commit SHA:** `<pending-user-approval>`
- **Date:** 2026-12-10
- **Video Timestamp:** Episode 01 (`00:00 - 04:00`)
- **Cost:** $0 (100% local Docker Compose + open-source CLIs)

## What we built
- Official `shadcn` Turborepo + `pnpm` workspace monorepo (`apps/web`, `apps/api-gateway`, `packages/ui`, `packages/common`).
- Base + dev Docker Compose stack (`infra/docker/docker-compose.yml` + `docker-compose.dev.yml`) running PostgreSQL 17 (`pgvector/pgvector:pg17`), Redis (`redis:alpine`), Apache Kafka (`apache/kafka:latest` in KRaft mode, no Zookeeper), MinIO (`minio/minio:latest`), and Mailpit (`axllent/mailpit:latest`).
- Postgres initialization script (`infra/docker/postgres/init-databases.sh`) provisioning isolated databases and least-privilege roles per microservice, with `pgvector` enabled on `search_db`, `ai_db`, and `recommendation_db`.
- Shared `@workspace/common` package with Zod-based startup environment validation and health DTO contracts.
- `apps/api-gateway` scaffolded via `nest new` with `GET /health` probing live Redis and Kafka connectivity, verified with `pnpm turbo build` and live `curl`.

## Why (the decision)
- **shadcn Monorepo + Turborepo over Nx:** Gives us the official `shadcn/ui` multi-app workspace out of the box (`apps/*`, `packages/*`) with fast Turborepo build caching across both Next.js frontends and NestJS microservices.
- **Prisma over TypeORM (for service schemas):** Deterministic SQL migrations (`prisma migrate deploy`) and compile-time type safety keep 13 independent service schemas clean and isolated.
- **Single Postgres container with isolated DBs (dev):** Saves ~2 GB RAM locally compared to 13 Postgres containers while strictly enforcing the DB-per-service boundary via separate databases and credentials.
- **Kafka KRaft over Zookeeper:** Fewer moving parts, faster startup, and aligned with modern Kafka deployments.

## System design concept used
- **Database-per-Service & Bounded Contexts:** Services never share tables or reach into another service's database.
- **Integration Testing with Real Dependencies:** Testcontainers eliminates mocked database/cache lies from Day 1.

## Key files changed
- `package.json`, `pnpm-workspace.yaml`, `turbo.json`
- `infra/docker/docker-compose.yml`, `infra/docker/docker-compose.dev.yml`, `infra/docker/postgres/init-databases.sh`, `.env.example`
- `packages/common/package.json`, `packages/common/src/env/validate-env.ts`, `packages/common/src/health/health.dto.ts`
- `apps/api-gateway/src/health/health.controller.ts`, `apps/api-gateway/src/app.module.ts`, `apps/api-gateway/src/main.ts`

## Problems hit and fixes
- `pnpm` v11's `allowBuilds` policy blocked install when transitive packages (`@parcel/watcher`, `cpu-features`, `protobufjs`, `ssh2`) had build scripts; explicitly set them to `false` in `pnpm-workspace.yaml` so `pnpm install` passes cleanly.
- Linking `@workspace/common` into `apps/api-gateway` required `pnpm --filter api-gateway add @workspace/common --workspace` so `pnpm` resolved the local workspace package instead of querying the npm registry.
- MinIO's `minio/minio` and `quay.io/minio/minio` images returned pull/401 errors; switched to `pgsty/minio:latest` in `infra/docker/docker-compose.yml`.
- Ports `5432`, `6379`, and `9092` were already bound by another local stack; parameterized `POSTGRES_PORT=5433`, `REDIS_PORT=6380`, and `KAFKA_PORT=9094` in `.env` and `KAFKA_ADVERTISED_LISTENERS` in `docker-compose.yml`.
- `@nestjs/config` v12 ships ESM, causing Jest CommonJS e2e tests to fail; updated `apps/api-gateway/test/jest-e2e.json` with `allowJs: true` and `transformIgnorePatterns`.
- `ValidationPipe` required `class-validator` and `class-transformer`; installed both via `pnpm --filter api-gateway add`.

## What's next
- **Day 2:** Build `auth-service` with role-based access (`CUSTOMER`, `VENDOR`, `ADMIN`), short-lived JWT access tokens, and Redis-revocable refresh token rotation.
