/* ==========================================================================
   FoodFlow — configuração de conexão com a nuvem própria (Supabase OSS).
   COMO USAR:
     1. Copie este arquivo para  js/config.js  no repositório food-flow-system.
     2. Em CADA página HTML (index, client, cashier, kitchen, waiter, driver, owner),
        ANTES de <script src="js/supabase-service.js">, inclua nesta ordem:
           <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
           <script src="js/config.js"></script>
     3. Troque os valores abaixo pelo seu domínio de API e pela ANON_KEY do .env.
   O supabase-service.js detecta window.SUPABASE_URL/KEY e passa a operar na nuvem;
   sem eles, cai automaticamente no modo local (offline) — retrocompatível.
   ⚠️ Use SEMPRE a ANON_KEY (pública). NUNCA exponha a SERVICE_ROLE_KEY no front.
   ========================================================================== */

window.SUPABASE_URL = "https://api.seudominio.com.br";   // = API_DOMAIN (Kong)
window.SUPABASE_KEY = "COLE_A_ANON_KEY_DO_SEU_.ENV";      // ANON_KEY (pública)
