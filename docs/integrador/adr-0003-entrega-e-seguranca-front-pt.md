# ADR-0003: Entrega e segurança do front-end (edge/CDN, build, CSP/nonce, criptografia, controle)

**Status:** Proposto
**Data:** 2026-06-22
**Decisores:** Rogério (Dono / Arquitetura), engenharia FoodFlow
**Relação:** complementa [[docs/integrador/adr-0001-marketplace-frota-propria|ADR-0001]] e [[docs/integrador/adr-0002-infra-propria-e-pagamento-iugu|ADR-0002]] (infra própria)
**Versão alvo:** 2.0.0 (Fase 0 — endurecimento)

---

## 0. TL;DR

O front hoje é **HTML cru com scripts/estilos inline**, bibliotecas vindas de **CDN público sem SRI**, **sem build**, **sem CSP nem cabeçalhos de segurança** e **sem assinatura/anti-replay** nas chamadas. Para um app que move pedido e pagamento, isso precisa subir de nível. Este ADR define seis decisões:

1. **Pipeline de build/assets** — bundle, minify, *tree-shake*, **content-hash** (fingerprint), **SRI** automático, libs self-hosted (sai do CDN público).
2. **Camada de edge/CDN + workers** — TLS, cache, **injeção de nonce**, cabeçalhos de segurança, rate-limit, WAF e bot mitigation. Na infra própria (ASN/DC) com OpenResty, opcionalmente Cloudflare/Fastly à frente.
3. **CSP estrita + nonce + Trusted Types** — `nonce-{rnd}` + `strict-dynamic`, `object-src 'none'`, `base-uri 'none'`, mais o baseline OWASP de headers.
4. **Criptografia em todas as transações** — TLS 1.3 + HSTS preload, **mTLS** edge↔origem↔serviços, **assinatura HMAC + timestamp + nonce (anti-replay)** e **idempotency-key** nas mutações, criptografia de campos sensíveis em repouso.
5. **Ofuscação/anti-tamper** — minify sempre + ofuscação dos *bundles* sensíveis (auth/pagamento), com a ressalva honesta: ofuscação é **dissuasão/proteção de IP**, não fronteira de segurança.
6. **Mecanismos de controle** — rate-limit, WAF (OWASP CRS), bot/CAPTCHA, **atestação de dispositivo** (evolução do QR atual), autorização por claims+RLS, auditoria, rotação de chaves e CSP report-to.

Rollout sem quebrar nada: CSP em **report-only** primeiro, depois enforce; modo offline-first preservado.

---

## 1. Contexto — o que está fraco hoje

| Área | Situação atual | Risco |
|------|----------------|-------|
| Scripts | Inline em todas as 7 páginas | Impede CSP estrita; superfície de XSS |
| Bibliotecas | Leaflet/Chart.js/supabase-js de CDN público, sem SRI | Supply-chain (CDN comprometido injeta código) |
| Build | Nenhum (arquivos servidos crus) | Sem minify/fingerprint/cache imutável/SRI |
| Cabeçalhos | Só `Cache-Control`/CORS `*` nos hosts estáticos | Sem CSP/HSTS/COOP/COEP/Permissions-Policy |
| Transações | TLS do provedor; sem assinatura/anti-replay | Replay, adulteração, CSRF |
| Segredos | `window.SUPABASE_KEY` e afins no HTML | Aceitável p/ ANON_KEY; nunca p/ segredo |
| Controle | Filiação por QR (bom), mas sem rate-limit/WAF/bot | Abuso, brute force, scraping |

Nada disso impede o protótipo de rodar; tudo isso impede ir a produção com pagamento.

---

## 2. Premissas

- Infra própria (DC + ASN) — favorece **edge self-hosted** (ADR-0002).
- Manter **offline-first** (ADR-0001): o endurecimento não pode quebrar o modo local.
- DNA de custo: preferir OSS (OpenResty/Nginx, javascript-obfuscator, vite/esbuild) e self-host de libs.
- Pagamento já tokeniza cartão na Iugu (PCI fora do app) — aqui tratamos do resto do canal.

---

## 3. Decisão DA — Pipeline de build e assets

**Decisão:** introduzir build com **Vite/esbuild** gerando `/dist`:

- **Bundle + tree-shake + minify** (Terser) de todo o JS/CSS.
- **Content-hash** no nome (`app.9f3a1c.js`) → cache **imutável** (`Cache-Control: public,max-age=31536000,immutable`) e *cache-busting* automático.
- **SRI** (`integrity="sha384-…"`) gerado no build para todo `<script>`/`<link>`.
- **Self-host das libs** (Leaflet, Chart.js, supabase-js, iugu.js quando permitido) — sai do CDN público; o que tiver de ficar em CDN vai **com SRI + `crossorigin`**.
- **Extrair os scripts inline** das 7 páginas para módulos — pré-requisito da CSP estrita (DC).
- **Source maps privados** (não publicados).
- *Bundles* separados para superfícies sensíveis (`auth`, `payments`) — habilita ofuscação seletiva (DE).

---

## 4. Decisão DB — Edge/CDN + workers

**Pergunta:** onde aplicar TLS, cache, nonce, headers, rate-limit, WAF, bot?

| Opção | Prós | Contras |
|-------|------|---------|
| **A. Edge self-hosted no ASN/DC (OpenResty/Nginx+Lua, Varnish)** | Custo/controle; anycast pelo próprio ASN; dado em casa | Você opera WAF/bot/regras |
| B. Cloudflare à frente (Workers, WAF, Turnstile, bot) | Controles prontos, anycast global, DDoS | Dependência externa; dado trafega por terceiro |
| C. Fastly Compute (toolkit já disponível no ambiente) | Edge programável (VCL/WASM), performático | Curva/idioma próprios |

**Decisão:** **A como base** (OpenResty na borda do seu ASN faz TLS, cache, **injeção de nonce**, cabeçalhos, rate-limit e regras), com **B opcional à frente** se quiser WAF/bot/Turnstile e DDoS gerenciados sem construir. O "worker" de borda:

- injeta **nonce por requisição** no HTML e nos headers;
- aplica os **cabeçalhos de segurança** (seção 6);
- faz **rate-limit** e **bot challenge** em rotas sensíveis (login, checkout, dispatch);
- termina **TLS 1.3** e fala com a origem por **mTLS**.

Exemplo (Cloudflare Worker — equivalente em OpenResty via `header_filter_by_lua`):

```js
// edge/worker.js — injeta nonce + CSP + headers (HTMLRewriter)
export default {
  async fetch(request, env, ctx) {
    const nonce = btoa(crypto.getRandomValues(new Uint8Array(16)).join("")).slice(0, 24);
    const resp = await fetch(request);
    const csp = [
      `default-src 'self'`,
      `script-src 'nonce-${nonce}' 'strict-dynamic' https: 'unsafe-inline'`,
      `style-src 'self' 'nonce-${nonce}'`,
      `img-src 'self' https: data:`,
      `connect-src 'self' https://api.seudominio.com.br`,
      `object-src 'none'`, `base-uri 'none'`, `frame-ancestors 'none'`,
      `require-trusted-types-for 'script'`,
      `report-to csp-endpoint`
    ].join("; ");
    const out = new HTMLRewriter()
      .on("script,style", { element(e) { e.setAttribute("nonce", nonce); } })
      .transform(resp);
    const h = new Headers(out.headers);
    h.set("Content-Security-Policy", csp);
    h.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
    h.set("Cross-Origin-Opener-Policy", "same-origin");
    h.set("Cross-Origin-Embedder-Policy", "require-corp");
    h.set("X-Content-Type-Options", "nosniff");
    h.set("Referrer-Policy", "strict-origin-when-cross-origin");
    h.set("Permissions-Policy", "geolocation=(self), camera=(), microphone=(), payment=(self)");
    return new Response(out.body, { status: out.status, headers: h });
  }
};
```

---

## 5. Decisão DC — CSP estrita + nonce + Trusted Types

**Decisão:** CSP **baseada em nonce** com `strict-dynamic` (a abordagem recomendada pela web.dev/Google e OWASP), aplicada pela borda (DB):

```
Content-Security-Policy:
  script-src 'nonce-{aleatório-por-request}' 'strict-dynamic' https: 'unsafe-inline';
  object-src 'none'; base-uri 'none'; require-trusted-types-for 'script';
```

- `'unsafe-inline'`/`https:` são **ignorados** por navegadores que entendem `strict-dynamic` (servem só de fallback) — sem perda de segurança.
- **Trusted Types** (`require-trusted-types-for 'script'`) fecha DOM-XSS (`innerHTML` etc.) — exige adaptar pontos do código que escrevem HTML.
- **Pré-requisito:** extrair scripts inline (DA) e dar nonce aos que sobrarem.
- **Geolocation** (motoboy/cliente) continua via `Permissions-Policy: geolocation=(self)`.

---

## 6. Cabeçalhos de segurança (baseline OWASP)

```
Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
Content-Security-Policy: <ver DC>
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
Cross-Origin-Resource-Policy: same-origin
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: geolocation=(self), camera=(), microphone=(), payment=(self)
Report-To: {"group":"csp-endpoint","max_age":10886400,"endpoints":[{"url":"https://api.seudominio.com.br/csp-report"}]}
```

CSP primeiro em **`Content-Security-Policy-Report-Only`** (coleta violações sem bloquear), depois vira enforce.

---

## 7. Decisão DD — Criptografia em todas as transações

Além do TLS, "criptografia/integridade em toda transação" significa **autenticar e proteger cada mutação**:

- **Transporte:** TLS 1.3 obrigatório, **HSTS preload**, OCSP stapling; **mTLS** entre edge↔origem↔serviços internos.
- **Assinatura de requisição:** cada chamada de escrita leva `X-Timestamp`, `X-Nonce` e `X-Signature = HMAC-SHA256(secret_da_sessão, método+path+corpo+timestamp+nonce)`. O servidor rejeita assinatura inválida, timestamp fora de janela (±5 min) ou **nonce repetido** (anti-replay, nonce guardado em cache curto).
- **Idempotência:** `Idempotency-Key` (UUID) por mutação — casa com o outbox do `sync-engine` (ADR-0001) e evita cobrança/pedido duplicado.
- **Campos sensíveis em repouso:** criptografia a nível de campo (libsodium/age) para dados pessoais; chaves no **vault** (não no JS). Cartão **nunca** trafega — token Iugu (ADR-0002).
- **Segredos:** no front só a `ANON_KEY` (pública). `SERVICE_ROLE_KEY`/`IUGU_API_TOKEN`/HMAC ficam no servidor/vault.

---

## 8. Decisão DE — Ofuscação e anti-tamper (com honestidade técnica)

**Decisão:** **minificar sempre** e **ofuscar os bundles sensíveis** (`auth`, `payments`) com `javascript-obfuscator` (control-flow flattening, string array, *self-defending*, anti-debug).

Ressalva que faz parte da decisão: **ofuscação é dissuasão e proteção de propriedade intelectual, não é fronteira de segurança.** Qualquer segredo embutido no front é extraível. A proteção real vem de: **autoridade no servidor** (validação/autorização sempre no backend), **CSP + SRI**, **assinatura/anti-replay** (DD) e **RLS** (ADR-0001). A ofuscação some no `auth`/`payments` para elevar o custo de engenharia reversa, com custo de performance — por isso seletiva, não global.

---

## 9. Decisão DF — Mecanismos de controle

- **Rate-limiting** na borda + origem (por IP, por dispositivo, por rota) — agressivo em login/checkout/dispatch.
- **WAF** com OWASP Core Rule Set (ModSecurity no OpenResty, ou Cloudflare/Fastly).
- **Bot mitigation / CAPTCHA** (Turnstile/hCaptcha) nas rotas públicas sensíveis.
- **Atestação de dispositivo:** evoluir a filiação por QR (já existente) para **token de dispositivo assinado** (chave por aparelho), exigido nas chamadas dos apps operacionais — vira 2º fator de canal.
- **Autorização:** claims do JWT (Supabase Auth) + **RLS** por tenant (ADR-0001) — *deny by default*.
- **Observabilidade de segurança:** logs de auditoria, **CSP report-to**, detecção de anomalia (picos de erro/assinatura inválida), alertas.
- **Rotação de chaves** (HMAC de sessão, JWT, tokens Iugu) e *secrets management* (vault).

---

## 10. Modelo de ameaças × controle

| Ameaça | Controle principal |
|--------|--------------------|
| XSS (inline/3rd-party) | CSP nonce+strict-dynamic, Trusted Types, SRI |
| Supply-chain de CDN | Self-host + SRI + COEP/CORP |
| Replay/adulteração de request | Assinatura HMAC + nonce + timestamp + idempotency |
| CSRF | SameSite cookies + assinatura + COOP |
| Roubo de credenciais de cartão | Tokenização Iugu (cartão nunca no canal) |
| Abuso/scraping/brute force | Rate-limit + WAF + bot challenge |
| Sessão/dispositivo clonado | Atestação de dispositivo assinada + RLS |
| Engenharia reversa do front | Ofuscação seletiva (dissuasão) + autoridade no servidor |

---

## 11. Rollout faseado (sem quebrar nada)

1. **Headers + HSTS + SRI + self-host de libs** (baixo risco, ganho imediato).
2. **Build pipeline** (`/dist`) + extrair scripts inline.
3. **CSP em report-only** → coletar violações → **enforce** + Trusted Types.
4. **Assinatura/anti-replay + idempotency** nas mutações; mTLS interno.
5. **WAF + rate-limit + bot + atestação de dispositivo.**
6. **Ofuscação seletiva** dos bundles sensíveis.

Cada fase atrás de flag, com tag git (Lei de Fluxo) e modo offline preservado.

---

## 12. Consequências

**Fica mais fácil:** ir a produção com pagamento; resistir a XSS/supply-chain/replay; auditar; passar em *security scan* (OWASP headers, observatory).
**Fica mais difícil/novo:** build deixa de ser "abrir o HTML" (passa a ter etapa de compilação); CSP estrita exige disciplina (nada de inline solto); ofuscação custa performance nos bundles sensíveis.
**A revisitar:** afinar CSP conforme libs; calibrar rate-limits; decidir Cloudflare/Fastly à frente conforme volume/DDoS.

---

## 13. Action items

1. [ ] Borda (OpenResty no ASN) com **cabeçalhos OWASP + HSTS preload** e CSP **report-only**.
2. [ ] Build **Vite/esbuild** → `/dist` (minify, content-hash, **SRI**), self-host de libs, extrair scripts inline.
3. [ ] Ligar CSP **nonce + strict-dynamic + Trusted Types** (enforce) após zerar violações.
4. [ ] Assinatura **HMAC + nonce + timestamp + Idempotency-Key** nas mutações; **mTLS** interno.
5. [ ] **WAF (OWASP CRS) + rate-limit + bot/Turnstile**; evoluir QR → **token de dispositivo assinado**.
6. [ ] **Ofuscação seletiva** (`auth`/`payments`) no build; source maps privados.
7. [ ] Endpoint **/csp-report** + dashboards de violação/anomalia; rotação de chaves no vault.

---

## 🔗 Links relacionados (Obsidian)
- [[docs/integrador/adr-0001-marketplace-frota-propria|ADR-0001 — Marketplace com Frota Própria]]
- [[docs/integrador/adr-0002-infra-propria-e-pagamento-iugu|ADR-0002 — Infra Própria + Pagamento Iugu]]
- [[docs/integrador/arquitetura_e_sincronizacao|Arquitetura e Sincronização atual]]
- Versão em inglês: [[docs/integrador/adr-0003-entrega-e-seguranca-front-en|ADR-0003 (EN)]]
