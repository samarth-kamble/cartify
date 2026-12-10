# Episode 01: Production Microservices Monorepo & Local Cloud Infra ($0)

- **Episode:** 01
- **Phase / Day:** Phase 1 — Day 1
- **Commit SHA:** `<pending-user-approval>`
- **YouTube Title Idea:** I Built a 13-Service E-Commerce Architecture From Scratch (Day 1: shadcn Monorepo, NestJS & Kafka KRaft)

---

### 1. Hook (0:00 – 0:30)
Most e-commerce tutorials start by throwing everything into one giant Express or NestJS monolith with a single shared database. That works great until Black Friday hits—your search queries lock up your checkout table, a slow third-party webhook starves your connection pool, and one bad deploy takes down the entire store.

Over the next 42 days, we are building **Cartify**: a production-style, multi-vendor marketplace with 13 NestJS microservices, Kafka, Redis, pgvector AI, and three separate Next.js apps—all running locally for **zero dollars**. Today is Day 1: we are setting up the monorepo, our local Docker infrastructure, a shared workspace package, and our `api-gateway` health probe. Let's jump in.

---

### 2. Code Walkthrough — What We Built & How (0:30 – 2:00)
Here is exactly what we set up and *why* we did it this way.

**First — the Monorepo (`pnpm` + Turborepo + `shadcn`):**
Instead of stitching together a monorepo by hand, we ran `pnpm dlx shadcn@latest init --monorepo`. That gave us a clean Turborepo + `pnpm` workspace with `apps/` and `packages/` out of the box—complete with Next.js (`apps/web`) and our shared `@workspace/ui` component library. Then we scaffolded our first NestJS service right inside `apps/` using the Nest CLI: `nest new api-gateway --package-manager pnpm --skip-git --strict`. Having both our Next.js apps and NestJS services under `apps/*` means one `pnpm turbo build` compiles the entire stack.

**Second — Shared Workspace Package (`packages/common`):**
We initialized `packages/common` as `@workspace/common`, installed `zod` via `pnpm add zod`, and added two building blocks: `validateEnv` for fail-fast environment validation at startup, and `HealthResponseDto` so every microservice speaks the exact same health-check contract. We linked it into `api-gateway` with `pnpm --filter api-gateway add @workspace/common --workspace`.

**Third — Local Cloud Infrastructure (`infra/docker/docker-compose.yml`):**
We set up five containers with healthchecks:
- `pgvector/pgvector:pg17`—Postgres 17 with `pgvector` built in, giving us ACID transactions, full-text search, and AI vector search without running Elasticsearch.
- `apache/kafka:latest` in **KRaft mode**—no Zookeeper, cutting local RAM usage in half.
- `redis:alpine`, `pgsty/minio:latest` for S3-compatible object storage, and `axllent/mailpit:latest` for local email testing.

**Fourth — Database-per-Service (`infra/docker/postgres/init-databases.sh`):**
Locally we run one Postgres container to save RAM, *but* this init script creates 11 isolated databases—`auth_db`, `user_vendor_db`, `catalog_db`, `inventory_db`, `order_db`, `payment_db`, and more—each with its own dedicated database user and `vector` extension where needed. No service is ever allowed to query another service's tables.

**Fifth — API Gateway Health Probe (`apps/api-gateway/src/health/health.controller.ts`):**
We added `ConfigModule`, `ValidationPipe` (with `class-validator` and `class-transformer`), graceful shutdown hooks in `main.ts`, and a `GET /health` endpoint that actively pings Redis (`ioredis`) and lists topics on Kafka (`kafkajs`) in parallel—returning `ok` only when both are reachable.

---

### 3. Live Terminal Demo (2:00 – 3:30)
Let's run this live and verify everything end-to-end.

First, start our Docker Compose stack (using our `.env` ports so it doesn't collide with any other local projects):
```bash
docker compose --env-file .env -f infra/docker/docker-compose.yml -f infra/docker/docker-compose.dev.yml up -d
docker compose --env-file .env -f infra/docker/docker-compose.yml -f infra/docker/docker-compose.dev.yml ps
```
All five containers—Postgres, Redis, Kafka, MinIO, and Mailpit—are up and running. Let's verify our database-per-service isolation inside Postgres:
```bash
docker exec cartify-postgres psql -U postgres -c "\l"
```
There they are: `auth_db`, `catalog_db`, `order_db`, `payment_db`, `search_db`—every service has its own isolated database and owner.

Now let's build the entire monorepo with Turborepo:
```bash
pnpm turbo build
```
`@workspace/common`, `api-gateway`, and `web` all compile cleanly.

Finally, let's start `api-gateway` and hit the live `/health` endpoint:
```bash
cd apps/api-gateway && node dist/main.js
```
In another terminal:
```bash
curl -s http://localhost:3000/health
```
Look at the response:
```json
{"status":"ok","service":"api-gateway","dependencies":{"redis":"up","kafka":"up"},"timestamp":"2026-12-10T14:40:21.562Z"}
```
Redis is `up`, Kafka is `up`, and our gateway is live.

---

### 4. Senior Interview Flex & Next Episode Tease (3:30 – 4:00)
Here's a real senior system design interview question you'll get asked:
**"Why enforce Database-per-Service if it makes joins across services harder?"**

Your answer: *"Because a shared database is a hidden distributed monolith. If `order-service` joins directly against `catalog_service` tables, the catalog team can't change a column without breaking checkout, and a heavy analytical query on orders can lock rows needed by payments. By isolating databases, each service owns its schema, scales independently, and shares data only through explicit APIs or asynchronous Kafka events—which we'll build using CQRS read models later in this series."*

That wraps up Day 1. In **Episode 2**, we build `auth-service` from scratch with role-based access control (`CUSTOMER`, `VENDOR`, `ADMIN`), short-lived JWTs, and Redis-revocable refresh token rotation so a stolen token can actually be killed in real time. Hit subscribe, and I'll see you in Day 2!
