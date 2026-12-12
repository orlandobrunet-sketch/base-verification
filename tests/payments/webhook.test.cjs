const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { stripTypeScriptTypes } = require('node:module');
const { createHmac, webcrypto } = require('node:crypto');
const { database, reset, profile, user, root } = require('./database.cjs');
let db;
before(async () => { db = await database(); });
after(async () => { await db?.close(); });
beforeEach(async () => { await reset(db); });
const code = stripTypeScriptTypes(readFileSync(join(root, 'supabase/functions/mp-webhook/index.ts'), 'utf8')
  .replace(/^import .*createClient.*;\r?\n/m, ''));

function webhook(options = {}) {
  let handler;
  const statuses = [...(options.statuses || ['approved'])];
  const context = vm.createContext({
    Request, Response, URL, TextEncoder, Date, crypto: webcrypto,
    console: { log() {}, error() {} },
    Deno: { env: { get: () => 'test-only' }, serve: fn => { handler = fn; } },
    fetch: async url => {
      assert.equal(url, 'https://api.mercadopago.com/v1/payments/123');
      if (options.apiStatus) return new Response('', { status: options.apiStatus });
      return new Response(JSON.stringify({ id: 123, status: statuses.shift() ?? 'approved',
        external_reference: options.reference ?? user + ':monthly', transaction_amount: options.amount ?? 14.9,
        currency_id: options.currency ?? 'BRL' }));
    },
    createClient: () => ({ rpc: async (name, p) => {
      assert.equal(name, 'process_mp_payment');
      if (options.rpcError) return { data: null, error: { message: 'database unavailable' } };
      if (options.beforeTransaction) await options.beforeTransaction(p.p_status);
      try {
        const { rows } = await db.query('SELECT public.process_mp_payment($1,$2,$3,$4,$5,$6) AS result',
          [p.p_payment_id, p.p_user_id, p.p_plan, p.p_status, p.p_amount, p.p_currency]);
        return { data: rows[0].result, error: null };
      } catch (error) { return { data: null, error: { message: error.message } }; }
    } }),
  });
  vm.runInContext(code, context);
  return handler;
}

function request({ bodyId = '123', signature = true } = {}) {
  const hmac = createHmac('sha256', 'test-only').update('id:123;request-id:test-request;ts:1;').digest('hex');
  return new Request('https://example.test/webhook?data.id=123', {
    method: 'POST', headers: { 'x-request-id': 'test-request', 'x-signature': signature ? 'ts=1,v1=' + hmac : '' },
    body: JSON.stringify({ type: 'payment', data: { id: bodyId } }),
  });
}

test('a signed webhook grants access through the real database transaction', async () => {
  assert.equal((await webhook()(request())).status, 200);
  assert.equal((await profile(db)).is_premium, true);
});

// A preferência e a consulta usam o código de produção no mesmo banco do
// webhook. Somente a sessão, a API externa e o transporte HTTP são simulados.
async function invoke(name, body, fetch) {
  let handler;
  const source = readFileSync(join(root, 'supabase/functions', name, 'index.ts'), 'utf8')
    .replace(/^import .*createClient.*;\r?\n/m, '');
  const settings = { MP_SANDBOX: 'true', SUPABASE_URL: 'https://db.example.test', APP_URL: 'https://app.example.test' };
  vm.runInNewContext(stripTypeScriptTypes(source), {
    Request, Response, URL, URLSearchParams, AbortSignal, Date, fetch,
    Deno: { env: { get: key => settings[key] ?? 'test-only' }, serve: fn => { handler = fn; } },
    createClient: () => ({ auth: { getUser: async () => ({
      data: { user: { id: user, email: 'buyer@example.test' } },
    }) } }),
  });
  const response = await handler(new Request(settings.SUPABASE_URL + '/functions/v1/' + name, {
    method: 'POST', headers: { Authorization: 'Bearer fixture', 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }));
  assert.equal(response.status, 200);
  return response.json();
}

async function receipt() {
  return invoke('mp-payment-status', { payment_id: '123' }, async target => {
    const url = new URL(target);
    assert.equal(url.origin, 'https://db.example.test');
    if (url.pathname === '/auth/v1/user') return Response.json({ id: user });
    if (url.pathname === '/rest/v1/profiles') {
      assert.equal(url.searchParams.get('id'), 'eq.' + user);
      return Response.json([await profile(db)]);
    }
    assert.equal(url.pathname, '/rest/v1/processed_payments');
    assert.equal(url.searchParams.get('user_id'), 'eq.' + user);
    const ids = url.searchParams.get('payment_id') === 'eq.123:estorno' ? ['123:estorno'] : ['123', '123:estorno'];
    const { rows } = await db.query('SELECT payment_id, plan, processed_at FROM public.processed_payments WHERE user_id=$1 AND payment_id=ANY($2::text[])', [user, ids]);
    return Response.json(rows);
  });
}

for (const [plan, amount] of [['monthly', 14.90], ['lifetime', 199]]) {
  test(plan + ': preference, signed notification, verified receipt and reversal stay consistent', async () => {
    let preference;
    const checkout = await invoke('create-mp-preference', { plan }, async (target, options) => {
      assert.equal(target, 'https://api.mercadopago.com/checkout/preferences');
      preference = JSON.parse(options.body);
      return Response.json({ id: 'pref-123', sandbox_init_point: 'https://sandbox.example.test' });
    });
    assert.equal(checkout.checkout_url, 'https://sandbox.example.test');
    assert.equal(preference.external_reference, user + ':' + plan);
    assert.equal(preference.notification_url, 'https://db.example.test/functions/v1/mp-webhook');
    assert.equal(new URL(preference.back_urls.failure).searchParams.get('payment'), 'failed');
    assert.equal(new URL(preference.back_urls.success).searchParams.get('plan'), plan);
    const [item] = preference.items;
    assert.equal(item.unit_price, amount);
    assert.equal(item.currency_id, 'BRL');
    const notify = webhook({ reference: preference.external_reference, amount: item.unit_price,
      currency: item.currency_id, statuses: ['pending', 'approved', 'approved', 'refunded', 'charged_back', 'approved'] });
    const deliver = async () => assert.equal((await notify(request())).status, 200);
    await deliver();
    assert.equal((await receipt()).status, 'pending');
    assert.equal((await profile(db)).is_premium, false);
    await deliver();
    const active = await profile(db);
    assert.equal(active.premium_plan, plan);
    assert.equal(active.premium_expires_at === null, plan === 'lifetime');
    const confirmed = await receipt();
    assert.equal(confirmed.status, 'confirmed');
    assert.equal(confirmed.plan, plan);
    await deliver();
    assert.deepEqual(await profile(db), active);
    await deliver(); await deliver(); await deliver();
    assert.equal((await profile(db)).is_premium, false);
    assert.equal((await receipt()).status, 'reversed');
    assert.equal((await db.query('SELECT count(*)::int AS n FROM public.processed_payments')).rows[0].n, 2);
  });
}

test('cancelled or rejected payments never activate a plan', async () => {
  const notify = webhook({ statuses: ['cancelled', 'rejected'] });
  for (let i = 0; i < 2; i++) assert.equal((await notify(request())).status, 200);
  assert.equal((await profile(db)).is_premium, false);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM public.processed_payments')).rows[0].n, 0);
});

test('signed reversal after profile deletion preserves one grant and one reversal, and accepts duplicates', async () => {
  const handler = webhook({ statuses: ['approved', 'refunded', 'charged_back', 'approved'] });
  assert.equal((await handler(request())).status, 200);
  await db.query('DELETE FROM public.profiles WHERE id=$1', [user]);

  for (let notification = 0; notification < 3; notification++) {
    assert.equal((await handler(request())).status, 200);
  }
  assert.equal(await profile(db), undefined);
  const { rows } = await db.query('SELECT payment_id, user_id, plan FROM public.processed_payments ORDER BY payment_id');
  assert.deepEqual(rows, [
    { payment_id: '123', user_id: user, plan: 'monthly' },
    { payment_id: '123:estorno', user_id: user, plan: 'refund' },
  ]);
});

test('unsigned notifications and mismatched signed IDs cannot grant access', async () => {
  const handler = webhook();
  assert.equal((await handler(request({ signature: false }))).status, 401);
  assert.equal((await handler(request({ bodyId: '456' }))).status, 400);
  assert.equal((await profile(db)).is_premium, false);
});

test('transient payment API errors request another notification', async () => {
  for (const apiStatus of [429, 503]) assert.equal((await webhook({ apiStatus })(request())).status, 502);
  assert.equal((await profile(db)).is_premium, false);
});

test('underpayment and a different currency never reach activation', async () => {
  assert.equal((await webhook({ amount: 14.89 })(request())).status, 200);
  assert.equal((await webhook({ currency: 'USD' })(request())).status, 200);
  assert.equal((await profile(db)).is_premium, false);
});

test('an unavailable transaction returns an error instead of acknowledging a grant', async () => {
  assert.equal((await webhook({ rpcError: true })(request())).status, 500);
  assert.equal((await profile(db)).is_premium, false);
});

test('a delayed approval cannot reactivate a refund accepted by the webhook', async () => {
  let paused, resume;
  const approvalPaused = new Promise(resolve => { paused = resolve; });
  const resumeApproval = new Promise(resolve => { resume = resolve; });
  const handler = webhook({ statuses: ['approved', 'refunded'], beforeTransaction: async status => {
    if (status === 'approved') { paused(); await resumeApproval; }
  } });
  const approval = handler(request());
  await approvalPaused;
  try { assert.equal((await handler(request())).status, 200); }
  finally { resume(); }
  assert.equal((await approval).status, 200);
  assert.equal((await profile(db)).is_premium, false);
  const marker = await db.query("SELECT payment_id FROM public.processed_payments WHERE payment_id='123:estorno'");
  assert.equal(marker.rows.length, 1);
});
