# Tarefa 5 — Marketplace com Frota Própria (Checklist Técnico)

> Lei de Fluxo (`AGENTS.md`, passo 2). Plano: [[todo/plans/marketplace-frota-propria|marketplace-frota-propria]] · ADR: [[docs/integrador/adr-0001-marketplace-frota-propria|ADR-0001]]

## F0 — Fundações (v2.0.0)
- [x] `js/migrations/0002_marketplace.sql` (deltas do ADR §5), idempotente e revertível
- [ ] Aplicar migração no Supabase e validar
- [ ] Remover `rest-001` hardcoded de `js/database.js` e do filtro Realtime em `js/supabase-service.js`
- [ ] Parametrizar `restaurant_id` em todo acesso a dados
- [x] Refatorar `js/database.js` → cache write-through + outbox idempotente (UUID no cliente)
- [ ] Integrar Supabase Auth; mapear `auth.uid()` → `users`; remover login hardcoded do dono
- [ ] Flag `cloud_primary` + teste de fallback offline (garçom→cozinha→caixa sem rede)
- [ ] Testes de isolamento RLS por tenant

## F1 — Vitrine (v2.1.0)
- [ ] Popular geo em `restaurants` (lat/lng/slug/is_open/horários)
- [ ] `marketplace.html`: geolocalização + lista de lojas próximas/abertas + busca/filtros
- [ ] `client.html?r=<restaurant_id>`: cardápio/tema por loja + carrinho + checkout
- [ ] Contas de cliente (cadastro/login, endereços salvos, histórico)
- [ ] Views/políticas públicas read-only de descoberta

## F2 — Despacho frota-própria + módulo do entregador + rastreio (v2.2.0)
- [ ] Tabela/heartbeat `driver_presence` (online/offline + GPS) no `driver.html`
- [ ] **Módulo do entregador** (`driver.html`): corrida atribuída + **fila de corridas** (TSP) + navegação + GPS
- [ ] Edge Function `dispatch`: candidatos `WHERE restaurant_id=R AND is_online`
- [ ] Políticas `manual` / `nearest` (Haversine) / `round_robin` (fila justa)
- [ ] **Três filas**: despacho da loja (`orders.queue_position`), corridas do entregador (`delivery_sequence`), fila justa de entregadores (`active_deliveries`)
- [ ] Reatribuição por timeout (45s) + `reassignment_count` + `dispatch_events`
- [ ] `no_driver_policy` (hold / takeaway_only / third_party stub)
- [ ] Canal efêmero `track:<delivery_id>` (GPS throttle 5–10s) + plot no `client.html` (meu pedido) + ETA
- [ ] **Painel de frota ao vivo** no `owner.html`/`cashier.html` (toda a frota + estado das filas) — lojista localiza cada motoboy

## F3 — Pagamentos + fiscal real (v2.3.0)
- [x] Interface `PaymentGateway` (PIX dinâmico copia-e-cola/QR + cartão + Google Pay)
- [ ] Webhook assinado (HMAC) confirmando pagamento (Edge Function)
- [ ] Faturamento 12% mensal em `platform_invoices` (boleto/PIX)
- [ ] NFC-e real via provedor (SEFAZ) substituindo a simulação

## F4 — Confiança + inteligência (v2.4.0)
- [ ] `ratings` (loja + entrega) e atualização de `rating_avg`/`rating_count`
- [ ] Push: Web Push (VAPID) + FCM (Capacitor)
- [ ] Endereços salvos do cliente (`customer_addresses`)
- [ ] Painel/analytics de `dispatch_events` + otimização de despacho

## Transversal (toda fase)
- [x] Atualizar `CHANGELOG.md` (powergain) + READMEs (pt/en) + `docs/*` (pt/en)
- [x] Tag git da versão (ex.: `git tag -a v2.0.0 -m "Release v2.0.0"`)
- [ ] Backup/rollback verificado
