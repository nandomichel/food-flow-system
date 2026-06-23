# Migrações de Banco — FoodFlow

Migrações versionadas e **idempotentes** para a evolução do schema (ADR-0001 e ADR-0002). Cada migração tem um par de **rollback** reversível, atendendo à regra do projeto: *nunca trabalhar sem forma de recuperar*.

## Ordem de aplicação

| # | Arquivo | O que faz | Base |
|---|---------|-----------|------|
| 0 | `../supabase-migration.sql` | Schema inicial (restaurants, users, orders, deliveries, NFC-e, etc.) | v1.x |
| 1 | `0002_marketplace.sql` | Multi-loja, geolocalização/vitrine, presença e despacho da frota própria, avaliações, RLS pública de descoberta | [[../../docs/integrador/adr-0001-marketplace-frota-propria-pt]] |
| 2 | `0003_payments.sql` | Subcontas/split Iugu, liquidação por pedido, eventos de webhook, conciliação do share | [[../../docs/integrador/adr-0002-infra-propria-e-pagamento-iugu-pt]] |

## Aplicar (forward)

```bash
export DATABASE_URL="postgresql://USER:SENHA@HOST:5432/postgres"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f js/migrations/0002_marketplace.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f js/migrations/0003_payments.sql
```

## Reverter (rollback) — ordem inversa

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f js/migrations/0003_payments_rollback.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f js/migrations/0002_marketplace_rollback.sql
```

## Garantias

- **Idempotente:** todas as alterações usam `IF NOT EXISTS` / `DROP POLICY IF EXISTS` antes de `CREATE POLICY`; reexecutar não quebra.
- **Transacional:** cada arquivo roda dentro de `BEGIN; ... COMMIT;` — falhou no meio, não aplica nada.
- **Reversível:** o `*_rollback.sql` desfaz exatamente o que o par aplicou (⚠️ `DROP COLUMN`/`DROP TABLE` são destrutivos — faça backup/PITR antes).
- **Retrocompatível:** não altera nem remove nada do schema da v1.x; só adiciona. O modo local (offline-first) continua válido.

## Recomendado antes de aplicar em produção

1. Backup/snapshot ou ponto de PITR (pgBackRest/WAL-G).
2. Rodar em staging primeiro.
3. Testes de isolamento RLS por tenant (deny-by-default) antes de expor a vitrine pública.
