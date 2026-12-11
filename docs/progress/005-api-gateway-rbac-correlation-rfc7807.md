# Day 5: `api-gateway` RBAC Guards, Correlation IDs & RFC 7807 Errors

- **Commit SHA:** `<pending-user-approval>`
- **Date:** 2026-12-11
- **Video Timestamp:** Episode 05 (`00:00 - 04:00`)
- **Cost:** $0 (100% local NestJS + open-source CLIs)

## What we built
- Installed `@nestjs/jwt`, `@nestjs/passport`, `passport`, `passport-jwt`, and `@types/passport-jwt` in `apps/api-gateway` via `pnpm` CLI.
- `CorrelationIdMiddleware` (`apps/api-gateway/src/common/middleware/correlation-id.middleware.ts`) applied to `*` routes, preserving incoming `x-correlation-id` or generating a UUID and echoing it on response headers.
- Global `Rfc7807ExceptionFilter` (`apps/api-gateway/src/common/filters/rfc7807-exception.filter.ts`) returning `application/problem+json` with `type`, `title`, `status`, `detail`, `instance`, `correlationId`, and `timestamp`.
- Stateless JWT verification (`JwtStrategy`, `JwtAuthGuard`) + `@Roles(...)` decorator & `RolesGuard`.
- `AuthProxyController` forwarding `/auth/*` (`register`, `login`, `refresh`, `logout`) to `AUTH_SERVICE_URL` with `x-correlation-id` propagation.
- `GatewayController` exposing `/gateway/me`, `/gateway/vendor-only`, and `/gateway/admin-only` to verify RBAC at the gateway edge.

## Why (the decision)
- **Stateless JWT verification at the gateway:** Eliminates an extra network round-trip to `auth-service` on every authenticated request.
- **RFC 7807 Problem Details:** Gives all 3 Next.js frontends and mobile/API consumers one predictable error contract with a traceable `correlationId`.

## System design concept used
- **API Gateway Edge Security (JWT + RBAC):** Centralizes token validation and role enforcement before traffic reaches downstream services.
- **Distributed Request Tracing (`x-correlation-id`):** Propagates a single trace ID across gateway, downstream services, and error responses.

## Key files changed
- `apps/api-gateway/src/common/middleware/correlation-id.middleware.ts`
- `apps/api-gateway/src/common/filters/rfc7807-exception.filter.ts`
- `apps/api-gateway/src/auth/decorators/roles.decorator.ts`, `strategies/jwt.strategy.ts`, `guards/jwt-auth.guard.ts`, `guards/roles.guard.ts`
- `apps/api-gateway/src/auth/auth-proxy.controller.ts`, `auth.module.ts`
- `apps/api-gateway/src/gateway/gateway.controller.ts`, `src/app.module.ts`, `src/main.ts`, `.env.example`

## Problems hit and fixes
- None — clean build and live verification across `api-gateway` (`3000`) and `auth-service` (`3001`).

## What's next
- **Day 6:** Build `user-vendor-service` with vendor onboarding (`PENDING` -> `APPROVED` / `REJECTED`) and admin approval workflows.
