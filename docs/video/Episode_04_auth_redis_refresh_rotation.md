# Episode 04: Redis-Revocable Refresh Token Rotation & Reuse Detection

- **Episode:** 04
- **Phase / Day:** Phase 1 — Day 4
- **Commit SHA:** `<pending-user-approval>`
- **YouTube Title Idea:** How Senior Engineers Kill Stolen JWTs: Refresh Token Rotation & Reuse Detection (Cartify Day 4)

---

### 1. Hook (0:00 – 0:30)
Here's the classic JWT trap: once you issue a stateless refresh token, if an attacker steals it from local storage or a compromised device, they can mint new access tokens for days—and "logging out" on the client does nothing.

Today on Day 4 of **Cartify**, we solve that in production style using **Redis**: every login creates a token family, every `/auth/refresh` rotates the token ID (`jti`), and if an attacker replays an already-used refresh token, our server detects the reuse and **kills the entire session family** in real time. Let's jump in.

---

### 2. Code Walkthrough — What We Built & How (0:30 – 2:00)
Let's look at the three key pieces.

**First — Redis Key Design (`apps/auth-service/src/redis/redis.service.ts`):**
We installed `ioredis` via `pnpm` CLI and built `RedisService` with three simple keys, all with a 7-day TTL:
- `rt:<jti>` stores `{ userId, familyId }` for the *currently active* refresh token.
- `rt_family:<familyId>` points to the current active `jti` for that login session.
- `user_families:<userId>` is a Redis `Set` of all active `familyId`s for that user, which powers `logout-all`.

**Second — Rotation & Reuse Detection (`apps/auth-service/src/auth/auth.service.ts`):**
When `POST /auth/refresh` runs:
1. We verify the JWT signature using a dedicated `JWT_REFRESH_SECRET` and confirm `payload.type === 'refresh'`.
2. We check `rt:<jti>` in Redis. If it exists, we delete `rt:<oldJti>`, generate a brand-new `newJti`, update `rt_family:<familyId>`, and return a fresh `{ accessToken, refreshToken }` pair.
3. **Here's the security magic:** If `rt:<jti>` is *missing*, we check `rt_family:<familyId>`. If the family is still active, that means someone just replayed an **already-rotated** refresh token! We immediately delete `rt_family:<familyId>` and the victim's active `rt:<jti>`, returning `401 Unauthorized: Refresh token reuse detected; session revoked`.

**Third — `logout` & `logout-all` (`src/auth/auth.controller.ts`):**
`POST /auth/logout` revokes that single `familyId`, while `POST /auth/logout-all` (protected by `JwtAuthGuard`) reads `user_families:<userId>` and wipes every session across all devices.

---

### 3. Live Terminal Demo (2:00 – 3:30)
Let's simulate a real token-theft attack live with `curl`.

First, check `/health` on port `3001`:
```bash
curl -s http://localhost:3001/health
```
Both `postgres` and `redis` are `up`.

Now let's log in to get `RT1`, and immediately rotate it via `/auth/refresh` to get `RT2`:
```bash
LOGIN=$(curl -s -X POST http://localhost:3001/auth/login -H "Content-Type: application/json" -d '{"email":"customer1@cartify.dev","password":"Password123!"}')
RT1=$(node -e "console.log(JSON.parse(process.argv[1]).refreshToken)" "$LOGIN")
REF=$(curl -s -X POST http://localhost:3001/auth/refresh -H "Content-Type: application/json" -d "{\"refreshToken\":\"$RT1\"}")
RT2=$(node -e "console.log(JSON.parse(process.argv[1]).refreshToken)" "$REF")
```
Now watch what happens when an attacker replays the stolen `RT1`:
```bash
curl -s -X POST http://localhost:3001/auth/refresh -H "Content-Type: application/json" -d "{\"refreshToken\":\"$RT1\"}"
```
`401 Unauthorized: Refresh token reuse detected; session revoked`.
And now let's test the legitimate user's `RT2`:
```bash
curl -s -X POST http://localhost:3001/auth/refresh -H "Content-Type: application/json" -d "{\"refreshToken\":\"$RT2\"}"
```
`401 Unauthorized: Refresh token revoked or expired`! Both tokens are dead, forcing the user to re-authenticate safely.

---

### 4. Senior Interview Flex & Next Episode Tease (3:30 – 4:00)
Here's a classic senior auth design interview question:
**"Why revoke the entire token family on reuse instead of just rejecting the old token?"**

Your answer: *"Because you don't know whether the attacker or the legitimate user holds the newer token. If an old token is replayed, one of two things happened: either the attacker replayed a stolen older token, or the attacker already rotated the stolen token and the legitimate user just used theirs. Revoking the entire family guarantees neither party can stay logged in."*

That wraps up Day 4! In **Episode 5**, we upgrade `api-gateway` with JWT & RBAC guards, `x-correlation-id` tracing headers, and RFC 7807 standardized error responses. Hit subscribe, and I'll see you in Day 5!
