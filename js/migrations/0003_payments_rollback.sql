-- ==========================================================================
-- FoodFlow — ROLLBACK da Migração 0003 (Pagamentos Iugu)
-- Reverte 0003_payments.sql. IDEMPOTENTE (IF EXISTS em tudo).
-- ⚠️ DESTRUTIVO: remove colunas/tabelas de pagamento (e os dados nelas).
--    Faça backup/PITR antes (regra de recuperação do projeto).
-- Aplicar com: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f js/migrations/0003_payments_rollback.sql
-- ==========================================================================

BEGIN;

-- 7. Política RLS
DROP POLICY IF EXISTS payaccts_tenant_isolation ON payment_accounts;

-- 6. Índices
DROP INDEX IF EXISTS idx_orders_split;
DROP INDEX IF EXISTS idx_payment_events_type;
DROP INDEX IF EXISTS idx_payaccts_restaurant;

-- 5. platform_invoices (colunas de conciliação)
ALTER TABLE platform_invoices
    DROP COLUMN IF EXISTS settlement_kind,
    DROP COLUMN IF EXISTS provider_ref;

-- 4 e 2. Tabelas novas
DROP TABLE IF EXISTS payment_events;
DROP TABLE IF EXISTS payment_accounts;

-- 3. Pedidos
ALTER TABLE orders
    DROP COLUMN IF EXISTS payment_provider,
    DROP COLUMN IF EXISTS provider_charge_id,
    DROP COLUMN IF EXISTS gateway_fee,
    DROP COLUMN IF EXISTS platform_share,
    DROP COLUMN IF EXISTS merchant_net,
    DROP COLUMN IF EXISTS split_status;

-- 1. Restaurantes
ALTER TABLE restaurants
    DROP COLUMN IF EXISTS payment_provider,
    DROP COLUMN IF EXISTS iugu_subaccount_id,
    DROP COLUMN IF EXISTS gateway_fee_disclosed,
    DROP COLUMN IF EXISTS kyc_status;

COMMIT;
