# ADR-0001 — Marketplace Multi-Loja com Frota Própria (Índice / Router)

> Decisão arquitetural para evoluir o FoodFlow de suíte de **uma loja** para um **marketplace estilo iFood** em que **cada lojista entrega com a própria frota** (BYOF — *Bring Your Own Fleet*).

**Status:** Proposto · **Data:** 2026-06-22 · **Versão alvo:** 2.0.0 ("Marketplace")

## 🌐 Idiomas / Languages
- 🇧🇷 **Português:** [[docs/integrador/adr-0001-marketplace-frota-propria-pt|ADR-0001 (PT)]] — `adr-0001-marketplace-frota-propria-pt.md`
- 🇬🇧 **English:** [[docs/integrador/adr-0001-marketplace-frota-propria-en|ADR-0001 (EN)]] — `adr-0001-marketplace-frota-propria-en.md`

## ⚡ Em uma frase
Construir a **camada de consumo** do iFood (descoberta, carrinho, pagamento, rastreio, avaliação) **sem** o **pool de entregadores compartilhado** do iFood: o despacho é **sempre intra-lojista** (restrito por `restaurant_id`). O **módulo do entregador continua sendo peça central** — **lojista e cliente localizam o motoboy em tempo real** e o sistema organiza as **filas** (despacho, corridas e fila justa de entregadores).

## 🧭 As 8 decisões
1. **D1** Backbone → Supabase primário (Postgres + Realtime + Auth + Edge); local vira cache offline.
2. **D2** Multi-tenancy → schema único + RLS por `restaurant_id` + views públicas de descoberta.
3. **D3** Vitrine → `marketplace.html` (descoberta) + `client.html` por `restaurant_id`.
4. **D4** Despacho + **módulo do entregador** → motor restrito à **frota própria** (presença, nearest/round_robin/manual, reatribuição) e organização de **filas**: despacho da loja, corridas do entregador (TSP) e fila justa de entregadores.
5. **D5** Rastreio ao vivo → localização do entregador visível ao **cliente E ao lojista** via canal Realtime efêmero `track:<delivery_id>` + **painel de frota** no `owner.html`.
6. **D6** Pagamentos → `PaymentGateway` (PIX dinâmico + cartão), modelo lojista-direto + taxa 12%.
7. **D7** Auth → Supabase Auth (`auth.uid()`→`users`); QR vira *device-binding* de staff.
8. **D8** Push → Web Push (VAPID) + FCM (Android).

## 🗺️ Plano faseado
F0 Fundações (v2.0.0) → F1 Vitrine (v2.1.0) → F2 Despacho+Rastreio (v2.2.0) → F3 Pagamentos+Fiscal (v2.3.0) → F4 Confiança+Inteligência (v2.4.0).

## 🔗 Relacionados
- [[docs/integrador/arquitetura_e_sincronizacao|Arquitetura e Sincronização atual]]
- [[todo/plans/marketplace-frota-propria|Plano de execução]]
- [[todo/tasks/tarefa5_marketplace|Checklist técnico]]
- [[implementation_plan|implementation_plan.md (raiz)]]
