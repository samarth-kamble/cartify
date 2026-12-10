# Episode 02: Reusable Prisma `@workspace/db` Package & `auth-service` DB Connectivity

- **Episode:** 02
- **Phase / Day:** Phase 1 — Day 2
- **Commit SHA:** `<pending-user-approval>`
- **YouTube Title Idea:** How Senior Engineers Share Prisma Across 13 Microservices (Day 2: `@workspace/db` & `auth-service`)

---

### 1. Hook (0:00 – 0:30)
If you have 13 microservices in a monorepo and you install Prisma separately inside every single service, you end up with 13 duplicate Prisma configs, 13 separate `node_modules` installs, and version drift everywhere.

Today on Day 2 of **Cartify**, we're keeping things super clean and focused: we're building a single reusable `@workspace/db` package powered by **Prisma 8**, scaffolding `auth-service` with the Nest CLI, pushing our `User` model to Postgres, and proving live database connectivity through `/health`—all before writing a single auth route. Let's dive in.

---

### 2. Code Walkthrough — What We Built & How (0:30 – 2:00)
Let's walk through what we built and how each piece fits together.

**First — `packages/common/src/auth/roles.enum.ts`:**
We added a shared `Role` enum (`CUSTOMER`, `VENDOR`, `ADMIN`) to `@workspace/common` so `auth-service`, `api-gateway`, and our future Next.js apps all agree on the exact same role strings.

**Second — Centralized `@workspace/db` (`packages/db`):**
Instead of installing Prisma inside `auth-service`, we created `packages/db`, ran `prisma orm init --target postgres --authoring psl -y`, and consolidated everything into one single schema file: `packages/db/src/prisma/contract.prisma`.
Look at our `User` model: `id` uses `@onCreate(uuid())` (Prisma 8's explicit client-generated UUID syntax), `email` is `@unique`, `role` defaults to `CUSTOMER`, and it maps to the `users` table.
Then look at `packages/db/src/prisma/db.ts`: we export `createDb(url?: string)`. Every microservice imports `createDb` from `@workspace/db`, but passes its *own* isolated database URL—so `auth-service` connects to `auth_db` as `auth_db_user`. One reusable package, zero schema duplication, and strict runtime isolation.

**Third — `apps/auth-service`:**
We scaffolded `auth-service` with `nest new auth-service --package-manager pnpm --skip-git --strict`, linked `@workspace/common` and `@workspace/db` via `--workspace`, and created `PrismaService` (`src/prisma/prisma.service.ts`) plus `HealthController` (`src/health/health.controller.ts`) on port `3001`. When `GET /health` is called, `PrismaService.ping()` executes a live query against `auth_db` and reports `postgres: "up"`.

---

### 3. Live Terminal Demo (2:00 – 3:30)
Let's emit the Prisma 8 contract, push the schema to `auth_db`, and test it live.

First, emit the contract, push to `auth_db`, and build `@workspace/db`:
```bash
pnpm --filter @workspace/db db:emit
pnpm --filter @workspace/db db:push
pnpm --filter @workspace/db build
```
Let's verify inside Postgres that the `users` table was created in `auth_db`—and owned by `auth_db_user`:
```bash
docker exec cartify-postgres psql -U auth_db_user -d auth_db -c "\dt"
```
There it is: `public | users | table | auth_db_user`.

Now let's build the entire monorepo and start `auth-service`:
```bash
pnpm turbo build
cd apps/auth-service && node dist/main.js
```
In a second terminal, let's hit `/health` on port `3001`:
```bash
curl -s http://localhost:3001/health
```
Look at that response:
```json
{"status":"ok","service":"auth-service","dependencies":{"postgres":"up"},"timestamp":"2026-12-10T16:52:52.569Z"}
```
`auth-service` is booted, connected to its isolated `auth_db` through `@workspace/db`, and healthy.

---

### 4. Senior Interview Flex & Next Episode Tease (3:30 – 4:00)
Here's a classic senior architecture question:
**"Is sharing a `@workspace/db` package in a monorepo an anti-pattern for microservices?"**

Your answer: *"Sharing a database **instance or tables** across services is an anti-pattern—that creates a distributed monolith. Sharing a **database client/schema library** while passing each service its own isolated `DATABASE_URL` and credentials is just DRY tooling. As long as `auth-service` only touches `auth_db` and `order-service` only touches `order_db`, runtime boundaries remain 100% intact."*

That's Day 2 wrapped! In **Episode 3**, we build the actual auth endpoints inside `auth-service`—Argon2 password hashing, `POST /auth/register`, `POST /auth/login`, and JWT-protected `GET /auth/me`. Hit subscribe, and I'll see you in Day 3!
