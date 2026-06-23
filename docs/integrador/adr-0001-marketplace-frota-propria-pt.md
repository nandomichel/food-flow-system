# ADR-0001: Evolução do FoodFlow para Marketplace Multi-Loja com Frota Própria do Lojista

**Status:** Proposto
**Data:** 2026-06-22
**Decisores:** Rogério (Dono / Arquitetura), time de engenharia FoodFlow
**Versão alvo do ecossistema:** 2.0.0 (marco "Marketplace")
**Tipo:** Decisão arquitetural de plataforma (substitui premissas single-tenant do v1.x)

> ⚠️ **Atualização:** as premissas **P2** (backend) e **P4** (custódia/cobrança) e as decisões **D1** (parcial) e **D6** (pagamento) foram **revisadas** pelo [[docs/integrador/adr-0002-infra-propria-e-pagamento-iugu|ADR-0002]] — infra própria (DC + ASN) e pagamento via Iugu (split + BaaS) com receita por revenue-share. Onde houver conflito, vale o ADR-0002.

---

## 0. TL;DR (Resumo executivo)

O FoodFlow hoje é uma **suíte operacional de uma loja só** (cliente, garçom, cozinha, caixa, motoboy, dono) que sincroniza por `BroadcastChannel` + `LocalStorage` em uma única máquina, com uma camada Supabase já modelada porém desligada por padrão.

O alvo é um **marketplace estilo iFood** — descoberta de várias lojas, pedido, pagamento e acompanhamento ao vivo — com **uma diferença estrutural decisiva**: a plataforma **não opera uma frota de entregadores compartilhada**. Cada lojista entrega com **a própria frota** (modelo *BYOF — Bring Your Own Fleet*). Isso já é o DNA do FoodFlow (o `driver.html` sempre foi o motoboy da própria loja); a tarefa é **escalar esse modelo de 1 loja para N lojas** num app de consumo multi-restaurante, sem perder a frota por lojista.

A decisão central: **promover o Supabase (Postgres + Realtime + Auth + Edge Functions) a fonte da verdade multi-tenant**, manter `BroadcastChannel`/`LocalStorage` como **cache offline-first e plano de recuperação** (não mais como banco primário), e construir três planos sobre essa base: **descoberta de lojas (consumidor)**, **motor de despacho restrito à frota do próprio lojista** e **rastreamento ao vivo do entregador até o cliente**.

A migração é **faseada, com feature-flags e tags de versão**, preservando 100% a retrocompatibilidade do modo local exigida pelo `AGENTS.md` e a regra de backup/recuperação do projeto.

---

## 1. Contexto

### 1.1 O que existe hoje (FoodFlow v1.3.0)

| Camada | Estado atual | Arquivo(s) |
|--------|--------------|-----------|
| Apps | 7 interfaces HTML estáticas (hub, cliente, garçom, cozinha, caixa, motoboy, dono) | `index/client/waiter/kitchen/cashier/driver/owner.html` |
| Sincronização primária | `BroadcastChannel('foodflow_realtime')` + `LocalStorage` — **só funciona entre abas da mesma máquina** | `js/database.js` |
| Sincronização nuvem | Adapter Supabase com *fallback* híbrido, **chaves vazias por padrão**, filtro `restaurant_id=eq.rest-001` *hardcoded* | `js/supabase-service.js` |
| Modelo relacional | Schema Postgres já desenhado: `restaurants, users, tables, menu_items, orders, order_items, deliveries, nfce_invoices, platform_invoices, qr_provision_tokens`, com RLS, triggers de comissão (12%) e imposto (6%) | `js/supabase-migration.sql` |
| Autenticação | Login do dono *hardcoded* (`admin@foodflow.com`), filiação de dispositivo por QR Code com token assinado de 10 min, sessão em `sessionStorage` | `js/auth.js` |
| IA / Roteamento | NLP por heurística (regex) para o "Foody"; Haversine + Vizinho Mais Próximo (TSP guloso) para rota; previsão de demanda | `js/ai-engine.js` |
| Mapas | Leaflet + CartoDB Dark + OSRM (custo zero) | `driver.html` |
| Empacotamento | Electron (desktop) + Capacitor (Android) | `package.json`, `electron/` |
| Deploy | Estático em Vercel/Netlify/Render | `vercel.json`, `netlify.toml`, `render.yaml` |
| Posicionamento de negócio | Canal direto de baixo custo, **anti-taxa de 30% do iFood/Rappi**; cobra 12% de taxa de plataforma | `docs/relatorio_executivo.md` |

### 1.2 As forças em jogo

- **`rest-001` está cravado** em `database.js` (seed) e no filtro Realtime do Supabase. Um marketplace precisa de **N lojas descobríveis** e isoladas entre si.
- **`BroadcastChannel`/`LocalStorage` não cruza dispositivos nem cidades.** Um marketplace é, por definição, multi-dispositivo e geograficamente distribuído. A nuvem precisa virar **primária**, não opcional.
- **`client.html` é o cardápio de uma loja.** Falta a camada de **descoberta** (buscar restaurantes por proximidade, categoria, nota, "aberto agora").
- **O motoboy já existe e é da loja.** É exatamente o diferencial pedido — falta **orquestrar o despacho automático dentro da frota do lojista** e **transmitir a posição do entregador ao cliente**.
- **Pagamento é simulado.** Um marketplace precisa de pagamento online real (PIX dinâmico + cartão) e de um fluxo financeiro claro da taxa de 12%.
- **Restrição cultural do repositório (`AGENTS.md`):** *"NUNCA quebre a retrocompatibilidade com o Modo Simulação Local"* e *"sempre tenha como recuperar / nunca trabalhe sem backup"*. Toda decisão abaixo respeita isso.

### 1.3 A diferença pedida, em uma frase

> "Igual ao iFood, mas **o lojista entrega com os entregadores dele**."

Tradução arquitetural: construir as capacidades de **consumo** do iFood (descoberta, carrinho, pagamento, rastreio, avaliação) **sem** construir a **operação logística** do iFood (pool de couriers gig, pagamento de entregadores, alocação cross-loja). O despacho é **sempre intra-lojista**. A plataforma vende **software de despacho + vitrine**, não **logística como serviço**.

---

## 2. Premissas e restrições (assumidas — ajustáveis)

Como o comando foi "a base tá aí, manda ver", assumo os defaults abaixo, coerentes com o DNA do projeto. Cada um é um ponto de ajuste explícito.

| # | Premissa | Default assumido | Impacto se mudar |
|---|----------|------------------|-----------------|
| P1 | Escala inicial | Dezenas→centenas de lojas; dezenas a baixas centenas de pedidos/loja/dia; concorrência de pico moderada | Acima disso, Realtime/DB exigem tier pago e *sharding* de canais |
| P2 | Backend | ~~Supabase gerenciado~~ → **infra própria** (Supabase OSS self-hosted no DC + ASN) — ver ADR-0002 | Trocar implica reescrever o adapter, não o modelo |
| P3 | Região | Brasil (PIX, NFC-e, Simples Nacional 6%, idioma PT) | Internacionalização entra como fase futura |
| P4 | Custódia de dinheiro | **Iugu** (split + BaaS): lojista recebe na subconta; FoodFlow recebe **revenue-share creditado**, **sem cobrança ao lojista** — ver ADR-0002 | FoodFlow fora da custódia e do PCI; dependência da Iugu mitigada pelo seam `PaymentGateway` |
| P5 | Frota | Exclusivamente do lojista; **sem** pool compartilhado da plataforma | *Overflow* para courier 3º (Uber Direct/Lalamove) fica como extensão opcional |
| P6 | Mapas/rota | Mantém Leaflet + OSRM + Nominatim (custo zero) | Volume alto pode exigir OSRM self-hosted ou provider pago |
| P7 | Plataformas-alvo | PWA (web) + Android (Capacitor) + desktop (Electron, para a loja) | iOS nativo entra depois |
| P8 | Orçamento/infra | Otimizar para *free tier* → *Pro* sob demanda | Define throttling de GPS e uso de canais efêmeros |

---

## 3. Decisão

Adotar uma arquitetura de **marketplace multi-tenant cloud-primário com frota própria por lojista**, organizada em quatro blocos:

1. **Backbone**: Supabase como sistema de registro multi-tenant + Realtime; `BroadcastChannel`/`LocalStorage`/IndexedDB rebaixados a **cache offline-first com fila de saída (outbox)** e papel de recuperação.
2. **Vitrine de consumo**: novo app de **descoberta** (`marketplace.html`) + `client.html` parametrizado por `restaurant_id` para menu/carrinho/checkout/rastreio/conta.
3. **Despacho frota-própria**: serviço de atribuição **restrito por `restaurant_id`**, com presença de entregadores, política configurável (mais próximo / fila justa / manual), reatribuição por *timeout* e o TSP existente para lotes.
4. **Confiança & dinheiro**: Supabase Auth (cliente/lojista/entregador) com a filiação por QR mantida como *device-binding* de staff; pagamento online via interface `PaymentGateway` (PIX dinâmico + cartão) no modelo lojista-direto; rastreamento ao vivo por canal Realtime efêmero; avaliações e push.

As oito decisões que sustentam isso estão na seção 4.

---

## 4. Decisões-chave (opções e trade-offs)

### Decisão D1 — Backbone de dados e tempo real

**Pergunta:** o que substitui o `BroadcastChannel`/`LocalStorage` como fonte da verdade de um marketplace multi-dispositivo?

| Opção | Complexidade | Custo | Escalabilidade | Familiaridade do time | Aderência ao schema atual |
|-------|--------------|-------|----------------|----------------------|---------------------------|
| **A. Supabase (Postgres+Realtime+Auth+Edge)** | Média | Free→baixo | Boa p/ SMB | Alta (já modelado) | **Total** (já existe `supabase-migration.sql`) |
| B. Firebase (Firestore+FCM+Auth) | Média | Baixo | Ótima realtime/push | Média | Baixa (NoSQL vs. modelo relacional fiscal/contábil) |
| C. Stack própria (Node/Go + Postgres + WS + Redis) | Alta | Médio-alto | Ótima | Média | Alta, mas reimplementa tudo |

**Prós (A):** reaproveita o SQL já escrito, RLS multi-tenant nativa, Realtime por *Postgres Changes* e canais *broadcast* efêmeros, Auth e Edge Functions no mesmo lugar, free tier generoso (DNA de custo baixo).
**Contras (A):** Realtime tem limites de conexões/mensagens no free tier → exige throttling de GPS e canais efêmeros (tratado em D5); *vendor lock-in* parcial mitigado pelo adapter já existente.

**Decisão:** **Opção A.** Promover o Supabase a primário. O `js/supabase-service.js` deixa de ser "modo opcional" e passa a ser o caminho padrão; o `js/database.js` (local) é refatorado para **cache write-through + outbox** (ver D9/Resiliência), preservando o modo offline exigido pelo `AGENTS.md`.

---

### Decisão D2 — Modelo de multi-tenancy

**Pergunta:** como hospedar N lojas isoladas, mas com **descoberta cruzada** pelo consumidor?

| Opção | Isolamento | Descoberta cross-loja | Operação |
|-------|-----------|----------------------|----------|
| **A. Schema único + RLS por `restaurant_id` + views públicas de catálogo** | Forte (RLS) | Simples (views read-only) | Simples |
| B. Schema por tenant | Muito forte | Difícil (precisa federar buscas) | Complexa com Supabase |
| C. Banco por tenant | Máximo | Inviável p/ vitrine | Inviável aqui |

**Decisão:** **Opção A.** As políticas RLS de isolamento já começam em `supabase-migration.sql` (`user_tenant_isolation`, `menu_tenant_isolation`, `order_tenant_isolation`). Estendemos para todas as tabelas novas e adicionamos **políticas públicas read-only** (e/ou *views*) para o feed de descoberta: lojas `is_active = true` e itens `is_available = true` ficam legíveis sem autenticação; **escrita continua travada por tenant**. Resolução de tenant via parâmetro de rota / `slug` (subdomínio opcional).

---

### Decisão D3 — App de descoberta (consumidor)

**Pergunta:** onde mora a experiência "abrir o app e ver vários restaurantes perto de mim"?

**Decisão:** novo **`marketplace.html`** (vitrine) + **`client.html` parametrizado** (`?r=<restaurant_id>`) como página da loja. O `index.html` atual vira a *landing*/roteador.

- **`marketplace.html`**: geolocaliza o cliente (Geolocation API), lista **lojas abertas próximas** (distância por Haversine sobre `lat/lng` persistidos, ou PostGIS se habilitado), com busca, filtros (categoria, nota, tempo, taxa de entrega) e *card* por loja (logo, nota, ETA, taxa, "aberto/fechado").
- **`client.html`**: passa a receber `restaurant_id`, carrega cardápio/tema daquela loja, carrinho, checkout e **tela de acompanhamento** do pedido (status + mapa do entregador). O Foody AI continua, agora *scoped* à loja.
- **Conta do cliente**: cadastro/login (Supabase Auth), endereços salvos, histórico, avaliações.

Reuso máximo: o `client.html` já tem cardápio, carrinho, Nominatim e checkout — ganha apenas a dimensão "qual loja" e o acompanhamento ao vivo.

---

### Decisão D4 — Motor de despacho + **módulo do entregador**, restritos à frota do lojista (o diferencial)

**Pergunta:** como atribuir entregas **apenas** aos entregadores **daquela** loja, de forma justa e rápida — e dar ao lojista, ao entregador e ao cliente as ferramentas para **localizar** o motoboy e **organizar as filas**?

> Importante: o despacho ser do lojista **não elimina** o módulo logístico — ao contrário, **o módulo do entregador (app do motoboy) é peça central** do sistema. O que não construímos é o *pool compartilhado* do iFood (couriers de terceiros, folha de pagamento de entregadores, alocação cross-loja). A frota é da loja, mas o software de operação, localização e fila é responsabilidade da plataforma.

**Componentes:**

0. **Módulo do entregador (app do motoboy, `driver.html`)** — superfície operacional first-class da frota: ficar online/offline, **receber a corrida atribuída**, ver a **própria fila de corridas** (lote ordenado por TSP), navegar (Leaflet/OSRM), avançar a máquina de estados e **transmitir GPS ao vivo**. É o que o lojista provisiona para cada motoboy via QR (D7).
1. **Presença do entregador** — o `driver.html` envia *heartbeat* (online/offline + GPS) para uma tabela leve `driver_presence` (e/ou canal efêmero). Só entregadores `is_online = true` e `restaurant_id = <loja>` são candidatos.
2. **Política de atribuição (configurável por loja)** — `dispatch_policy`:
   - `manual` — caixa/dono atribui (fluxo atual, mantido como *fallback* sempre disponível);
   - `nearest` — entregador online mais próximo por Haversine (já implementado em `ai-engine.js`);
   - `round_robin` — fila justa: menor carga ativa, desempate por maior tempo ocioso.
   - **Default:** `nearest` com desempate por fila justa.
3. **Lotes (batching)** — um entregador pode levar vários pedidos; o **TSP guloso (Haversine + OSRM)** já existente ordena as paradas (`delivery_sequence`, `optimized_route_geojson` já estão no schema).
4. **Máquina de estados** — reusa o fluxo atual e o geofencing de 80 m:
   `queued → assigned → accepted → picked_up → delivering → arrived → delivered` (+ `auto-start` por afastamento >80 m).
5. **Reatribuição por timeout** — se o entregador não aceitar em *N* segundos (default 45 s), o pedido volta à fila e tenta o próximo candidato; `reassignment_count` audita o evento.
6. **Recuperação quando não há entregador próprio** (regra de backup do projeto) — `no_driver_policy` por loja: `hold` (segura na fila e alerta o dono) | `takeaway_only` (oferece retirada ao cliente) | `third_party` (extensão futura: Uber Direct/Lalamove como *overflow*, **fora do escopo desta fase**, mas o ponto de extensão fica desenhado).
7. **Organização de filas (três filas explícitas)** — o sistema gerencia e expõe: (a) **fila de despacho da loja** — pedidos prontos aguardando atribuição, ordenados por `orders.queue_position`; (b) **fila de corridas do entregador** — o lote do motoboy ordenado pelo TSP (`deliveries.delivery_sequence`); (c) **fila justa de entregadores** — quem é o próximo candidato, por menor carga (`active_deliveries`) e maior tempo ocioso. O lojista pode **reordenar/forçar** atribuições manualmente (sobrepõe a fila).
8. **Visibilidade dupla (lojista E cliente)** — **lojista** (`owner.html`/`cashier.html`): mapa de **toda a frota** ao vivo + estado das três filas, para localizar cada motoboy e gerir a operação; **entregador** (`driver.html`): a própria fila de corridas e a navegação; **cliente** (`client.html`): localiza **o seu** entregador e o ETA. O detalhamento técnico do streaming está em D5.

**Onde roda:** uma **Edge Function** `dispatch` (ou função Postgres + trigger) acionada quando o pedido entra em `ready`/`preparing`, **filtrando candidatos por `restaurant_id`** e gravando `deliveries.driver_id`. Toda decisão é registrada em `dispatch_events` (auditoria e futura otimização por ML — útil para o perfil de eng. de dados do time).

**Por que não um pool compartilhado:** seria reconstruir o iFood logístico (pagamento de couriers, alocação cross-loja, compliance trabalhista) — exatamente o que o pedido **exclui**. O filtro por `restaurant_id` no candidato é a linha que separa "marketplace de canal direto" de "operadora logística".

```mermaid
sequenceDiagram
    participant K as Cozinha (kitchen.html)
    participant DB as Supabase (orders/deliveries)
    participant DS as Edge Function: dispatch
    participant DP as driver_presence (frota da loja)
    participant D as Motoboy (driver.html)
    participant C as Cliente (client.html)

    K->>DB: status do pedido = "ready" (restaurant_id = R)
    DB-->>DS: trigger / Realtime (novo despacho da loja R)
    DS->>DP: candidatos WHERE restaurant_id = R AND is_online = true
    DS->>DS: política (nearest / round_robin) + Haversine
    DS->>DB: deliveries.driver_id = motoboy escolhido (assigned)
    DB-->>D: Realtime: nova corrida
    alt aceita em < 45s
        D->>DB: accepted -> picked_up -> delivering
        D-->>C: canal efêmero: GPS ao vivo + ETA
        D->>DB: delivered
    else timeout
        DS->>DB: reassignment_count++ ; volta à fila
        DS->>DP: tenta próximo candidato da loja R
    end
```

---

### Decisão D5 — Rastreamento ao vivo (cliente **e lojista** veem o entregador)

**Pergunta:** como **cliente e lojista** acompanham o motoboy no mapa sem estourar custo/DB?

| Opção | Custo/DB | Latência | Complexidade |
|-------|----------|----------|--------------|
| **A. Canal Realtime *broadcast* efêmero por entrega + checkpoint periódico em DB** | Baixo (sem gravação por ping) | Baixa | Média |
| B. Gravar cada ping em `driver_locations` e o cliente assinar a tabela | Alto (escrita por ping) | Baixa | Baixa |
| C. Serviço WebSocket/MQTT dedicado | Médio | Muito baixa | Alta (ops) |

**Decisão:** **Opção A.** Enquanto a entrega está `delivering`, o `driver.html` publica GPS (throttle 5–10 s) em um **canal efêmero** `track:<delivery_id>`; o `client.html` assina esse canal e plota no Leaflet com ETA (OSRM/Haversine). Um **checkpoint** em DB a cada ~60 s serve para auditoria/ETA e sobrevive a refresh. Isso controla o consumo do Realtime (premissa P8) e some com o problema de inchar a tabela de localização.

**Duas audiências, uma fonte:** o **cliente** assina apenas o canal do **seu** pedido. O **lojista** (`owner.html`/`cashier.html`) monta um **painel de frota ao vivo** combinando (i) `driver_presence` (posição de todos os motoboys online da loja) e (ii) os canais `track:*` das entregas ativas — vendo a frota inteira e as filas num único mapa. Assim, **lojista e cliente localizam o entregador em tempo real**, cada um com o escopo certo (toda a frota vs. o próprio pedido), sem custo extra de gravação por ping.

---

### Decisão D6 — Pagamentos e fluxo financeiro da taxa de 12%

> 🔄 **Revisada pelo [[docs/integrador/adr-0002-infra-propria-e-pagamento-iugu|ADR-0002]]:** o modelo final é **Iugu (split + BaaS)** com **revenue-share creditado** e **sem cobrança separada ao lojista** (os 12% deixam de ser fatura ao lojista e viram referência de conciliação). A análise abaixo fica como histórico da decisão.

**Pergunta:** como cobrar online (PIX/cartão) e materializar os 12% sem virar instituição de pagamento?

| Opção | Custódia do dinheiro | Compliance | Aderência ao "canal direto" |
|-------|----------------------|-----------|-----------------------------|
| **A. Lojista-direto (PSP do lojista) + plataforma fatura 12% (boleto/PIX)** | Lojista | Baixa p/ plataforma | **Alta** (já há `platform_invoices`) |
| B. Split de marketplace (plataforma intermedia e repassa) | Plataforma | Alta (marketplace de pagamentos) | Média |

**Decisão:** **Opção A como default.** Interface `PaymentGateway` (PIX dinâmico copia-e-cola/QR + cartão; Google Pay como acelerador de cartão, conforme `relatorio_executivo.md`), confirmada por **webhook** (igual ao diagrama já documentado). Cada lojista pluga seu PSP brasileiro (Mercado Pago / Pagar.me / Stone, etc.); a plataforma calcula e fatura os 12% mensalmente em `platform_invoices`. **Opção B fica documentada como upgrade** caso se queira centralizar o repasse no futuro. Isso mantém a plataforma fora da custódia de dinheiro (menor risco/PCI) e fiel ao posicionamento de baixo custo.

---

### Decisão D7 — Identidade e autenticação em escala

**Pergunta:** como autenticar clientes, lojistas/equipe e entregadores de várias lojas?

**Decisão:** **Supabase Auth** (e-mail/OTP/telefone/social). O `auth.uid()` mapeia para a linha de `users` (que já tem `role` + `restaurant_id`) — **as políticas RLS do schema já assumem `auth.uid()`**. O login *hardcoded* do dono sai. A **filiação de dispositivo por QR (existente)** é **mantida como segundo fator / vínculo de dispositivo** para os apps operacionais (garçom, cozinha, caixa, motoboy) — é um recurso forte e continua valendo, agora **sobre** a autenticação real.

---

### Decisão D8 — Notificações (push)

**Decisão:** **Web Push (VAPID)** para a PWA + **FCM** para Android (Capacitor). Eventos: cliente (mudou status / a caminho / entregue), lojista (novo pedido), entregador (nova corrida atribuída). In-app continua via Realtime. E-mail/WhatsApp ficam como canal secundário opcional.

---

## 5. Modelo de dados — deltas sobre `supabase-migration.sql`

Mantém todo o schema atual. Adições/ajustes (script `js/migrations/0002_marketplace.sql`, idempotente):

```sql
-- == D2/D3: descoberta e operação de marketplace ==
ALTER TABLE restaurants
    ADD COLUMN IF NOT EXISTS slug            VARCHAR(80) UNIQUE,           -- subdomínio/rota pública
    ADD COLUMN IF NOT EXISTS lat             NUMERIC(10,8),                -- geolocalização da loja
    ADD COLUMN IF NOT EXISTS lng             NUMERIC(11,8),
    ADD COLUMN IF NOT EXISTS is_active       BOOLEAN DEFAULT true,         -- aparece na vitrine?
    ADD COLUMN IF NOT EXISTS is_open         BOOLEAN DEFAULT false,        -- aceitando pedidos agora?
    ADD COLUMN IF NOT EXISTS opening_hours   JSONB,                        -- grade de horários
    ADD COLUMN IF NOT EXISTS delivery_radius_km NUMERIC(5,2) DEFAULT 5.0,
    ADD COLUMN IF NOT EXISTS min_order_value NUMERIC(10,2) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS prep_time_avg_min INTEGER DEFAULT 20,
    ADD COLUMN IF NOT EXISTS rating_avg      NUMERIC(3,2) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS rating_count    INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS logo_url        TEXT,
    ADD COLUMN IF NOT EXISTS cover_url       TEXT,
    ADD COLUMN IF NOT EXISTS dispatch_policy VARCHAR(20) DEFAULT 'nearest', -- nearest|round_robin|manual
    ADD COLUMN IF NOT EXISTS no_driver_policy VARCHAR(20) DEFAULT 'hold';   -- hold|takeaway_only|third_party

-- == D4: presença e operação da frota PRÓPRIA ==
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS is_online        BOOLEAN DEFAULT false,        -- motoboy disponível
    ADD COLUMN IF NOT EXISTS vehicle_type     VARCHAR(20) DEFAULT 'moto',
    ADD COLUMN IF NOT EXISTS active_deliveries INTEGER DEFAULT 0,           -- carga atual (fila justa)
    ADD COLUMN IF NOT EXISTS push_token       TEXT;

CREATE TABLE IF NOT EXISTS driver_presence (
    driver_id      UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    restaurant_id  UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE, -- trava de frota própria
    is_online      BOOLEAN DEFAULT false NOT NULL,
    last_lat       NUMERIC(10,8),
    last_lng       NUMERIC(11,8),
    active_deliveries INTEGER DEFAULT 0,
    last_seen      TIMESTAMPTZ DEFAULT now()
);

-- == D4: enriquecimento do ciclo de entrega ==
ALTER TABLE deliveries
    ADD COLUMN IF NOT EXISTS assigned_at        TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS accepted_at        TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS picked_up_at       TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS reassignment_count INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS assignment_strategy VARCHAR(20),
    ADD COLUMN IF NOT EXISTS eta_minutes        INTEGER;

-- == D4: auditoria de despacho (analytics / futura otimização ML) ==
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

-- == D3: cliente do marketplace ==
ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS customer_id       UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS assigned_driver_id UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS eta_minutes       INTEGER;

CREATE TABLE IF NOT EXISTS customer_addresses (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    label       VARCHAR(40),
    address     JSONB NOT NULL,
    lat         NUMERIC(10,8),
    lng         NUMERIC(11,8),
    is_default  BOOLEAN DEFAULT false
);

CREATE TABLE IF NOT EXISTS ratings (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id       UUID UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
    restaurant_id  UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    driver_id      UUID REFERENCES users(id) ON DELETE SET NULL,
    customer_id    UUID REFERENCES users(id) ON DELETE SET NULL,
    stars_restaurant SMALLINT CHECK (stars_restaurant BETWEEN 1 AND 5),
    stars_delivery   SMALLINT CHECK (stars_delivery BETWEEN 1 AND 5),
    comment        TEXT,
    created_at     TIMESTAMPTZ DEFAULT now()
);

-- == Índices de performance (vitrine, despacho, rastreio) ==
CREATE INDEX IF NOT EXISTS idx_restaurants_geo      ON restaurants (lat, lng) WHERE is_active;
CREATE INDEX IF NOT EXISTS idx_orders_rest_status   ON orders (restaurant_id, status);
CREATE INDEX IF NOT EXISTS idx_deliveries_rest      ON deliveries (driver_id, status);
CREATE INDEX IF NOT EXISTS idx_presence_rest_online ON driver_presence (restaurant_id, is_online);

-- == RLS: vitrine pública (somente leitura) sem quebrar o isolamento de escrita ==
CREATE POLICY public_discovery_restaurants ON restaurants
    FOR SELECT USING (is_active = true);
CREATE POLICY public_discovery_menu ON menu_items
    FOR SELECT USING (is_available = true);

ALTER TABLE driver_presence    ENABLE ROW LEVEL SECURITY;
ALTER TABLE dispatch_events    ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE ratings            ENABLE ROW LEVEL SECURITY;

-- Frota: cada loja só enxerga/mexe na própria presença de entregadores
CREATE POLICY presence_tenant_isolation ON driver_presence
    FOR ALL USING (restaurant_id = (SELECT restaurant_id FROM users WHERE id = auth.uid()));
```

> Observação fiscal/contábil: os *triggers* existentes (`process_order_accounting`, `auto_create_delivery`) e as tabelas `nfce_invoices`/`platform_invoices` permanecem válidos — a comissão de 12% e o imposto de 6% continuam calculados no banco.

---

## 6. Visão de componentes (arquitetura alvo)

```mermaid
graph TD
    subgraph Consumo["📱 Consumidor"]
        MKT[marketplace.html<br/>descoberta por geolocalização]
        CLI[client.html?r=ID<br/>menu, carrinho, checkout, rastreio]
    end
    subgraph Loja["🏪 Operação da Loja (por tenant)"]
        OWN[owner.html<br/>dashboard, políticas, frota]
        CASH[cashier.html<br/>PDV, caixa, NFC-e]
        KIT[kitchen.html<br/>kanban]
        WAI[waiter.html<br/>mesas]
    end
    subgraph Frota["🛵 Frota PRÓPRIA da Loja"]
        DRV[driver.html<br/>presença, corrida, navegação, GPS]
    end
    subgraph Cloud["☁️ Supabase (multi-tenant)"]
        PG[(Postgres + RLS)]
        RT[Realtime: Postgres Changes + canais efêmeros]
        AUTH[Auth: cliente/lojista/entregador]
        EF[Edge Functions: dispatch, pagamento, webhook, NFC-e]
        ST[Storage: logos, fotos]
    end
    subgraph Ext["🌐 Serviços externos"]
        OSRM[OSRM / Nominatim]
        PSP[PSP do lojista: PIX/cartão]
        PUSH[Web Push / FCM]
        SEFAZ[Provedor NFC-e / SEFAZ]
    end

    MKT --> PG
    CLI --> PG
    CLI -. assina meu pedido .-> RT
    OWN --> PG
    OWN -. assina mapa de frota .-> RT
    CASH --> PG
    KIT -. assina .-> RT
    DRV -- heartbeat GPS + corrida --> RT
    DRV --> PG
    PG <--> RT
    AUTH --- PG
    EF --> PG
    EF --> PSP
    EF --> SEFAZ
    EF --> PUSH
    DRV --> OSRM
    CLI --> OSRM
    CASH --> SEFAZ

    LocalCache["💾 Cache offline-first<br/>(LocalStorage/IndexedDB + outbox)"]
    CASH -. fallback .-> LocalCache
    KIT -. fallback .-> LocalCache
    DRV -. fallback .-> LocalCache
```

---

## 7. Resiliência, backup e recuperação (regra inegociável do projeto)

- **Offline-first na loja:** `database.js` vira **cache write-through + outbox**. Se a internet cair, a operação interna (garçom → cozinha → caixa) continua em `LocalStorage`/IndexedDB e **ressincroniza** ao reconectar. Isso preserva literalmente a cláusula do `AGENTS.md`: *"se a internet cair, a operação interna continua funcionando"*.
- **Idempotência:** toda escrita carrega `id` gerado no cliente (UUID) → reenvio da outbox não duplica (UPSERT por PK).
- **Backups de dados:** Supabase com backup diário (Pro) / `pg_dump` agendado (free) + *point-in-time recovery* quando no Pro; o cache local funciona como **última linha de continuidade**.
- **Rollback de código:** mantém a Lei de Fluxo — **tag git por release** (`v2.0.0`, `v2.1.0`, …) e *preview* de PR no Render, permitindo voltar atrás rápido.
- **Degradação graciosa do despacho:** sem entregador online → `no_driver_policy` (segura/retirada) em vez de falhar; sem nuvem → modo local; sem OSRM → cai para rota reta por Haversine (já existe).

---

## 8. Plano de migração faseado (reversível, com feature-flags)

| Fase | Entrega | Marco/versão | Reversibilidade |
|------|---------|--------------|-----------------|
| **F0 — Fundações** | Desmontar `rest-001` *hardcoded*; ligar Supabase como primário; Supabase Auth; validar RLS multi-tenant; refatorar `database.js` p/ cache+outbox | v2.0.0 | Flag `cloud_primary`; sem flag, volta ao modo local atual |
| **F1 — Vitrine** | `restaurants` com geo + `marketplace.html` (descoberta) + `client.html` por `restaurant_id` + contas de cliente | v2.1.0 | Vitrine isolada; apps de loja seguem iguais |
| **F2 — Despacho frota-própria + rastreio** | `driver_presence`, atribuição `manual/nearest/round_robin`, reatribuição por timeout, canal de GPS ao vivo p/ o cliente | v2.2.0 | Política `manual` reproduz o fluxo atual |
| **F3 — Pagamentos + fiscal real** | `PaymentGateway` (PIX dinâmico + cartão), webhooks, faturamento 12% em `platform_invoices`, NFC-e via provedor | v2.3.0 | *Feature-flag* por loja; cai para "dinheiro/simulado" |
| **F4 — Confiança & inteligência** | `ratings`, push (VAPID/FCM), endereços salvos, analytics de `dispatch_events` e otimização de despacho | v2.4.0 | Aditivo, sem quebrar fluxos |

Cada fase segue a Lei de Fluxo: `implementation_plan.md` → `todo/plans` + `todo/tasks` → `walkthrough.md` → `CHANGELOG.md` → READMEs → `docs/*` (bilíngue) → tag git.

---

## 9. Consequências

**Fica mais fácil:**
- Vender para **muitas lojas** (multi-tenant real) e o cliente final **descobrir** restaurantes — deixa de ser sistema de uma loja.
- Operar **multi-dispositivo / multi-cidade** (nuvem primária) em vez de uma máquina só.
- Acompanhar a entrega **ao vivo** e cobrar online com fluxo de 12% claro.
- Evoluir o despacho com dados (`dispatch_events`) — terreno fértil para o time de dados/IA.

**Fica mais difícil / novo custo:**
- Passa a haver **operação de nuvem** (limites de Realtime, RLS, backups, observabilidade) que antes não existia.
- **Segurança** sobe de importância: RLS correto, Auth, webhooks de pagamento assinados.
- **Custo** deixa de ser estritamente zero (free tier cobre o início; cresce com volume).

**O que vamos precisar revisitar:**
- Throttling de GPS e *sharding* de canais Realtime quando o volume subir (P1/P8).
- Possível PostGIS se a busca geográfica crescer.
- Decisão D6 (lojista-direto vs. split) se o negócio quiser centralizar o repasse.
- *Overflow* para courier de terceiro (D4) se algum lojista pedir rede de apoio fora da própria frota.

---

## 10. Riscos e mitigações

| Risco | Sev. | Mitigação |
|-------|------|-----------|
| Vazamento cross-tenant por RLS mal configurada | Alta | Testes automatizados de isolamento por tenant; *deny by default*; revisão das policies novas |
| Estouro de limite do Realtime (GPS) | Média | Canais efêmeros + throttle 5–10 s + GPS só em `delivering` (D5) |
| Loja sem entregador online deixa pedido parado | Média | `no_driver_policy` (hold/retirada) + alerta ao dono (D4) |
| Webhook de pagamento forjado | Alta | Assinatura/HMAC do PSP verificada em Edge Function; confirmação só por webhook |
| Regressão do modo offline (quebra a Lei do AGENTS.md) | Alta | Cache write-through + outbox + suíte de teste do fluxo garçom→cozinha→caixa sem rede |
| Lock-in Supabase | Baixa | Lógica de acesso isolada no adapter (`supabase-service.js`); modelo é Postgres puro |

---

## 11. Action items

1. [ ] **F0**: criar `js/migrations/0002_marketplace.sql` (seção 5) e aplicar no Supabase; parametrizar `restaurant_id` (remover `rest-001` *hardcoded* de `database.js` e do filtro Realtime).
2. [ ] **F0**: refatorar `js/database.js` para cache write-through + outbox idempotente; flag `cloud_primary`.
3. [ ] **F0**: integrar Supabase Auth e mapear `auth.uid()` → `users` (remover login *hardcoded* do dono).
4. [ ] **F1**: construir `marketplace.html` (descoberta por geolocalização) e parametrizar `client.html` por `restaurant_id`.
5. [ ] **F2**: implementar Edge Function `dispatch` (candidatos `WHERE restaurant_id = R AND is_online`), políticas, reatribuição por timeout e as **três filas** (despacho/corridas/fila justa); `driver_presence`.
6. [ ] **F2**: evoluir o **módulo do entregador** (`driver.html`): online/offline, corrida atribuída, **fila de corridas** (TSP) e transmissão de GPS.
7. [ ] **F2**: canal efêmero `track:<delivery_id>` (GPS) + plot no `client.html` (meu pedido) **e painel de frota ao vivo no `owner.html`/`cashier.html`** (toda a frota + filas) com ETA.
8. [ ] **F3**: interface `PaymentGateway` (PIX dinâmico + cartão) + webhook + faturamento 12% (`platform_invoices`); NFC-e via provedor.
9. [ ] **F4**: `ratings`, push (VAPID/FCM), endereços salvos, painel de `dispatch_events`.
10. [ ] **Transversal**: testes de isolamento RLS por tenant + teste do modo offline; tags git por fase.

---

## 🔗 Links relacionados (Obsidian)
- [[docs/integrador/arquitetura_e_sincronizacao|Arquitetura e Sincronização atual (v1.x)]]
- [[docs/motorista/rastreamento_gps_e_rotas|GPS, Geofencing e TSP do motoboy]]
- [[docs/relatorio_executivo|Relatório Executivo & estratégia de pagamento]]
- [[todo/plans/marketplace-frota-propria|Plano de execução do Marketplace]]
- [[todo/tasks/tarefa5_marketplace|Checklist técnico do Marketplace]]
- Versão em inglês: [[docs/integrador/adr-0001-marketplace-frota-propria-en|ADR-0001 (EN)]]
