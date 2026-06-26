# 📖 Documentation Portal - FoodFlow

Welcome to the official **FoodFlow** documentation. This directory is organized into relative topics mapped to the different operational and technical roles of the ecosystem.

You can open the graph view in your **Obsidian** to visually explore the interconnections of notes and modules.

---

## 📈 Business & Strategy
*   [[docs/relatorio_executivo|General Executive Report & Google Pay Strategy]] - Executive vision, business KPIs, and Google Pay payment integration strategy.

## 🏢 Restaurant Operations (Staff & Admin)
Access the documentation for in-house team interfaces:
*   [[docs/restaurante/painel_do_dono|Owner Administrative Dashboard]] - Charts, predictive staffing AI, and accounting reports.
*   [[docs/restaurante/fechamento_de_caixa|Cashier Control, Shifts, and POS]] - Expenses (sangria), shift audits, and menu management.
*   [[docs/restaurante/fluxo_de_dispositivos|Device Affiliation (MFA & Security Engine)]] - Team security clearance and remote device locks via QR Code.
*   [[docs/restaurante/kanban_cozinha|Kitchen Production Kanban]] - Real-time production monitor, audio cues, and thermal printing.
*   [[docs/restaurante/comandas_garcom|Waiter Orders App]] - Interactive table map, command routing, and haptic готово notifications.

## 🛍️ Customer Experience
Documentation for customer checkout flows and conversational agents:
*   [[docs/cliente/fluxo_de_pedido|Checkout & Order Flow]] - Digital menu, shopping cart, and fulfillment modes.
*   [[docs/cliente/foody_ai|Foody AI Conversational Assistant]] - Natural language orders and stateful upsell logic.
*   [[docs/cliente/geocodificacao_endereco|Address Geocoding & Nominatim API]] - Autocomplete inputs and fallback parsing.

## 🛵 Logistics & Delivery (Driver)
Route optimization and courier management:
*   [[docs/motorista/rastreamento_gps_e_rotas|GPS, Geofencing, and Route Optimization]] - OSRM routing, geofencing auto-start, and Greedy TSP algorithms.
*   [[docs/motorista/produtividade_e_combustivel|Driver Gained Rates & Fuel Offset]] - Earnings logs and fuel/electric cost offset calculations per Km.

## 🛠️ Integrator Area (Developer)
Engineering guides and deployment:
*   [[docs/integrador/arquitetura_e_sincronizacao|Hybrid Synchronization Architecture]] - Real-time sync via BroadcastChannel/LocalStorage and Supabase Realtime fallback.
*   [[docs/integrador/build_e_deploy|Build, Packaging, and Continuous Deploy]] - Native Electron (desktop), Capacitor/Android (mobile), and Google Jules self-healing builds on Render.com.
*   [[docs/integrador/adr-0001-marketplace-frota-propria|ADR-0001: Multi-Store Marketplace with Own Fleet]] ⭐ **new** - Architectural decision to evolve into an iFood-like model with dispatch restricted to the merchant's own fleet (PT/EN).
*   [[docs/integrador/adr-0002-infra-propria-e-pagamento-iugu|ADR-0002: Self-Hosted Infrastructure + Iugu Payments (split/BaaS)]] ⭐ **new** - Backbone on self-hosted data center (Supabase OSS) and revenue-share billing via Iugu, with no upfront cost to the merchant (PT/EN).
*   [[docs/integrador/adr-0003-entrega-e-seguranca-front|ADR-0003: Front-End Security and Delivery]] ⭐ **new** - Build with SRI, edge/worker with nonce, strict CSP, secure transaction signing, and control mechanisms (WAF, rate-limiting, bots, device attestation) (PT/EN).

---


## 🔗 Links
*   [[docs/README-pt|Versão em Português]]
*   [[todo/README|Task Center]]
