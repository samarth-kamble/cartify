# Episode 08: `inventory-service` & Deliberate Overselling Bug Demo

- **Episode:** 08
- **Phase / Day:** Phase 2 — Day 8
- **Commit SHA:** `<pending-user-approval>`
- **YouTube Title Idea:** Why 90% of E-Commerce Backends Oversell Under Load (Live k6 Race Condition Demo — Cartify Day 8)

---

### 1. Hook (0:00 – 0:30)
You have 5 Mechanical Keyboards left in stock. Twenty customers click "Buy Now" during a flash sale at the exact same millisecond. If you wrote standard CRUD—read the stock, check `available >= 1`, subtract 1—all 20 customers just bought your 5 keyboards.

Today on Day 8 of **Cartify**, we kick off Phase 2 by building `inventory-service` and **deliberately reproducing this exact overselling race condition live** with **k6**, so we can measure the disaster before we fix it in Day 9. Let's jump in.

---

### 2. Code Walkthrough — What We Built & How (0:30 – 2:00)
Let's look at the two pieces we built.

**First — `InventoryItem` Schema (`packages/db/src/prisma/contract.prisma`):**
We added `InventoryItem` (`inventory_items`) to `@workspace/db` with `productId`, `availableQty`, `reservedQty`, and a `version` column (which we'll use for optimistic locking tomorrow), then synced `inventory_db` and scaffolded `apps/inventory-service` on port `3004` via `nest new`.

**Second — The Deliberate Race Condition (`apps/inventory-service/src/inventory/inventory.service.ts`):**
Look at `reserveNaive()`:
1. It reads `item` from Postgres (`available = Number(item.availableQty)`).
2. It checks `if (available < dto.quantity) throw ConflictException`.
3. It waits 25 milliseconds—simulating real-world pricing, tax, or network latency between read and write.
4. It writes `availableQty: available - dto.quantity` and `reservedQty: reserved + dto.quantity`.

Why does this break? Because all 20 concurrent requests read `availableQty = 5` *before* any of them write `4` back. Every single one passes the `if (available < 1)` check, and the last write wins—corrupting both your stock count and your orders.

---

### 3. Live Terminal Demo (2:00 – 3:30)
Let's watch this break in real time.

First, initialize our `Mechanical Keyboard` stock to **5 units**:
```bash
curl -s -X POST http://localhost:3000/inventory/stock \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $VENDOR_TOKEN" \
  -d "{\"productId\":\"$PROD_ID\",\"availableQty\":5}"
```
`availableQty: 5, reservedQty: 0`.

Now let's unleash `infra/k6/oversell-demo.js`: 20 virtual users hitting `/inventory/reserve-naive` at the exact same time:
```bash
docker run --rm -i -e TOKEN="$CUST_TOKEN" -e PRODUCT_ID="$PROD_ID" grafana/k6 run - < infra/k6/oversell-demo.js
```
Look at the `k6` output:
`successful_reservations: 20` out of `20`! Zero `409` rejections! All 20 customers think they reserved a keyboard—when we only had 5!

And now let's check the database state:
```bash
curl -s "http://localhost:3000/inventory/$PROD_ID"
```
Look at that: `availableQty: 2, reservedQty: 3`! Not only did we oversell by 15 units, our database lost 17 updates and thinks we still have 2 keyboards left to sell!

---

### 4. Senior Interview Flex & Next Episode Tease (3:30 – 4:00)
Here's a classic senior backend interview question:
**"Why doesn't a standard database transaction (`BEGIN ... COMMIT`) with default `READ COMMITTED` isolation prevent overselling?"**

Your answer: *"Under Postgres's default `READ COMMITTED` isolation, two concurrent transactions both `SELECT available_qty` and both see `5`. Neither blocks the other's read, so both pass the application check and issue an `UPDATE`. You need atomic conditional updates (`WHERE available_qty >= qty`), `SELECT ... FOR UPDATE` pessimistic row locks, or an atomic Redis Lua script."*

That's the bug reproduced cleanly! In **Episode 9**, we fix this using **atomic DB updates + TTL reservations + a Redis Lua script**, then re-run this exact `k6` attack and watch it go from 20/20 oversells to **5/20 successes and 0 oversells**. Hit subscribe, and I'll see you in Day 9!
