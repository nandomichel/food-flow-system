-- ==========================================================================
-- FoodFlow — ROLLBACK da Migração 0002 (Marketplace)
-- Reverte 0002_marketplace.sql. IDEMPOTENTE (IF EXISTS em tudo).
-- ⚠️ DESTRUTIVO: remove colunas/tabelas criadas pela 0002 (e os dados nelas).
--    Faça backup/PITR antes (regra de recuperação do projeto).
-- Aplicar com: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f js/migrations/0002_marketplace_rollback.sql
-- ==========================================================================

BEGIN;

-- 10. Políticas RLS
DROP POLICY IF EXISTS public_discovery_restaurants ON restaurants;
DROP POLICY IF EXISTS restaurant_self_write       ON restaurants;
DROP POLICY IF EXISTS public_discovery_menu       ON menu_items;
DROP POLICY IF EXISTS presence_tenant_isolation   ON driver_presence;
DROP POLICY IF EXISTS dispatch_tenant_isolation   ON dispatch_events;
DROP POLICY IF EXISTS address_owner_isolation     ON customer_addresses;
DROP POLICY IF EXISTS ratings_public_read         ON ratings;
DROP POLICY IF EXISTS ratings_customer_insert     ON ratings;

-- Reverte o RLS de restaurants (menu_items mantém o RLS original da base)
ALTER TABLE restaurants DISABLE ROW LEVEL SECURITY;

-- 9. Índices
DROP INDEX IF EXISTS idx_restaurants_geo;
DROP INDEX IF EXISTS idx_orders_rest_status;
DROP INDEX IF EXISTS idx_deliveries_rest;
DROP INDEX IF EXISTS idx_presence_rest_online;

-- 5-8. Tabelas novas
DROP TABLE IF EXISTS ratings;
DROP TABLE IF EXISTS customer_addresses;
DROP TABLE IF EXISTS dispatch_events;
DROP TABLE IF EXISTS driver_presence;

-- 4. Pedidos
ALTER TABLE orders
    DROP COLUMN IF EXISTS customer_id,
    DROP COLUMN IF EXISTS assigned_driver_id,
    DROP COLUMN IF EXISTS eta_minutes;

-- 3. Entregas
ALTER TABLE deliveries
    DROP COLUMN IF EXISTS assigned_at,
    DROP COLUMN IF EXISTS accepted_at,
    DROP COLUMN IF EXISTS picked_up_at,
    DROP COLUMN IF EXISTS reassignment_count,
    DROP COLUMN IF EXISTS assignment_strategy,
    DROP COLUMN IF EXISTS eta_minutes;

-- 2. Usuários
ALTER TABLE users
    DROP COLUMN IF EXISTS is_online,
    DROP COLUMN IF EXISTS vehicle_type,
    DROP COLUMN IF EXISTS active_deliveries,
    DROP COLUMN IF EXISTS push_token;

-- 1. Restaurantes
ALTER TABLE restaurants
    DROP COLUMN IF EXISTS slug,
    DROP COLUMN IF EXISTS lat,
    DROP COLUMN IF EXISTS lng,
    DROP COLUMN IF EXISTS is_active,
    DROP COLUMN IF EXISTS is_open,
    DROP COLUMN IF EXISTS opening_hours,
    DROP COLUMN IF EXISTS delivery_radius_km,
    DROP COLUMN IF EXISTS min_order_value,
    DROP COLUMN IF EXISTS prep_time_avg_min,
    DROP COLUMN IF EXISTS rating_avg,
    DROP COLUMN IF EXISTS rating_count,
    DROP COLUMN IF EXISTS logo_url,
    DROP COLUMN IF EXISTS cover_url,
    DROP COLUMN IF EXISTS dispatch_policy,
    DROP COLUMN IF EXISTS no_driver_policy;

COMMIT;
