# Plano de Execução — Marketplace com Frota Própria

> Lei de Fluxo (`AGENTS.md`, passo 2). Decisão: [[docs/integrador/adr-0001-marketplace-frota-propria|ADR-0001]] · Plano-mãe: [[implementation_plan|implementation_plan.md]]

## Visão
iFood-like (descoberta, pedido, pagamento, rastreio, avaliação) **com despacho restrito à frota do próprio lojista**. Cloud-primário em Supabase; modo local preservado como cache/recuperação.

## Marcos
- **v2.0.0 — Fundações:** nuvem primária, multi-tenant real, Auth, cache+outbox.
- **v2.1.0 — Vitrine:** descoberta por geolocalização + páginas de loja + contas de cliente.
- **v2.2.0 — Despacho+Rastreio:** motor de atribuição frota-própria + GPS ao vivo ao cliente.
- **v2.3.0 — Pagamentos+Fiscal:** PIX dinâmico + cartão + webhook + 12% + NFC-e real.
- **v2.4.0 — Confiança+IA:** avaliações, push, endereços salvos, analytics de despacho.

## Decisões fixadas (ver ADR §4)
D1 Supabase primário · D2 RLS por `restaurant_id` + views públicas · D3 `marketplace.html`+`client.html?r=ID` · D4 despacho intra-lojista (nearest/round_robin/manual) · D5 canal efêmero de GPS · D6 lojista-direto + 12% · D7 Supabase Auth + QR device-binding · D8 Web Push/FCM.

## Riscos monitorados
Vazamento cross-tenant (RLS), limite de Realtime (GPS), loja sem entregador (no_driver_policy), webhook forjado, regressão offline. Mitigações no ADR §10.

## Índice
- Tarefas: [[todo/tasks/tarefa5_marketplace|tarefa5_marketplace]]
- Voltar ao índice: [[todo/README|todo/README]]
