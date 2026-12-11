# Episode 06: Vendor Onboarding & Admin Approval (`user-vendor-service`)

- **Episode:** 06
- **Phase / Day:** Phase 1 — Day 6
- **Commit SHA:** `<pending-user-approval>`
- **YouTube Title Idea:** Multi-Vendor Marketplace Onboarding & Admin Approval Workflow (Cartify Day 6)

---

### 1. Hook (0:00 – 0:30)
In a multi-vendor marketplace, just registering a `VENDOR` account shouldn't let someone immediately list products and take customer money. You need an onboarding pipeline: vendors apply, land in `PENDING`, and only an `ADMIN` can approve or reject them.

Today on Day 6 of **Cartify**, we spin up our third microservice—`user-vendor-service`—with its own isolated `user_vendor_db`, a strict `PENDING -> APPROVED | REJECTED` state machine, and RBAC-protected proxy routes in `api-gateway`. Let's jump in.

---

### 2. Code Walkthrough — What We Built & How (0:30 – 2:00)
Let's look at the three pieces we wired up.

**First — `@workspace/db` Schema (`packages/db/src/prisma/contract.prisma`):**
We added `VendorStatus` (`PENDING`, `APPROVED`, `REJECTED`, `SUSPENDED`) and `VendorProfile` mapped to `vendor_profiles`, then pushed the schema to `user_vendor_db` (and synced `auth_db` so both databases match the updated contract hash).

**Second — `user-vendor-service` (`apps/user-vendor-service/src/vendors/vendors.service.ts`):**
We scaffolded `user-vendor-service` on port `3002` via `nest new` and implemented:
- `apply(userId, dto)`: blocks duplicate applications per user or store slug (`409 Conflict`) and creates the profile with `status: 'PENDING'`.
- `approve()` & `reject()`: check that the vendor is currently `PENDING`. If someone tries to approve an already-approved vendor, it throws `409 Conflict` instead of overwriting `reviewedBy` and `reviewedAt` audit fields.

**Third — Edge RBAC in `api-gateway` (`apps/api-gateway/src/vendors/vendor-proxy.controller.ts`):**
`VendorProxyController` locks `/vendors/apply` and `/vendors/me` to `@Roles(Role.VENDOR)`, and locks `/admin/vendors/*` to `@Roles(Role.ADMIN)`. Once the gateway verifies the JWT and role, it forwards `x-user-id`, `x-user-role`, and `x-correlation-id` downstream to `user-vendor-service`.

---

### 3. Live Terminal Demo (2:00 – 3:30)
With `auth-service` (`3001`), `user-vendor-service` (`3002`), and `api-gateway` (`3000`) running, let's test the full workflow.

First, try applying as a `CUSTOMER`:
```bash
curl -s -X POST http://localhost:3000/vendors/apply \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $CUST_TOKEN" \
  -d '{"storeName":"Blocked Store","slug":"blocked-store"}'
```
Blocked at the gateway with `403 Forbidden`: `"Requires one of roles: VENDOR"`.

Now apply as our registered `VENDOR`:
```bash
curl -s -X POST http://localhost:3000/vendors/apply \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $VENDOR_TOKEN" \
  -d '{"storeName":"Nova Gear","slug":"nova-gear","description":"Pro hardware"}'
```
`201 Created`—and notice `"status": "PENDING"`.

If that `VENDOR` tries to hit `/admin/vendors/pending`, they get `403 Forbidden`.
Now an `ADMIN` lists pending vendors and approves `Nova Gear`:
```bash
curl -s -X PATCH "http://localhost:3000/admin/vendors/$VENDOR_ID/approve" \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```
`200 OK`—`"status": "APPROVED"`, with `reviewedBy` and `reviewedAt` stamped. And if the admin accidentally hits approve a second time, our state machine returns `409 Conflict: Cannot approve vendor in status APPROVED`.

---

### 4. Senior Interview Flex & Next Episode Tease (3:30 – 4:00)
Here's a classic senior backend interview question:
**"Where should authorization live in a microservice architecture—at the API Gateway, inside each service, or both?"**

Your answer: *"Coarse-grained RBAC (is this token valid, and does the user have the `ADMIN` or `VENDOR` role?) belongs at the API Gateway so unauthorized traffic is dropped at the perimeter. Fine-grained ownership and state-machine rules (does this vendor own this specific store or product, and is it in `PENDING` state?) belong inside the domain service."*

That wraps up Day 6! In **Episode 7**, we build `catalog-service` for both physical and digital products with MinIO media uploads, cursor pagination, and our first **k6** load-test baseline. Hit subscribe, and I'll see you in Day 7!
