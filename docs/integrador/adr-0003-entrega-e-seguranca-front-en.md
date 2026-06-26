# ADR-0003: Front-end delivery & security (edge/CDN, build, CSP/nonce, encryption, controls)

**Status:** Proposed
**Date:** 2026-06-22
**Deciders:** Rogério (Owner / Architecture), FoodFlow engineering
**Relation:** complements [[docs/integrador/adr-0001-marketplace-frota-propria|ADR-0001]] and [[docs/integrador/adr-0002-infra-propria-e-pagamento-iugu|ADR-0002]] (own infrastructure)
**Target version:** 2.0.0 (Phase 0 — hardening)

---

## 0. TL;DR

The front-end today is **raw HTML with inline scripts/styles**, libraries from **public CDNs without SRI**, **no build**, **no CSP or security headers**, and **no signing/anti-replay** on calls. For an app that moves orders and payments, this must level up. Six decisions:

1. **Build/asset pipeline** — bundle, minify, tree-shake, **content-hash** (fingerprint), automatic **SRI**, self-hosted libs (off the public CDN).
2. **Edge/CDN + workers** — TLS, cache, **nonce injection**, security headers, rate-limit, WAF, bot mitigation. On the own infra (ASN/DC) with OpenResty, optionally Cloudflare/Fastly in front.
3. **Strict CSP + nonce + Trusted Types** — `nonce-{rnd}` + `strict-dynamic`, `object-src 'none'`, `base-uri 'none'`, plus the OWASP header baseline.
4. **Encryption on every transaction** — TLS 1.3 + HSTS preload, **mTLS** edge↔origin↔services, **HMAC signature + timestamp + nonce (anti-replay)** and **idempotency-key** on mutations, field-level encryption at rest.
5. **Obfuscation/anti-tamper** — always minify + obfuscate the sensitive bundles (auth/payments), with the honest caveat: obfuscation is **deterrence/IP protection, not a security boundary**.
6. **Control mechanisms** — rate-limit, WAF (OWASP CRS), bot/CAPTCHA, **device attestation** (evolving the current QR), claims+RLS authorization, auditing, key rotation and CSP report-to.

Rollout without breaking anything: CSP in **report-only** first, then enforce; offline-first preserved.

---

## 1. Context — what's weak today

| Area | Current state | Risk |
|------|---------------|------|
| Scripts | Inline across all 7 pages | Blocks strict CSP; XSS surface |
| Libraries | Leaflet/Chart.js/supabase-js from public CDN, no SRI | Supply-chain (compromised CDN injects code) |
| Build | None (files served raw) | No minify/fingerprint/immutable cache/SRI |
| Headers | Only `Cache-Control`/CORS `*` on static hosts | No CSP/HSTS/COOP/COEP/Permissions-Policy |
| Transactions | Provider TLS; no signing/anti-replay | Replay, tampering, CSRF |
| Secrets | `window.SUPABASE_KEY` etc. in HTML | OK for ANON_KEY; never for a secret |
| Controls | QR affiliation (good), but no rate-limit/WAF/bot | Abuse, brute force, scraping |

None of this stops the prototype; all of it stops going to production with payments.

---

## 2. Assumptions

- Own infra (DC + ASN) — favors **self-hosted edge** (ADR-0002).
- Keep **offline-first** (ADR-0001): hardening must not break local mode.
- Cost DNA: prefer OSS (OpenResty/Nginx, javascript-obfuscator, vite/esbuild) and self-hosted libs.
- Payments already tokenize the card at Iugu (PCI out of the app) — here we cover the rest of the channel.

---

## 3. Decision DA — Build and asset pipeline

**Decision:** introduce a build with **Vite/esbuild** producing `/dist`:

- **Bundle + tree-shake + minify** (Terser) of all JS/CSS.
- **Content-hash** in filenames (`app.9f3a1c.js`) → **immutable** cache (`Cache-Control: public,max-age=31536000,immutable`) and automatic cache-busting.
- **SRI** (`integrity="sha384-…"`) generated at build for every `<script>`/`<link>`.
- **Self-host libs** (Leaflet, Chart.js, supabase-js, iugu.js where allowed) — off the public CDN; anything left on a CDN ships **with SRI + `crossorigin`**.
- **Extract inline scripts** from the 7 pages into modules — prerequisite for strict CSP (DC).
- **Private source maps** (not published).
- Separate bundles for sensitive surfaces (`auth`, `payments`) — enables selective obfuscation (DE).

---

## 4. Decision DB — Edge/CDN + workers

**Question:** where to apply TLS, cache, nonce, headers, rate-limit, WAF, bot?

| Option | Pros | Cons |
|--------|------|------|
| **A. Self-hosted edge on the ASN/DC (OpenResty/Nginx+Lua, Varnish)** | Cost/control; anycast via own ASN; data in-house | You operate WAF/bot/rules |
| B. Cloudflare in front (Workers, WAF, Turnstile, bot) | Ready controls, global anycast, DDoS | External dependency; data through a third party |
| C. Fastly Compute (toolkit available in this environment) | Programmable edge (VCL/WASM), performant | Own learning curve/dialect |

**Decision:** **A as the base** (OpenResty at the edge of your ASN does TLS, cache, **nonce injection**, headers, rate-limit and rules), with **B optional in front** if you want managed WAF/bot/Turnstile and DDoS without building it. The edge "worker":

- injects a **per-request nonce** into the HTML and headers;
- applies the **security headers** (section 6);
- does **rate-limit** and **bot challenge** on sensitive routes (login, checkout, dispatch);
- terminates **TLS 1.3** and talks to origin over **mTLS**.

Example (Cloudflare Worker — equivalent in OpenResty via `header_filter_by_lua`):

```js
// edge/worker.js — injects nonce + CSP + headers (HTMLRewriter)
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

## 5. Decision DC — Strict CSP + nonce + Trusted Types

**Decision:** a **nonce-based** CSP with `strict-dynamic` (the approach recommended by web.dev/Google and OWASP), applied at the edge (DB):

```
Content-Security-Policy:
  script-src 'nonce-{random-per-request}' 'strict-dynamic' https: 'unsafe-inline';
  object-src 'none'; base-uri 'none'; require-trusted-types-for 'script';
```

- `'unsafe-inline'`/`https:` are **ignored** by browsers that understand `strict-dynamic` (fallback only) — no security loss.
- **Trusted Types** (`require-trusted-types-for 'script'`) closes DOM-XSS (`innerHTML` etc.) — requires adapting code points that write HTML.
- **Prerequisite:** extract inline scripts (DA) and nonce the remaining ones.
- **Geolocation** (courier/customer) stays via `Permissions-Policy: geolocation=(self)`.

---

## 6. Security headers (OWASP baseline)

```
Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
Content-Security-Policy: <see DC>
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
Cross-Origin-Resource-Policy: same-origin
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: geolocation=(self), camera=(), microphone=(), payment=(self)
Report-To: {"group":"csp-endpoint","max_age":10886400,"endpoints":[{"url":"https://api.seudominio.com.br/csp-report"}]}
```

Ship CSP first as **`Content-Security-Policy-Report-Only`** (collect violations without blocking), then enforce.

---

## 7. Decision DD — Encryption on every transaction

Beyond TLS, "encryption/integrity on every transaction" means **authenticating and protecting each mutation**:

- **Transport:** mandatory TLS 1.3, **HSTS preload**, OCSP stapling; **mTLS** between edge↔origin↔internal services.
- **Request signing:** every write carries `X-Timestamp`, `X-Nonce` and `X-Signature = HMAC-SHA256(session_secret, method+path+body+timestamp+nonce)`. The server rejects an invalid signature, an out-of-window timestamp (±5 min) or a **reused nonce** (anti-replay, nonce kept in a short cache).
- **Idempotency:** an `Idempotency-Key` (UUID) per mutation — pairs with the `sync-engine` outbox (ADR-0001) and prevents duplicate charge/order.
- **Sensitive fields at rest:** field-level encryption (libsodium/age) for personal data; keys in a **vault** (not in JS). Card data **never** travels — Iugu token (ADR-0002).
- **Secrets:** only the `ANON_KEY` (public) in the front. `SERVICE_ROLE_KEY`/`IUGU_API_TOKEN`/HMAC stay on the server/vault.

---

## 8. Decision DE — Obfuscation and anti-tamper (with technical honesty)

**Decision:** **always minify** and **obfuscate the sensitive bundles** (`auth`, `payments`) with `javascript-obfuscator` (control-flow flattening, string array, *self-defending*, anti-debug).

A caveat that is part of the decision: **obfuscation is deterrence and IP protection, not a security boundary.** Any secret embedded in the front is extractable. Real protection comes from: **server-side authority** (always validate/authorize on the backend), **CSP + SRI**, **signing/anti-replay** (DD) and **RLS** (ADR-0001). Obfuscation is applied to `auth`/`payments` to raise the reverse-engineering cost, at a performance cost — hence selective, not global.

---

## 9. Decision DF — Control mechanisms

- **Rate-limiting** at edge + origin (per IP, per device, per route) — aggressive on login/checkout/dispatch.
- **WAF** with the OWASP Core Rule Set (ModSecurity on OpenResty, or Cloudflare/Fastly).
- **Bot mitigation / CAPTCHA** (Turnstile/hCaptcha) on sensitive public routes.
- **Device attestation:** evolve the existing QR affiliation into a **signed device token** (per-device key), required on operational-app calls — a second channel factor.
- **Authorization:** JWT claims (Supabase Auth) + **RLS** per tenant (ADR-0001) — deny by default.
- **Security observability:** audit logs, **CSP report-to**, anomaly detection (spikes of errors/invalid signatures), alerting.
- **Key rotation** (session HMAC, JWT, Iugu tokens) and secrets management (vault).

---

## 10. Threat model × control

| Threat | Primary control |
|--------|-----------------|
| XSS (inline/3rd-party) | CSP nonce+strict-dynamic, Trusted Types, SRI |
| CDN supply-chain | Self-host + SRI + COEP/CORP |
| Request replay/tampering | HMAC signature + nonce + timestamp + idempotency |
| CSRF | SameSite cookies + signing + COOP |
| Card credential theft | Iugu tokenization (card never in the channel) |
| Abuse/scraping/brute force | Rate-limit + WAF + bot challenge |
| Cloned session/device | Signed device attestation + RLS |
| Front reverse engineering | Selective obfuscation (deterrence) + server authority |

---

## 11. Phased rollout (without breaking anything)

1. **Headers + HSTS + SRI + self-host libs** (low risk, immediate gain).
2. **Build pipeline** (`/dist`) + extract inline scripts.
3. **CSP report-only** → collect violations → **enforce** + Trusted Types.
4. **Signing/anti-replay + idempotency** on mutations; internal mTLS.
5. **WAF + rate-limit + bot + device attestation.**
6. **Selective obfuscation** of sensitive bundles.

Each phase behind a flag, with a git tag (Flow Law) and offline mode preserved.

---

## 12. Consequences

**Easier:** going to production with payments; resisting XSS/supply-chain/replay; auditing; passing security scans (OWASP headers, observatory).
**Harder/new:** the build is no longer "open the HTML" (now a compile step); strict CSP demands discipline (no loose inline); obfuscation costs performance on sensitive bundles.
**To revisit:** tune CSP per library; calibrate rate-limits; decide Cloudflare/Fastly in front per volume/DDoS.

---

## 13. Action items

1. [ ] Edge (OpenResty on the ASN) with **OWASP headers + HSTS preload** and CSP **report-only**.
2. [ ] **Vite/esbuild** build → `/dist` (minify, content-hash, **SRI**), self-host libs, extract inline scripts.
3. [ ] Turn on CSP **nonce + strict-dynamic + Trusted Types** (enforce) after clearing violations.
4. [ ] **HMAC + nonce + timestamp + Idempotency-Key** signing on mutations; internal **mTLS**.
5. [ ] **WAF (OWASP CRS) + rate-limit + bot/Turnstile**; evolve QR → **signed device token**.
6. [ ] **Selective obfuscation** (`auth`/`payments`) in the build; private source maps.
7. [ ] **/csp-report** endpoint + violation/anomaly dashboards; key rotation in the vault.

---

## 🔗 Related links (Obsidian)
- [[docs/integrador/adr-0001-marketplace-frota-propria|ADR-0001 — Marketplace with Own Fleet]]
- [[docs/integrador/adr-0002-infra-propria-e-pagamento-iugu|ADR-0002 — Own Infra + Iugu Payments]]
- [[docs/integrador/arquitetura_e_sincronizacao|Current architecture & sync]]
- Portuguese version: [[docs/integrador/adr-0003-entrega-e-seguranca-front-pt|ADR-0003 (PT)]]
