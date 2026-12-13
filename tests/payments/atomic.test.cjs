const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { database, reset, processPayment: pay, profile, user, url } = require('./database.cjs');
let db;
before(async () => { db = await database(); });
after(async () => { await db?.close(); });
beforeEach(async () => { await reset(db); });
const expiry = row => new Date(row.premium_expires_at).toISOString();

test('a refund received before approval prevents later activation', async () => {
  await pay(db, '101', 'refunded');
  await pay(db, '101');
  assert.equal((await profile(db)).is_premium, false);
});

test('duplicate approval grants one monthly period', async () => {
  await reset(db, { is_premium: true, premium_plan: 'monthly', premium_expires_at: '2099-01-01T00:00:00Z' });
  await pay(db, '102'); await pay(db, '102');
  assert.equal(expiry(await profile(db)), '2099-02-02T00:00:00.000Z');
});

test('two renewals preserve all paid days', async () => {
  await reset(db, { is_premium: true, premium_plan: 'monthly', premium_expires_at: '2099-01-01T00:00:00Z' });
  await Promise.all([pay(db, '103'), pay(db, '104')]);
  assert.equal(expiry(await profile(db)), '2099-03-06T00:00:00.000Z');
});

test('refunding an older monthly payment subtracts it only once', async () => {
  await reset(db, { is_premium: true, premium_plan: 'monthly', premium_expires_at: '2099-01-01T00:00:00Z' });
  await pay(db, '105'); await pay(db, '106');
  await pay(db, '105', 'refunded'); await pay(db, '105', 'charged_back');
  assert.equal(expiry(await profile(db)), '2099-02-02T00:00:00.000Z');
});

test('refunding the only monthly grant removes access', async () => {
  await pay(db, '107'); await pay(db, '107', 'refunded');
  assert.equal((await profile(db)).is_premium, false);
});

test('a monthly purchase and its refund do not downgrade lifetime access', async () => {
  await pay(db, '108', 'approved', 'lifetime', 199);
  await pay(db, '109'); await pay(db, '109', 'refunded');
  const row = await profile(db);
  assert.equal(row.is_premium, true); assert.equal(row.premium_plan, 'lifetime');
  assert.equal(row.mp_payment_id, '108'); assert.equal(row.premium_expires_at, null);
});

test('lifetime access survives one refund and ends after the last grant is refunded', async () => {
  await pay(db, '110', 'approved', 'lifetime', 199); await pay(db, '111', 'approved', 'lifetime', 199);
  await pay(db, '110', 'refunded', 'lifetime', 199);
  assert.equal((await profile(db)).is_premium, true);
  assert.equal((await profile(db)).mp_payment_id, '111');
  await pay(db, '111', 'charged_back', 'lifetime', 199);
  assert.equal((await profile(db)).is_premium, false);
});

test('refunding a lifetime upgrade restores the exact unexpired monthly term, once', async () => {
  await pay(db, '201');
  await pay(db, '202');
  const prior = await profile(db);
  await pay(db, '203', 'approved', 'lifetime', 199);
  await pay(db, '203', 'refunded', 'lifetime', 199);
  await pay(db, '203', 'charged_back', 'lifetime', 199);
  const row = await profile(db);
  assert.equal(row.is_premium, true);
  assert.equal(row.premium_plan, 'monthly');
  assert.equal(row.mp_payment_id, '202');
  assert.equal(expiry(row), expiry(prior));
});

test('a late reversal of an expired grant preserves a separate later purchase', async () => {
  await db.query(`INSERT INTO public.processed_payments(payment_id,user_id,plan,processed_at)
    VALUES ('204',$1,'monthly',now()-interval '90 days')`, [user]);
  await pay(db, '205');
  const current = await profile(db);
  await pay(db, '204', 'charged_back');
  const row = await profile(db);
  assert.equal(row.is_premium, true);
  assert.equal(expiry(row), expiry(current));
  assert.equal(row.mp_payment_id, '205');
});

test('early renewal keeps at least its own 32 days when the older charge is reversed', async () => {
  await db.query(`INSERT INTO public.processed_payments(payment_id,user_id,plan,processed_at)
    VALUES ('206',$1,'monthly',now()-interval '20 days')`, [user]);
  await db.exec(`UPDATE public.profiles SET is_premium=true, premium_plan='monthly',
    premium_expires_at=now()+interval '12 days', mp_payment_id='206'`);
  await pay(db, '207'); await pay(db, '206', 'refunded');
  const { rows } = await db.query(`SELECT premium_expires_at = processed_at + interval '32 days' AS intact
    FROM public.profiles JOIN public.processed_payments ON id=user_id WHERE payment_id='207'`);
  assert.equal(rows[0].intact, true);
});

test('lifetime refund never restores spent, reversed, or another account’s days', async () => {
  const other = '00000000-0000-4000-8000-000000000002';
  await db.query(`INSERT INTO public.processed_payments(payment_id,user_id,plan,processed_at)
    VALUES ('208',$1,'monthly',now()-interval '90 days'), ('209',$2,'monthly',now()),
           ('210',$2,'lifetime',now())`, [user, other]);
  await pay(db, '211');
  await pay(db, '212', 'approved', 'lifetime', 199);
  await pay(db, '211', 'refunded');
  await pay(db, '212', 'charged_back', 'lifetime', 199);
  assert.equal((await profile(db)).is_premium, false);
});

test('a redundant lifetime purchase and its reversal preserve a legacy lifetime grant', async () => {
  await reset(db, { is_premium: true, premium_plan: 'lifetime', mp_payment_id: '213' });
  await pay(db, '214', 'approved', 'lifetime', 199);
  await pay(db, '214', 'refunded', 'lifetime', 199);
  const row = await profile(db);
  assert.equal(row.is_premium, true);
  assert.equal(row.mp_payment_id, '213');
});

test('a lifetime refund preserves an unexpired monthly balance predating the ledger', async () => {
  await reset(db, { is_premium: true, premium_plan: 'monthly', premium_expires_at: '2099-01-01T00:00:00Z' });
  await pay(db, '215', 'approved', 'lifetime', 199);
  await pay(db, '216', 'approved', 'lifetime', 199);
  await pay(db, '215', 'refunded', 'lifetime', 199);
  await pay(db, '216', 'refunded', 'lifetime', 199);
  const row = await profile(db);
  assert.equal(row.is_premium, true);
  assert.equal(row.premium_plan, 'monthly');
  assert.equal(expiry(row), '2099-01-01T00:00:00.000Z');
});

test('a legacy refund revokes only its own profile grant', async () => {
  await reset(db, { is_premium: true, premium_plan: 'lifetime', mp_payment_id: '112' });
  await pay(db, '113', 'refunded'); assert.equal((await profile(db)).is_premium, true);
  await pay(db, '112', 'refunded'); assert.equal((await profile(db)).is_premium, false);
});

test('refund of an older legacy monthly term does not consume days on a later renewal', async () => {
  await reset(db, { is_premium: true, premium_plan: 'monthly',
    mp_payment_id: '217', premium_expires_at: '2099-01-01T00:00:00Z' });
  await pay(db, '218');
  await pay(db, '217', 'refunded');
  const result = await db.query(`SELECT premium_expires_at = processed_at + interval '32 days' AS intact
    FROM public.profiles JOIN public.processed_payments ON id=user_id WHERE payment_id='218'`);
  assert.equal(result.rows[0].intact, true);
});

test('an unrelated reversal does not reactivate a deactivated profile or overwrite a manual grant', async () => {
  await pay(db, '219'); await pay(db, '220');
  await db.exec('UPDATE public.profiles SET is_premium=false');
  await pay(db, '219', 'refunded');
  assert.equal((await profile(db)).is_premium, false);
  await db.exec(`UPDATE public.profiles SET is_premium=true, premium_plan='monthly',
    mp_payment_id=NULL, premium_expires_at='2099-01-01T00:00:00Z'`);
  await pay(db, '220', 'refunded');
  assert.equal(expiry(await profile(db)), '2099-01-01T00:00:00.000Z');
});

test('reversing a renewal restores its legacy payment ID so that the original can also be reversed', async () => {
  await reset(db, { is_premium: true, premium_plan: 'monthly',
    mp_payment_id: '221', premium_expires_at: '2099-01-01T00:00:00Z' });
  await pay(db, '222');
  await pay(db, '222', 'refunded');
  assert.equal((await profile(db)).mp_payment_id, '221');
  await pay(db, '221', 'refunded');
  assert.equal((await profile(db)).is_premium, false);
});

test('the reconciliation works with monthly and lifetime grants created before this migration', async () => {
  await db.query(`INSERT INTO public.processed_payments(payment_id,user_id,plan,processed_at)
    VALUES ('223',$1,'monthly',now()-interval '10 days'), ('224',$1,'lifetime',now())`, [user]);
  await db.exec(`UPDATE public.profiles SET is_premium=true, premium_plan='lifetime', mp_payment_id='224'`);
  await pay(db, '224', 'charged_back', 'lifetime', 199);
  const { rows } = await db.query(`SELECT premium_expires_at = processed_at + interval '32 days' AS intact
    FROM public.profiles JOIN public.processed_payments ON id=user_id WHERE payment_id='223'`);
  assert.equal(rows[0].intact, true);
  assert.equal((await profile(db)).mp_payment_id, '223');
});

test('a new purchase and reversal cannot restore a manually disabled lifetime or monthly term', async () => {
  await pay(db, '300');
  await pay(db, '301', 'approved', 'lifetime', 199);
  await db.exec(`UPDATE public.profiles SET is_premium=false, premium_plan=NULL, mp_payment_id=NULL`);
  await pay(db, '302');
  await pay(db, '302', 'refunded');
  const row = await profile(db);
  assert.equal(row.is_premium, false);
  assert.equal(row.premium_plan, null);
  assert.equal(row.mp_payment_id, null);
  assert.equal(row.premium_expires_at, null);
  assert.equal((await pay(db, '301', 'approved', 'lifetime', 199)).outcome, 'already_processed');
});

test('reversing a disabled purchase cannot overwrite a new term, even after a second renewal', async () => {
  await pay(db, '303', 'approved', 'lifetime', 199);
  await pay(db, '304');
  await db.exec('UPDATE public.profiles SET is_premium=false');
  await pay(db, '305'); await pay(db, '306');
  const active = await profile(db);
  await pay(db, '304', 'refunded');
  assert.deepEqual(await profile(db), active);
  await pay(db, '303', 'refunded', 'lifetime', 199);
  assert.deepEqual(await profile(db), active);
});

test('a lifetime reversal restores the exact legacy balance even with the last renewal in the ledger', async () => {
  await reset(db, { is_premium: true, premium_plan: 'monthly',
    mp_payment_id: '501', premium_expires_at: '2099-02-02T00:00:00Z' });
  await db.query("INSERT INTO public.processed_payments(payment_id,user_id,plan) VALUES ('501',$1,'monthly')", [user]);
  await pay(db, '502', 'approved', 'lifetime', 199);
  await pay(db, '502', 'refunded', 'lifetime', 199);
  const row = await profile(db);
  assert.equal(row.premium_plan, 'monthly');
  assert.equal(row.mp_payment_id, '501');
  assert.equal(expiry(row), '2099-02-02T00:00:00.000Z');
  await pay(db, '501', 'refunded');
  assert.equal(expiry(await profile(db)), '2099-01-01T00:00:00.000Z');
});

test('legacy renewals stay independently reversible under a new lifetime upgrade', async () => {
  await reset(db, { is_premium: true, premium_plan: 'monthly',
    mp_payment_id: '504', premium_expires_at: '2099-03-06T00:00:00Z' });
  await db.query(`INSERT INTO public.processed_payments(payment_id,user_id,plan)
    VALUES ('503',$1,'monthly'), ('504',$1,'monthly')`, [user]);
  await pay(db, '505', 'approved', 'lifetime', 199);
  await pay(db, '503', 'refunded');
  await pay(db, '505', 'refunded', 'lifetime', 199);
  const row = await profile(db);
  assert.equal(row.mp_payment_id, '504');
  assert.equal(expiry(row), '2099-02-02T00:00:00.000Z');
});

test('grant order survives equal timestamps and payment IDs that sort in the opposite order', async () => {
  await reset(db, { is_premium: true, premium_plan: 'monthly',
    mp_payment_id: '510', premium_expires_at: '2099-01-01T00:00:00Z' });
  await db.exec('BEGIN');
  try {
    await pay(db, '9'); await pay(db, '10');
    await pay(db, '11', 'approved', 'lifetime', 199);
    await pay(db, '11', 'refunded', 'lifetime', 199);
    const row = await profile(db);
    assert.equal(expiry(row), '2099-03-06T00:00:00.000Z');
    assert.equal(row.mp_payment_id, '10');
  } finally { await db.exec('ROLLBACK'); }
});

test('redelivering a legacy approval cannot grant more days before or after a renewal', async () => {
  await reset(db, { is_premium: true, premium_plan: 'monthly',
    mp_payment_id: '333', premium_expires_at: '2099-01-01T00:00:00Z' });
  const prior = await profile(db);
  assert.equal((await pay(db, '333')).outcome, 'already_processed');
  assert.deepEqual(await profile(db), prior);
  await pay(db, '334');
  const renewed = await profile(db);
  assert.equal((await pay(db, '333')).outcome, 'already_processed');
  assert.deepEqual(await profile(db), renewed);
  await pay(db, '333', 'refunded');
  assert.equal((await profile(db)).mp_payment_id, '334');
  assert.equal((await pay(db, '333')).outcome, 'already_refunded');
});

test('a legacy payment ID remains idempotent after the old monthly term has expired and been replaced', async () => {
  await reset(db, { is_premium: false, premium_plan: 'monthly',
    mp_payment_id: '335', premium_expires_at: '2000-01-01T00:00:00Z' });
  await pay(db, '336');
  const renewed = await profile(db);
  assert.equal((await pay(db, '335')).outcome, 'already_processed');
  assert.deepEqual(await profile(db), renewed);
  await pay(db, '336', 'refunded');
  assert.equal((await profile(db)).is_premium, false);
});

for (const [oldPlan, newPlan, reversal] of [
  ['lifetime', 'monthly', 'refunded'],
  ['lifetime', 'lifetime', 'charged_back'],
  [null, 'monthly', 'charged_back'],
]) {
  test(`a disabled legacy ${oldPlan ?? 'unclassified'} payment cannot return after a new ${newPlan} and ${reversal}`, async () => {
    // No ledger line exists for this old purchase. The profile retained its ID.
    await reset(db, { is_premium: false, premium_plan: oldPlan, mp_payment_id: '337' });
    const replay = () => pay(db, '337', 'approved', 'lifetime', 199);
    assert.equal((await replay()).outcome, 'already_processed');
    const price = newPlan === 'monthly' ? 14.9 : 199;
    await pay(db, '338', 'approved', newPlan, price);
    const active = await profile(db);
    assert.equal(active.premium_plan, newPlan);
    assert.equal(active.mp_payment_id, '338');
    assert.equal((await replay()).outcome, 'already_processed');
    assert.deepEqual(await profile(db), active);
    await pay(db, '338', reversal, newPlan, price);
    const inactive = await profile(db);
    assert.equal(inactive.is_premium, false);
    assert.equal((await replay()).outcome, 'already_processed');
    assert.deepEqual(await profile(db), inactive);
    assert.equal((await db.query("SELECT 1 FROM public.processed_payments WHERE payment_id='337'")).rows.length, 0);
  });
}

test('a refund of a disabled legacy lifetime payment leaves its replacement untouched', async () => {
  await reset(db, { is_premium: false, premium_plan: 'lifetime', mp_payment_id: '339' });
  await pay(db, '340');
  const monthly = await profile(db);
  assert.equal((await pay(db, '339', 'refunded', 'lifetime', 199)).outcome, 'refund_recorded');
  assert.equal((await pay(db, '339', 'approved', 'lifetime', 199)).outcome, 'already_refunded');
  assert.deepEqual(await profile(db), monthly);
  await pay(db, '340', 'refunded');
  assert.equal((await profile(db)).is_premium, false);
});

test('the first notification can be a legacy reversal and still preserve the preceding monthly balance', async () => {
  await reset(db, { is_premium: true, premium_plan: 'monthly',
    mp_payment_id: '508', premium_expires_at: '2099-02-02T00:00:00Z' });
  await db.query("INSERT INTO public.processed_payments(payment_id,user_id,plan) VALUES ('508',$1,'monthly')", [user]);
  await pay(db, '508', 'charged_back');
  const row = await profile(db);
  assert.equal(row.mp_payment_id, null);
  assert.equal(expiry(row), '2099-01-01T00:00:00.000Z');
  await pay(db, '509'); await pay(db, '509', 'refunded');
  assert.equal(expiry(await profile(db)), '2099-01-01T00:00:00.000Z');
});

for (const firstRefund of ['520', '521']) {
  for (const extraDays of [0, 14]) {
    test(`legacy gap, ${extraDays} extra days, reverse ${firstRefund} first`, async () => {
      await db.query(`INSERT INTO public.processed_payments(payment_id,user_id,plan,processed_at)
        VALUES ('520',$1,'monthly',now()-interval '120 days'), ('521',$1,'monthly',now()-interval '4 days')`, [user]);
      await db.query(`UPDATE public.profiles SET is_premium=true, premium_plan='monthly', mp_payment_id='521',
        premium_expires_at=(SELECT processed_at FROM public.processed_payments WHERE payment_id='521')
          + interval '32 days' + $1 * interval '1 day'`, [extraDays]);
      const prior = await profile(db);
      const afterRecentReversal = async () => {
        const row = await profile(db);
        assert.equal(row.is_premium, extraDays > 0);
        assert.equal(row.mp_payment_id, null);
        if (extraDays) assert.equal(new Date(row.premium_expires_at).getTime(),
          new Date(prior.premium_expires_at).getTime() - 32 * 86400000);
        else assert.equal(row.premium_expires_at, null);
      };
      await pay(db, firstRefund, 'refunded');
      if (firstRefund === '520') assert.deepEqual(await profile(db), prior);
      else await afterRecentReversal();
      await pay(db, firstRefund === '520' ? '521' : '520', 'refunded');
      await afterRecentReversal();
    });
  }
}

test('a manual extension on an existing monthly grant survives an upgrade and reversal', async () => {
  await pay(db, '522');
  await db.exec("UPDATE public.profiles SET premium_expires_at=premium_expires_at + interval '7 days'");
  const extended = await profile(db);
  await pay(db, '523', 'approved', 'lifetime', 199);
  await pay(db, '523', 'charged_back', 'lifetime', 199);
  const row = await profile(db);
  assert.equal(expiry(row), expiry(extended));
  assert.equal(row.mp_payment_id, '522');
});

test('underpayment, wrong currency and unsupported plans grant nothing', async () => {
  await pay(db, '114', 'approved', 'monthly', 14.89);
  await pay(db, '115', 'approved', 'monthly', 14.9, 'USD');
  await pay(db, '116', 'approved', 'unknown', 199);
  assert.equal((await profile(db)).is_premium, false);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM public.processed_payments')).rows[0].n, 0);
});

test('a profile write failure rolls back the payment marker and permits retry', async () => {
  await db.exec(`CREATE OR REPLACE FUNCTION public.reject_test_grant() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN RAISE EXCEPTION 'injected write failure'; END $$;
    CREATE TRIGGER reject_test_grant BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.reject_test_grant();`);
  await assert.rejects(pay(db, '117'), /injected write failure/);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM public.processed_payments')).rows[0].n, 0);
  await db.exec('DROP TRIGGER reject_test_grant ON public.profiles');
  await pay(db, '117'); assert.equal((await profile(db)).is_premium, true);
});

test('only the service role can execute the payment function', async () => {
  const { rows } = await db.query(`SELECT rolname, has_function_privilege(rolname,
    'public.process_mp_payment(text,uuid,text,text,numeric,text)', 'EXECUTE') AS allowed
    FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role') ORDER BY rolname`);
  assert.deepEqual(rows.map(r => [r.rolname, r.allowed]), [['anon', false], ['authenticated', false], ['service_role', true]]);
});

test('a reversal received without a profile blocks a late approval after profile creation', async () => {
  await db.query('DELETE FROM public.profiles WHERE id=$1', [user]);
  assert.equal((await pay(db, '121', 'refunded')).outcome, 'refund_recorded');
  assert.equal((await pay(db, '121', 'charged_back')).outcome, 'already_refunded');
  assert.equal((await pay(db, '121')).outcome, 'already_refunded');
  assert.equal(await profile(db), undefined);

  await db.query('INSERT INTO public.profiles(id) VALUES($1)', [user]);
  assert.equal((await pay(db, '121')).outcome, 'already_refunded');
  assert.equal((await profile(db)).is_premium, false);
  const { rows } = await db.query('SELECT payment_id, user_id, plan FROM public.processed_payments');
  assert.deepEqual(rows, [{ payment_id: '121:estorno', user_id: user, plan: 'refund' }]);
});

test('an approval already recorded is idempotent after profile deletion', async () => {
  await pay(db, '122');
  await db.query('DELETE FROM public.profiles WHERE id=$1', [user]);
  assert.equal((await pay(db, '122')).outcome, 'already_processed');
  assert.equal(await profile(db), undefined);
  const { rows } = await db.query('SELECT payment_id, user_id, plan FROM public.processed_payments');
  assert.deepEqual(rows, [{ payment_id: '122', user_id: user, plan: 'monthly' }]);
});

test('a new approval without a profile still fails and leaves no grant', async () => {
  await db.query('DELETE FROM public.profiles WHERE id=$1', [user]);
  await assert.rejects(pay(db, '123'), { code: 'P0002' });
  assert.equal(await profile(db), undefined);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM public.processed_payments')).rows[0].n, 0);
});

test('an existing reversal owned by another account rejects both approval and refund', async () => {
  const other = '00000000-0000-4000-8000-000000000002';
  await db.query("INSERT INTO public.processed_payments(payment_id,user_id,plan) VALUES('124:estorno',$1,'refund')", [other]);
  await assert.rejects(pay(db, '124'), { code: '22023' });
  await assert.rejects(pay(db, '124', 'refunded'), { code: '22023' });
  assert.equal((await profile(db)).is_premium, false);
  const { rows } = await db.query('SELECT payment_id, user_id, plan FROM public.processed_payments');
  assert.deepEqual(rows, [{ payment_id: '124:estorno', user_id: other, plan: 'refund' }]);
});

test('approval waits for a reversal started without a profile, even after profile creation', { skip: !url }, async () => {
  const { Client } = require('pg');
  await db.query('DELETE FROM public.profiles WHERE id=$1', [user]);
  const refunding = new Client({ connectionString: url });
  const approving = new Client({ connectionString: url });
  await refunding.connect();
  await approving.connect();
  let approval;
  try {
    await refunding.query('BEGIN');
    assert.equal((await pay(refunding, '125', 'refunded')).outcome, 'refund_recorded');
    // A transação do estorno não encontrou linha de perfil para bloquear.
    await db.query('INSERT INTO public.profiles(id) VALUES($1)', [user]);
    const pid = (await approving.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
    approval = pay(approving, '125');
    // Mantém a rejeição observada se o cenário falhar antes do await abaixo.
    approval.catch(() => {});
    const deadline = Date.now() + 5000;
    let locked = false;
    while (!locked && Date.now() < deadline) {
      const state = (await db.query('SELECT wait_event_type, wait_event FROM pg_stat_activity WHERE pid=$1', [pid])).rows[0];
      locked = state?.wait_event_type === 'Lock' && state.wait_event === 'advisory';
      if (!locked) await new Promise(resolve => setTimeout(resolve, 10));
    }
    assert.equal(locked, true, 'a aprovação precisa aguardar o estorno do mesmo pagamento');
    await refunding.query('COMMIT');
    assert.equal((await approval).outcome, 'already_refunded');
    assert.equal((await profile(db)).is_premium, false);
    const { rows } = await db.query('SELECT payment_id, user_id, plan FROM public.processed_payments');
    assert.deepEqual(rows, [{ payment_id: '125:estorno', user_id: user, plan: 'refund' }]);
  } finally {
    await refunding.query('ROLLBACK');
    await approval?.catch(() => {});
    await refunding.end();
    await approving.end();
  }
});

test('a refund waits for an uncommitted approval and then revokes it', { skip: !url }, async () => {
  const { Client } = require('pg');
  const approving = new Client({ connectionString: url }), refunding = new Client({ connectionString: url });
  await approving.connect(); await refunding.connect();
  try {
    await approving.query('BEGIN');
    await pay(approving, '118');
    const backend = (await refunding.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
    const refund = pay(refunding, '118', 'refunded');
    const deadline = Date.now() + 5000;
    let locked = false;
    while (Date.now() < deadline) {
      locked = (await db.query("SELECT wait_event_type='Lock' AS locked FROM pg_stat_activity WHERE pid=$1", [backend])).rows[0]?.locked;
      if (locked) break;
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    assert.equal(locked, true, 'refund must wait for the approval transaction');
    await approving.query('COMMIT'); await refund;
    assert.equal((await profile(db)).is_premium, false);
  } finally {
    await approving.query('ROLLBACK'); await approving.end(); await refunding.end();
  }
});

test('independent connections preserve concurrent renewal and refund totals', { skip: !url }, async () => {
  await reset(db, { is_premium: true, premium_plan: 'monthly', premium_expires_at: '2099-01-01T00:00:00Z' });
  const { Client } = require('pg');
  const first = new Client({ connectionString: url }), second = new Client({ connectionString: url });
  await first.connect(); await second.connect();
  try {
    await Promise.all([pay(first, '119'), pay(second, '120')]);
    assert.equal(expiry(await profile(db)), '2099-03-06T00:00:00.000Z');
    await Promise.all([pay(first, '119', 'refunded'), pay(second, '120', 'refunded')]);
    assert.equal(expiry(await profile(db)), '2099-01-01T00:00:00.000Z');
  } finally { await first.end(); await second.end(); }
});

test('a transaction started earlier but approved later keeps the actual grant order', { skip: !url }, async () => {
  await reset(db, { is_premium: true, premium_plan: 'monthly', premium_expires_at: '2099-01-01T00:00:00Z' });
  const { Client } = require('pg');
  const earlier = new Client({ connectionString: url });
  await earlier.connect();
  try {
    await earlier.query('BEGIN');
    await earlier.query('SELECT pg_sleep(0.01)');
    await pay(db, '601');
    await pay(earlier, '602');
    await earlier.query('COMMIT');
    await pay(db, '603', 'approved', 'lifetime', 199);
    await pay(db, '603', 'refunded', 'lifetime', 199);
    const row = await profile(db);
    assert.equal(expiry(row), '2099-03-06T00:00:00.000Z');
    assert.equal(row.mp_payment_id, '602');
  } finally {
    await earlier.query('ROLLBACK');
    await earlier.end();
  }
});
