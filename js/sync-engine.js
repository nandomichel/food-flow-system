/* ==========================================================================
   FoodFlow — Sync Engine (cache write-through + outbox)  [ADR-0001 §7 / D1]
   --------------------------------------------------------------------------
   O QUE FAZ:
     • Mantém o window.DB (LocalStorage + BroadcastChannel) INTACTO como cache
       local — o modo offline continua funcionando exatamente igual.
     • Quando a flag `cloud_primary` está ligada (ou há SUPABASE_URL/KEY),
       envolve os métodos de escrita do DB para também enfileirar a mutação
       num OUTBOX e drenar para a nuvem (Supabase) via window.Cloud.
     • Idempotente: cada linha vai por UPSERT no id (reenvio não duplica).
     • Resiliente: offline -> fica na fila; volta a rede -> drena sozinho.
     • Pull realtime: mudanças na nuvem entram no cache local e propagam
       para todas as abas pelo broadcast já existente.

   COMO LIGAR (em cada página, depois de database.js e supabase-service.js):
       <script src="js/config.js"></script>          <!-- SUPABASE_URL/KEY -->
       <script>window.FOODFLOW_FLAGS = { cloud_primary: true };</script>
       <script src="js/sync-engine.js"></script>

   Sem flag e sem credenciais, este arquivo é NO-OP (modo local puro).
   ========================================================================== */
(function () {
  'use strict';

  var FLAGS = (window.FOODFLOW_FLAGS = window.FOODFLOW_FLAGS || {});
  var hasCreds = !!(window.SUPABASE_URL && window.SUPABASE_KEY);
  var cloudPrimary = (typeof FLAGS.cloud_primary === 'boolean') ? FLAGS.cloud_primary : hasCreds;

  // Sem DB local não há o que envolver; sem cloud_primary, preserva modo local.
  if (!window.DB || !cloudPrimary) {
    window.Sync = { enabled: false, reason: !window.DB ? 'no-DB' : 'cloud_primary-off' };
    return;
  }

  var OUTBOX_KEY = 'ff_outbox';
  var DEAD_KEY = 'ff_outbox_dead';
  var MAX_TRIES = 8;
  var flushTimer = null;
  var flushing = false;

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = (Math.random() * 16) | 0, v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }
  function readJSON(k) { try { return JSON.parse(localStorage.getItem(k)) || []; } catch (e) { return []; } }
  function writeJSON(k, v) { localStorage.setItem(k, JSON.stringify(v)); }

  // ---- OUTBOX ------------------------------------------------------------
  function enqueue(kind, data) {
    var ob = readJSON(OUTBOX_KEY);
    ob.push({ opId: uuid(), kind: kind, data: data, ts: Date.now(), tries: 0 });
    writeJSON(OUTBOX_KEY, ob);
    scheduleFlush(150);
  }
  function deadLetter(op, errMsg) {
    var dead = readJSON(DEAD_KEY);
    op.error = String(errMsg);
    op.failed_at = Date.now();
    dead.push(op);
    writeJSON(DEAD_KEY, dead);
  }

  // ---- ENVELOPAR OS MÉTODOS DE ESCRITA DO DB (sem reescrever database.js) -
  // Só entidades que existem no schema de nuvem: orders, deliveries, menu_items.
  function wrap(method, builder) {
    var orig = window.DB[method];
    if (typeof orig !== 'function') return;
    window.DB[method] = function () {
      var result = orig.apply(this, arguments); // 1) escrita local (cache) — inalterada
      try { var op = builder.apply(null, arguments); if (op) enqueue(op.kind, op.data); }
      catch (e) { console.error('[Sync] falha ao enfileirar', method, e); }
      return result;                            // 2) comportamento original preservado
    };
  }
  wrap('saveOrder', function (order) { return { kind: 'order.save', data: order }; });
  wrap('updateOrderStatus', function (orderId, status) { return { kind: 'order.status', data: { id: orderId, status: status } }; });
  wrap('updateDelivery', function (delivery) { return { kind: 'delivery.save', data: delivery }; });
  wrap('saveMenu', function (menu) { return { kind: 'menu.bulk', data: menu }; });

  // ---- DRENAR O OUTBOX PARA A NUVEM --------------------------------------
  function cloudClient() { return window.Cloud && window.Cloud.client ? window.Cloud.client : null; }

  async function pushOp(op) {
    var c = cloudClient();
    if (!c) throw new Error('cloud client indisponível');
    var res;
    if (op.kind === 'order.save') {
      var order = op.data, items = order.items || [];
      var header = {};
      Object.keys(order).forEach(function (k) { if (k !== 'items') header[k] = order[k]; });
      res = await c.from('orders').upsert(header, { onConflict: 'id' });
      if (res.error) throw res.error;
      if (Array.isArray(items) && items.length) {
        await c.from('order_items').delete().eq('order_id', order.id); // idempotente
        var rows = items.map(function (it) {
          return { order_id: order.id, menu_item_id: it.menu_item_id, name: it.name, quantity: it.quantity, price: it.price, notes: it.notes || null };
        });
        res = await c.from('order_items').insert(rows);
        if (res.error) throw res.error;
      }
    } else if (op.kind === 'order.status') {
      res = await c.from('orders').update({ status: op.data.status, updated_at: new Date().toISOString() }).eq('id', op.data.id);
      if (res.error) throw res.error;
    } else if (op.kind === 'delivery.save') {
      res = await c.from('deliveries').upsert(op.data, { onConflict: 'id' });
      if (res.error) throw res.error;
    } else if (op.kind === 'menu.bulk') {
      res = await c.from('menu_items').upsert(op.data, { onConflict: 'id' });
      if (res.error) throw res.error;
    } else {
      throw new Error('kind desconhecido: ' + op.kind);
    }
  }

  async function flush() {
    if (flushing) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (!cloudClient()) return;
    flushing = true;
    try {
      var ob = readJSON(OUTBOX_KEY);
      while (ob.length) {
        var op = ob[0];
        try {
          await pushOp(op);
          ob.shift();                       // sucesso -> remove da fila
          writeJSON(OUTBOX_KEY, ob);
        } catch (err) {
          op.tries = (op.tries || 0) + 1;
          if (op.tries >= MAX_TRIES) {      // erro persistente -> dead-letter, não trava a fila
            ob.shift(); writeJSON(OUTBOX_KEY, ob);
            deadLetter(op, (err && err.message) || err);
            console.error('[Sync] dead-letter após', MAX_TRIES, 'tentativas:', op.kind, err);
          } else {                          // erro transitório -> mantém e tenta depois
            writeJSON(OUTBOX_KEY, ob);
            console.warn('[Sync] adiando op', op.kind, 'tentativa', op.tries, err);
            break;
          }
        }
      }
    } finally { flushing = false; }
  }
  function scheduleFlush(delay) {
    clearTimeout(flushTimer);
    flushTimer = setTimeout(flush, delay || 1000);
  }

  // ---- PULL: mudanças da nuvem -> cache local -> broadcast (multi-device) -
  var pullTimer = null;
  function schedulePull() { clearTimeout(pullTimer); pullTimer = setTimeout(pullRefresh, 400); }
  async function pullRefresh() {
    var c = cloudClient(); if (!c) return;
    try {
      var o = await c.from('orders').select('*, items:order_items(*)').neq('status', 'completed').neq('status', 'cancelled');
      if (!o.error && Array.isArray(o.data)) { localStorage.setItem('ff_orders', JSON.stringify(o.data)); window.DB.broadcast('orders_changed', o.data); }
      var d = await c.from('deliveries').select('*').neq('status', 'delivered');
      if (!d.error && Array.isArray(d.data)) { localStorage.setItem('ff_deliveries', JSON.stringify(d.data)); window.DB.broadcast('deliveries_changed', d.data); }
    } catch (e) { console.warn('[Sync] pull falhou (seguindo no cache local)', e); }
  }
  function startRealtime() {
    if (!window.Cloud) return;
    try {
      if (typeof window.Cloud.subscribeToOrders === 'function') window.Cloud.subscribeToOrders(schedulePull);
      if (typeof window.Cloud.subscribeToDeliveries === 'function') window.Cloud.subscribeToDeliveries(schedulePull);
    } catch (e) { console.warn('[Sync] realtime indisponível', e); }
  }

  // ---- GATILHOS DE SINCRONIZAÇÃO ----------------------------------------
  if (typeof window.addEventListener === 'function') {
    window.addEventListener('online', function () { scheduleFlush(50); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { scheduleFlush(50); schedulePull(); } });
  }
  setInterval(flush, 15000);   // varredura periódica do outbox

  // ---- API PÚBLICA -------------------------------------------------------
  window.Sync = {
    enabled: true,
    flushNow: flush,
    pullNow: pullRefresh,
    pending: function () { return readJSON(OUTBOX_KEY).length; },
    dead: function () { return readJSON(DEAD_KEY); },
    clearDead: function () { writeJSON(DEAD_KEY, []); },
    uuid: uuid
  };

  // arranque
  pullRefresh();
  startRealtime();
  scheduleFlush(500);
  console.log('[Sync] ativo (cloud_primary). Outbox pendente:', window.Sync.pending());
})();
