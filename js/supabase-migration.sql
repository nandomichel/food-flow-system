-- ==========================================================================
-- FoodFlow - Script de Migração SQL Completo para Supabase (PostgreSQL)
-- Inclui tabelas contábeis, suporte a NFC-e fiscal regional, comissões de 12%
-- e infraestrutura para rotas otimizadas por IA e fila justa de motoboys.
-- ==========================================================================

-- Habilitar a extensão para geração de UUIDs e criptografia de chaves
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. ENUMERATIONS (Tipos de dados estritos do sistema)
CREATE TYPE user_role AS ENUM ('owner', 'cashier', 'kitchen', 'waiter', 'driver', 'client');
CREATE TYPE order_status AS ENUM ('pending', 'preparing', 'ready', 'delivering', 'completed', 'cancelled');
CREATE TYPE order_type AS ENUM ('table', 'delivery', 'takeaway');
CREATE TYPE payment_status AS ENUM ('pending', 'paid', 'failed', 'refunded');
CREATE TYPE payment_method AS ENUM ('pix', 'credit_card', 'debit_card', 'cash');
CREATE TYPE delivery_status AS ENUM ('queued', 'assigned', 'picked_up', 'delivered');
CREATE TYPE invoice_status AS ENUM ('pending', 'paid', 'overdue');
CREATE TYPE nfce_status AS ENUM ('draft', 'processing', 'authorized', 'rejected', 'cancelled');

-- 2. TABELA DE RESTAURANTES (Estabelecimentos comerciais)
CREATE TABLE restaurants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    cnpj VARCHAR(18) UNIQUE NOT NULL,
    state_registration VARCHAR(20), -- Inscrição Estadual (crucial para NFC-e)
    municipal_registration VARCHAR(20),
    phone VARCHAR(20),
    address JSONB NOT NULL, -- Rua, número, complemento, bairro, cidade, UF, CEP
    tax_regime VARCHAR(50) DEFAULT 'Simples Nacional', -- Regime Tributário
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. TABELA DE USUÁRIOS (Funcionários e Clientes do Ecossistema)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE, -- Null para clientes gerais
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(20),
    role user_role DEFAULT 'client' NOT NULL,
    is_active BOOLEAN DEFAULT true NOT NULL,
    productivity_score NUMERIC(5,2) DEFAULT 100.00,
    current_gps_lat NUMERIC(10, 8), -- Localização viva para motoboys
    current_gps_lng NUMERIC(11, 8),
    last_gps_update TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. TABELA DE MESAS
CREATE TABLE tables (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE NOT NULL,
    name VARCHAR(50) NOT NULL,
    status VARCHAR(20) DEFAULT 'available' NOT NULL, -- available, busy, bill_requested
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 5. TABELA DE ITENS DO CARDÁPIO
CREATE TABLE menu_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    price NUMERIC(10,2) NOT NULL,
    category VARCHAR(100) NOT NULL, -- Lanches, Bebidas, Acompanhamentos, etc.
    image_url TEXT,
    ingredients TEXT[], -- Array de ingredientes para IA analisar exclusões
    cfop VARCHAR(4) DEFAULT '5933', -- Código Fiscal de Operações e Prestações (para NFC-e)
    ncm VARCHAR(8) DEFAULT '21069090', -- Nomenclatura Comum do Mercosul (para NFC-e)
    is_available BOOLEAN DEFAULT true NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 6. TABELA DE PEDIDOS (Controle Contábil e Operacional)
CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE NOT NULL,
    table_id UUID REFERENCES tables(id) ON DELETE SET NULL,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    type order_type NOT NULL,
    status order_status DEFAULT 'pending' NOT NULL,
    payment_status payment_status DEFAULT 'pending' NOT NULL,
    payment_method payment_method NOT NULL,
    subtotal NUMERIC(10,2) NOT NULL,
    delivery_fee NUMERIC(10,2) DEFAULT 0.00 NOT NULL,
    total NUMERIC(10,2) NOT NULL,
    commission_value NUMERIC(10,2) NOT NULL, -- 12% Calculado de comissão de uso do FoodFlow
    estimated_tax NUMERIC(10,2) NOT NULL, -- Imposto SEFAZ nacional estimado (padrão 6%)
    queue_position SERIAL, -- Fila exata de entrada para a cozinha
    delivery_address JSONB, -- Endereço para despacho de entrega
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 7. ITENS DO PEDIDO
CREATE TABLE order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID REFERENCES orders(id) ON DELETE CASCADE NOT NULL,
    menu_item_id UUID REFERENCES menu_items(id) ON DELETE RESTRICT NOT NULL,
    name VARCHAR(255) NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    price NUMERIC(10,2) NOT NULL,
    notes TEXT -- Customizações enviadas pelo cliente ou IA
);

-- 8. GESTÃO DE ENTREGAS (Motoboys, GPS e Rotas Otimizadas por IA)
CREATE TABLE deliveries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID REFERENCES orders(id) ON DELETE CASCADE NOT NULL,
    driver_id UUID REFERENCES users(id) ON DELETE SET NULL, -- Identificação do Motoboy
    status delivery_status DEFAULT 'queued' NOT NULL,
    optimized_route_geojson JSONB, -- Rota geoespacial otimizada gerada por IA (OSRM)
    delivery_sequence INTEGER DEFAULT 1, -- Sequência lógica de parada (ex: 1ª parada, 2ª parada...)
    dispatched_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 9. NOTAS FISCAIS ELETRÔNICAS DE CONSUMIDOR (NFC-e Fiscal Brasileira)
CREATE TABLE nfce_invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID REFERENCES orders(id) ON DELETE CASCADE UNIQUE NOT NULL,
    restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE NOT NULL,
    invoice_number INTEGER, -- Número sequencial da NFC-e gerada
    series INTEGER DEFAULT 1, -- Série da nota fiscal
    xml_data TEXT, -- XML retornado e autorizado pela SEFAZ
    access_key VARCHAR(44) UNIQUE, -- Chave de acesso de 44 dígitos da nota
    status nfce_status DEFAULT 'draft' NOT NULL,
    protocol VARCHAR(50), -- Protocolo de homologação da SEFAZ
    sefaz_message TEXT, -- Mensagens de retorno/erro da SEFAZ
    danfe_url TEXT, -- URL de visualização simplificada do PDF do cupom
    authorized_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 10. FATURAS DE LICENÇA (Cobrança Mensal consolidada de 12% da plataforma)
CREATE TABLE platform_invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE NOT NULL,
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    gross_revenue NUMERIC(12,2) NOT NULL, -- Faturamento bruto no período
    fee_amount NUMERIC(12,2) NOT NULL, -- 12% calculados da taxa
    status invoice_status DEFAULT 'pending' NOT NULL,
    boleto_url TEXT,
    pix_copia_e_cola TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 11. TOKENS DE PROVISIONAMENTO VIA QR CODE
CREATE TABLE qr_provision_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE NOT NULL,
    role user_role NOT NULL,
    token VARCHAR(100) UNIQUE NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    used_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ==========================================================================
-- TRIGGERS E FUNÇÕES AUTOMÁTICAS (Lógica de Banco Contábil e Regras Fiscais)
-- ==========================================================================

-- Função para atualizar automaticamente a comissão de 12% e os impostos fiscais estimados (6%)
CREATE OR REPLACE FUNCTION process_order_accounting()
RETURNS TRIGGER AS $$
BEGIN
    -- Calcula 12% do valor do pedido
    NEW.commission_value := ROUND((NEW.total * 0.12), 2);
    -- Estima o valor fiscal SEFAZ com base na média de 6% do Simples Nacional
    NEW.estimated_tax := ROUND((NEW.total * 0.06), 2);
    -- Atualiza a data de modificação
    NEW.updated_at := timezone('utc'::text, now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_order_accounting
BEFORE INSERT OR UPDATE ON orders
FOR EACH ROW
EXECUTE FUNCTION process_order_accounting();

-- Trigger para registrar a entrega automaticamente quando um pedido vira delivery
CREATE OR REPLACE FUNCTION auto_create_delivery()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.type = 'delivery' AND (OLD IS NULL OR OLD.status <> 'preparing' AND NEW.status = 'preparing') THEN
        INSERT INTO deliveries (order_id, status)
        VALUES (NEW.id, 'queued')
        ON CONFLICT DO NOTHING;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_auto_create_delivery
AFTER INSERT OR UPDATE ON orders
FOR EACH ROW
EXECUTE FUNCTION auto_create_delivery();

-- ==========================================================================
-- SEGURANÇA E RLS (Row Level Security - Isolamento Multi-Inquilino)
-- ==========================================================================

-- Habilitar RLS em todas as tabelas comerciais críticas
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE nfce_invoices ENABLE ROW LEVEL SECURITY;

-- Exemplo de Política de Segurança: Usuários só veem dados do seu próprio restaurante
CREATE POLICY user_tenant_isolation ON users
    FOR ALL
    USING (restaurant_id = (SELECT restaurant_id FROM users WHERE id = auth.uid()));

CREATE POLICY menu_tenant_isolation ON menu_items
    FOR ALL
    USING (restaurant_id = (SELECT restaurant_id FROM users WHERE id = auth.uid()));

CREATE POLICY order_tenant_isolation ON orders
    FOR ALL
    USING (restaurant_id = (SELECT restaurant_id FROM users WHERE id = auth.uid()));
