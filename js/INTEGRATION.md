# Integração dos módulos de nuvem e pagamento (Fase 0)

Como plugar `config.js`, Supabase, `sync-engine.js` e os módulos de pagamento nas 7 páginas, sem quebrar o modo local.

## 1. Ordem dos scripts nas páginas operacionais

Em `index/client/cashier/kitchen/waiter/driver/owner.html`, antes do `</body>`:

```html
<!-- 1) SDKs externos -->
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>

<!-- 2) Núcleo local (já existem) -->
<script src="js/database.js"></script>
<script src="js/supabase-service.js"></script>

<!-- 3) Config + flags da nuvem -->
<script src="js/config.js"></script>                 <!-- window.SUPABASE_URL/KEY (infra/foodflow-config.js) -->
<script>window.FOODFLOW_FLAGS = { cloud_primary: true };</script>

<!-- 4) Sincronização (cache write-through + outbox) -->
<script src="js/sync-engine.js"></script>
```

Só nas páginas de **checkout** (ex.: `client.html`) adicione o pagamento:

```html
<script src="https://js.iugu.com/v2"></script>
<script src="js/payments/payment-gateway.js"></script>
<script src="js/payments/iugu-provider.client.js"></script>
<script>
  window.IUGU_ACCOUNT_ID   = "SEU_ACCOUNT_ID";          // conta mestre (público)
  window.IUGU_TEST_MODE    = true;                      // true em testes
  window.PAYMENTS_API_BASE = "https://api.seudominio.com.br"; // nosso backend
</script>
```

## 2. Comportamento por configuração

| Situação | Resultado |
|----------|-----------|
| Sem `config.js` / sem flag | `sync-engine` é **no-op**: modo local (offline) puro, igual hoje |
| `cloud_primary: true` + credenciais | Escritas locais continuam + são enfileiradas no **outbox** e drenadas p/ a nuvem; mudanças da nuvem entram no cache e propagam às abas |
| Offline no meio da operação | Fila segura no `localStorage`; volta a rede → `Sync.flushNow()` automático |

Diagnóstico no console: `Sync.pending()` (itens na fila), `Sync.dead()` (falhas persistentes), `Sync.flushNow()`, `Sync.pullNow()`.

## 3. Pré-requisitos de dados (tarefas F0 que faltam no app)

O `sync-engine` é o transporte; para a nuvem aceitar as linhas, o app precisa, quando `cloud_primary` estiver ligado:

- **IDs em UUID** para registros novos (use `Sync.uuid()` ou `crypto.randomUUID()`), porque as PKs no Postgres são `uuid`. Os ids de demonstração (`ord-101`, `m1`...) são locais e serão recusados pela nuvem (vão para `Sync.dead()` sem travar a fila).
- **`restaurant_id` em toda linha** (pedido, item de menu, entrega) — desmontar o `rest-001` hardcoded (ação F0 do ADR-0001).
- **Sessão Supabase Auth** ativa para o RLS por tenant valer (`auth.uid()` → `users`).

Enquanto esses três não entram, o sistema **roda 100% no modo local**; ligar a flag não quebra nada — apenas começa a tentar sincronizar e loga o que ainda não casa.

## 4. Pagamento — fronteira de segurança

- **Browser** (`iugu-provider.client.js`): só `tokenizeCard()` (iugu.js) e `charge()` chamando o **nosso backend**. Nunca a chave secreta.
- **Servidor** (`iugu-provider.server.js`): `charge/createInvoiceWithSplit/refund/verifyWebhook/getBalance/payout` com `IUGU_API_TOKEN` em variável de ambiente.
- Split sempre para a **subconta do lojista**; a conta mestre (FoodFlow) fica com o restante (o share). Nunca somar 100% nem incluir a conta mestre (regra da Iugu).

## 5. Recuperação

- Outbox e dead-letter ficam em `localStorage` (`ff_outbox`, `ff_outbox_dead`) — nada se perde offline.
- `database.js` permanece intacto: a qualquer momento, desligar a flag volta ao modo local.
