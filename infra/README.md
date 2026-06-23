# 🚀 Infra FoodFlow — Instalação na nuvem própria (Fase 0, ambiente de testes)

Runbook para subir o **backbone self-hosted (Supabase OSS)** no servidor da nuvem própria e começar os testes do FoodFlow 2.0. Base: [[../docs/integrador/adr-0002-infra-propria-e-pagamento-iugu-pt|ADR-0002]].

> Stack que sobe: **Postgres + Auth (GoTrue) + API (PostgREST) + Realtime + Storage + Studio + Kong (gateway) + Supavisor (pooler)**, mais um **Caddy** (deste repo) servindo os apps e o HTTPS. Tudo em contêiner, na sua máquina.

---

## 0. Pré-requisitos

| Item | Mínimo (teste) | Recomendado |
|------|----------------|-------------|
| CPU | 2 vCPU | 4 vCPU |
| RAM | 8 GB | 16 GB |
| Disco | 50 GB SSD | 100 GB SSD |
| SO | Ubuntu 22.04/24.04 LTS | idem |
| Rede | portas **80** e **443** públicas; DNS de `app.` e `api.` apontando para o IP | ASN/BGP próprio para HA |

**Não exponha** as portas do Postgres (5432) e do pooler (6543) à internet — só 80/443 entram.

---

## 1. Instalar Docker

```bash
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker "$USER"   # reentrar na sessão depois
docker compose version            # confirmar o plugin compose
```

---

## 2. Clonar o Supabase OSS e o FoodFlow

```bash
# Supabase (clone raso) e diretório do projeto
git clone --depth 1 https://github.com/supabase/supabase
mkdir -p /opt/supabase-project
cp -rf supabase/docker/* /opt/supabase-project
cp supabase/docker/.env.example /opt/supabase-project/.env

# FoodFlow (seus apps + migrações + infra)
git clone <URL_DO_SEU_REPO_FOODFLOW> /opt/food-flow-system
```

---

## 3. Configurar segredos e domínios (`.env`)

```bash
cd /opt/supabase-project

# Gera JWT_SECRET, ANON_KEY e SERVICE_ROLE_KEY automaticamente
sh ./utils/generate-keys.sh        # siga as instruções e cole os valores no .env
```

Edite o `/opt/supabase-project/.env` e **troque os padrões** (mínimo indispensável):

```env
POSTGRES_PASSWORD=<senha-forte>
JWT_SECRET=<gerado>
ANON_KEY=<gerado>
SERVICE_ROLE_KEY=<gerado>
DASHBOARD_USERNAME=<login-do-studio>
DASHBOARD_PASSWORD=<senha-do-studio>
SECRET_KEY_BASE=<aleatório-64>
VAULT_ENC_KEY=<aleatório-32>
PG_META_CRYPTO_KEY=<aleatório-32>

SUPABASE_PUBLIC_URL=https://api.seudominio.com.br
API_EXTERNAL_URL=https://api.seudominio.com.br
SITE_URL=https://app.seudominio.com.br
```

Acrescente ao **final do mesmo `.env`** as variáveis do overlay (modelo em `infra/.env.foodflow.example`):

```env
FOODFLOW_DOMAIN=app.seudominio.com.br
API_DOMAIN=api.seudominio.com.br
FOODFLOW_DIR=/opt/food-flow-system
```

Copie os arquivos de borda do FoodFlow para dentro do projeto:

```bash
cp /opt/food-flow-system/infra/docker-compose.foodflow.yml /opt/supabase-project/
cp /opt/food-flow-system/infra/Caddyfile                  /opt/supabase-project/
```

---

## 4. Subir o stack

```bash
cd /opt/supabase-project
docker compose pull
docker compose -f docker-compose.yml -f docker-compose.foodflow.yml up -d
docker compose ps          # tudo "healthy/running"?
```

O Caddy emite os certificados HTTPS de `app.` e `api.` automaticamente (pode levar ~1 min na 1ª vez).

---

## 5. Aplicar o schema + migrações

```bash
cd /opt/supabase-project          # para usar o container "db"
COMPOSE_DIR=/opt/supabase-project /opt/food-flow-system/infra/apply-migrations.sh
```

Aplica, na ordem: `js/supabase-migration.sql` (base) → `0002_marketplace.sql` → `0003_payments.sql`.
Alternativa por host (via pooler): `export DATABASE_URL="postgres://postgres.<POOLER_TENANT_ID>:<POSTGRES_PASSWORD>@api.seudominio.com.br:5432/postgres"` e rode o mesmo script.

---

## 6. Conectar os apps à nuvem

```bash
cp /opt/food-flow-system/infra/foodflow-config.js /opt/food-flow-system/js/config.js
# edite js/config.js: SUPABASE_URL = https://api.seudominio.com.br  e  SUPABASE_KEY = ANON_KEY
```

Em cada página HTML, **antes** de `js/supabase-service.js`, inclua:

```html
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
<script src="js/config.js"></script>
```

Sem essas variáveis o sistema continua no **modo local** (offline) — a troca é retrocompatível.

---

## 7. Smoke test (validar)

```bash
# API responde? (use a ANON_KEY)
curl -s -H "apikey: <ANON_KEY>" https://api.seudominio.com.br/rest/v1/restaurants?select=id | head

# Studio (painel) — abrir no navegador e logar com DASHBOARD_USERNAME/PASSWORD
#   https://api.seudominio.com.br  (rota do Studio via Kong)

# Apps do FoodFlow
#   https://app.seudominio.com.br
```

Checklist: contêineres `running` → migrações aplicadas sem erro → `curl` da API retorna JSON → Studio abre → app carrega cardápio da nuvem.

---

## 8. Backup (ativar já no teste)

```bash
chmod +x /opt/food-flow-system/infra/backup.sh
sudo crontab -e
# linha (diário às 3h):
0 3 * * * COMPOSE_DIR=/opt/supabase-project /opt/food-flow-system/infra/backup.sh >> /var/log/foodflow-backup.log 2>&1
```

Produção: somar **PITR** (pgBackRest/WAL-G) + **réplica** + cópia **offsite** (ADR-0002 §3).

---

## 9. Hardening mínimo

```bash
sudo ufw default deny incoming && sudo ufw allow OpenSSH
sudo ufw allow 80,443/tcp && sudo ufw enable
```

- Trocar **todos** os segredos padrão do `.env` (feito no passo 3).
- Studio protegido pelo login `DASHBOARD_*` (já via Kong).
- Postgres/pooler **sem** porta pública.
- `SERVICE_ROLE_KEY` só no servidor; no front, **apenas** `ANON_KEY`.

---

## 10. Rollback / recuperação

```bash
# desfazer migrações (ordem inversa)
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f /opt/food-flow-system/js/migrations/0003_payments_rollback.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f /opt/food-flow-system/js/migrations/0002_marketplace_rollback.sql

# derrubar o stack (preserva volumes/dados)
docker compose -f docker-compose.yml -f docker-compose.foodflow.yml down

# restaurar de backup
gunzip -c /var/backups/foodflow/foodflow-AAAAMMDD-HHMMSS.sql.gz | \
  docker compose exec -T db psql -U postgres -d postgres
```

---

## Arquivos deste diretório

| Arquivo | Função |
|---------|--------|
| `docker-compose.foodflow.yml` | Overlay: Caddy servindo apps + proxy da API (Kong) |
| `Caddyfile` | Roteamento HTTPS de `app.` e `api.` |
| `.env.foodflow.example` | Variáveis adicionais do overlay (+ checklist de segredos) |
| `apply-migrations.sh` | Aplica schema base + 0002 + 0003 na ordem |
| `backup.sh` | pg_dump comprimido com retenção (cron) |
| `foodflow-config.js` | Aponta os apps para a nuvem (`window.SUPABASE_URL/KEY`) |

> Versão EN deste runbook fica pendente (lei bilíngue do `AGENTS.md`) — gero sob demanda.
