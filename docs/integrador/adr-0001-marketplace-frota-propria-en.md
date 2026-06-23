# ADR-0001: Evolving FoodFlow into a Multi-Store Marketplace with Merchant-Owned Fleets

**Status:** Proposed
**Date:** 2026-06-22
**Deciders:** Rogério (Owner / Architecture), FoodFlow engineering
**Target ecosystem version:** 2.0.0 ("Marketplace" milestone)
**Type:** Platform architecture decision (supersedes v1.x single-tenant assumptions)

---

## 0. TL;DR

FoodFlow today is a **single-store operations suite** (customer, waiter, kitchen, cashier, driver, owner) that syncs via `BroadcastChannel` + `LocalStorage` on a single machine, with a Supabase layer already modeled but disabled by default.

The target is an **iFood-style marketplace** — multi-store discovery, ordering, payment and live tracking — with **one decisive structural difference**: the platform **does not operate a shared courier pool**. Each merchant delivers with **its own fleet** (BYOF — Bring Your Own Fleet). This is already FoodFlow's DNA (`driver.html` was always the store's own courier); the task is to **scale that model from 1 store to N stores** inside a multi-restaurant consumer app, without losing the per-merchant fleet.

The core decision: **promote Supabase (Postgres + Realtime + Auth + Edge Functions) to the multi-tenant source of truth**, keep `BroadcastChannel`/`LocalStorage` as an **offline-first cache and recovery plan** (no longer the primary DB), and build three planes on top: **consumer discovery**, **dispatch restricted to the merchant's own fleet**, and **live courier-to-customer tracking**.

Migration is **phased, feature-flagged and git-tagged**, fully preserving the local-mode backward compatibility required by `AGENTS.md` and the project's backup/recovery rule.

---

## 1. Context

### 1.1 What exists today (FoodFlow v1.3.0)

| Layer | Current state | File(s) |
|-------|---------------|---------|
| Apps | 7 static HTML interfaces (hub, customer, waiter, kitchen, cashier, driver, owner) | `index/client/waiter/kitchen/cashier/driver/owner.html` |
| Primary sync | `BroadcastChannel('foodflow_realtime')` + `LocalStorage` — **works only across tabs on the same machine** | `js/database.js` |
| Cloud sync | Supabase adapter with hybrid fallback, **empty keys by default**, **hardcoded** `restaurant_id=eq.rest-001` filter | `js/supabase-service.js` |
| Relational model | Postgres schema already designed: `restaurants, users, tables, menu_items, orders, order_items, deliveries, nfce_invoices, platform_invoices, qr_provision_tokens`, with RLS, commission (12%) and tax (6%) triggers | `js/supabase-migration.sql` |
| Auth | Hardcoded owner login (`admin@foodflow.com`), QR-code device affiliation with a 10-min signed token, session in `sessionStorage` | `js/auth.js` |
| AI / Routing | Heuristic (regex) NLP for "Foody"; Haversine + Nearest Neighbor (greedy TSP) for routing; demand forecast | `js/ai-engine.js` |
| Maps | Leaflet + CartoDB Dark + OSRM (zero cost) | `driver.html` |
| Packaging | Electron (desktop) + Capacitor (Android) | `package.json`, `electron/` |
| Deploy | Static on Vercel/Netlify/Render | `vercel.json`, `netlify.toml`, `render.yaml` |
| Business positioning | Low-cost direct channel, **anti 30% iFood/Rappi fee**; charges a 12% platform fee | `docs/relatorio_executivo.md` |

### 1.2 Forces at play

- **`rest-001` is hardcoded** in `database.js` (seed) and in the Supabase Realtime filter. A marketplace needs **N discoverable, isolated stores**.
- **`BroadcastChannel`/`LocalStorage` cannot cross devices or cities.** A marketplace is by definition multi-device and geographically distributed. The cloud must become **primary**, not optional.
- **`client.html` is a single store's menu.** The **discovery** layer is missing (find restaurants by proximity, category, rating, "open now").
- **The courier already exists and belongs to the store.** That is exactly the requested differentiator — what's missing is **orchestrating automatic dispatch within the merchant's fleet** and **streaming the courier's position to the customer**.
- **Payment is simulated.** A marketplace needs real online payment (dynamic PIX + card) and a clear 12% fee money-flow.
- **Repository cultural constraint (`AGENTS.md`):** *"NEVER break backward compatibility with Local Simulation Mode"* and *"always have a way to recover / never work without backup."* Every decision below honors this.

### 1.3 The requested difference, in one sentence

> "Just like iFood, but **the merchant delivers with its own couriers**."

Architectural translation: build iFood's **consumption** capabilities (discovery, cart, payment, tracking, ratings) **without** building iFood's **logistics operation** (gig courier pool, courier payouts, cross-store allocation). Dispatch is **always intra-merchant**. The platform sells **dispatch software + storefront**, not **logistics-as-a-service**.

---

## 2. Assumptions and constraints (assumed — adjustable)

Since the brief was "the base is there, go for it," I assume the defaults below, consistent with the project DNA. Each is an explicit tuning point.

| # | Assumption | Assumed default | Impact if changed |
|---|-----------|-----------------|-------------------|
| P1 | Initial scale | Tens→hundreds of stores; tens to low-hundreds of orders/store/day; moderate peak concurrency | Beyond that, Realtime/DB need a paid tier and channel sharding |
| P2 | Backend | Supabase (Postgres + Realtime + Auth + Edge Functions + Storage) | Switching rewrites the adapter, not the model |
| P3 | Region | Brazil (PIX, NFC-e, Simples Nacional 6%, PT language) | i18n is a future phase |
| P4 | Money custody | **Merchant gets paid directly** (merchant's own PSP); platform bills 12% via `platform_invoices` | If the platform intermediates funds (split), payment-marketplace compliance applies |
| P5 | Fleet | Strictly merchant-owned; **no** shared platform pool | 3rd-party courier overflow (Uber Direct/Lalamove) stays an optional extension |
| P6 | Maps/routing | Keep Leaflet + OSRM + Nominatim (zero cost) | High volume may require self-hosted OSRM or a paid provider |
| P7 | Target platforms | PWA (web) + Android (Capacitor) + desktop (Electron, for the store) | Native iOS later |
| P8 | Budget/infra | Optimize for free tier → Pro on demand | Drives GPS throttling and ephemeral channels |

---

## 3. Decision

Adopt a **cloud-primary, multi-tenant marketplace architecture with per-merchant owned fleets**, organized in four blocks:

1. **Backbone**: Supabase as the multi-tenant system of record + Realtime; `BroadcastChannel`/`LocalStorage`/IndexedDB demoted to an **offline-first cache with an outbox queue** and recovery role.
2. **Consumer storefront**: a new **discovery** app (`marketplace.html`) + `client.html` parameterized by `restaurant_id` for menu/cart/checkout/tracking/account.
3. **Own-fleet dispatch**: an assignment service **restricted by `restaurant_id`**, with driver presence, configurable policy (nearest / fair queue / manual), timeout reassignment and the existing TSP for batches.
4. **Trust & money**: Supabase Auth (customer/merchant/driver) with the QR affiliation kept as staff device-binding; online payment via a `PaymentGateway` interface (dynamic PIX + card) in the merchant-direct model; live tracking via an ephemeral Realtime channel; ratings and push.

The eight supporting decisions are in section 4.

---

## 4. Key decisions (options and trade-offs)

### D1 — Data and realtime backbone

**Question:** what replaces `BroadcastChannel`/`LocalStorage` as the source of truth for a multi-device marketplace?

| Option | Complexity | Cost | Scalability | Team familiarity | Fit to current schema |
|--------|-----------|------|-------------|------------------|-----------------------|
| **A. Supabase (Postgres+Realtime+Auth+Edge)** | Medium | Free→low | Good for SMB | High (already modeled) | **Total** (`supabase-migration.sql` exists) |
| B. Firebase (Firestore+FCM+Auth) | Medium | Low | Excellent realtime/push | Medium | Low (NoSQL vs. relational fiscal/accounting model) |
| C. Custom stack (Node/Go + Postgres + WS + Redis) | High | Med-high | Excellent | Medium | High, but re-implements everything |

**Pros (A):** reuses the SQL already written, native multi-tenant RLS, Realtime via Postgres Changes and ephemeral broadcast channels, Auth and Edge Functions in one place, generous free tier (low-cost DNA).
**Cons (A):** Realtime has connection/message limits on the free tier → requires GPS throttling and ephemeral channels (handled in D5); partial vendor lock-in mitigated by the existing adapter.

**Decision:** **Option A.** Promote Supabase to primary. `js/supabase-service.js` stops being "optional mode" and becomes the default path; `js/database.js` (local) is refactored into a **write-through cache + outbox** (see D9/Resilience), preserving the offline mode required by `AGENTS.md`.

---

### D2 — Multi-tenancy model

**Question:** how to host N isolated stores while enabling **cross-store discovery** for the consumer?

| Option | Isolation | Cross-store discovery | Operation |
|--------|-----------|----------------------|-----------|
| **A. Single schema + RLS by `restaurant_id` + public catalog views** | Strong (RLS) | Simple (read-only views) | Simple |
| B. Schema per tenant | Very strong | Hard (federated search) | Complex on Supabase |
| C. DB per tenant | Maximum | Infeasible for storefront | Infeasible here |

**Decision:** **Option A.** The isolation RLS policies already begin in `supabase-migration.sql` (`user_tenant_isolation`, `menu_tenant_isolation`, `order_tenant_isolation`). We extend them to all new tables and add **public read-only policies** (and/or views) for the discovery feed: stores with `is_active = true` and items with `is_available = true` become readable without auth; **writes stay tenant-locked**. Tenant resolution via route param / `slug` (optional subdomain).

---

### D3 — Consumer discovery app

**Question:** where does "open the app and see several restaurants near me" live?

**Decision:** a new **`marketplace.html`** (storefront) + **parameterized `client.html`** (`?r=<restaurant_id>`) as the store page. The current `index.html` becomes the landing/router.

- **`marketplace.html`**: geolocates the customer (Geolocation API), lists **nearby open stores** (Haversine over stored `lat/lng`, or PostGIS if enabled), with search, filters (category, rating, time, delivery fee) and a per-store card (logo, rating, ETA, fee, open/closed).
- **`client.html`**: now receives `restaurant_id`, loads that store's menu/theme, cart, checkout and the **order-tracking screen** (status + courier map). Foody AI continues, now scoped to the store.
- **Customer account**: sign-up/login (Supabase Auth), saved addresses, history, ratings.

Maximum reuse: `client.html` already has menu, cart, Nominatim and checkout — it only gains the "which store" dimension and live tracking.

---

### D4 — Dispatch engine + **courier module**, restricted to the merchant's fleet (the differentiator)

**Question:** how to assign deliveries **only** to **that store's** couriers, fairly and quickly — and give the merchant, the courier and the customer the tools to **locate** the courier and **organize the queues**?

> Important: dispatch being the merchant's does **not** remove the logistics module — on the contrary, **the courier module (the rider app) is a central piece** of the system. What we don't build is iFood's *shared pool* (third-party couriers, courier payroll, cross-store allocation). The fleet is the store's, but the operation, location and queueing software is the platform's responsibility.

**Components:**

0. **Courier module (rider app, `driver.html`)** — first-class operational surface of the fleet: go online/offline, **receive the assigned ride**, see its **own ride queue** (TSP-ordered batch), navigate (Leaflet/OSRM), advance the state machine and **stream live GPS**. It is what the merchant provisions for each rider via QR (D7).
1. **Driver presence** — `driver.html` sends a heartbeat (online/offline + GPS) to a lightweight `driver_presence` table (and/or ephemeral channel). Only `is_online = true` couriers with `restaurant_id = <store>` are candidates.
2. **Assignment policy (per store)** — `dispatch_policy`:
   - `manual` — cashier/owner assigns (current flow, kept as an always-available fallback);
   - `nearest` — closest online courier by Haversine (already in `ai-engine.js`);
   - `round_robin` — fair queue: lowest active load, tie-break by longest idle time.
   - **Default:** `nearest` with fair-queue tie-break.
3. **Batching** — a courier may carry several orders; the existing **greedy TSP (Haversine + OSRM)** orders the stops (`delivery_sequence`, `optimized_route_geojson` already in schema).
4. **State machine** — reuses the current flow and the 80 m geofence:
   `queued → assigned → accepted → picked_up → delivering → arrived → delivered` (+ geofence auto-start beyond 80 m).
5. **Timeout reassignment** — if the courier doesn't accept within *N* seconds (default 45 s), the order returns to the queue and tries the next candidate; `reassignment_count` audits the event.
6. **Recovery when no own driver is available** (project backup rule) — per-store `no_driver_policy`: `hold` (keep in queue and alert owner) | `takeaway_only` (offer pickup to customer) | `third_party` (future extension: Uber Direct/Lalamove overflow, **out of scope this phase**, but the extension point is designed).
7. **Queue organization (three explicit queues)** — the system manages and exposes: (a) **store dispatch queue** — ready orders waiting for assignment, ordered by `orders.queue_position`; (b) **courier ride queue** — the rider's batch ordered by TSP (`deliveries.delivery_sequence`); (c) **fair courier queue** — who is the next candidate, by lowest load (`active_deliveries`) and longest idle time. The merchant can **reorder/force** assignments manually (overrides the queue).
8. **Dual visibility (merchant AND customer)** — **merchant** (`owner.html`/`cashier.html`): a live map of **the whole fleet** + state of the three queues, to locate each rider and run the operation; **courier** (`driver.html`): its own ride queue and navigation; **customer** (`client.html`): locates **their** courier and the ETA. The streaming details are in D5.

**Where it runs:** a `dispatch` **Edge Function** (or Postgres function + trigger) triggered when the order enters `ready`/`preparing`, **filtering candidates by `restaurant_id`** and writing `deliveries.driver_id`. Every decision is logged in `dispatch_events` (audit and future ML optimization — useful for the team's data-engineering profile).

**Why not a shared pool:** it would rebuild iFood's logistics (courier payouts, cross-store allocation, labor compliance) — exactly what the brief **excludes**. The `restaurant_id` filter on candidates is the line separating a "direct-channel marketplace" from a "logistics operator."

```mermaid
sequenceDiagram
    participant K as Kitchen (kitchen.html)
    participant DB as Supabase (orders/deliveries)
    participant DS as Edge Function: dispatch
    participant DP as driver_presence (store fleet)
    participant D as Courier (driver.html)
    participant C as Customer (client.html)

    K->>DB: order status = "ready" (restaurant_id = R)
    DB-->>DS: trigger / Realtime (new dispatch for store R)
    DS->>DP: candidates WHERE restaurant_id = R AND is_online = true
    DS->>DS: policy (nearest / round_robin) + Haversine
    DS->>DB: deliveries.driver_id = chosen courier (assigned)
    DB-->>D: Realtime: new ride
    alt accepts in < 45s
        D->>DB: accepted -> picked_up -> delivering
        D-->>C: ephemeral channel: live GPS + ETA
        D->>DB: delivered
    else timeout
        DS->>DB: reassignment_count++ ; back to queue
        DS->>DP: try next candidate of store R
    end
```

---

### D5 — Live tracking (customer **and merchant** see the courier)

**Question:** how do **customer and merchant** follow the courier on the map without blowing up cost/DB?

| Option | Cost/DB | Latency | Complexity |
|--------|---------|---------|-----------|
| **A. Ephemeral Realtime broadcast channel per delivery + periodic DB checkpoint** | Low (no write per ping) | Low | Medium |
| B. Persist every ping in `driver_locations` and have the customer subscribe to the table | High (write per ping) | Low | Low |
| C. Dedicated WebSocket/MQTT service | Medium | Very low | High (ops) |

**Decision:** **Option A.** While the delivery is `delivering`, `driver.html` publishes GPS (5–10 s throttle) on an ephemeral channel `track:<delivery_id>`; `client.html` subscribes and plots it on Leaflet with an ETA (OSRM/Haversine). A DB **checkpoint** every ~60 s serves audit/ETA and survives refresh. This controls Realtime usage (P8) and removes the table-bloat problem.

**Two audiences, one source:** the **customer** subscribes only to **their** order's channel. The **merchant** (`owner.html`/`cashier.html`) builds a **live fleet panel** by combining (i) `driver_presence` (position of all online riders of the store) and (ii) the `track:*` channels of active deliveries — seeing the whole fleet and the queues on a single map. So **merchant and customer locate the courier in real time**, each at the right scope (whole fleet vs. own order), with no extra per-ping write cost.

---

### D6 — Payments and the 12% fee money-flow

**Question:** how to charge online (PIX/card) and realize the 12% without becoming a payment institution?

| Option | Money custody | Compliance | Fit to "direct channel" |
|--------|---------------|-----------|-------------------------|
| **A. Merchant-direct (merchant's PSP) + platform bills 12% (boleto/PIX)** | Merchant | Low for platform | **High** (`platform_invoices` exists) |
| B. Marketplace split (platform intermediates and remits) | Platform | High (payment marketplace) | Medium |

**Decision:** **Option A as default.** A `PaymentGateway` interface (dynamic PIX copy-paste/QR + card; Google Pay as a card accelerator per `relatorio_executivo.md`), confirmed by **webhook** (matching the documented diagram). Each merchant plugs in its Brazilian PSP (Mercado Pago / Pagar.me / Stone, etc.); the platform computes and bills 12% monthly in `platform_invoices`. **Option B is documented as an upgrade** for future centralized remittance. This keeps the platform out of money custody (lower risk/PCI) and true to low-cost positioning.

---

### D7 — Identity and auth at scale

**Question:** how to authenticate customers, merchants/staff and couriers across stores?

**Decision:** **Supabase Auth** (email/OTP/phone/social). `auth.uid()` maps to the `users` row (which already has `role` + `restaurant_id`) — **the schema's RLS policies already assume `auth.uid()`**. The hardcoded owner login goes away. The **existing QR device affiliation** is **kept as a second factor / device binding** for operational apps (waiter, kitchen, cashier, driver) — a strong feature that remains valid, now **on top of** real auth.

---

### D8 — Notifications (push)

**Decision:** **Web Push (VAPID)** for the PWA + **FCM** for Android (Capacitor). Events: customer (status changed / on the way / delivered), merchant (new order), courier (new assigned ride). In-app stays on Realtime. Email/WhatsApp remain optional secondary channels.

---

## 5. Data model — deltas over `supabase-migration.sql`

Keeps the entire current schema. Additions/adjustments (idempotent script `js/migrations/0002_marketplace.sql`):

```sql
-- == D2/D3: marketplace discovery and operation ==
ALTER TABLE restaurants
    ADD COLUMN IF NOT EXISTS slug            VARCHAR(80) UNIQUE,
    ADD COLUMN IF NOT EXISTS lat             NUMERIC(10,8),
    ADD COLUMN IF NOT EXISTS lng             NUMERIC(11,8),
    ADD COLUMN IF NOT EXISTS is_active       BOOLEAN DEFAULT true,
    ADD COLUMN IF NOT EXISTS is_open         BOOLEAN DEFAULT false,
    ADD COLUMN IF NOT EXISTS opening_hours   JSONB,
    ADD COLUMN IF NOT EXISTS delivery_radius_km NUMERIC(5,2) DEFAULT 5.0,
    ADD COLUMN IF NOT EXISTS min_order_value NUMERIC(10,2) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS prep_time_avg_min INTEGER DEFAULT 20,
    ADD COLUMN IF NOT EXISTS rating_avg      NUMERIC(3,2) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS rating_count    INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS logo_url        TEXT,
    ADD COLUMN IF NOT EXISTS cover_url       TEXT,
    ADD COLUMN IF NOT EXISTS dispatch_policy VARCHAR(20) DEFAULT 'nearest', -- nearest|round_robin|manual
    ADD COLUMN IF NOT EXISTS no_driver_policy VARCHAR(20) DEFAULT 'hold';   -- hold|takeaway_only|third_party

-- == D4: presence and operation of the OWNED fleet ==
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS is_online        BOOLEAN DEFAULT false,
    ADD COLUMN IF NOT EXISTS vehicle_type     VARCHAR(20) DEFAULT 'moto',
    ADD COLUMN IF NOT EXISTS active_deliveries INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS push_token       TEXT;

CREATE TABLE IF NOT EXISTS driver_presence (
    driver_id      UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    restaurant_id  UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE, -- own-fleet lock
    is_online      BOOLEAN DEFAULT false NOT NULL,
    last_lat       NUMERIC(10,8),
    last_lng       NUMERIC(11,8),
    active_deliveries INTEGER DEFAULT 0,
    last_seen      TIMESTAMPTZ DEFAULT now()
);

-- == D4: delivery lifecycle enrichment ==
ALTER TABLE deliveries
    ADD COLUMN IF NOT EXISTS assigned_at        TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS accepted_at        TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS picked_up_at       TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS reassignment_count INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS assignment_strategy VARCHAR(20),
    ADD COLUMN IF NOT EXISTS eta_minutes        INTEGER;

-- == D4: dispatch audit (analytics / future ML optimization) ==
CREATE TABLE IF NOT EXISTS dispatch_events (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    delivery_id   UUID REFERENCES deliveries(id) ON DELETE CASCADE,
    driver_id     UUID REFERENCES users(id) ON DELETE SET NULL,
    event_type    VARCHAR(30) NOT NULL,   -- assigned|accepted|timeout|reassigned|delivered|no_driver
    strategy      VARCHAR(20),
    distance_km   NUMERIC(7,3),
    payload       JSONB,
    created_at    TIMESTAMPTZ DEFAULT now()
);

-- == D3: marketplace customer ==
ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS customer_id       UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS assigned_driver_id UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS eta_minutes       INTEGER;

CREATE TABLE IF NOT EXISTS customer_addresses (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    label       VARCHAR(40),
    address     JSONB NOT NULL,
    lat         NUMERIC(10,8),
    lng         NUMERIC(11,8),
    is_default  BOOLEAN DEFAULT false
);

CREATE TABLE IF NOT EXISTS ratings (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id       UUID UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
    restaurant_id  UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    driver_id      UUID REFERENCES users(id) ON DELETE SET NULL,
    customer_id    UUID REFERENCES users(id) ON DELETE SET NULL,
    stars_restaurant SMALLINT CHECK (stars_restaurant BETWEEN 1 AND 5),
    stars_delivery   SMALLINT CHECK (stars_delivery BETWEEN 1 AND 5),
    comment        TEXT,
    created_at     TIMESTAMPTZ DEFAULT now()
);

-- == Performance indexes (storefront, dispatch, tracking) ==
CREATE INDEX IF NOT EXISTS idx_restaurants_geo      ON restaurants (lat, lng) WHERE is_active;
CREATE INDEX IF NOT EXISTS idx_orders_rest_status   ON orders (restaurant_id, status);
CREATE INDEX IF NOT EXISTS idx_deliveries_rest      ON deliveries (driver_id, status);
CREATE INDEX IF NOT EXISTS idx_presence_rest_online ON driver_presence (restaurant_id, is_online);

-- == RLS: public storefront (read-only) without breaking write isolation ==
CREATE POLICY public_discovery_restaurants ON restaurants
    FOR SELECT USING (is_active = true);
CREATE POLICY public_discovery_menu ON menu_items
    FOR SELECT USING (is_available = true);

ALTER TABLE driver_presence    ENABLE ROW LEVEL SECURITY;
ALTER TABLE dispatch_events    ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE ratings            ENABLE ROW LEVEL SECURITY;

-- Fleet: each store only sees/edits its own driver presence
CREATE POLICY presence_tenant_isolation ON driver_presence
    FOR ALL USING (restaurant_id = (SELECT restaurant_id FROM users WHERE id = auth.uid()));
```

> Fiscal/accounting note: existing triggers (`process_order_accounting`, `auto_create_delivery`) and tables `nfce_invoices`/`platform_invoices` remain valid — the 12% commission and 6% tax stay computed in the database.

---

## 6. Component view (target architecture)

```mermaid
graph TD
    subgraph Consumer["📱 Consumer"]
        MKT[marketplace.html<br/>geolocated discovery]
        CLI[client.html?r=ID<br/>menu, cart, checkout, tracking]
    end
    subgraph Store["🏪 Store operation (per tenant)"]
        OWN[owner.html<br/>dashboard, policies, fleet]
        CASH[cashier.html<br/>POS, cash, NFC-e]
        KIT[kitchen.html<br/>kanban]
        WAI[waiter.html<br/>tables]
    end
    subgraph Fleet["🛵 Store's OWN fleet"]
        DRV[driver.html<br/>presence, ride, navigation, GPS]
    end
    subgraph Cloud["☁️ Supabase (multi-tenant)"]
        PG[(Postgres + RLS)]
        RT[Realtime: Postgres Changes + ephemeral channels]
        AUTH[Auth: customer/merchant/courier]
        EF[Edge Functions: dispatch, payment, webhook, NFC-e]
        ST[Storage: logos, photos]
    end
    subgraph Ext["🌐 External services"]
        OSRM[OSRM / Nominatim]
        PSP[Merchant PSP: PIX/card]
        PUSH[Web Push / FCM]
        SEFAZ[NFC-e provider / SEFAZ]
    end

    MKT --> PG
    CLI --> PG
    CLI -. subscribes my order .-> RT
    OWN --> PG
    OWN -. subscribes fleet map .-> RT
    CASH --> PG
    KIT -. subscribes .-> RT
    DRV -- GPS heartbeat + ride --> RT
    DRV --> PG
    PG <--> RT
    AUTH --- PG
    EF --> PG
    EF --> PSP
    EF --> SEFAZ
    EF --> PUSH
    DRV --> OSRM
    CLI --> OSRM
    CASH --> SEFAZ

    LocalCache["💾 Offline-first cache<br/>(LocalStorage/IndexedDB + outbox)"]
    CASH -. fallback .-> LocalCache
    KIT -. fallback .-> LocalCache
    DRV -. fallback .-> LocalCache
```

---

## 7. Resilience, backup and recovery (project's non-negotiable rule)

- **Offline-first in the store:** `database.js` becomes a **write-through cache + outbox**. If the internet drops, internal operation (waiter → kitchen → cashier) keeps running on `LocalStorage`/IndexedDB and **resyncs** on reconnect. This literally preserves the `AGENTS.md` clause: *"if the internet drops, internal operation keeps working."*
- **Idempotency:** every write carries a client-generated `id` (UUID) → outbox resend never duplicates (UPSERT by PK).
- **Data backups:** Supabase daily backup (Pro) / scheduled `pg_dump` (free) + point-in-time recovery on Pro; the local cache acts as the **last line of continuity**.
- **Code rollback:** keep the Flow Law — **git tag per release** (`v2.0.0`, `v2.1.0`, …) and Render PR previews, enabling fast revert.
- **Graceful dispatch degradation:** no online courier → `no_driver_policy` (hold/pickup) instead of failing; no cloud → local mode; no OSRM → straight-line Haversine fallback (already exists).

---

## 8. Phased migration plan (reversible, feature-flagged)

| Phase | Delivery | Milestone/version | Reversibility |
|-------|----------|-------------------|---------------|
| **F0 — Foundations** | Remove hardcoded `rest-001`; turn Supabase primary; Supabase Auth; validate multi-tenant RLS; refactor `database.js` to cache+outbox | v2.0.0 | `cloud_primary` flag; without it, reverts to current local mode |
| **F1 — Storefront** | `restaurants` with geo + `marketplace.html` (discovery) + `client.html` per `restaurant_id` + customer accounts | v2.1.0 | Storefront isolated; store apps unchanged |
| **F2 — Own-fleet dispatch + tracking** | `driver_presence`, `manual/nearest/round_robin` assignment, timeout reassignment, live GPS channel to customer | v2.2.0 | `manual` policy reproduces the current flow |
| **F3 — Payments + real fiscal** | `PaymentGateway` (dynamic PIX + card), webhooks, 12% billing in `platform_invoices`, NFC-e via provider | v2.3.0 | Per-store feature flag; falls back to "cash/simulated" |
| **F4 — Trust & intelligence** | `ratings`, push (VAPID/FCM), saved addresses, `dispatch_events` analytics and dispatch optimization | v2.4.0 | Additive, breaks no flows |

Each phase follows the Flow Law: `implementation_plan.md` → `todo/plans` + `todo/tasks` → `walkthrough.md` → `CHANGELOG.md` → READMEs → `docs/*` (bilingual) → git tag.

---

## 9. Consequences

**Easier:**
- Selling to **many stores** (true multi-tenant) and letting the end customer **discover** restaurants — no longer a single-store system.
- **Multi-device / multi-city** operation (cloud primary) instead of one machine.
- **Live** delivery tracking and online charging with a clear 12% flow.
- Evolving dispatch with data (`dispatch_events`) — fertile ground for the data/AI team.

**Harder / new cost:**
- There is now **cloud operation** (Realtime limits, RLS, backups, observability) that didn't exist before.
- **Security** rises in importance: correct RLS, Auth, signed payment webhooks.
- **Cost** stops being strictly zero (free tier covers the start; grows with volume).

**To revisit:**
- GPS throttling and Realtime channel sharding as volume grows (P1/P8).
- Possible PostGIS if geographic search grows.
- Decision D6 (merchant-direct vs. split) if the business wants centralized remittance.
- 3rd-party courier overflow (D4) if a merchant wants a backstop beyond its own fleet.

---

## 10. Risks and mitigations

| Risk | Sev. | Mitigation |
|------|------|-----------|
| Cross-tenant leak via misconfigured RLS | High | Automated per-tenant isolation tests; deny-by-default; review of new policies |
| Realtime limit overrun (GPS) | Medium | Ephemeral channels + 5–10 s throttle + GPS only while `delivering` (D5) |
| Store with no online courier stalls the order | Medium | `no_driver_policy` (hold/pickup) + owner alert (D4) |
| Forged payment webhook | High | PSP HMAC/signature verified in Edge Function; confirm only via webhook |
| Offline-mode regression (breaks the AGENTS.md law) | High | Write-through cache + outbox + test suite for waiter→kitchen→cashier with no network |
| Supabase lock-in | Low | Access logic isolated in the adapter (`supabase-service.js`); model is plain Postgres |

---

## 11. Action items

1. [ ] **F0**: create `js/migrations/0002_marketplace.sql` (section 5) and apply on Supabase; parameterize `restaurant_id` (remove hardcoded `rest-001` from `database.js` and the Realtime filter).
2. [ ] **F0**: refactor `js/database.js` into a write-through cache + idempotent outbox; `cloud_primary` flag.
3. [ ] **F0**: integrate Supabase Auth and map `auth.uid()` → `users` (remove hardcoded owner login).
4. [ ] **F1**: build `marketplace.html` (geolocated discovery) and parameterize `client.html` by `restaurant_id`.
5. [ ] **F2**: implement the `dispatch` Edge Function (candidates `WHERE restaurant_id = R AND is_online`), policies, timeout reassignment and the **three queues** (dispatch/rides/fair-queue); `driver_presence`.
6. [ ] **F2**: evolve the **courier module** (`driver.html`): online/offline, assigned ride, **ride queue** (TSP) and GPS streaming.
7. [ ] **F2**: ephemeral `track:<delivery_id>` channel (GPS) + plot in `client.html` (my order) **and a live fleet panel in `owner.html`/`cashier.html`** (whole fleet + queues) with ETA.
8. [ ] **F3**: `PaymentGateway` interface (dynamic PIX + card) + webhook + 12% billing (`platform_invoices`); NFC-e via provider.
9. [ ] **F4**: `ratings`, push (VAPID/FCM), saved addresses, `dispatch_events` dashboard.
10. [ ] **Cross-cutting**: per-tenant RLS isolation tests + offline-mode test; git tags per phase.

---

## 🔗 Related links (Obsidian)
- [[docs/integrador/arquitetura_e_sincronizacao|Current architecture & sync (v1.x)]]
- [[docs/motorista/rastreamento_gps_e_rotas|Courier GPS, geofencing & TSP]]
- [[docs/relatorio_executivo|Executive report & payment strategy]]
- [[todo/plans/marketplace-frota-propria|Marketplace execution plan]]
- [[todo/tasks/tarefa5_marketplace|Marketplace technical checklist]]
- Portuguese version: [[docs/integrador/adr-0001-marketplace-frota-propria-pt|ADR-0001 (PT)]]
