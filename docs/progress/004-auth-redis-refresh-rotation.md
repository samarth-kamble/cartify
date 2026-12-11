# Day 4: Redis-Revocable Refresh Token Rotation & Reuse Detection

- **Commit SHA:** `<pending-user-approval>`
- **Date:** 2026-12-11
- **Video Timestamp:** Episode 04 (`00:00 - 04:00`)
- **Cost:** $0 (100% local Docker Redis + Postgres)

## What we built
- Extended `JwtPayload` in `@workspace/common` with optional `jti` and `familyId`.
- Installed `ioredis` in `apps/auth-service` via `pnpm` CLI and created `@Global()` `RedisModule` / `RedisService`.
- Upgraded `AuthService` & `AuthController` with:
  - `register()` & `login()` issuing `{ user, accessToken, refreshToken }` and storing `rt:<jti>`, `rt_family:<familyId>`, and `user_families:<userId>` in Redis (`7d` TTL).
  - `POST /auth/refresh` rotating `jti` on every call and immediately revoking the entire `familyId` if an old/already-rotated `jti` is replayed (reuse-attack detection).
  - `POST /auth/logout` revoking the current session family.
  - `POST /auth/logout-all` (`JwtAuthGuard`) revoking all active session families for the user.
- Updated `auth-service` `GET /health` to probe both `postgres` and `redis`.

## Why (the decision)
- **O(1) Token-Family Tracking in Redis:** Storing `rt:<jti>` + `rt_family:<familyId>` lets us detect stolen/replayed refresh tokens in constant time and kill the entire session family immediately.
- **Separate `JWT_REFRESH_SECRET`:** Prevents cross-token confusion between short-lived access tokens and long-lived refresh tokens.

## System design concept used
- **Hybrid Stateless/Stateful Auth:** `15m` stateless access JWTs for fast gateway checks + stateful Redis refresh token families for instant revocation.
- **Refresh Token Rotation & Reuse Detection:** Mitigates refresh token theft.

## Key files changed
- `packages/common/src/auth/jwt-payload.interface.ts`
- `apps/auth-service/src/redis/redis.service.ts`, `apps/auth-service/src/redis/redis.module.ts`
- `apps/auth-service/src/auth/dto/refresh.dto.ts`, `apps/auth-service/src/auth/auth.service.ts`, `apps/auth-service/src/auth/auth.controller.ts`
- `apps/auth-service/src/health/health.controller.ts`, `apps/auth-service/src/app.module.ts`, `.env.example`

## Problems hit and fixes
- TypeScript narrowed mutated `let postgres: DependencyState = 'down'` inside `.then()` callbacks as literal `'down'`; refactored `Promise.all` to return `[postgres, redis]` directly.

## What's next
- **Day 5:** Upgrade `api-gateway` with JWT/RBAC guards, `x-correlation-id` propagation, and RFC 7807 problem-details error formatting.
