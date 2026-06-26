/* ==========================================================================
   FoodFlow — PaymentGateway (contrato/interface)        [ADR-0002 §7 / DC-DD]
   --------------------------------------------------------------------------
   Define o CONTRATO que todo provedor de pagamento deve cumprir, para que a
   Iugu seja a operadora exclusiva no contrato, mas SUBSTITUÍVEL no código
   (regra de backup do projeto: "sempre ter forma de recuperar").

   Fronteira de segurança (PCI):
     • CLIENTE (browser): só tokeniza cartão (iugu.js) e chama NOSSO backend.
       NUNCA usa a chave secreta.  -> iugu-provider.client.js
     • SERVIDOR (Node/Edge): faz charge/split, subconta, refund, webhook, BaaS
       com a chave secreta em variável de ambiente. -> iugu-provider.server.js

   Carrega em browser (window.PaymentGateway) e em Node (module.exports).
   ========================================================================== */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') {
    window.PaymentGateway = api.PaymentGateway;
    window.getPaymentGateway = api.getPaymentGateway;
    window.registerPaymentProvider = api.register;
  }
})(this, function () {
  'use strict';

  /**
   * Interface (documental). Implementações devem expor estes métodos.
   * Métodos marcados [server] exigem chave secreta e só rodam no backend.
   */
  var PaymentGateway = {
    // [server] cria a subconta do lojista (onboarding/KYC). -> { subaccount_id, ... }
    createSubaccount: function (restaurant) { throw new Error('not implemented'); },
    // [client] tokeniza o cartão (PCI fora do app). -> token string
    tokenizeCard: function (cardData) { throw new Error('not implemented'); },
    // [server] cobra com split p/ a subconta do lojista + share da plataforma. -> { charge_id, status }
    charge: function (params) { throw new Error('not implemented'); },
    // [server] estorna uma cobrança/fatura. -> { ok }
    refund: function (chargeId) { throw new Error('not implemented'); },
    // [server] valida assinatura do webhook (HMAC). -> boolean
    verifyWebhook: function (rawBody, signature) { throw new Error('not implemented'); },
    // [server] saldo da conta (BaaS). -> { balance_cents }
    getBalance: function (account) { throw new Error('not implemented'); },
    // [server] saque/transferência (BaaS). -> { ok }
    payout: function (params) { throw new Error('not implemented'); }
  };

  /**
   * Fabrica o provider configurado. Default: iugu (operadora exclusiva).
   * @param {string} name  'iugu' (default)
   * @param {object} impl  implementação concreta a registrar/retornar
   */
  var _registry = {};
  function register(name, impl) { _registry[name] = impl; return impl; }
  function getPaymentGateway(name) {
    var key = name || (typeof window !== 'undefined' && window.PAYMENT_PROVIDER) || 'iugu';
    var impl = _registry[key];
    if (!impl) throw new Error('PaymentGateway não registrado: ' + key + ' (registre o provider antes de usar)');
    return impl;
  }

  return { PaymentGateway: PaymentGateway, register: register, getPaymentGateway: getPaymentGateway };
});
