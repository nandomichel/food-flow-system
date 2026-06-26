/* ==========================================================================
   FoodFlow — IuguProvider (CLIENTE / browser)           [ADR-0002 §7 / DC]
   --------------------------------------------------------------------------
   Roda no app (client.html, owner.html...). Responsável APENAS por:
     • carregar o iugu.js
     • tokenizar o cartão (o número NUNCA toca nosso servidor — PCI off)
     • chamar NOSSO backend para criar a cobrança com split
   NUNCA usa a chave secreta. Usa só o Account ID público (conta mestre).

   Como usar na página:
     <script src="https://js.iugu.com/v2"></script>            <!-- iugu.js -->
     <script src="js/payments/payment-gateway.js"></script>
     <script src="js/payments/iugu-provider.client.js"></script>
     <script>
       window.IUGU_ACCOUNT_ID = "SEU_ACCOUNT_ID";   // conta mestre (público)
       window.IUGU_TEST_MODE  = true;               // true em testes
       window.PAYMENTS_API_BASE = "https://api.seudominio.com.br"; // nosso backend
     </script>
   ========================================================================== */
(function () {
  'use strict';
  if (typeof window === 'undefined') return; // só no browser

  function loadIuguJs() {
    return new Promise(function (resolve, reject) {
      if (window.Iugu) return resolve(window.Iugu);
      var s = document.createElement('script');
      s.src = 'https://js.iugu.com/v2';
      s.onload = function () { resolve(window.Iugu); };
      s.onerror = function () { reject(new Error('falha ao carregar iugu.js')); };
      document.head.appendChild(s);
    });
  }

  var IuguClient = {
    /** Tokeniza o cartão via iugu.js. cardData: {number, verification_value, first_name, last_name, month, year} */
    tokenizeCard: function (cardData) {
      return loadIuguJs().then(function (Iugu) {
        if (!window.IUGU_ACCOUNT_ID) throw new Error('defina window.IUGU_ACCOUNT_ID');
        Iugu.setAccountID(window.IUGU_ACCOUNT_ID);
        Iugu.setTestMode(!!window.IUGU_TEST_MODE);
        return new Promise(function (resolve, reject) {
          Iugu.createPaymentToken({
            method: 'credit_card',
            number: cardData.number,
            verification_value: cardData.verification_value,
            first_name: cardData.first_name,
            last_name: cardData.last_name,
            month: cardData.month,
            year: cardData.year
          }, function (resp) {
            if (resp && resp.errors) return reject(new Error('cartão inválido: ' + JSON.stringify(resp.errors)));
            resolve(resp.id); // token a ser enviado ao NOSSO backend
          });
        });
      });
    },

    /** Cria a cobrança chamando NOSSO backend (que fala com a Iugu usando a chave secreta). */
    charge: function (params) {
      var base = window.PAYMENTS_API_BASE || '';
      return fetch(base + '/payments/charge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params) // { token|pix, order_id, amount_cents, restaurant_subaccount_id, platform_split }
      }).then(function (r) {
        if (!r.ok) throw new Error('backend recusou a cobrança: HTTP ' + r.status);
        return r.json();
      });
    },

    // Métodos de servidor não existem no cliente (segurança):
    createSubaccount: function () { throw new Error('createSubaccount é [server] — use iugu-provider.server.js'); },
    refund: function () { throw new Error('refund é [server]'); },
    verifyWebhook: function () { throw new Error('verifyWebhook é [server]'); },
    getBalance: function () { throw new Error('getBalance é [server]'); },
    payout: function () { throw new Error('payout é [server]'); }
  };

  window.IuguClient = IuguClient;
  if (typeof window.registerPaymentProvider === 'function') {
    // a partir daqui, getPaymentGateway('iugu') retorna este client
    window.registerPaymentProvider('iugu', IuguClient);
  }
})();
