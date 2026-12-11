# Episode 07B: MinIO S3 Media Uploads & `k6` Baseline Benchmark

- **Episode:** 07B
- **Phase / Day:** Phase 1 — Day 7B (Part 2)
- **Commit SHA:** `<pending-user-approval>`
- **YouTube Title Idea:** Stop Uploading Files Through Your API! Presigned S3 URLs + k6 Baseline (Cartify Day 7B)

---

### 1. Hook (0:00 – 0:30)
Never stream 50MB product videos or digital zip files through your NestJS API gateway. If 100 vendors upload assets at once, your Node.js memory spikes, your event loop stalls, and checkout requests start timing out.

Today on Day 7B of **Cartify**, we implement **direct-to-MinIO presigned S3 uploads** in `catalog-service`, attach media keys to our products, and run our very first **k6** load-test baseline so we have real `p50` and `p95` numbers before we add Redis caching in Phase 2. Let's jump in.

---

### 2. Code Walkthrough — What We Built & How (0:30 – 2:00)
Let's look at the three pieces we added.

**First — `StorageService` (`apps/catalog-service/src/storage/storage.service.ts`):**
We installed `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner` via `pnpm` CLI. On startup, `onModuleInit()` ensures two buckets exist in MinIO: `cartify-media` for product images and `cartify-digital` for paid digital downloads. When a vendor requests an upload, `createPresignedUploadUrl()` returns a 5-minute S3 presigned `PUT` URL scoped to `vendors/<vendorId>/<uuid>-<fileName>`.

**Second — Ownership-Guarded Media Attachment (`src/catalog/catalog.service.ts`):**
Once the client `PUT`s the file directly to MinIO, it calls `PATCH /catalog/products/:id/media` with the returned `key`. Notice `attachMedia()` verifies that the requesting vendor actually *owns* that `productId` before updating `imageKey` or `digitalAssetKey` in `catalog_db`.

**Third — `k6` Baseline Script (`infra/k6/catalog-baseline.js`):**
We wrote a 20-second ramp up to 20 virtual users hitting `GET /catalog/products?limit=20` with strict thresholds: less than 1% errors and `p95` under 200ms.

---

### 3. Live Terminal Demo (2:00 – 3:30)
Let's test the presigned upload flow and run `k6` live.

First, request a presigned `PUT` URL as our approved vendor:
```bash
PRESIGN=$(curl -s -X POST http://localhost:3000/catalog/uploads/presign \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $VENDOR_TOKEN" \
  -d '{"kind":"IMAGE","fileName":"keyboard.png","contentType":"image/png"}')
```
Now `PUT` the file **directly** to MinIO—notice `api-gateway` and `catalog-service` never touch a single byte of the file:
```bash
curl -s -o /dev/null -w "MinIO PUT HTTP:%{http_code}\n" -X PUT -H "Content-Type: image/png" --data-binary "fake-png-bytes" "$UPLOAD_URL"
```
`MinIO PUT HTTP:200`. Then we attach that `imageKey` to our `Mechanical Keyboard` product via `PATCH /catalog/products/:id/media` (`200 OK`).

Now let's run our `k6` baseline using the `grafana/k6` Docker container:
```bash
docker run --rm -i grafana/k6 run - < infra/k6/catalog-baseline.js
```
Look at the real numbers:
- **1,958 requests** at **97.60 req/s**
- **0.00% failures**
- **p50 (median) = 7.42ms**, **p95 = 28.96ms**, **max = 200.73ms**
That's our uncached baseline—and in Phase 2, we'll compare Redis cache-aside directly against these numbers.

---

### 4. Senior Interview Flex & Next Episode Tease (3:30 – 4:00)
Here's a classic senior backend interview question:
**"What are the tradeoffs of presigned S3 URLs vs. uploading files through your backend?"**

Your answer: *"Presigned URLs offload bandwidth and memory from your API servers and scale effortlessly with object storage. The tradeoff is you need a two-step workflow—presign, upload, then confirm/attach—plus strict key prefixing, content-type constraints, and eventual cleanup of orphaned objects if a client uploads to S3 but never completes step 3."*

That wraps up Phase 1! In **Phase 2 — Episode 8**, we build `inventory-service` and deliberately trigger a **concurrent overselling bug** under load—then fix it with database locking, TTL reservations, and atomic Redis Lua scripts. Hit subscribe, and I'll see you in Day 8!
