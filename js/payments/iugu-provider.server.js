/* ==========================================================================
   FoodFlow — IuguProvider (SERVIDOR / Node 18+)         [ADR-0002 §7 / DC-DD]
   --------------------------------------------------------------------------
   Roda NO BACKEND (Edge/Function/serviço Node). Usa a CHAVE SECRETA da Iugu
   (conta mestre) — NUNCA exponha no browser. Implementa:
     • createSubaccount   (marketplace) + KYC
     • charge             (cartão tokenizado, com SPLIT p/ subconta do lojista)
     • createInvoiceWithSplit (Pix/boleto/cartão, com split)
     • refund
     • verifyWebhook      (HMAC-SHA256)
     • getBalance / payout (BaaS)

   Config por ambiente (NÃO commitar segredos):
     IUGU_API_TOKEN     = chave secreta da conta mestre (live ou test)
     IUGU_WEBHOOK_TOKEN = segredo p/ validar assinatura dos gatilhos
   Regras de split confirmadas na doc oficial da Iugu:
     - nunca incluir o account_id da conta criadora (mestre);
     - a soma dos splits nunca pode totalizar 100% (senão vai tudo p/ a mestre).
   ========================================================================== */
'use strict';

const crypto = require('crypto');

const IUGU_BASE = process.env.IUGU_BASE || 'https://api.iugu.com/v1';

function authHeader() {
  const token = process.env.IUGU_API_TOKEN;
  if (!token) throw new Error('IUGU_API_TOKEN não configurado no ambiente');
  // Basic auth: token como usuário, senha vazia
  return 'Basic ' + Buffer.from(token + ':').toString('base64');
}

async function iugu(method, path, body) {
  const res = await fetch(IUGU_BASE + path, {
    method,
    headers: {
      'Authorization': authHeader(),
      'Accept': 'application/json',
      'Content-Type': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let data; try { data = text ? JSON.parse(text) : {}; } catch (e) { data = { raw: text }; }
  if (!res.ok || (data && data.errors)) {
    const err = new Error('Iugu API ' + res.status + ' em ' + path + ': ' + JSON.stringify(data.errors || data));
    err.status = res.status; err.body = data;
    throw err;
  }
  return data;
}

const IuguServer = {
  /** Cria a subconta do lojista (conta mestre faz a chamada). */
  async createSubaccount(restaurant) {
    const acc = await iugu('POST', '/marketplace/create_account', {
      name: restaurant.name,
      // dados bancários/KYC podem ir aqui ou via request_verification depois
    });
    return {
      subaccount_id: acc.account_id,
      live_api_token: acc.live_api_token,
      test_api_token: acc.test_api_token,
      user_token: acc.user_token,
      raw: acc
    };
  },

  /** Envia documentos/KYC da subconta para verificação. */
  async requestVerification(subaccountId, verificationData) {
    return iugu('POST', '/accounts/' + encodeURIComponent(subaccountId) + '/request_verification', {
      data: verificationData
    });
  },

  /**
   * Cobrança direta no cartão com split p/ a subconta do lojista.
   * params: {
   *   token, email, order_id, items:[{description,quantity,price_cents}],
   *   merchant_subaccount_id, merchant_percent?|merchant_cents?, months?
   * }
   * A conta mestre (FoodFlow) FICA com o restante = seu share.
   */
  async charge(params) {
    const split = { recipient_account_id: params.merchant_subaccount_id, permit_aggregated: true };
    if (params.merchant_percent != null) split.percent = params.merchant_percent;
    if (params.merchant_cents != null) split.cents = params.merchant_cents;

    return iugu('POST', '/charge', {
      token: params.token,
      email: params.email,
      order_id: params.order_id,            // ajuda a evitar cobrança duplicada
      months: params.months || 1,
      items: params.items,
      splits: [split]
    });
  },

  /**
   * Fatura (Pix/boleto/cartão) com split — útil p/ Pix dinâmico.
   * params: { email, due_date, items, payable_with, payer, merchant_subaccount_id, merchant_percent?|merchant_cents?, order_id, notification_url }
   */
  async createInvoiceWithSplit(params) {
    const split = { recipient_account_id: params.merchant_subaccount_id, permit_aggregated: true };
    if (params.merchant_percent != null) split.percent = params.merchant_percent;
    if (params.merchant_cents != null) split.cents = params.merchant_cents;

    return iugu('POST', '/invoices', {
      email: params.email,
      due_date: params.due_date,
      items: params.items,
      payable_with: params.payable_with || ['pix', 'credit_card'],
      payer: params.payer,
      order_id: params.order_id,
      notification_url: params.notification_url,
      splits: [split]
    });
  },

  /** Estorno/reembolso de uma fatura. */
  async refund(invoiceId) {
    return iugu('POST', '/invoices/' + encodeURIComponent(invoiceId) + '/refund', {});
  },

  /**
   * Valida a assinatura HMAC-SHA256 do gatilho (webhook).
   * rawBody: corpo bruto da requisição (string); signature: valor do header.
   * Confirme o NOME do header de assinatura em dev.iugu.com/docs/gatilhos
   * e ajuste no handler que chama esta função.
   */
  verifyWebhook(rawBody, signature) {
    const secret = process.env.IUGU_WEBHOOK_TOKEN;
    if (!secret) throw new Error('IUGU_WEBHOOK_TOKEN não configurado');
    if (!signature) return false;
    const expected = crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
    const a = Buffer.from(String(signature));
    const b = Buffer.from(expected);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  },

  /** Saldo da conta (BaaS). Retorna o objeto da conta; leia o campo de saldo. */
  async getBalance(subaccountId) {
    const acc = await iugu('GET', '/accounts/' + encodeURIComponent(subaccountId), null);
    return { balance: acc.balance, balance_cents: acc.balance_cents, raw: acc };
  },

  /** Solicita saque (BaaS). amount_cents inteiro. */
  async payout(subaccountId, amountCents) {
    return iugu('POST', '/accounts/' + encodeURIComponent(subaccountId) + '/request_withdraw', {
      amount_cents: amountCents
    });
  }
};

module.exports = IuguServer;

// Auto-registro no contrato, se presente no mesmo processo.
try { require('./payment-gateway.js').register('iugu', IuguServer); } catch (e) { /* opcional */ }
