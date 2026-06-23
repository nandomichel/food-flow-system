-- ==========================================================================
-- FoodFlow — Migração 0002: Marketplace multi-loja com frota própria
-- Base: ADR-0001 (docs/integrador/adr-0001-marketplace-frota-propria-pt.md §5)
-- Características: IDEMPOTENTE (reexecutável) e REVERSÍVEL (ver 0002_marketplace_rollback.sql)
-- Aplicar com:  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f js/migrations/0002_marketplace.sql
-- Pré-requisito: js/supabase-migration.sql já aplicado.
-- ==========================================================================

BEGIN;

-- --------------------------------------------------------------------------
-- 1. RESTAURANTES: geolocalização, vitrine e políticas de operação
-- --------------------------------------------------------------------------
ALTER TABLE restaurants
    ADD COLUMN IF NOT EXISTS slug              VARCHAR(80) UNIQUE,
    ADD COLUMN IF NOT EXISTS lat               NUMERIC(10,8),
    ADD COLUMN IF NOT EXISTS lng               NUMERIC(11,8),
    ADD COLUMN IF NOT EXISTS is_active         BOOLEAN DEFAULT true,
    ADD COLUMN IF NOT EXISTS is_open           BOOLEAN DEFAULT false,
    ADD COLUMN IF NOT EXISTS opening_hours     JSONB,
    ADD COLUMN IF NOT EXISTS delivery_radius_km NUMERIC(5,2) DEFAULT 5.0,
    ADD COLUMN IF NOT EXISTS min_order_value   NUMERIC(10,2) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS prep_time_avg_min INTEGER DEFAULT 20,
    ADD COLUMN IF NOT EXISTS rating_avg        NUMERIC(3,2) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS rating_count      INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS logo_url          TEXT,
    ADD COLUMN IF NOT EXISTS cover_url         TEXT,
    ADD COLUMN IF NOT EXISTS dispatch_policy   VARCHAR(20) DEFAULT 'nearest',  -- nearest|round_robin|manual
    ADD COLUMN IF NOT EXISTS no_driver_policy  VARCHAR(20) DEFAULT 'hold';     -- hold|takeaway_only|third_party

-- --------------------------------------------------------------------------
-- 2. USUÁRIOS: presença e operação da frota PRÓPRIA
-- --------------------------------------------------------------------------
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS is_online         BOOLEAN DEFAULT false,
    ADD COLUMN IF NOT EXISTS vehicle_type      VARCHAR(20) DEFAULT 'moto',
    ADD COLUMN IF NOT EXISTS active_deliveries INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS push_token        TEXT;

-- --------------------------------------------------------------------------
-- 3. ENTREGAS: enriquecimento do ciclo de despacho
-- --------------------------------------------------------------------------
ALTER TABLE deliveries
    ADD COLUMN IF NOT EXISTS assigned_at         TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS accepted_at         TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS picked_up_at        TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS reassignment_count  INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS assignment_strategy VARCHAR(20),
    ADD COLUMN IF NOT EXISTS eta_minutes         INTEGER;

-- --------------------------------------------------------------------------
-- 4. PEDIDOS: cliente do marketplace e ETA
-- --------------------------------------------------------------------------
ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS customer_id        UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS assigned_driver_id UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS eta_minutes        INTEGER;

-- --------------------------------------------------------------------------
-- 5. PRESENÇA DE ENTREGADORES (frota própria, trava por restaurant_id)
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS driver_presence (
    driver_id         UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    restaurant_id     UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    is_online         BOOLEAN DEFAULT false NOT NULL,
    last_lat          NUMERIC(10,8),
    last_lng          NUMERIC(11,8),
    active_deliveries INTEGER DEFAULT 0,
    last_seen         TIMESTAMPTZ DEFAULT now()
);

-- --------------------------------------------------------------------------
-- 6. AUDITORIA DE DESPACHO (analytics / futura otimização por ML)
-- --------------------------------------------------------------------------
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

-- --------------------------------------------------------------------------
-- 7. ENDEREÇOS SALVOS DO CLIENTE
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS customer_addresses (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    label       VARCHAR(40),
    address     JSONB NOT NULL,
    lat         NUMERIC(10,8),
    lng         NUMERIC(11,8),
    is_default  BOOLEAN DEFAULT false
);

-- --------------------------------------------------------------------------
-- 8. AVALIAÇÕES (loja + entrega)
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ratings (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id         UUID UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
    restaurant_id    UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    driver_id        UUID REFERENCES users(id) ON DELETE SET NULL,
    customer_id      UUID REFERENCES users(id) ON DELETE SET NULL,
    stars_restaurant SMALLINT CHECK (stars_restaurant BETWEEN 1 AND 5),
    stars_delivery   SMALLINT CHECK (stars_delivery BETWEEN 1 AND 5),
    comment          TEXT,
    created_at       TIMESTAMPTZ DEFAULT now()
);

-- --------------------------------------------------------------------------
-- 9. ÍNDICES DE PERFORMANCE (vitrine, despacho, rastreio)
-- --------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_restaurants_geo      ON restaurants (lat, lng) WHERE is_active;
CREATE INDEX IF NOT EXISTS idx_orders_rest_status   ON orders (restaurant_id, status);
CREATE INDEX IF NOT EXISTS idx_deliveries_rest      ON deliveries (driver_id, status);
CREATE INDEX IF NOT EXISTS idx_presence_rest_online ON driver_presence (restaurant_id, is_online);

-- --------------------------------------------------------------------------
-- 10. RLS: vitrine pública (somente leitura) sem quebrar o isolamento de escrita
--     Políticas recriadas via DROP/CREATE para manter idempotência.
-- --------------------------------------------------------------------------
ALTER TABLE restaurants        ENABLE ROW LEVEL SECURITY;
ALTER TABLE driver_presence    ENABLE ROW LEVEL SECURITY;
ALTER TABLE dispatch_events    ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE ratings            ENABLE ROW LEVEL SECURITY;

-- Descoberta pública: qualquer um lê lojas ativas e itens disponíveis
DROP POLICY IF EXISTS public_discovery_restaurants ON restaurants;
CREATE POLICY public_discovery_restaurants ON restaurants
    FOR SELECT USING (is_active = true);

DROP POLICY IF EXISTS restaurant_self_write ON restaurants;
CREATE POLICY restaurant_self_write ON restaurants
    FOR ALL USING (id = (SELECT restaurant_id FROM users WHERE id = auth.uid()));

DROP POLICY IF EXISTS public_discovery_menu ON menu_items;
CREATE POLICY public_discovery_menu ON menu_items
    FOR SELECT USING (is_available = true);

-- Frota: cada loja só enxerga/mexe na própria presença de entregadores
DROP POLICY IF EXISTS presence_tenant_isolation ON driver_presence;
CREATE POLICY presence_tenant_isolation ON driver_presence
    FOR ALL USING (restaurant_id = (SELECT restaurant_id FROM users WHERE id = auth.uid()));

DROP POLICY IF EXISTS dispatch_tenant_isolation ON dispatch_events;
CREATE POLICY dispatch_tenant_isolation ON dispatch_events
    FOR ALL USING (restaurant_id = (SELECT restaurant_id FROM users WHERE id = auth.uid()));

-- Endereços: o cliente só acessa os próprios
DROP POLICY IF EXISTS address_owner_isolation ON customer_addresses;
CREATE POLICY address_owner_isolation ON customer_addresses
    FOR ALL USING (customer_id = auth.uid());

-- Avaliações: leitura pública (exibir nota); inserção apenas pelo autor do pedido
DROP POLICY IF EXISTS ratings_public_read ON ratings;
CREATE POLICY ratings_public_read ON ratings
    FOR SELECT USING (true);

DROP POLICY IF EXISTS ratings_customer_insert ON ratings;
CREATE POLICY ratings_customer_insert ON ratings
    FOR INSERT WITH CHECK (customer_id = auth.uid());

COMMIT;

-- Fim da 0002. Para reverter: js/migrations/0002_marketplace_rollback.sql
