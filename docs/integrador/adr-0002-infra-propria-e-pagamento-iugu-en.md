# ADR-0002: Self-hosted infrastructure + payments via Iugu (split + BaaS) with revenue-share income

**Status:** Proposed
**Date:** 2026-06-22
**Deciders:** Rogério (Owner / Architecture), FoodFlow engineering
**Relation:** **amends** assumptions **P2** and **P4** and decisions **D1** (partial) and **D6** of [[docs/integrador/adr-0001-marketplace-frota-propria|ADR-0001]]
**Target version:** 2.0.0 (Phase 0)

---

## 0. TL;DR

Two adjustments to ADR-0001, now that the operation is defined:

1. **Infrastructure is our own.** FoodFlow has its own cloud, datacenter and ASN. The backbone is no longer "managed Supabase" — it runs **on our own infrastructure**. Lowest-friction path: **self-hosted Supabase OSS stack** (Postgres + GoTrue + PostgREST + Realtime + Storage) in our DC — reuses `supabase-service.js` and removes managed lock-in. Per-component evolution to à-la-carte (Centrifugo/NATS, Keycloak, MinIO) as scale demands.
2. **Payments via Iugu (exclusive operator), income as revenue-share.** The merchant contracts Iugu; the order amount lands directly in the merchant's **subaccount**; FoodFlow's share is **credited by Iugu** (revenue-share over the gateway operation) and arrives net in our Iugu account. **There is no separate FoodFlow charge to the merchant.** The gateway operation is **onerous and disclosed in the contract** (a new modality, no omission). Customer and merchant cards are **vaulted/tokenized at Iugu** (one-tap, PCI out of the app). Iugu itself acts as the **bank (BaaS)** to operate the balance.

In code, Iugu sits behind the `PaymentGateway` interface (commercial exclusivity in the contract, technical plan B — the project's backup rule). The accounting/tax treatment of the share is the **company accounting's** definition and is recorded here as such; this ADR does not opine on tax classification.

---

## 1. Context

ADR-0001 set, as provisional defaults, **managed Supabase** (assumption P2) and **merchant-direct payment with a 12% charge billed to the merchant** (assumption P4 / decision D6). The operation brought two facts that change this:

- **Real own infrastructure:** datacenter, own cloud and an **ASN** (autonomous system — multi-homing/BGP), which makes managed unnecessary and runs against the cost/control DNA.
- **Defined billing model:** partnership with **Iugu** (a BACEN-regulated payment institution, already used by the operation for ~10 years), leveraging **payment split**, **tokenization** and **BaaS**. FoodFlow **does not charge the merchant** separately — it is paid via **revenue-share** that arrives **credited** in the Iugu account, inside an already-taxed flow (no double taxation).

This ADR consolidates these two decisions and their technical impacts.

---

## 2. Decision DA — Where the backbone runs (own infrastructure)

**Question:** what to run the system of record + realtime on, now in-house?

| Option | Complexity | Cost | Scale | Ops | Friction with current code |
|--------|-----------|------|-------|-----|----------------------------|
| **A. Self-hosted Supabase OSS in our DC** | Medium | Low (own hardware) | Good | Medium | **Minimal** (keeps `supabase-service.js`) |
| B. À-la-carte (Postgres HA + Centrifugo/NATS + Keycloak + MinIO + dispatch service) | High | Low-med | Excellent | High | Medium (replaces adapter per piece) |
| C. Managed Supabase (ADR-0001 default) | Low | Recurring | Good | Low | Minimal |

**Decision:** **Option A for Phase 0**, with **per-component evolution toward B** as scale requires. Option C is dropped: with our own DC + ASN, paying for managed and keeping data off-site makes no sense.

- **Postgres + GoTrue (Auth) + PostgREST (API) + Realtime + Storage** run in containers/K8s in our DC. The `supabase-service.js` client simply points at our domain.
- When GPS/realtime volume demands, swap the Realtime layer for **Centrifugo** or **NATS** (presence + pub/sub), Storage for **MinIO** (S3), and Auth for **Keycloak/Zitadel** — without touching the relational model.

```mermaid
graph TD
    subgraph DC["🏢 Own datacenter (ASN / multi-homing)"]
        subgraph Stack["Self-hosted Supabase OSS (P0)"]
            PG[(Postgres + RLS)]
            GT[GoTrue Auth]
            REST[PostgREST API]
            RT[Realtime]
            ST[Storage]
        end
        DISP[Own-fleet dispatch service]
        MINIO[(MinIO / backups)]
    end
    APPS[FoodFlow apps<br/>marketplace · client · store · driver] --> REST
    APPS -. subscribe .-> RT
    GT --- PG
    REST --- PG
    RT <--> PG
    DISP --> PG
    PG -- WAL / PITR --> MINIO
    PG -- streaming --> REPLICA[(Postgres replica)]
```

---

## 3. Decision DB — High availability and backup (non-negotiable rule)

The project rule is "never work without backup / always have a way to recover." With own infrastructure:

- **Postgres primary + replica** (streaming replication) and automated **failover** (Patroni or repmgr).
- **PITR** (point-in-time recovery) with **pgBackRest** or **WAL-G**, target **MinIO** + **offsite copy** (outside the DC).
- **Multi-homing via ASN/BGP** for network-link resilience.
- **Offline-first local mode** (write-through cache + outbox from ADR-0001) remains the **last line** of in-store continuity.
- **Code rollback:** git tag per release (Flow Law) + staging environment.

---

## 4. Decision DC — Payment operator and money flow

**Decision:** **Iugu as the exclusive operator** (contract), abstracted by `PaymentGateway` in code. Three Iugu product features are used:

1. **Marketplace plan (Master Account + Subaccounts)** — FoodFlow is the Master Account; each merchant is a **subaccount** (onboarding/KYC guided by the app's registration addon).
2. **Payment split** — on each paid order, the order amount is credited to the **merchant's subaccount** (net of the gateway fee); FoodFlow's **share** is **credited by Iugu** as revenue-share over the operation.
3. **Tokenization (iugu.js) + card vault** — the card number only travels in the front-end and becomes a **token**; customers and merchants store cards at Iugu (one-tap checkout), keeping **PCI out** of our app/database.
4. **BaaS (Iugu digital account)** — branch/number per CNPJ, Pix/TED (in and out), bill payment, receivables anticipation and reconciliation. FoodFlow **operates the balance directly at Iugu**, with no need to move it to another bank.

```mermaid
sequenceDiagram
    participant C as Customer
    participant APP as App (client.html)
    participant IG as Iugu (gateway + BaaS)
    participant LJ as Merchant subaccount
    participant FF as FoodFlow Master Account

    C->>APP: pays the order (tokenized card / Pix)
    APP->>IG: charge (token, amount, split)
    IG->>IG: process; apply gateway fee (onerous, in contract)
    IG->>LJ: credit the order amount (net)
    IG->>FF: credit FoodFlow's share (revenue-share)
    IG-->>APP: signed confirmation webhook
    Note over FF,IG: balance operated via BaaS (Pix/TED/anticipation)
```

> The operation's money **does not pass through FoodFlow** — it goes straight to the merchant subaccount. FoodFlow receives **only** its share, **credited** by Iugu. This keeps FoodFlow out of money custody, out of payment-institution scope and out of card PCI.

---

## 5. Decision DD — Revenue model and contractual transparency

- **No separate FoodFlow charge to the merchant.** The merchant does not receive a 12% platform invoice (this **amends D6 of ADR-0001**).
- **The merchant contract** states that **the gateway operation is onerous** and that this is a **new adhesion modality** — information in the instrument, **no omission** (removes the misleading-by-omission risk).
- **FoodFlow income = revenue-share credited** by Iugu over the gateway operation. Because it arrives **already credited and taxed in the flow** (no double taxation), the treatment is an **accounting entry**, not direct billing against Iugu.
- **Fiscal/accounting validation owner:** the **company's accounting/legal**. This ADR **records** the model defined by the operation and does **not** perform tax classification.
- The historical 12% stops being a "merchant invoice" and becomes the **share reference** for **reconciliation** (see repurposed `platform_invoices` in section 6).

---

## 6. Data model — payment deltas (`js/migrations/0003_payments.sql`)

On top of the ADR-0001 schema. Idempotent.

```sql
-- Per-store payment provider (Iugu subaccount) + contractual transparency
ALTER TABLE restaurants
    ADD COLUMN IF NOT EXISTS payment_provider     VARCHAR(20) DEFAULT 'iugu',
    ADD COLUMN IF NOT EXISTS iugu_subaccount_id   VARCHAR(64),
    ADD COLUMN IF NOT EXISTS gateway_fee_disclosed BOOLEAN DEFAULT false, -- onerous-gateway clause accepted
    ADD COLUMN IF NOT EXISTS kyc_status           VARCHAR(20) DEFAULT 'pending'; -- pending|approved|rejected

-- Payment accounts (subaccounts/receivers)
CREATE TABLE IF NOT EXISTS payment_accounts (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id  UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    provider       VARCHAR(20) NOT NULL DEFAULT 'iugu',
    subaccount_id  VARCHAR(64) NOT NULL,
    status         VARCHAR(20) DEFAULT 'pending',
    kyc_status     VARCHAR(20) DEFAULT 'pending',
    created_at     TIMESTAMPTZ DEFAULT now(),
    UNIQUE (provider, subaccount_id)
);

-- Per-order settlement data (split + credited share)
ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS payment_provider     VARCHAR(20) DEFAULT 'iugu',
    ADD COLUMN IF NOT EXISTS provider_charge_id   VARCHAR(64),   -- Iugu charge/invoice id
    ADD COLUMN IF NOT EXISTS gateway_fee          NUMERIC(10,2), -- onerous gateway fee
    ADD COLUMN IF NOT EXISTS platform_share       NUMERIC(10,2), -- FoodFlow share (credited)
    ADD COLUMN IF NOT EXISTS merchant_net         NUMERIC(10,2), -- net credited to merchant
    ADD COLUMN IF NOT EXISTS split_status         VARCHAR(20) DEFAULT 'pending'; -- pending|settled|failed

-- Gateway event log (signed webhooks)
CREATE TABLE IF NOT EXISTS payment_events (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider       VARCHAR(20) NOT NULL DEFAULT 'iugu',
    event_type     VARCHAR(40) NOT NULL,    -- invoice.paid|invoice.refunded|payout|chargeback...
    order_id       UUID REFERENCES orders(id) ON DELETE SET NULL,
    signature_valid BOOLEAN DEFAULT false,  -- HMAC verified
    payload        JSONB,
    created_at     TIMESTAMPTZ DEFAULT now()
);

-- platform_invoices becomes a RECONCILIATION LEDGER of the credited share (not a merchant charge)
ALTER TABLE platform_invoices
    ADD COLUMN IF NOT EXISTS settlement_kind VARCHAR(20) DEFAULT 'revenue_share', -- revenue_share (credited), never 'merchant_charge'
    ADD COLUMN IF NOT EXISTS provider_ref    VARCHAR(64);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_orders_split        ON orders (split_status);
CREATE INDEX IF NOT EXISTS idx_payment_events_type ON payment_events (provider, event_type);
CREATE INDEX IF NOT EXISTS idx_payaccts_restaurant ON payment_accounts (restaurant_id);

-- RLS: per-tenant isolation on the new operational tables
ALTER TABLE payment_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY payaccts_tenant_isolation ON payment_accounts
    FOR ALL USING (restaurant_id = (SELECT restaurant_id FROM users WHERE id = auth.uid()));
```

> `payment_events` has no tenant RLS because it is fed by the backend (webhook) with `service_role`; access is server-only, not client-facing.

---

## 7. Code layer — `PaymentGateway` (plan B by backup rule)

```
interface PaymentGateway {
  createSubaccount(restaurant)         // merchant onboarding/KYC
  tokenizeCard(cardData) -> token      // iugu.js (PCI out of the app)
  charge({token|pix, amount, split})   // charge with split
  refund(chargeId)
  verifyWebhook(payload, signature)    // HMAC
  getBalance(account) / payout(...)    // BaaS
}
class IuguProvider implements PaymentGateway { /* exclusive in production */ }
```

Commercial exclusivity with Iugu in the contract; a technical **seam** in code so we are not hostage to an outage or renegotiation (the "always have a way to recover" rule).

---

## 8. Consequences

**Easier:**
- Running in-house, no managed lock-in and no data off the DC.
- Payments and **card vault** handled by Iugu (one-tap), no custody, no PCI in the app, no becoming a payment institution.
- Strong commercial pitch: **merchant with no separate platform charge**.
- Share **credited directly**, operable via BaaS (Pix/TED/anticipation) without leaving Iugu.

**Harder / new:**
- **Own-infra ops** (HA, PITR, observability, BGP) become our responsibility.
- **Iugu dependency** (mitigated by the seam + contingency).
- **Onboarding/KYC** of subaccounts becomes a step in merchant registration.

**To revisit:**
- Swap the Realtime layer for Centrifugo/NATS as GPS volume grows.
- A possible second PSP if active contingency is needed.

---

## 9. Risks and mitigations

| Risk | Sev. | Mitigation |
|------|------|-----------|
| Iugu outage at peak hours | High | `PaymentGateway` seam + contingency plan; charge queue/retry |
| Forged payment webhook | High | Signature/HMAC verification; confirm settlement only via valid webhook |
| KYC blocks the merchant at signup | Medium | Guided flow in the addon; `kyc_status` visible to the owner |
| Node/link failure in the own DC | Medium | Replica + PITR + failover; multi-homing via ASN |
| Share vs. Iugu statement reconciliation | Medium | `platform_invoices` as reconciliation ledger + `payment_events` |

---

## 10. Action items

1. [ ] **P0**: stand up the **Supabase OSS** stack in the DC (Postgres/GoTrue/PostgREST/Realtime/Storage); point `supabase-service.js` at our own domain.
2. [ ] **P0**: Postgres **primary+replica**, **PITR** (pgBackRest/WAL-G → MinIO + offsite); `cloud_primary` flag.
3. [ ] **Payments**: create the **Iugu Master Account**; merchant **subaccount registration** (KYC) addon in the app/APK.
4. [ ] **Payments**: `js/migrations/0003_payments.sql` (section 6) applied and reversible.
5. [ ] **Payments**: `PaymentGateway` interface + `IuguProvider` (tokenization, charge+split, webhook HMAC, BaaS).
6. [ ] **Contract**: an **onerous-gateway / new-modality** clause in the merchant instrument (legal) → sets `gateway_fee_disclosed`.
7. [ ] **Reconciliation**: `platform_invoices` as the credited-share ledger + a `payment_events` panel.
8. [ ] **Fiscal/accounting**: book the share per the **company accounting's** definition (out of this ADR's technical scope).

---

## 🔗 Related links (Obsidian)
- [[docs/integrador/adr-0001-marketplace-frota-propria|ADR-0001 — Marketplace with Own Fleet]] (assumptions P2/P4 and D1/D6 amended by this ADR)
- [[docs/integrador/arquitetura_e_sincronizacao|Current architecture & sync]]
- [[implementation_plan|implementation_plan.md]]
- [[todo/tasks/tarefa5_marketplace|Marketplace technical checklist]]
- Portuguese version: [[docs/integrador/adr-0002-infra-propria-e-pagamento-iugu-pt|ADR-0002 (PT)]]
