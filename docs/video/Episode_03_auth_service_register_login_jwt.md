# Episode 03: `auth-service` Register, Login, Argon2 & Access JWT

- **Episode:** 03
- **Phase / Day:** Phase 1 — Day 3
- **Commit SHA:** `<pending-user-approval>`
- **YouTube Title Idea:** Production NestJS Auth: Argon2, Role Guards & Access JWTs (Cartify Day 3)

---

### 1. Hook (0:00 – 0:30)
Most tutorials hash passwords with `bcrypt`, accept whatever `role` the client sends in `req.body`, and return the entire database user object—sometimes even leaking `passwordHash`. That's a security disaster in a multi-vendor marketplace.

Today on Day 3 of **Cartify**, we're implementing `POST /auth/register`, `POST /auth/login`, and `GET /auth/me` inside `auth-service` using **Argon2**, strict DTO validation, role-escalation protection, and short-lived 15-minute access JWTs. Let's jump into the code.

---

### 2. Code Walkthrough — What We Built & How (0:30 – 2:00)
Let's look at how each piece works.

**First — Shared `JwtPayload` (`packages/common/src/auth/jwt-payload.interface.ts`):**
We added `JwtPayload` with `sub`, `email`, `role`, and `type: 'access' | 'refresh'` to `@workspace/common`. Putting this in the shared package means `api-gateway` will validate the exact same token shape in Day 5 without duplicating interfaces.

**Second — `RegisterDto` & Role Escalation Guard (`apps/auth-service/src/auth/auth.service.ts`):**
In `register()`, `RegisterDto` validates `email` and `password` (`MinLength(8)`). Then, before touching the database, we check: if someone tries to pass `"role": "ADMIN"`, we immediately throw `403 Forbidden`. Only `CUSTOMER` or `VENDOR` can self-register. Next, we check for duplicate emails (`409 Conflict`), hash the password with **Argon2** (which is memory-hard and beats `bcrypt` against GPU cracking), insert the row into `auth_db` via `@workspace/db`, and map the result through `sanitizeUser()` so `passwordHash` can never leak.

**Third — `login()` & `JwtStrategy` (`src/auth/strategies/jwt.strategy.ts`):**
In `login()`, we verify the Argon2 hash, confirm `isActive` is true, and sign a 15-minute access JWT. On protected routes like `GET /auth/me`, `JwtAuthGuard` runs `JwtStrategy`, which verifies the signature *and* checks `payload.type === 'access'` so a refresh token can never be used as an access token.

---

### 3. Live Terminal Demo (2:00 – 3:30)
Let's build and test every single security edge case live with `curl`.

First, run the monorepo build and start `auth-service`:
```bash
pnpm turbo build
cd apps/auth-service && node dist/main.js
```

Now in another terminal, let's try to self-register as `ADMIN`:
```bash
curl -s -X POST http://localhost:3001/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@cartify.dev","password":"Password123!","role":"ADMIN"}'
```
Blocked immediately: `403 Forbidden — Admin accounts cannot be self-registered`.

Now let's register a `CUSTOMER`:
```bash
curl -s -X POST http://localhost:3001/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"customer1@cartify.dev","password":"Password123!"}'
```
`201 Created`—we get back our sanitized `user` and `accessToken`, with zero `passwordHash`.

Let's log in and hit `GET /auth/me` with the Bearer token:
```bash
curl -s http://localhost:3001/auth/me \
  -H "Authorization: Bearer <YOUR_ACCESS_TOKEN>"
```
`200 OK` with our user profile from `auth_db`, and calling `/auth/me` without a token returns `401 Unauthorized`.

---

### 4. Senior Interview Flex & Next Episode Tease (3:30 – 4:00)
Here's a quick senior security interview question:
**"Why keep JWT access tokens short-lived like 15 minutes instead of 7 days?"**

Your answer: *"Because stateless JWTs cannot be revoked individually without a shared lookup on every request. Keeping access tokens at 15 minutes bounds the blast radius if a token is stolen—and we pair it with a stateful, revocable refresh token in Redis so we can kill compromised sessions immediately."*

That's Day 3! In **Episode 4**, we wire up Redis inside `auth-service` to build **refresh token rotation with reuse-attack detection**, plus `logout` and `logout-all`. Hit subscribe, and I'll see you in Day 4!
