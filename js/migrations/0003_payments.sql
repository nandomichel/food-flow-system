-- ==========================================================================
-- FoodFlow — Migração 0003: Pagamento via Iugu (split + BaaS) e receita por share
-- Base: ADR-0002 (docs/integrador/adr-0002-infra-propria-e-pagamento-iugu-pt.md §6)
-- Características: IDEMPOTENTE e REVERSÍVEL (ver 0003_payments_rollback.sql)
-- Aplicar com: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f js/migrations/0003_payments.sql
-- Pré-requisito: 0002_marketplace.sql já aplicado.
-- ==========================================================================

BEGIN;

-- --------------------------------------------------------------------------
-- 1. RESTAURANTES: provedor de pagamento (subconta Iugu) + transparência contratual
-- --------------------------------------------------------------------------
ALTER TABLE restaurants
    ADD COLUMN IF NOT EXISTS payment_provider      VARCHAR(20) DEFAULT 'iugu',
    ADD COLUMN IF NOT EXISTS iugu_subaccount_id    VARCHAR(64),
    ADD COLUMN IF NOT EXISTS gateway_fee_disclosed BOOLEAN DEFAULT false,  -- cláusula de gateway oneroso aceita
    ADD COLUMN IF NOT EXISTS kyc_status            VARCHAR(20) DEFAULT 'pending'; -- pending|approved|rejected

-- --------------------------------------------------------------------------
-- 2. CONTAS DE PAGAMENTO (subcontas/recebedores)
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payment_accounts (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    provider      VARCHAR(20) NOT NULL DEFAULT 'iugu',
    subaccount_id VARCHAR(64) NOT NULL,
    status        VARCHAR(20) DEFAULT 'pending',
    kyc_status    VARCHAR(20) DEFAULT 'pending',
    created_at    TIMESTAMPTZ DEFAULT now(),
    UNIQUE (provider, subaccount_id)
);

-- --------------------------------------------------------------------------
-- 3. PEDIDOS: dados de liquidação (split + share creditado)
-- --------------------------------------------------------------------------
ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS payment_provider   VARCHAR(20) DEFAULT 'iugu',
    ADD COLUMN IF NOT EXISTS provider_charge_id VARCHAR(64),    -- id da cobrança/fatura na Iugu
    ADD COLUMN IF NOT EXISTS gateway_fee        NUMERIC(10,2),  -- taxa onerosa do gateway
    ADD COLUMN IF NOT EXISTS platform_share     NUMERIC(10,2),  -- participação da FoodFlow (creditada)
    ADD COLUMN IF NOT EXISTS merchant_net       NUMERIC(10,2),  -- líquido creditado ao lojista
    ADD COLUMN IF NOT EXISTS split_status       VARCHAR(20) DEFAULT 'pending'; -- pending|settled|failed

-- --------------------------------------------------------------------------
-- 4. LOG DE EVENTOS DO GATEWAY (webhooks assinados) — alimentado pelo backend (service_role)
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payment_events (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider        VARCHAR(20) NOT NULL DEFAULT 'iugu',
    event_type      VARCHAR(40) NOT NULL,    -- invoice.paid|invoice.refunded|payout|chargeback...
    order_id        UUID REFERENCES orders(id) ON DELETE SET NULL,
    signature_valid BOOLEAN DEFAULT false,   -- HMAC verificado
    payload         JSONB,
    created_at      TIMESTAMPTZ DEFAULT now()
);

-- --------------------------------------------------------------------------
-- 5. platform_invoices vira LIVRO DE CONCILIAÇÃO do share creditado (não cobra o lojista)
-- --------------------------------------------------------------------------
ALTER TABLE platform_invoices
    ADD COLUMN IF NOT EXISTS settlement_kind VARCHAR(20) DEFAULT 'revenue_share', -- revenue_share (creditado), nunca 'merchant_charge'
    ADD COLUMN IF NOT EXISTS provider_ref    VARCHAR(64);

-- --------------------------------------------------------------------------
-- 6. ÍNDICES
-- --------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_orders_split        ON orders (split_status);
CREATE INDEX IF NOT EXISTS idx_payment_events_type ON payment_events (provider, event_type);
CREATE INDEX IF NOT EXISTS idx_payaccts_restaurant ON payment_accounts (restaurant_id);

-- --------------------------------------------------------------------------
-- 7. RLS: isolamento por tenant na conta de pagamento da loja
--    (payment_events fica sem RLS de tenant: acesso só do backend via service_role)
-- --------------------------------------------------------------------------
ALTER TABLE payment_accounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS payaccts_tenant_isolation ON payment_accounts;
CREATE POLICY payaccts_tenant_isolation ON payment_accounts
    FOR ALL USING (restaurant_id = (SELECT restaurant_id FROM users WHERE id = auth.uid()));

COMMIT;

-- Fim da 0003. Para reverter: js/migrations/0003_payments_rollback.sql
