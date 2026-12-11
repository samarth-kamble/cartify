# Day 3: `auth-service` Register, Login, Argon2 & Access JWT

- **Commit SHA:** `<pending-user-approval>`
- **Date:** 2026-12-11
- **Video Timestamp:** Episode 03 (`00:00 - 04:00`)
- **Cost:** $0 (100% local Docker Postgres + open-source CLIs)

## What we built
- Shared `JwtPayload` interface in `@workspace/common` (`packages/common/src/auth/jwt-payload.interface.ts`).
- Installed `@nestjs/jwt`, `@nestjs/passport`, `passport`, `passport-jwt`, `argon2`, and `@types/passport-jwt` via `pnpm` CLI (latest versions).
- Validated DTOs (`RegisterDto`, `LoginDto`) with `class-validator`.
- `AuthService` (`apps/auth-service/src/auth/auth.service.ts`) implementing:
  - `register()`: blocks `ADMIN` self-registration (`403`), prevents duplicate emails (`409`), hashes passwords with Argon2id, persists to `auth_db` via `@workspace/db`, and returns sanitized user + `15m` access JWT.
  - `login()`: verifies Argon2 hash, checks `isActive`, and returns sanitized user + `15m` access JWT.
  - `getMe()`: returns the authenticated user's profile from `auth_db`.
- `JwtStrategy` + `JwtAuthGuard` protecting `GET /auth/me`.

## Why (the decision)
- **Argon2 over bcrypt:** Memory-hard hashing provides stronger resistance against GPU/ASIC brute-force cracking.
- **Explicit `sanitizeUser()` mapper:** Ensures `passwordHash` is never serialized in any response.
- **Short-lived `15m` access token:** Limits exposure window ahead of Day 4's Redis-revocable refresh token rotation.

## System design concept used
- **Stateless JWT Authentication & Least-Privilege Self-Registration:** Role escalation to `ADMIN` is blocked at the registration boundary.

## Key files changed
- `packages/common/src/auth/jwt-payload.interface.ts`, `packages/common/src/index.ts`
- `apps/auth-service/src/auth/dto/register.dto.ts`, `apps/auth-service/src/auth/dto/login.dto.ts`
- `apps/auth-service/src/auth/strategies/jwt.strategy.ts`, `apps/auth-service/src/auth/guards/jwt-auth.guard.ts`
- `apps/auth-service/src/auth/auth.service.ts`, `apps/auth-service/src/auth/auth.controller.ts`, `apps/auth-service/src/auth/auth.module.ts`
- `apps/auth-service/src/app.module.ts`, `.env.example`, `pnpm-workspace.yaml`

## Problems hit and fixes
- `argon2` includes a native C++ build script blocked by `pnpm` v11's `allowBuilds` policy; enabled `argon2: true` in `pnpm-workspace.yaml` so `pnpm install` compiled it cleanly.
- Prisma 8's `User.where().first()` return type needed explicit `Record<string, unknown>` normalization in `sanitizeUser()` to satisfy strict TypeScript checks in `auth-service`.

## What's next
- **Day 4:** Add Redis-revocable refresh token rotation (`jti` + `familyId`), reuse-attack detection, `POST /auth/refresh`, `POST /auth/logout`, and `POST /auth/logout-all`.
