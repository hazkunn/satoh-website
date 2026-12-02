# Plan: move satoh-website from Vercel to Cloudflare (Workers + R2 + D1)

Written 2026-12-02. Status: **plan only, nothing migrated yet.**

## Why

- Vercel is going away; everything should live on Cloudflare, with files on R2.
- Expected load is about 250 orders/day. The current stock store is ONE file (`inventory/stock.json` in R2) that each save reads, edits and writes back whole. When two people save at the same moment, one change silently disappears. That is not safe at 250 orders/day, so stock and orders move to **D1** (Cloudflare's SQL database), where each change is a single atomic update.

## Free-tier check (Cloudflare docs, read 2026-12-02)

| Service | Free limit | Our estimate | OK? |
|---|---|---|---|
| Workers requests | 100,000/day | ~20–30k/day (staff + visitors; static files and images not counted) | yes |
| Workers CPU | **10 ms/request** | SSR + login pages typically 10–20 ms (per Cloudflare docs) | **risky → plan for Workers Paid $5/mo** |
| Worker size | 64 MiB | Next app well under | yes |
| Static asset files | 20,000/version | ~few hundred | yes |
| R2 storage | 10 GB-month | photos ~150 KB each → 20k products ≈ 3 GB | yes |
| R2 Class A (writes) | 1M/month | photo uploads + backups, small | yes |
| R2 Class B (reads) | 10M/month | image reads, mostly cached by CDN | yes |
| D1 rows read | 5M/day | stock lookups + order lists, ≪ 1M/day | yes |
| D1 rows written | 100k/day | 250 orders × ~10 rows ≈ 2.5k/day | yes |
| D1 storage | 5 GB | years of orders | yes |

Bottom line: storage, database and traffic all fit the free tier. Budget **$5/month** for Workers Paid because of the CPU limit. That plan also raises every other limit.

## Target architecture

```
Browser ──► Cloudflare Worker (Next.js via @opennextjs/cloudflare)
              ├─ static files (Workers Static Assets, free)
              ├─ D1  "satoh-db"     → products' stock, orders, 仕入, movements, users
              └─ R2  "satoh-website" → product photos, catalog files, backups
Product photos: served straight from R2 on a public custom domain (img.<domain>), cached by CDN; no Worker cost.
```

- **Adapter:** `@opennextjs/cloudflare`. It supports all Next.js 16 versions and uses the Node.js runtime. `proxy.ts` (Node middleware) has **experimental** support only, so portal auth must not depend on it alone. `app/portal/(app)/layout.tsx` already checks `getSession()`, and API routes check the session themselves.
- **Windows:** OpenNext does not guarantee Windows builds. **Build and deploy through GitHub Actions** (Linux). This also fixes today's problem where `git push` doesn't deploy: every push to `master` will deploy.
- **R2 access:** use the Worker's R2 **binding** instead of the AWS SDK with keys. This removes `@aws-sdk/*`, the `node:https` TLS workaround in `lib/r2.ts` and `lib/r2Json.ts`, and the R2 secret keys from runtime.

## Database schema (D1, first version)

```sql
CREATE TABLE stock (
  slug TEXT NOT NULL, model TEXT NOT NULL DEFAULT '',
  qty INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (slug, model)
);
CREATE TABLE stock_movement (            -- every change to stock, never edited
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL, model TEXT NOT NULL,
  delta INTEGER NOT NULL, before_qty INTEGER NOT NULL, after_qty INTEGER NOT NULL,
  kind TEXT NOT NULL,                     -- 'shiire' | 'order' | 'adjust'
  ref_id TEXT,                            -- PO / order id
  operator TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE shiire (                     -- purchase (入庫) header
  id TEXT PRIMARY KEY,                    -- PO-YYYYMMDD-NNN
  supplier TEXT NOT NULL, delivered_on TEXT NOT NULL,
  slip_no TEXT, note TEXT, total INTEGER NOT NULL,
  operator_id TEXT NOT NULL, operator_name TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE shiire_line (
  shiire_id TEXT NOT NULL REFERENCES shiire(id),
  slug TEXT NOT NULL, model TEXT NOT NULL,
  name TEXT, maker TEXT, qty INTEGER NOT NULL, unit_cost INTEGER NOT NULL,
  before_qty INTEGER NOT NULL, after_qty INTEGER NOT NULL
);
CREATE TABLE orders (...);               -- sales orders: design with the user first (fields TBD)
CREATE INDEX idx_mov_item ON stock_movement(slug, model, created_at);
CREATE INDEX idx_shiire_date ON shiire(delivered_on);
```

Stock change = one `db.batch([...])` holding `UPDATE stock SET qty = qty + ?`, the movement row, and the shiire/order rows. D1 runs a batch as a single transaction, so nothing is lost when two people save together. Selling more than is in stock is blocked with `WHERE qty >= ?` and a check of the changed-row count.

## Steps (in order)

1. **Security fixes first (on Vercel, before moving):**
   - Add auth to `/api/stock/movement`, which is open to anyone now.
   - (Done 2026-12-02) The stock app now uses the portal login (proxy.ts + `/api/stock/movement` check); the old client-side password is gone.
   - Set `PORTAL_SESSION_SECRET`.
2. **Data layer:** create `lib/db/` with `getStock`, `applyShiire`, `applyMovement` and `listShiire`, and point every caller at it:
   - `loadInventory.ts`
   - `api/stock/*`
   - `api/portal/shiire`
   - `lib/shiire/store.ts`
   - stock-app

   Keep the UI unchanged.
3. **Local Cloudflare setup:** add `@opennextjs/cloudflare` and `wrangler`, and create `wrangler.jsonc` with D1 + R2 bindings, `open-next.config.ts`, and the D1 migrations in `migrations/`. Test with `wrangler dev` (light, local, no GPU).
4. **Images:** `sharp` (`lib/imageOptimize.ts` used by `/api/upload`) does **not** run on Workers. Resize and convert to WebP **in the browser** before upload (canvas), then upload straight to R2 with a presigned URL or the binding. Product photos get a public R2 custom domain.
5. **Caching:** replace `unstable_cache` / `revalidateTag("inventory")` with direct D1 reads, which are fast. Alternatively, use OpenNext's R2 incremental cache. Product pages can keep static HTML and fetch live stock client-side.
6. **Data move:** a script reads current `inventory/stock.json` and `portal/shiire.json` and inserts them into D1. The current R2 data is dummy (user, 2026-12-02), so this can also simply be a fresh seed.
7. **Deploy pipeline:** GitHub Actions runs `opennextjs-cloudflare build` and `deploy` on push to `master`. Secrets go into Cloudflare (`wrangler secret put`): `AI_*`, `PORTAL_SESSION_SECRET` (optional: without it the cookie key is derived from the R2 secret).
8. **Test on the `*.workers.dev` URL:**
   - The full 仕入 flow.
   - Two simultaneous saves on the same item; both must count.
   - Portal login.
   - AI routes.
   - Image upload.
   - Check CPU time in Workers Logs.
9. **Switch:** point the domain to the Worker, keep Vercel up for 1–2 weeks as fallback, then remove it.
10. **Backups:** a daily Cron Trigger exports D1 to R2 (`backups/YYYY-MM-DD.sql`), on top of D1's built-in Time Travel restore.

## Open questions for the user

- Domain: which domain will the site use (currently `satoh-website.vercel.app`)?
- What is an "order" (受注) here: an Alibaba order, a phone/FAX order, or orders from the website? This decides the `orders` table.
- Do staff accounts stay as the demo list, or connect to real staff (one account per person)?
