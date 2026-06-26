# 🍔 FoodFlow - Realtime Multi-App Intelligent Ecosystem

**FoodFlow** is a complete, integrated, and high-performance suite of mobile and desktop applications designed to automate all operations of restaurants, diners, and food networks.

The system operates **100% in real-time (Realtime Sync)** and comes equipped with simulated **Artificial Intelligence (Google Gemini)** for smart automated customer orders, optimal courier dispatching, and analytical forecasts of operational sales flows and staffing requirements.

---

## ⚡ Tech Stack & Architecture

1. **Zero-Server Realtime Sync**:
   The ecosystem utilizes the browser's native **BroadcastChannel API** combined with **LocalStorage**. This allows independent open browser tabs (Client, Waiter, Cashier, Kitchen, Driver, and Owner) to communicate instantly on the local machine. It serves as a fully functional zero-infrastructure prototype for local operations and demos.
2. **Free Routing and Interactive Maps (Leaflet.js + OSRM)**:
   For the delivery courier screen, we use **Leaflet** interactive maps with the dark style layer from *CartoDB* and the **OSRM (Open Source Routing Machine)** engine. This calculates and draws the optimal sequential route based on geographic proximity with **zero API map costs**.
3. **Smart GPS Mapping & Geofencing**:
   The driver app monitors displacement using the device's geolocation, automatically transitioning the order status to "In Route" when a distance greater than 80 meters from the restaurant is detected.
4. **Integrated Gemini Artificial Intelligence (Simulated & Cloud-Ready)**:
   * **Foody AI (Client)**: Comprehends natural language orders, adding items directly to the cart with custom ingredient modifications.
   * **Routing AI (Driver)**: Solves the TSP (Traveling Salesperson Problem) using the Haversine formula and Nearest Neighbor heuristic to sequence deliveries.
   * **Predictor AI (Dashboard)**: Analyzes historical daily sales over the past 30 days to forecast tomorrow's demand and suggest staffing requirements.

---

## 📱 Ecosystem Modules

* **`index.html` - SaaS Hub**: Portal landing page with quick links to all operational interfaces and device affiliation consoles.
* **`client.html` - Client App**: Digital catalog menu, slide-out shopping cart, conversational assistant Foody AI, smart address autocomplete (Nominatim API), and checkout.
* **`waiter.html` - Waiter App**: Dynamic table map (Free, Consuming, To Pay) with quick command routing directly to the kitchen.
* **`kitchen.html` - Kitchen Kanban**: Real-time production Kanban board with audio alarms and serial Bluetooth thermal print simulation (ESC/POS).
* **`cashier.html` - Cashier & POS**: 3-column dashboard optimized for desktop, featuring queue management, menu edits, xml import, expense logging (sangria), and shift audits.
* **`driver.html` - Driver App**: High-contrast dark router map, operational logistics workflow (Accept -> Pickup -> In Route -> Arrived -> Completed), and auto-suspension of new routes while in transit.
* **`owner.html` - Owner Dashboard**: Administrative console with real-time billing charts (*Chart.js*), team productivity scores, predictive AI staffing forecasting, and general accounting exports.

---

## 🛠️ New Features (Version 2.0.0)

### ☁️ 1. Hybrid Cloud Synchronization and Resilient Outbox
*   **Sync Engine (`js/sync-engine.js`)**: A robust sync wrapper around the local database `database.js`. Keeps offline-first execution intact while handling a local outbox queue in LocalStorage, ensuring eventual consistency with Supabase via idempotent actions (using client-generated UUIDs).

### 💳 2. Abstract Payment Gateway & Iugu Provider
*   **Unified Interface (`js/payments/payment-gateway.js`)**: Ports-and-adapters design pattern to decouple payments processing from specific APIs, enabling quick merchant-side replacements.
*   **Fee Split & Iugu KYC**: Integrates with Iugu APIs for split billing (retaining the 12% platform fee, routing the rest directly to the merchant subaccount), with client-side tokenization (avoiding raw card numbers hitting the backend) and server-side charging/refunds.

### 🔒 3. Front-End Hardening & Security (ADR-0003)
*   Detailed architectural specifications for frontend security hardening (`docs/integrador/adr-0003-entrega-e-seguranca-front*`), detailing script integrity hashing (SRI), edge worker nonce injection, strict CSP, cryptographic request signing, and bot/rate-limit mitigations.

### 🏗️ 4. Production-Ready Infrastructure & Migrations
*   Caddyfile for automatic SSL, docker-compose configuration for self-hosting in custom datacenters, and database migration scripts (`infra/apply-migrations.sh`) supporting easy database rollbacks.

---

## 🛠️ New Features (Version 1.3.0)

### 🌓 1. Universal Light / Dark Theme Toggle
* Every module features a toggle button to switch between light mode and dark mode. Theme settings are persisted across browser tabs.

### 🍎 2. Appetite-Inducing Color Palette (Client App)
* The Client App utilizes an active red and golden yellow palette, scientifically proven to stimulate hunger, while maintaining dark and light readability.

### 📱 3. Android & Mobile Scrollbar Cues
* Enhanced scrollbar indicators across lists and Kanban columns to provide visual cues of scrollable contents on Android Chrome.

---

## 📦 How to Build Native Versions (Windows, Linux, and Android)

### 🖥️ 1. Compiling for Desktop (Windows `.exe` / Linux `.AppImage`)
Uses **Electron** to package the web files:
1. Install dependencies:
   ```bash
   npm install
   ```
2. Run development build locally:
   ```bash
   npm run electron-dev
   ```
3. Compile production executables:
   ```bash
   npm run electron-build
   ```

### 📱 2. Compiling for Mobile (Android `.apk`)
Uses **CapacitorJS**:
1. Add Android platform:
   ```bash
   npx cap add android
   ```
2. Sync assets:
   ```bash
   npx cap sync
   ```
3. Open in Android Studio to compile:
   ```bash
   npx cap open android
   ```

---

## 🔗 Links
* [[README-pt|Versão em Português]]
