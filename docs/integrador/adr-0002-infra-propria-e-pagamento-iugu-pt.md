# ADR-0002: Infraestrutura própria + pagamento via Iugu (split + BaaS) com receita por revenue-share

**Status:** Proposto
**Data:** 2026-06-22
**Decisores:** Rogério (Dono / Arquitetura), engenharia FoodFlow
**Relação:** **atualiza** as premissas **P2** e **P4** e as decisões **D1** (parcial) e **D6** do [[docs/integrador/adr-0001-marketplace-frota-propria|ADR-0001]]
**Versão alvo:** 2.0.0 (Fase 0)

---

## 0. TL;DR

Dois ajustes ao ADR-0001, agora que a operação está definida:

1. **Infra é própria.** A FoodFlow tem cloud própria, datacenter e ASN. O backbone deixa de ser "Supabase gerenciado" e passa a rodar **na nossa infraestrutura**. Caminho de menor atrito: **stack Supabase OSS self-hosted** (Postgres + GoTrue + PostgREST + Realtime + Storage) no nosso DC — reaproveita o `supabase-service.js` e elimina o lock-in gerenciado. Evolução por peça para à-la-carte (Centrifugo/NATS, Keycloak, MinIO) conforme a escala.
2. **Pagamento via Iugu (operadora exclusiva), com receita por revenue-share.** O lojista contrata a Iugu; o valor do pedido cai direto na **subconta** dele; a participação da FoodFlow é **creditada pela Iugu** (revenue-share sobre a operação do gateway) e já chega líquida na nossa conta Iugu. **Não há cobrança separada da FoodFlow ao lojista.** A operação do gateway é **onerosa e declarada em contrato** (nova modalidade, sem omissão). Cartões de cliente e lojista ficam **cofrados/tokenizados na Iugu** (one-tap, PCI fora do app). A própria Iugu serve de **banco (BaaS)** para operar o saldo.

No código, a Iugu entra atrás da interface `PaymentGateway` (exclusividade no contrato, plano B no técnico — regra de backup do projeto). O tratamento contábil/fiscal do share é **definição da contabilidade da empresa** e é registrado aqui como tal; este ADR não opina sobre enquadramento tributário.

---

## 1. Contexto

O ADR-0001 fixou, como defaults provisórios, **Supabase gerenciado** (premissa P2) e **pagamento lojista-direto com faturamento de 12% ao lojista** (premissa P4 / decisão D6). A operação trouxe dois fatos que mudam isso:

- **Infra própria real:** datacenter, cloud própria e **ASN** (sistema autônomo — multi-homing/BGP), o que torna o gerenciado desnecessário e contraria o DNA de custo/controle.
- **Modelo de cobrança definido:** parceria com **Iugu** (instituição de pagamento regulada pelo BACEN, já usada pela operação há ~10 anos), explorando **split de pagamento**, **tokenização** e **BaaS**. A FoodFlow **não cobra o lojista** de forma separada — é remunerada por **revenue-share** que entra **creditado** na conta Iugu, dentro de um fluxo já tributado (sem bitributação).

Este ADR consolida essas duas decisões e seus impactos técnicos.

---

## 2. Decisão DA — Onde roda o backbone (infra própria)

**Pergunta:** sobre o que rodar o sistema de registro + tempo real, agora em casa?

| Opção | Complexidade | Custo | Escala | Ops | Atrito com o código atual |
|-------|--------------|-------|--------|-----|---------------------------|
| **A. Supabase OSS self-hosted no DC próprio** | Média | Baixo (hardware próprio) | Boa | Média | **Mínimo** (mantém `supabase-service.js`) |
| B. À-la-carte (Postgres HA + Centrifugo/NATS + Keycloak + MinIO + serviço dispatch) | Alta | Baixo-médio | Ótima | Alta | Médio (troca o adapter por peça) |
| C. Supabase gerenciado (default do ADR-0001) | Baixa | Recorrente | Boa | Baixa | Mínimo |

**Decisão:** **Opção A para a Fase 0**, com **evolução por componente para a B** conforme a escala exigir. Descarta-se a C: com DC + ASN próprios, não faz sentido pagar gerenciado nem manter o dado fora de casa.

- **Postgres + GoTrue (Auth) + PostgREST (API) + Realtime + Storage** subem em contêiner/K8s no nosso DC. O cliente `supabase-service.js` apenas aponta para o nosso domínio.
- Quando o volume de GPS/realtime pedir, troca-se a camada Realtime por **Centrifugo** ou **NATS** (presença + pub/sub), o Storage por **MinIO** (S3), e o Auth por **Keycloak/Zitadel** — sem tocar no modelo relacional.

```mermaid
graph TD
    subgraph DC["🏢 Datacenter próprio (ASN / multi-homing)"]
        subgraph Stack["Supabase OSS self-hosted (F0)"]
            PG[(Postgres + RLS)]
            GT[GoTrue Auth]
            REST[PostgREST API]
            RT[Realtime]
            ST[Storage]
        end
        DISP[Serviço dispatch frota-própria]
        MINIO[(MinIO / backups)]
    end
    APPS[Apps FoodFlow<br/>marketplace · client · loja · driver] --> REST
    APPS -. assinam .-> RT
    GT --- PG
    REST --- PG
    RT <--> PG
    DISP --> PG
    PG -- WAL / PITR --> MINIO
    PG -- streaming --> REPLICA[(Réplica Postgres)]
```

---

## 3. Decisão DB — Alta disponibilidade e backup (regra inegociável)

A regra do projeto é "nunca trabalhar sem backup / sempre ter como recuperar". Com infra própria:

- **Postgres primário + réplica** (replicação por streaming) e **failover** automatizado (Patroni ou repmgr).
- **PITR** (point-in-time recovery) com **pgBackRest** ou **WAL-G**, destino **MinIO** + **cópia offsite** (fora do DC).
- **Multi-homing via ASN/BGP** para resiliência de link de rede.
- **Modo local offline-first** (cache write-through + outbox do ADR-0001) permanece como **última linha** de continuidade na loja.
- **Rollback de código:** tag git por release (Lei de Fluxo) + ambiente de staging.

---

## 4. Decisão DC — Operadora de pagamento e fluxo do dinheiro

**Decisão:** **Iugu como operadora exclusiva** (contrato), abstraída por `PaymentGateway` no código. Usa-se três recursos do produto Iugu:

1. **Plano Marketplace (Conta Mestre + Subcontas)** — a FoodFlow é a Conta Mestre; cada lojista é uma **subconta** (com onboarding/KYC guiado pelo addon de cadastro no app).
2. **Split de pagamento** — a cada pedido pago, o valor do pedido é creditado na **subconta do lojista** (líquido da taxa do gateway); a **participação da FoodFlow** é **creditada pela Iugu** como revenue-share sobre a operação.
3. **Tokenização (iugu.js) + cofre de cartão** — o número do cartão só trafega no front e vira **token**; cliente e lojista guardam seus cartões na Iugu (checkout one-tap), mantendo o **PCI fora** do nosso app/banco.
4. **BaaS (conta digital Iugu)** — agência/número por CNPJ, Pix/TED (entra e sai), pagamento de contas, antecipação de recebíveis e conciliação. A FoodFlow **opera o saldo direto na Iugu**, sem precisar transferir para outro banco.

```mermaid
sequenceDiagram
    participant C as Cliente
    participant APP as App (client.html)
    participant IG as Iugu (gateway + BaaS)
    participant LJ as Subconta do lojista
    participant FF as Conta Mestre FoodFlow

    C->>APP: paga o pedido (cartão tokenizado / Pix)
    APP->>IG: cobrança (token, valor, split)
    IG->>IG: processa; aplica taxa do gateway (onerosa, em contrato)
    IG->>LJ: credita o valor do pedido (líquido)
    IG->>FF: credita a participação da FoodFlow (revenue-share)
    IG-->>APP: webhook de confirmação (assinado)
    Note over FF,IG: saldo operado via BaaS (Pix/TED/antecipação)
```

> O dinheiro da operação **não passa pela FoodFlow** — vai direto à subconta do lojista. A FoodFlow recebe **apenas** o seu share, **creditado** pela Iugu. Isso mantém a FoodFlow fora da custódia do dinheiro do lojista, fora do escopo de instituição de pagamento e fora do PCI do cartão.

---

## 5. Decisão DD — Modelo de receita e transparência contratual

- **Sem cobrança separada da FoodFlow ao lojista.** O lojista não recebe uma fatura de 12% da plataforma (isso **atualiza a D6 do ADR-0001**).
- **Contrato do lojista** explicita que **a operação do gateway é onerosa** e que se trata de uma **nova modalidade** de adesão — informação no instrumento, **sem omissão** (afasta o risco de prática enganosa por omissão).
- **Receita da FoodFlow = revenue-share creditado** pela Iugu sobre a operação do gateway. Por entrar **já creditado e tributado no fluxo** (sem bitributação), o tratamento é de **lançamento contábil**, não de faturamento direto contra a Iugu.
- **Responsável pela validação fiscal/contábil:** a **contabilidade/jurídico da empresa**. Este ADR **registra** o modelo definido pela operação e **não** faz enquadramento tributário.
- O percentual histórico de 12% deixa de ser "fatura ao lojista" e passa a ser a **referência do share** para fins de **conciliação** (ver `platform_invoices` repurposada na seção 6).

---

## 6. Modelo de dados — deltas de pagamento (`js/migrations/0003_payments.sql`)

Sobre o schema do ADR-0001. Idempotente.

```sql
-- Provedor de pagamento por loja (subconta Iugu) + transparência contratual
ALTER TABLE restaurants
    ADD COLUMN IF NOT EXISTS payment_provider     VARCHAR(20) DEFAULT 'iugu',
    ADD COLUMN IF NOT EXISTS iugu_subaccount_id   VARCHAR(64),
    ADD COLUMN IF NOT EXISTS gateway_fee_disclosed BOOLEAN DEFAULT false, -- cláusula de gateway oneroso aceita
    ADD COLUMN IF NOT EXISTS kyc_status           VARCHAR(20) DEFAULT 'pending'; -- pending|approved|rejected

-- Contas de pagamento (subcontas/recebedores)
CREATE TABLE IF NOT EXISTS payment_accounts (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id  UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    provider       VARCHAR(20) NOT NULL DEFAULT 'iugu',
    subaccount_id  VARCHAR(64) NOT NULL,
    status         VARCHAR(20) DEFAULT 'pending',
    kyc_status     VARCHAR(20) DEFAULT 'pending',
    created_at     TIMESTAMPTZ DEFAULT now(),
    UNIQUE (provider, subaccount_id)
);

-- Dados de liquidação por pedido (split + share creditado)
ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS payment_provider     VARCHAR(20) DEFAULT 'iugu',
    ADD COLUMN IF NOT EXISTS provider_charge_id   VARCHAR(64),   -- id da cobrança/fatura na Iugu
    ADD COLUMN IF NOT EXISTS gateway_fee          NUMERIC(10,2), -- taxa onerosa do gateway
    ADD COLUMN IF NOT EXISTS platform_share       NUMERIC(10,2), -- participação da FoodFlow (creditada)
    ADD COLUMN IF NOT EXISTS merchant_net         NUMERIC(10,2), -- líquido creditado ao lojista
    ADD COLUMN IF NOT EXISTS split_status         VARCHAR(20) DEFAULT 'pending'; -- pending|settled|failed

-- Log de eventos do gateway (webhooks assinados)
CREATE TABLE IF NOT EXISTS payment_events (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider       VARCHAR(20) NOT NULL DEFAULT 'iugu',
    event_type     VARCHAR(40) NOT NULL,    -- invoice.paid|invoice.refunded|payout|chargeback...
    order_id       UUID REFERENCES orders(id) ON DELETE SET NULL,
    signature_valid BOOLEAN DEFAULT false,  -- HMAC verificado
    payload        JSONB,
    created_at     TIMESTAMPTZ DEFAULT now()
);

-- platform_invoices passa a ser LIVRO DE CONCILIAÇÃO do share creditado (não é cobrança ao lojista)
ALTER TABLE platform_invoices
    ADD COLUMN IF NOT EXISTS settlement_kind VARCHAR(20) DEFAULT 'revenue_share', -- revenue_share (creditado), nunca 'merchant_charge'
    ADD COLUMN IF NOT EXISTS provider_ref    VARCHAR(64);

-- Índices
CREATE INDEX IF NOT EXISTS idx_orders_split        ON orders (split_status);
CREATE INDEX IF NOT EXISTS idx_payment_events_type ON payment_events (provider, event_type);
CREATE INDEX IF NOT EXISTS idx_payaccts_restaurant ON payment_accounts (restaurant_id);

-- RLS: isolamento por tenant nas novas tabelas operacionais
ALTER TABLE payment_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY payaccts_tenant_isolation ON payment_accounts
    FOR ALL USING (restaurant_id = (SELECT restaurant_id FROM users WHERE id = auth.uid()));
```

> `payment_events` fica sem RLS de tenant porque é alimentada pelo backend (webhook) com `service_role`; o acesso é só do servidor, não do cliente.

---

## 7. Camada de código — `PaymentGateway` (plano B por regra de backup)

```
interface PaymentGateway {
  createSubaccount(restaurant)         // onboarding/KYC do lojista
  tokenizeCard(cardData) -> token      // iugu.js (PCI fora do app)
  charge({token|pix, amount, split})   // cobrança com split
  refund(chargeId)
  verifyWebhook(payload, signature)    // HMAC
  getBalance(account) / payout(...)    // BaaS
}
class IuguProvider implements PaymentGateway { /* exclusiva em produção */ }
```

Exclusividade **comercial** com a Iugu no contrato; **seam técnico** no código para não ficar refém de indisponibilidade ou renegociação (regra "sempre ter como recuperar").

---

## 8. Consequências

**Fica mais fácil:**
- Rodar em casa, sem lock-in de gerenciado e sem dado fora do DC.
- Pagamento e **cofre de cartão** resolvidos pela Iugu (one-tap), sem custódia, sem PCI no app, sem virar instituição de pagamento.
- Pitch comercial forte: **lojista sem cobrança separada** da plataforma.
- Share **creditado direto**, operável via BaaS (Pix/TED/antecipação) sem sair da Iugu.

**Fica mais difícil / novo:**
- **Ops de infra própria** (HA, PITR, observabilidade, BGP) passam a ser responsabilidade nossa.
- **Dependência da Iugu** (mitigada pelo seam + contingência).
- **Onboarding/KYC** de subcontas vira passo do cadastro do lojista.

**A revisitar:**
- Trocar a camada Realtime por Centrifugo/NATS quando o volume de GPS subir.
- Eventual segundo PSP se houver necessidade de contingência ativa.

---

## 9. Riscos e mitigações

| Risco | Sev. | Mitigação |
|-------|------|-----------|
| Indisponibilidade da Iugu em horário de pico | Alta | Seam `PaymentGateway` + plano de contingência; filas/retentativa de cobrança |
| Webhook de pagamento forjado | Alta | Verificação de assinatura/HMAC; confirmar liquidação só por webhook válido |
| KYC trava o lojista no cadastro | Média | Fluxo guiado no addon; status `kyc_status` visível ao dono |
| Falha de nó / link no DC próprio | Média | Réplica + PITR + failover; multi-homing via ASN |
| Conciliação share vs. extrato Iugu | Média | `platform_invoices` como livro de conciliação + `payment_events` |

---

## 10. Action items

1. [ ] **F0**: subir o stack **Supabase OSS** no DC (Postgres/GoTrue/PostgREST/Realtime/Storage); apontar `supabase-service.js` para o domínio próprio.
2. [ ] **F0**: Postgres **primário+réplica**, **PITR** (pgBackRest/WAL-G → MinIO + offsite); flag `cloud_primary`.
3. [ ] **Pagamento**: criar **Conta Mestre Iugu**; addon de **cadastro de subconta** do lojista (KYC) no app/APK.
4. [ ] **Pagamento**: `js/migrations/0003_payments.sql` (seção 6) aplicado e revertível.
5. [ ] **Pagamento**: interface `PaymentGateway` + `IuguProvider` (tokenização, charge+split, webhook HMAC, BaaS).
6. [ ] **Contrato**: cláusula de **gateway oneroso / nova modalidade** no instrumento do lojista (jurídico) → seta `gateway_fee_disclosed`.
7. [ ] **Conciliação**: `platform_invoices` como livro do share creditado + painel de `payment_events`.
8. [ ] **Fiscal/contábil**: lançamento do share conforme definição da **contabilidade da empresa** (fora do escopo técnico deste ADR).

---

## 🔗 Links relacionados (Obsidian)
- [[docs/integrador/adr-0001-marketplace-frota-propria|ADR-0001 — Marketplace com Frota Própria]] (premissas P2/P4 e D1/D6 atualizadas por este ADR)
- [[docs/integrador/arquitetura_e_sincronizacao|Arquitetura e Sincronização atual]]
- [[implementation_plan|implementation_plan.md]]
- [[todo/tasks/tarefa5_marketplace|Checklist técnico do Marketplace]]
- Versão em inglês: [[docs/integrador/adr-0002-infra-propria-e-pagamento-iugu-en|ADR-0002 (EN)]]
