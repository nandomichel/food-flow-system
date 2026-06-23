# Implementation Plan — FoodFlow 2.0 "Marketplace" (Frota Própria do Lojista)

> Artefato exigido pela **Lei Não Negociável de Fluxo e Versionamento** (`AGENTS.md`, passo 1).
> Decisão de base: [[docs/integrador/adr-0001-marketplace-frota-propria|ADR-0001]].

## 🎯 Objetivo
Evoluir o FoodFlow de suíte single-store para **marketplace multi-loja estilo iFood**, mantendo o diferencial: **cada lojista entrega com a própria frota** (sem pool compartilhado da plataforma).

## 🧱 Princípios de execução (inegociáveis)
- **Nunca quebrar o Modo Local (offline-first).** Toda escrita funciona local (cache + outbox) mesmo sem nuvem.
- **Sempre ter recuperação.** Feature-flag por fase + tag git por release + backup de dados.
- **Sem placeholder/simulação em produção.** Onde hoje é simulado (pagamento, NFC-e), entra integração real por fase, atrás de flag.
- **Isolamento por tenant (RLS) testado** antes de expor a vitrine pública.

## 🗺️ Fases (resumo — detalhe no ADR §8)
| Fase | Versão | Entrega-chave | Flag | Rollback |
|------|--------|---------------|------|----------|
| F0 Fundações | v2.0.0 | Supabase primário; remove `rest-001` hardcoded; Auth; `database.js`→cache+outbox | `cloud_primary` | desliga flag → modo local atual |
| F1 Vitrine | v2.1.0 | `restaurants` geo + `marketplace.html` + `client.html?r=ID` + contas | `marketplace_ui` | vitrine isolada |
| F2 Despacho+Rastreio | v2.2.0 | `driver_presence`, Edge `dispatch` (frota própria), `track:<id>` ao vivo | `auto_dispatch` | política `manual` = fluxo atual |
| F3 Pagamentos+Fiscal | v2.3.0 | `PaymentGateway` (PIX+cartão), webhook, 12% billing, NFC-e real | `online_payment` | cai p/ dinheiro |
| F4 Confiança+IA | v2.4.0 | `ratings`, push, endereços, analytics `dispatch_events` | aditivo | aditivo |

## 🔢 Sequência crítica (dependências)
F0 → (F1, F2 podem paralelizar após F0) → F3 → F4.
`migrations/0002_marketplace.sql` (ADR §5) é pré-requisito de F1/F2.

## ✅ Definição de pronto por fase
- Migração SQL idempotente aplicada e revertível.
- Testes de isolamento RLS por tenant verdes.
- Teste do fluxo offline (garçom→cozinha→caixa sem rede) verde.
- CHANGELOG + READMEs + docs (PT/EN) atualizados + tag git.

## 🔗 Rastreamento
- Plano: [[todo/plans/marketplace-frota-propria|todo/plans/marketplace-frota-propria]]
- Tarefas: [[todo/tasks/tarefa5_marketplace|todo/tasks/tarefa5_marketplace]]
- ADR: [[docs/integrador/adr-0001-marketplace-frota-propria|ADR-0001]]
