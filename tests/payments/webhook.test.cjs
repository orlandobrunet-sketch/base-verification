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
  const paymentId = options.paymentId ?? '123';
  const statuses = [...(options.statuses || ['approved'])];
  const context = vm.createContext({
    Request, Response, URL, TextEncoder, Date, crypto: webcrypto,
    console: { log: (...args) => options.logs?.push(args), error: (...args) => options.errors?.push(args) },
    Deno: { env: { get: () => 'test-only' }, serve: fn => { handler = fn; } },
    fetch: async url => {
      assert.equal(url, 'https://api.mercadopago.com/v1/payments/' + paymentId);
      if (options.apiStatus) return new Response('', { status: options.apiStatus });
      return new Response(JSON.stringify({ id: Number(paymentId), status: statuses.shift() ?? 'approved',
        external_reference: options.reference ?? user + ':monthly', transaction_amount: options.amount ?? 14.9,
        currency_id: options.currency ?? 'BRL' }));
    },
    createClient: () => ({ rpc: async (name, p) => {
      assert.equal(name, 'process_mp_payment');
      if (options.rpcError) return { data: null, error: options.rpcError };
      if (options.beforeTransaction) await options.beforeTransaction(p.p_status);
      try {
        const { rows } = await db.query('SELECT public.process_mp_payment($1,$2,$3,$4,$5,$6) AS result',
          [p.p_payment_id, p.p_user_id, p.p_plan, p.p_status, p.p_amount, p.p_currency]);
        return { data: rows[0].result, error: null };
      } catch (error) { return { data: null, error: { message: error.message, code: error.code } }; }
    } }),
  });
  vm.runInContext(code, context);
  return handler;
}

function request({ paymentId = '123', bodyId = paymentId, signature = true } = {}) {
  const hmac = createHmac('sha256', 'test-only').update(`id:${paymentId};request-id:test-request;ts:1;`).digest('hex');
  return new Request('https://example.test/webhook?data.id=' + paymentId, {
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
async function invoke(name, body, fetch, expectedStatus = 200, profileError = null) {
  let handler;
  const source = readFileSync(join(root, 'supabase/functions', name, 'index.ts'), 'utf8')
    .replace(/^import .*createClient.*;\r?\n/m, '');
  const settings = { MP_SANDBOX: 'true', SUPABASE_URL: 'https://db.example.test', APP_URL: 'https://app.example.test' };
  vm.runInNewContext(stripTypeScriptTypes(source), {
    Request, Response, URL, URLSearchParams, AbortSignal, Date, fetch,
    Deno: { env: { get: key => settings[key] ?? 'test-only' }, serve: fn => { handler = fn; } },
    createClient: () => ({
      auth: { getUser: async () => ({ data: { user: { id: user, email: 'buyer@example.test' } } }) },
      from(table) {
        assert.equal(table, 'profiles');
        return {
          select(fields) { assert.equal(fields, 'is_premium,premium_plan,premium_expires_at'); return this; },
          eq(field, id) { assert.equal(field, 'id'); assert.equal(id, user); return this; },
          async maybeSingle() { return { data: await profile(db) ?? null, error: profileError }; },
        };
      },
    }),
  });
  const response = await handler(new Request(settings.SUPABASE_URL + '/functions/v1/' + name, {
    method: 'POST', headers: { Authorization: 'Bearer fixture', 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }));
  assert.equal(response.status, expectedStatus);
  return response.json();
}

async function receipt(paymentId = '123') {
  return invoke('mp-payment-status', { payment_id: paymentId }, async target => {
    const url = new URL(target);
    assert.equal(url.origin, 'https://db.example.test');
    if (url.pathname === '/auth/v1/user') return Response.json({ id: user });
    if (url.pathname === '/rest/v1/profiles') {
      assert.equal(url.searchParams.get('id'), 'eq.' + user);
      return Response.json([await profile(db)]);
    }
    assert.equal(url.pathname, '/rest/v1/processed_payments');
    assert.equal(url.searchParams.get('user_id'), 'eq.' + user);
    const reversal = paymentId + ':estorno';
    const filter = url.searchParams.get('payment_id');
    assert.ok(filter === 'eq.' + reversal || filter === `in.(${paymentId},${reversal})`);
    const ids = filter === 'eq.' + reversal ? [reversal] : [paymentId, reversal];
    const { rows } = await db.query('SELECT payment_id, plan, processed_at FROM public.processed_payments WHERE user_id=$1 AND payment_id=ANY($2::text[])', [user, ids]);
    return Response.json(rows);
  });
}

async function preparePayment(paymentId, plan, amount, statuses) {
  let preference;
  const checkout = await invoke('create-mp-preference', { plan }, async (target, options) => {
    assert.equal(target, 'https://api.mercadopago.com/checkout/preferences');
    preference = JSON.parse(options.body);
    return Response.json({ id: 'pref-' + paymentId, sandbox_init_point: 'https://sandbox.example.test' });
  });
  assert.equal(checkout.checkout_url, 'https://sandbox.example.test');
  assert.equal(preference.external_reference, user + ':' + plan);
  assert.equal(preference.notification_url, 'https://db.example.test/functions/v1/mp-webhook');
  assert.equal(new URL(preference.back_urls.failure).searchParams.get('payment'), 'failed');
  assert.equal(new URL(preference.back_urls.success).searchParams.get('plan'), plan);
  const [item] = preference.items;
  assert.equal(item.unit_price, amount);
  assert.equal(item.currency_id, 'BRL');
  const notify = webhook({ paymentId, reference: preference.external_reference, amount: item.unit_price,
    currency: item.currency_id, statuses });
  return async () => assert.equal((await notify(request({ paymentId }))).status, 200);
}

for (const [plan, amount] of [['monthly', 14.90], ['lifetime', 199]]) {
  test(plan + ': preference, signed notification, verified receipt and reversal stay consistent', async () => {
    const deliver = await preparePayment('123', plan, amount,
      ['pending', 'approved', 'approved', 'refunded', 'charged_back', 'approved']);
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

for (const reversal of ['refunded', 'charged_back']) {
  for (const first of ['monthly', 'lifetime']) {
    test(`two purchases: ${first} ${reversal} keeps the other receipt and its original term`, async () => {
      const events = ['approved', reversal, reversal, 'approved'];
      const monthly = await preparePayment('123', 'monthly', 14.90, events);
      await monthly();
      const initial = await profile(db);
      assert.ok(new Date(initial.premium_expires_at).getTime() > Date.now());
      const lifetime = await preparePayment('124', 'lifetime', 199, events);
      await lifetime();
      assert.equal((await profile(db)).premium_plan, 'lifetime');
      for (const id of ['123', '124']) assert.equal((await receipt(id)).status, 'confirmed');

      const [reverse, remaining, revokedId, keptId] = first === 'lifetime'
        ? [lifetime, monthly, '124', '123'] : [monthly, lifetime, '123', '124'];
      // Estorno, reentrega e aprovação atrasada do pagamento já estornado.
      for (let i = 0; i < 3; i++) {
        await reverse();
        const active = await profile(db);
        assert.equal(active.is_premium, true);
        assert.equal(active.mp_payment_id, keptId);
        assert.equal(active.premium_plan, first === 'lifetime' ? 'monthly' : 'lifetime');
        assert.deepEqual(active.premium_expires_at, first === 'lifetime' ? initial.premium_expires_at : null);
        assert.equal((await receipt(keptId)).status, 'confirmed');
        assert.equal((await receipt(revokedId)).status, 'reversed');
      }
      await remaining();
      assert.equal((await profile(db)).is_premium, false);
      for (const id of ['123', '124']) assert.equal((await receipt(id)).status, 'reversed');
      assert.equal((await db.query('SELECT count(*)::int AS n FROM public.processed_payments')).rows[0].n, 4);
    });
  }
}

test('active lifetime blocks both plans on the authenticated profile before requesting checkout', async () => {
  const approve = await preparePayment('123', 'lifetime', 199, ['approved']);
  await approve();
  let requests = 0;
  for (const plan of ['monthly', 'lifetime']) {
    const body = await invoke('create-mp-preference', { plan, userId: 'other', is_premium: false },
      async () => { requests++; return Response.json({}); }, 409);
    assert.match(body.error, /vitalício/i);
    assert.equal(body.checkout_url, undefined);
  }
  assert.equal(requests, 0);
});

test('a failed profile read or a missing profile never starts checkout', async () => {
  let requests = 0;
  const fetch = async () => { requests++; return Response.json({}); };
  await invoke('create-mp-preference', { plan: 'monthly' }, fetch, 503, { code: '42501' });
  await db.query('DELETE FROM public.profiles WHERE id=$1', [user]);
  await invoke('create-mp-preference', { plan: 'monthly' }, fetch, 503);
  assert.equal(requests, 0);
});

test('lifetime no longer active allows checkout, as does a monthly renewal', async () => {
  for (const values of [
    { is_premium: false, premium_plan: 'lifetime' },
    { is_premium: true, premium_plan: 'lifetime', premium_expires_at: '2000-01-01' },
    { is_premium: true, premium_plan: 'monthly', premium_expires_at: '2099-01-01' },
  ]) {
    await reset(db, values);
    await preparePayment('123', 'monthly', 14.90, ['approved']);
  }
});

test('a new approval without a profile is acknowledged and flagged, even on redelivery', async () => {
  await db.query('DELETE FROM public.profiles WHERE id=$1', [user]);
  const errors = [];
  const handler = webhook({ errors });
  for (let i = 0; i < 2; i++) assert.equal((await handler(request())).status, 200);
  assert.equal(await profile(db), undefined);
  assert.equal((await db.query('SELECT * FROM public.processed_payments')).rows.length, 0);
  assert.equal(errors.length, 2);
  for (const [line] of errors) {
    const alert = JSON.parse(line);
    assert.equal(alert.event, 'mp_webhook_profile_missing');
    assert.match(alert.paymentRef, /^[0-9a-f]{16}$/);
    assert.ok(!line.includes(user));
  }
});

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

test('failed payment lookups must be retried, then redelivery grants once', async () => {
  for (const apiStatus of [401, 403, 404, 429, 503]) {
    const errors = [];
    assert.equal((await webhook({ apiStatus, errors })(request())).status, 502, 'MP status ' + apiStatus);
    assert.deepEqual(JSON.parse(errors[0][0]), { event: 'mp_webhook_lookup_failed', status: apiStatus });
  }
  assert.equal((await profile(db)).is_premium, false);
  assert.equal((await db.query('SELECT * FROM public.processed_payments')).rows.length, 0);
  const retry = webhook();
  assert.equal((await retry(request())).status, 200);
  const active = await profile(db);
  assert.equal(active.is_premium, true);
  assert.equal((await retry(request())).status, 200);
  assert.deepEqual(await profile(db), active);
  assert.equal((await db.query('SELECT * FROM public.processed_payments')).rows.length, 1);
});

test('underpayment and a different currency never reach activation', async () => {
  assert.equal((await webhook({ amount: 14.89 })(request())).status, 200);
  assert.equal((await webhook({ currency: 'USD' })(request())).status, 200);
  assert.equal((await profile(db)).is_premium, false);
});

test('an unavailable transaction returns an error instead of acknowledging a grant', async () => {
  for (const rpcError of [
    { code: '08006', message: 'database unavailable' },
    { code: 'P0002', message: 'other missing row' },
  ]) assert.equal((await webhook({ rpcError })(request())).status, 500);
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

test('logs de operação não mostram o número de pagamento em nenhuma fase', async () => {
  const paymentId = '24000111223344';
  const logs = [];
  const errors = [];
  const notify = webhook({ paymentId, logs, errors, statuses:['approved','approved','refunded'] });
  for (const expected of ['activated','already_processed','revoked']) {
    assert.equal((await notify(request({ paymentId }))).status, 200);
    assert.deepEqual(JSON.parse(logs.at(-1)[0]), {event:'mp_webhook_processed', outcome:expected});
  }
  assert.equal(errors.length,0);
  assert.equal(logs.filter(([line])=>JSON.parse(line).event==='mp_webhook_old_signature').length,3);
  assert.doesNotMatch(JSON.stringify(logs), new RegExp(paymentId+'|'+user));
});

test('rejeições não ecoam dados externos da assinatura, do plano ou da RPC', async () => {
  const paymentId = '24000111223344';
  const logs = [], errors = [];
  const data = {paymentId, logs, errors};
  const req = request({paymentId});
  req.headers.set('x-signature','ts=1,v1=abc');
  assert.equal((await webhook(data)(req)).status,401);
  assert.equal((await webhook({...data,reference:user+':externo'})(request({paymentId}))).status,200);
  assert.equal((await webhook({...data,rpcError:{code:'externo',message:'externo'}})(request({paymentId}))).status,500);
  assert.deepEqual(errors.map(([line])=>JSON.parse(line)),[
    {event:'mp_webhook_rejected',reason:'signature_mismatch'},
    {event:'mp_webhook_rejected',reason:'amount_or_plan_mismatch'},
    {event:'mp_webhook_rpc_failed',code:'unknown'},
  ]);
  assert.doesNotMatch(JSON.stringify([logs,errors]),new RegExp(paymentId+'|externo|'+user));
});
