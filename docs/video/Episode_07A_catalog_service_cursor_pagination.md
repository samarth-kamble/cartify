# Episode 07A: `catalog-service` (Physical + Digital Products & Cursor Pagination)

- **Episode:** 07A
- **Phase / Day:** Phase 1 — Day 7A (Part 1)
- **Commit SHA:** `<pending-user-approval>`
- **YouTube Title Idea:** Why OFFSET Pagination Kills Your Database (Build Cursor Pagination in NestJS — Cartify Day 7A)

---

### 1. Hook (0:00 – 0:30)
If your e-commerce catalog has 500,000 products and a user clicks page 500, `OFFSET 10000 LIMIT 20` forces Postgres to scan and throw away 10,000 rows every single time. Even worse, if a vendor adds a new product while a shopper is scrolling, `OFFSET` shifts and shows duplicate products.

Today on Day 7A of **Cartify**, we build `catalog-service` for both **physical** and **digital** products—with approved-vendor verification and **O(log N) cursor pagination**. Let's jump in.

---

### 2. Code Walkthrough — What We Built & How (0:30 – 2:00)
Let's look at the three key pieces.

**First — Polymorphic Product Schema (`packages/db/src/prisma/contract.prisma`):**
We added `ProductType` (`PHYSICAL` | `DIGITAL`), `Category`, and `Product` to `@workspace/db`, then synced `catalog_db`, `user_vendor_db`, and `auth_db`. Physical products use `sku` and `weightGrams`; digital products use `maxDownloads`.

**Second — Approved-Vendor Check (`apps/catalog-service/src/catalog/catalog.service.ts`):**
When a vendor calls `POST /catalog/products`, `api-gateway` checks `Role.VENDOR`, and `catalog-service` calls `user-vendor-service` `/vendors/me` to confirm `status === 'APPROVED'`. A `PENDING` or `REJECTED` vendor cannot list products.

**Third — Cursor Pagination (`listProducts()`):**
Instead of `OFFSET`, we take an optional `cursor` (the last `id` seen) and `limit` (default 20, max 50):
1. Filter `p.id.gt(cursor)` when `cursor` is provided.
2. Order by `p.id.asc()` and fetch `limit + 1` rows.
3. If we get `limit + 1` rows back, we know there is a next page—so we slice to `limit` and return `nextCursor = items[items.length - 1].id`. Otherwise `nextCursor` is `null`.

---

### 3. Live Terminal Demo (2:00 – 3:30)
With all four services running (`auth-service`, `user-vendor-service`, `catalog-service`, `api-gateway`), let's test it live.

First, our `ADMIN` creates a category and our approved `VENDOR` creates 1 `PHYSICAL` product (`Mechanical Keyboard`) and 2 `DIGITAL` products (`System Design PDF`, `NestJS Starter Kit`).

Now let's fetch page 1 with `limit=2`:
```bash
curl -s "http://localhost:3000/catalog/products?limit=2"
```
Look at the response: 2 products plus `"nextCursor": "a4f57f1c-647d-4349-b77b-359273f68f2e"`.

Now pass that `nextCursor` into page 2:
```bash
curl -s "http://localhost:3000/catalog/products?limit=2&cursor=a4f57f1c-647d-4349-b77b-359273f68f2e"
```
It returns the remaining 1 product (`Mechanical Keyboard`) and `"nextCursor": null`—zero duplicates, zero skipped rows, and constant-time index lookup.

---

### 4. Senior Interview Flex & Next Episode Tease (3:30 – 4:00)
Here's a classic senior backend interview question:
**"When would you still choose `OFFSET` over cursor pagination?"**

Your answer: *"Only for small, bounded admin tables where users explicitly need to jump to arbitrary page numbers like 'Page 14 of 20'. For any public storefront feed, infinite scroll, or large catalog, cursor (keyset) pagination is mandatory to keep query latency flat as data grows."*

That wraps up Day 7A! In **Episode 7B**, we wire **MinIO** S3-compatible media uploads into `catalog-service` and run our first **k6** load-test baseline. Hit subscribe, and I'll see you in Day 7B!
