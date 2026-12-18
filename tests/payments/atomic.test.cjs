const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { database, reset, processPayment: pay, profile, user, url, root, paymentMigrations } = require('./database.cjs');
let db;
before(async () => { db = await database(); });
after(async () => { await db?.close(); });
beforeEach(async () => { await reset(db); });
const paymentSql = name => require('node:fs').readFileSync(require('node:path').resolve(root, 'supabase/migrations', name), 'utf8');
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
  await pay(db, '111', 'charged_back', 'lifetime', 199);
  assert.equal((await profile(db)).is_premium, false);
});

test('refunding the last lifetime purchase restores the exact original monthly deadline once', async () => {
  await pay(db, '501');
  const before = await profile(db);
  await pay(db, '502', 'approved', 'lifetime', 199);
  assert.equal((await profile(db)).premium_expires_at, null);
  await pay(db, '502', 'refunded', 'lifetime', 199);
  assert.equal((await pay(db, '502', 'charged_back', 'lifetime', 199)).outcome, 'already_refunded');
  assert.equal((await pay(db, '502', 'approved', 'lifetime', 199)).outcome, 'already_refunded');
  const row = await profile(db);
  assert.equal(row.is_premium, true);
  assert.equal(row.premium_plan, 'monthly');
  assert.equal(row.mp_payment_id, '501');
  assert.equal(expiry(row), expiry(before));
  await pay(db, '501', 'refunded');
  assert.equal((await profile(db)).is_premium, false);
});

for (const first of ['505', '506']) {
  test('two lifetime purchases preserve only the unrefunded month, first reversal ' + first, async () => {
    const last = first === '505' ? '506' : '505';
    await pay(db, '503');
    await pay(db, '504');
    await pay(db, '505', 'approved', 'lifetime', 199);
    await pay(db, '506', 'approved', 'lifetime', 199);
    const reversedMonth = first === '505' ? '504' : '503';
    await pay(db, reversedMonth, 'refunded');
    await pay(db, first, 'charged_back', 'lifetime', 199);
    assert.equal((await profile(db)).premium_plan, 'lifetime');
    await pay(db, last, 'refunded', 'lifetime', 199);
    const row = await profile(db);
    assert.equal(row.premium_plan, 'monthly');
    const kept = reversedMonth === '503' ? '504' : '503';
    assert.equal(row.mp_payment_id, kept);
    const { rows } = await db.query("SELECT processed_at + interval '32 days' AS expected FROM public.processed_payments WHERE payment_id=$1", [kept]);
    assert.equal(expiry(row), rows[0].expected.toISOString());
  });
}

test('a refunded month and a monthly order under lifetime access cannot create a new period', async () => {
  await pay(db, '507');
  await pay(db, '508', 'approved', 'lifetime', 199);
  await pay(db, '509');
  await pay(db, '507', 'refunded');
  await pay(db, '508', 'refunded', 'lifetime', 199);
  assert.equal((await profile(db)).is_premium, false);
  await pay(db, '510');
  const before = await profile(db);
  await pay(db, '509', 'refunded');
  assert.deepEqual(await profile(db), before);
});

test('a monthly grant that expired before the upgrade is never restored', async () => {
  await reset(db, { is_premium: true, premium_plan: 'monthly', premium_expires_at: '2001-01-01T00:00:00Z' });
  await pay(db, '511', 'approved', 'lifetime', 199);
  await pay(db, '511', 'charged_back', 'lifetime', 199);
  assert.equal((await profile(db)).is_premium, false);
});

for (const plan of ['monthly', 'lifetime']) {
  test('a refund cannot change an unrelated ' + plan + ' grant', async () => {
    const price = plan === 'lifetime' ? 199 : 14.9;
    await pay(db, '512', 'approved', plan, price);
    await db.query('UPDATE public.profiles SET mp_payment_id=NULL, premium_expires_at=$1 WHERE id=$2',
      [plan === 'monthly' ? '2099-01-01T00:00:00Z' : null, user]);
    const before = await profile(db);
    await pay(db, '512', 'refunded', plan, price);
    assert.deepEqual(await profile(db), before);
  });
}

for (const plan of ['monthly', 'lifetime']) {
  for (const oldFirst of [true, false]) {
    test('legacy ' + plan + ' and new lifetime purchase, first refund ' + (oldFirst ? 'legacy' : 'new'), async () => {
      await reset(db, { is_premium: true, premium_plan: plan, mp_payment_id: '520',
        premium_expires_at: plan === 'monthly' ? '2099-01-01T00:00:00Z' : null });
      const retry = () => pay(db, '520', 'approved', plan, plan === 'monthly' ? 14.9 : 199);
      assert.equal((await retry()).outcome, 'already_processed');
      await pay(db, '521', 'approved', 'lifetime', 199);
      assert.equal((await retry()).outcome, 'already_processed');
      assert.equal((await db.query("SELECT * FROM public.processed_payments WHERE payment_id='520'")).rows.length, 0);
      await pay(db, oldFirst ? '520' : '521', 'refunded');
      const row = await profile(db);
      assert.equal(row.is_premium, true);
      assert.equal(row.mp_payment_id, oldFirst ? '521' : '520');
      assert.equal(row.premium_plan, oldFirst ? 'lifetime' : plan);
      if (!oldFirst && plan === 'monthly') assert.equal(expiry(row), '2099-01-01T00:00:00.000Z');
      else assert.equal(row.premium_expires_at, null);
      await pay(db, oldFirst ? '521' : '520', 'charged_back');
      assert.equal((await profile(db)).is_premium, false);
      assert.equal((await retry()).outcome, 'already_refunded');
    });
  }
}

test('a legacy monthly reversal removes only the time carried into the renewal', async () => {
  await reset(db, { is_premium: true, premium_plan: 'monthly', mp_payment_id: '524' });
  await db.exec("UPDATE public.profiles SET premium_expires_at = now() + interval '5 days'");
  await pay(db, '525');
  const { rows } = await db.query("SELECT processed_at + interval '32 days' AS expected FROM public.processed_payments WHERE payment_id='525'");
  await pay(db, '524', 'refunded');
  assert.equal(expiry(await profile(db)), rows[0].expected.toISOString());
  await pay(db, '525', 'refunded');
  assert.equal((await profile(db)).is_premium, false);
});

test('an upgrade never restores days that elapsed during lifetime access', async () => {
  await pay(db, '526');
  await pay(db, '527', 'approved', 'lifetime', 199);
  await db.exec("UPDATE public.processed_payments SET monthly_until = now() - interval '1 day' WHERE payment_id='527'");
  await pay(db, '527', 'refunded');
  assert.equal((await profile(db)).is_premium, false);
});

test('a reversal from a completed period cannot shorten a later subscription', async () => {
  await pay(db, '528');
  await db.exec("UPDATE public.profiles SET premium_expires_at = now() - interval '1 day'");
  await pay(db, '529');
  const before = await profile(db);
  await pay(db, '528', 'refunded');
  assert.deepEqual(await profile(db), before);
});

test('another account cannot claim or reverse a legacy reference before or after an upgrade', async () => {
  await reset(db, { is_premium: true, premium_plan: 'lifetime', mp_payment_id: '530' });
  const another = '00000000-0000-4000-8000-000000000002';
  await db.query('INSERT INTO public.profiles(id) VALUES($1)', [another]);
  for (const upgraded of [false, true]) {
    if (upgraded) await pay(db, '531', 'approved', 'lifetime', 199);
    for (const status of ['approved', 'refunded']) {
      await assert.rejects(db.query("SELECT public.process_mp_payment('530',$1,'lifetime',$2,199,'BRL')",
        [another, status]), { code: '22023' });
    }
  }
});

for (const reference of [null, 'admin']) {
  for (const deadline of [null, '2099-01-01T00:00:00Z']) {
    test('preserve planless administrative access, reference ' + reference + ', deadline ' + deadline, async () => {
      await reset(db, { is_premium: true, premium_plan: null, mp_payment_id: reference, premium_expires_at: deadline });
      await pay(db, '532');
      if (!deadline) assert.equal((await profile(db)).premium_expires_at, null);
      await pay(db, '533', 'approved', 'lifetime', 199);
      await pay(db, '532', 'refunded');
      await pay(db, '533', 'charged_back');
      const row = await profile(db);
      assert.equal(row.is_premium, true);
      assert.equal(row.premium_plan, null);
      assert.equal(row.mp_payment_id, reference);
      if (deadline) assert.equal(expiry(row), '2099-01-01T00:00:00.000Z');
      else assert.equal(row.premium_expires_at, null);
    });
  }
}

test('the migration rolls back ambiguous receipts and accepts a single referenced grant and refunded history twice', async () => {
  const upgrade = paymentSql(paymentMigrations.at(-1));
  await db.exec(paymentSql(paymentMigrations.at(-2)));
  try {
    await pay(db, '534');
    await pay(db, '535');
    const groups = async () => (await db.query("SELECT grant_group FROM public.processed_payments WHERE plan='monthly' ORDER BY payment_id")).rows.map(r => r.grant_group);
    await assert.rejects(db.exec(upgrade), { code: '22023' });
    await db.exec('ROLLBACK');
    assert.deepEqual(await groups(), [null, null]);
    await pay(db, '534', 'refunded');
    const current = await profile(db);
    await db.exec(upgrade);
    await db.exec(upgrade);
    assert.deepEqual(await groups(), [null, '535']);
    assert.deepEqual(await profile(db), current);
    await pay(db, '536', 'approved', 'lifetime', 199);
    await pay(db, '536', 'refunded');
    assert.equal(expiry(await profile(db)), expiry(current));
    await pay(db, '535', 'refunded');
    assert.equal((await profile(db)).is_premium, false);
  } finally {
    await db.exec('ROLLBACK');
    await reset(db);
    await db.exec(upgrade);
  }
});

for (const activeFlag of [false, true]) {
  test('an inactive legacy ID stays reserved after the next purchase, premium flag ' + activeFlag, async () => {
    await reset(db, { is_premium: activeFlag, premium_plan: activeFlag ? 'monthly' : 'lifetime', mp_payment_id: '537',
      premium_expires_at: activeFlag ? '2000-01-01T00:00:00Z' : null });
    await pay(db, '538');
    const before = await profile(db);
    const another = '00000000-0000-4000-8000-000000000002';
    await db.query('INSERT INTO public.profiles(id) VALUES($1)', [another]);
    await assert.rejects(db.query("SELECT public.process_mp_payment('537',$1,'monthly','approved',14.90,'BRL')",
      [another]), { code: '22023' });
    assert.equal((await pay(db, '537')).outcome, 'already_processed');
    assert.deepEqual(await profile(db), before);
    if (activeFlag) {
      await pay(db, '537', 'refunded');
      assert.deepEqual(await profile(db), before);
    }
    await pay(db, '538', 'refunded');
    assert.equal((await profile(db)).is_premium, false);
  });
}

test('the migration rejects a legacy monthly receipt that may include an earlier grant', async () => {
  const upgrade = paymentSql(paymentMigrations.at(-1));
  await db.exec(paymentSql(paymentMigrations.at(-2)));
  try {
    await reset(db, { is_premium: true, premium_expires_at: '2099-01-01T00:00:00Z' });
    await pay(db, '540');
    const current = await profile(db);
    await assert.rejects(db.exec(upgrade), { code: '22023' });
    await db.exec('ROLLBACK');
    assert.deepEqual(await profile(db), current);
    await pay(db, '540', 'refunded');
    assert.equal(expiry(await profile(db)), '2099-01-01T00:00:00.000Z');
    await db.exec(upgrade);
  } finally {
    await db.exec('ROLLBACK');
    await reset(db);
    await db.exec(upgrade);
  }
});

test('a legacy refund revokes only its own profile grant', async () => {
  await reset(db, { is_premium: true, premium_plan: 'lifetime', mp_payment_id: '112' });
  await pay(db, '113', 'refunded'); assert.equal((await profile(db)).is_premium, true);
  await pay(db, '112', 'refunded'); assert.equal((await profile(db)).is_premium, false);
});

for (const viaUpgrade of [false, true]) {
  test('a reversal 20 days later leaves the renewal its own 32 days, upgrade ' + viaUpgrade, async () => {
    await pay(db, '550');
    await db.exec(`UPDATE public.processed_payments SET processed_at=processed_at-interval '20 days' WHERE payment_id='550';
      UPDATE public.profiles SET premium_expires_at=premium_expires_at-interval '20 days'`);
    await pay(db, '551');
    if (viaUpgrade) await pay(db, '552', 'approved', 'lifetime', 199);
    await pay(db, '550', 'refunded');
    await pay(db, '550', 'charged_back');
    if (viaUpgrade) await pay(db, '552', 'charged_back', 'lifetime', 199);
    const { rows } = await db.query(`SELECT premium_expires_at = processed_at + interval '32 days' AS intact
      FROM public.profiles JOIN public.processed_payments ON id=user_id WHERE payment_id='551'`);
    assert.equal(rows[0].intact, true);
    assert.equal((await profile(db)).mp_payment_id, '551');
    await pay(db, '551', 'refunded');
    assert.equal((await profile(db)).is_premium, false);
  });
}

for (const first of ['560','561']) {
  test('three renewals keep the last term regardless of refund order, first ' + first, async () => {
    await pay(db, '560'); await pay(db, '561');
    await db.exec(`UPDATE public.processed_payments SET processed_at=processed_at-
      CASE WHEN payment_id='560' THEN interval '40 days' ELSE interval '20 days' END;
      UPDATE public.profiles SET premium_expires_at=premium_expires_at-interval '40 days'`);
    await pay(db, '562');
    await pay(db, first, 'charged_back');
    await pay(db, first === '560' ? '561' : '560', 'refunded');
    const { rows } = await db.query(`SELECT premium_expires_at = processed_at + interval '32 days' AS intact
      FROM public.profiles JOIN public.processed_payments ON id=user_id WHERE payment_id='562'`);
    assert.equal(rows[0].intact, true);
  });
}

for (const first of ['570', '571']) {
  for (const upgrade of [false, true]) {
    test('an extension on a previous purchase cannot restart after another renewal, first ' + first + ', upgrade ' + upgrade, async () => {
      await pay(db, '570');
      await db.exec(`UPDATE public.processed_payments SET processed_at=processed_at-interval '20 days' WHERE payment_id='570';
        UPDATE public.profiles SET premium_expires_at=premium_expires_at-interval '20 days'+interval '7 days'`);
      await pay(db, '571');
      if (upgrade) await pay(db, '572', 'approved', 'lifetime', 199);
      await pay(db, first, 'refunded');
      if (upgrade) await pay(db, '572', 'refunded');
      const kept = first === '570' ? '571' : '570';
      const { rows } = await db.query(`SELECT premium_expires_at = processed_at +
        CASE WHEN payment_id='570' THEN interval '39 days' ELSE interval '32 days' END AS intact
        FROM public.profiles JOIN public.processed_payments ON id=user_id WHERE payment_id=$1`, [kept]);
      assert.equal(rows[0].intact, true);
      await pay(db, kept, 'refunded');
      assert.equal((await profile(db)).is_premium, false);
    });
  }
}

test('an extension on the later month remains with that purchase after reversing the older month', async () => {
  await pay(db, '573');
  await db.exec(`UPDATE public.processed_payments SET processed_at=processed_at-interval '20 days' WHERE payment_id='573';
    UPDATE public.profiles SET premium_expires_at=premium_expires_at-interval '20 days'`);
  await pay(db, '574');
  await db.exec("UPDATE public.profiles SET premium_expires_at=premium_expires_at+interval '7 days'");
  await pay(db, '573', 'refunded');
  const { rows } = await db.query(`SELECT premium_expires_at = processed_at + interval '39 days' AS intact
    FROM public.profiles JOIN public.processed_payments ON id=user_id WHERE payment_id='574'`);
  assert.equal(rows[0].intact, true);
  await pay(db, '574', 'refunded');
  const after = await db.query(`SELECT premium_expires_at = processed_at + interval '7 days' AS intact
    FROM public.profiles JOIN public.processed_payments ON id=user_id WHERE payment_id='574'`);
  assert.equal(after.rows[0].intact, true);
});

test('a seven-day manual extension survives a refund without restarting its clock', async () => {
  await pay(db, '563');
  await db.exec("UPDATE public.profiles SET premium_expires_at=premium_expires_at+interval '7 days'");
  await pay(db, '563', 'refunded');
  const { rows } = await db.query(`SELECT is_premium, mp_payment_id, premium_expires_at = processed_at + interval '7 days' AS intact
    FROM public.profiles JOIN public.processed_payments ON id=user_id WHERE payment_id='563'`);
  assert.deepEqual(rows[0], { is_premium: true, mp_payment_id: null, intact: true });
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

test('independent reversals of the upgrade and one month preserve only the other month', { skip: !url }, async () => {
  await pay(db, '541');
  const expected = expiry(await profile(db));
  await pay(db, '542');
  await pay(db, '543', 'approved', 'lifetime', 199);
  const { Client } = require('pg');
  const month = new Client({ connectionString: url });
  const lifetime = new Client({ connectionString: url });
  try {
    await Promise.all([month.connect(), lifetime.connect()]);
    await Promise.all([
      pay(month, '542', 'refunded'),
      pay(lifetime, '543', 'charged_back', 'lifetime', 199),
    ]);
    const remaining = await profile(db);
    assert.equal(remaining.is_premium, true);
    assert.equal(remaining.premium_plan, 'monthly');
    assert.equal(remaining.mp_payment_id, '541');
    assert.equal(expiry(remaining), expected);
    assert.equal((await pay(db, '543', 'refunded', 'lifetime', 199)).outcome, 'already_refunded');
    assert.deepEqual(await profile(db), remaining);
  } finally {
    await Promise.all([month.end(), lifetime.end()]);
  }
});
