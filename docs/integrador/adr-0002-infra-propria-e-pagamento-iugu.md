# ADR-0002 — Infra própria + Pagamento via Iugu (Índice / Router)

> Atualiza as premissas **P2/P4** e as decisões **D1/D6** do [[docs/integrador/adr-0001-marketplace-frota-propria|ADR-0001]].

**Status:** Proposto · **Data:** 2026-06-22 · **Versão alvo:** 2.0.0 (Fase 0)

## 🌐 Idiomas / Languages
- 🇧🇷 **Português:** [[docs/integrador/adr-0002-infra-propria-e-pagamento-iugu-pt|ADR-0002 (PT)]] — `adr-0002-infra-propria-e-pagamento-iugu-pt.md`
- 🇬🇧 **English:** [[docs/integrador/adr-0002-infra-propria-e-pagamento-iugu-en|ADR-0002 (EN)]] — `adr-0002-infra-propria-e-pagamento-iugu-en.md`

## ⚡ Em uma frase
Rodar em **infra própria** (DC + ASN; stack Supabase OSS self-hosted na Fase 0) e cobrar via **Iugu** (split + tokenização + BaaS): o lojista contrata a Iugu, o pedido cai na subconta dele, e a FoodFlow recebe **revenue-share creditado** — **sem cobrança separada ao lojista**, com a operação do gateway **onerosa e declarada em contrato**.

## 🧭 Decisões
1. **DA** Backbone → **Supabase OSS self-hosted** no DC próprio (F0); evolução para Centrifugo/NATS + Keycloak + MinIO conforme escala.
2. **DB** HA/Backup → Postgres primário+réplica, PITR (pgBackRest/WAL-G → MinIO + offsite), multi-homing ASN, modo local como última linha.
3. **DC** Pagamento → **Iugu exclusiva** (split por subconta, tokenização iugu.js, BaaS), abstraída por `PaymentGateway`.
4. **DD** Receita → **revenue-share creditado** (sem fatura ao lojista); gateway oneroso em contrato; fiscal a cargo da contabilidade da empresa.

## 🔗 Relacionados
- [[docs/integrador/adr-0001-marketplace-frota-propria|ADR-0001]]
- [[implementation_plan|implementation_plan.md]]
- [[todo/tasks/tarefa5_marketplace|Checklist técnico]]
