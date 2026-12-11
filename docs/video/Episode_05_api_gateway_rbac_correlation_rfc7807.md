# Episode 05: `api-gateway` RBAC Guards, Correlation IDs & RFC 7807 Errors

- **Episode:** 05
- **Phase / Day:** Phase 1 — Day 5
- **Commit SHA:** `<pending-user-approval>`
- **YouTube Title Idea:** Production API Gateway in NestJS: RBAC, Correlation IDs & RFC 7807 Errors (Cartify Day 5)

---

### 1. Hook (0:00 – 0:30)
When you have 13 microservices, you cannot let every single service invent its own error JSON format, or make clients call `auth-service` directly on one port and `catalog-service` on another. And when a bug hits production at 2 AM, without a correlation ID, grepping logs across 13 services is a nightmare.

Today on Day 5 of **Cartify**, we turn `api-gateway` into a real production edge layer: stateless JWT & RBAC guards, end-to-end `x-correlation-id` tracing, and standard **RFC 7807** Problem Details errors. Let's jump in.

---

### 2. Code Walkthrough — What We Built & How (0:30 – 2:00)
Let's look at the four building blocks we added to `apps/api-gateway`.

**First — `CorrelationIdMiddleware` (`src/common/middleware/correlation-id.middleware.ts`):**
Registered globally on `*` routes. If a client or upstream proxy sends `x-correlation-id`, we preserve it; otherwise we generate a fresh UUID. We attach it to the request and echo it back in the response header *and* forward it to `auth-service` in `AuthProxyController`.

**Second — `Rfc7807ExceptionFilter` (`src/common/filters/rfc7807-exception.filter.ts`):**
Instead of NestJS's default error shape, this global `@Catch()` filter formats every `401`, `403`, `404`, or `500` into `application/problem+json` with `type`, `title`, `status`, `detail`, `instance`, `correlationId`, and `timestamp`. Your frontend team will love you for this.

**Third — Stateless JWT & `@Roles(...)` RBAC (`src/auth/`):**
We installed `@nestjs/jwt` and `passport-jwt` via `pnpm` CLI. `JwtStrategy` verifies `accessToken` signatures right at the gateway using `JWT_ACCESS_SECRET`—zero network hop to `auth-service`! Then `RolesGuard` reads our `@Roles(Role.VENDOR)` or `@Roles(Role.ADMIN)` decorator and blocks unauthorized roles before downstream services are ever touched.

**Fourth — `AuthProxyController` & `GatewayController`:**
Clients now talk only to port `3000`: `/auth/login` forwards cleanly to `auth-service` on `3001`, while `/gateway/me`, `/gateway/vendor-only`, and `/gateway/admin-only` prove our RBAC guards live.

---

### 3. Live Terminal Demo (2:00 – 3:30)
Let's boot both `auth-service` (`3001`) and `api-gateway` (`3000`) and test every layer live.

First, hit `/gateway/me` without a token:
```bash
curl -i -s http://localhost:3000/gateway/me
```
Look at the headers and body:
`HTTP/1.1 401 Unauthorized`, `Content-Type: application/problem+json`, an auto-generated `x-correlation-id`, and the exact same `correlationId` inside the RFC 7807 JSON body!

Now let's log in *through the gateway* with our own custom trace header `x-correlation-id: demo-trace-123`:
```bash
TOKEN=$(curl -s -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -H "x-correlation-id: demo-trace-123" \
  -d '{"email":"customer1@cartify.dev","password":"Password123!"}' | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.accessToken)")
```
Now let's call `/gateway/me` with that `CUSTOMER` token:
```bash
curl -s http://localhost:3000/gateway/me \
  -H "Authorization: Bearer $TOKEN" \
  -H "x-correlation-id: demo-trace-123"
```
`200 OK` with our decoded user and `correlationId: "demo-trace-123"`.

Finally, let's try hitting `/gateway/admin-only` with that `CUSTOMER` token:
```bash
curl -s http://localhost:3000/gateway/admin-only \
  -H "Authorization: Bearer $TOKEN" \
  -H "x-correlation-id: demo-trace-123"
```
Blocked at the edge: `403 Forbidden`, `application/problem+json`, `"detail": "Requires one of roles: ADMIN"`, and `"correlationId": "demo-trace-123"`.

---

### 4. Senior Interview Flex & Next Episode Tease (3:30 – 4:00)
Here's a classic senior microservices interview question:
**"Why verify JWTs at the API Gateway instead of inside every downstream microservice?"**

Your answer: *"Verifying at the gateway centralizes auth, rate limiting, and RBAC at one perimeter so unauthenticated traffic is rejected before consuming downstream CPU or DB connections. Downstream services can then trust the verified user context—or re-verify locally in zero-trust environments—without duplicating auth middleware 13 times."*

That wraps up Day 5! In **Episode 6**, we build `user-vendor-service` with vendor onboarding and an admin approval workflow. Hit subscribe, and I'll see you in Day 6!
