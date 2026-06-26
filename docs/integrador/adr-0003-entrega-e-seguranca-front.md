# ADR-0003 — Entrega e Segurança do Front (Índice / Router)

> Endurecimento da entrega do front: edge/CDN, build de assets, CSP/nonce, criptografia em todas as transações e mecanismos de controle. Complementa [[docs/integrador/adr-0001-marketplace-frota-propria|ADR-0001]] e [[docs/integrador/adr-0002-infra-propria-e-pagamento-iugu|ADR-0002]].

**Status:** Proposto · **Data:** 2026-06-22 · **Versão alvo:** 2.0.0 (Fase 0 — endurecimento)

## 🌐 Idiomas / Languages
- 🇧🇷 **Português:** [[docs/integrador/adr-0003-entrega-e-seguranca-front-pt|ADR-0003 (PT)]] — `adr-0003-entrega-e-seguranca-front-pt.md`
- 🇬🇧 **English:** [[docs/integrador/adr-0003-entrega-e-seguranca-front-en|ADR-0003 (EN)]] — `adr-0003-entrega-e-seguranca-front-en.md`

## ⚡ Em uma frase
Tirar o front do "HTML cru + CDN público" e levá-lo a **build com SRI**, **edge/worker injetando nonce + cabeçalhos OWASP**, **CSP estrita (nonce + strict-dynamic + Trusted Types)**, **assinatura HMAC + anti-replay + idempotência** em toda mutação e **controles** (WAF, rate-limit, bot, atestação de dispositivo) — sem quebrar o modo offline.

## 🧭 Decisões
1. **DA** Build/assets → bundle, minify, content-hash, **SRI**, libs self-hosted, extrair inline.
2. **DB** Edge/CDN → OpenResty no ASN próprio (base) + Cloudflare/Fastly opcional à frente; worker injeta nonce/headers/rate-limit.
3. **DC** CSP → `nonce + strict-dynamic + Trusted Types`; baseline OWASP de headers.
4. **DD** Criptografia → TLS1.3/HSTS/mTLS + assinatura HMAC + nonce/timestamp (anti-replay) + Idempotency-Key + criptografia de campo.
5. **DE** Ofuscação → minify sempre + ofuscar `auth`/`payments` (dissuasão, não fronteira de segurança).
6. **DF** Controle → rate-limit, WAF (OWASP CRS), bot/CAPTCHA, atestação de dispositivo, RLS/claims, auditoria, rotação de chaves.

## 🗺️ Rollout
Headers/SRI → build/`dist` → CSP report-only→enforce → assinatura/anti-replay+mTLS → WAF/rate-limit/bot/atestação → ofuscação seletiva.

## 🔗 Relacionados
- [[docs/integrador/adr-0001-marketplace-frota-propria|ADR-0001]] · [[docs/integrador/adr-0002-infra-propria-e-pagamento-iugu|ADR-0002]]
- [[implementation_plan|implementation_plan.md]]
