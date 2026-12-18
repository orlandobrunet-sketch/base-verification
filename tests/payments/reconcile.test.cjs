const test = require('node:test');
const assert = require('node:assert/strict');
let reconcile;
test.before(async () => { ({ reconcile } = await import('../../scripts/reconcile-mp-payments.mjs')); });

const owner = '00000000-0000-4000-8000-000000000001';
const env = { SUPABASE_URL: 'https://fixture.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'db-test', MP_ACCESS_TOKEN: 'mp-test' };
const start = new Date(Date.now() - 86_400_000).toISOString();
const end = new Date(Date.now() - 60_000).toISOString();
const payment = (id, status = 'approved') => ({
  id, status, external_reference: owner + ':monthly', payer: { email: 'private@example.test' },
});
const receipt = (id, plan = 'monthly') => ({ payment_id: String(id), user_id: owner, plan });
const page = (results, offset = 0, total = results.length) => Response.json({ results, paging: { offset, total } });
const rows = (data, count = data.length) => Response.json(data, {
  headers: { 'Content-Range': (data.length ? '0-' + (data.length - 1) : '*') + '/' + count },
});

async function run(responses) {
  const calls = [];
  const request = async (url, options) => {
    calls.push({ url, ...options });
    return responses.shift();
  };
  const report = await reconcile({ start, end, env, request });
  assert.equal(responses.length, 0);
  for (const { url, method, redirect, headers, body } of calls) {
    assert.equal(method, 'GET');
    assert.equal(redirect, 'error');
    assert.equal(body, undefined);
    if (url.origin === 'https://api.mercadopago.com') {
      assert.deepEqual(headers, { Authorization: 'Bearer mp-test' });
      assert.equal(url.pathname, '/v1/payments/search');
      assert.equal(url.searchParams.get('range'), 'date_last_updated');
      assert.equal(url.searchParams.get('begin_date'), start);
      assert.equal(url.searchParams.get('end_date'), end);
    } else {
      assert.equal(url.origin, env.SUPABASE_URL);
      assert.equal(url.pathname, '/rest/v1/processed_payments');
      assert.equal(url.searchParams.get('select'), 'payment_id,user_id,plan');
      assert.deepEqual(headers, { Authorization: 'Bearer db-test', apikey: 'db-test', Prefer: 'count=exact' });
    }
  }
  return { report, calls };
}

test('only GET requests, bounded receipt queries, and no personal data in alerts', async () => {
  const { report, calls } = await run([
    page([payment(123), payment('456', 'pending')], 0, 4), rows([]),
    page([payment(789, 'refunded'), payment(890, 'charged_back')], 2, 4),
    rows([receipt('789:estorno', 'refund'), receipt(890)]),
  ]);
  assert.equal(calls[1].url.searchParams.get('payment_id'), 'in.(123,123:estorno)');
  assert.equal(calls[2].url.searchParams.get('offset'), '2');
  assert.equal(report.checked, 3);
  assert.equal(report.total, 4);
  assert.deepEqual(report.alerts.map(a => a.reason), ['approval_missing', 'reversal_missing']);
  assert.deepEqual(report.alerts[0], { paymentRef: 'a665a45920422f9d', reason: 'approval_missing' });
  for (const secret of [owner, 'private@example.test', 'db-test', 'mp-test']) {
    assert.ok(!JSON.stringify(report).includes(secret));
  }
});

test('confirmed purchases and reversal markers without grants are consistent', async () => {
  const { report } = await run([page([payment(123), payment(456, 'charged_back')]),
    rows([receipt(123), receipt('456:estorno', 'refund')])]);
  assert.deepEqual(report.alerts, []);
  assert.deepEqual((await run([page([])])).report.alerts, []);
});

test('wrong plan, owner, reference and unexpected reversal are distinguishable', async () => {
  const { report } = await run([
    page([payment(11), payment(12), payment(13), { ...payment(14), external_reference: 'bad' }]),
    rows([receipt(11, 'lifetime'), { ...receipt(12), user_id: 'other' }, receipt('13:estorno', 'refund')]),
  ]);
  assert.deepEqual(report.alerts.map(a => a.reason).sort(),
    ['approval_after_reversal', 'invalid_reference', 'owner_mismatch', 'plan_mismatch']);
});

test('duplicate, unsafe, incomplete and unstable results cannot produce a clean report', async () => {
  for (const responses of [
    [page([payment(123), payment(123)])],
    [page([payment(Number.MAX_SAFE_INTEGER + 1)])],
    [page([], 0, 1)],
    [page([payment(123, 'pending')], 0, 2), page([payment(124)], 1, 3)],
    [page([payment(123)]), rows([], 1)],
    [page([payment(123)]), rows([receipt(123), receipt(123)])],
  ]) await assert.rejects(run(responses), /inválido|incompleta/);
});

test('authentication errors and transport failures are redacted and fail the run', async () => {
  await assert.rejects(run([new Response('mp-test', { status: 401 })]), { message: 'Mercado Pago HTTP 401' });
  await assert.rejects(run([page([payment(123)]), new Response('db-test', { status: 403 })]),
    { message: 'Supabase HTTP 403' });
  await assert.rejects(reconcile({ start, end, env, request: async () => { throw new Error('mp-test'); } }),
    { message: 'Mercado Pago indisponível.' });
});

test('invalid windows, missing credentials or an unsafe host stop before the first request', async () => {
  let called = false;
  for (const options of [{ start: end }, { env: {} }, { env: { ...env, SUPABASE_URL: 'https://wrong.test' } }]) {
    await assert.rejects(reconcile({ start, end, env, ...options, request: async () => { called = true; } }));
  }
  assert.equal(called, false);
});
