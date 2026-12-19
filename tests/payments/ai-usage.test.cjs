const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { isolatedDatabase } = require('./isolated-database.cjs');
const a = '00000000-0000-4000-8000-000000000001';
const b = '00000000-0000-4000-8000-000000000002';
const day = '2026-12-18';
const sql = file => readFileSync(resolve(__dirname, '../../supabase/migrations', file), 'utf8');
let db, fixture;

before(async () => {
  fixture = await isolatedDatabase();
  db = fixture.db;
  await db.exec(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon; END IF;
      IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated; END IF;
      IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role BYPASSRLS; END IF;
    END $$;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT NULL::uuid $$;
    INSERT INTO auth.users VALUES ('${a}'), ('${b}');
    ${sql('003_ai_usage.sql')}
    ${sql('014_ai_usage_atomic_increment.sql')}
  `);
  await db.exec(sql('20261219024807_reserve_ai_use_once.sql'));
});
after(async () => fixture?.close());
beforeEach(async () => db.exec('TRUNCATE public.ai_usage CASCADE'));

async function reserve(limit = 2, date = day, conn = db) {
  return (await conn.query("SELECT public.reserve_ai_usage($1,'mentor',$2,$3) AS receipt",
    [a, date, limit])).rows[0].receipt;
}
async function refund(id, uid = a, feature = 'mentor', date = day, conn = db) {
  return (await conn.query('SELECT public.release_ai_usage($1,$2,$3,$4) AS done',
    [uid, feature, date, id])).rows[0].done;
}
async function count(date = day) {
  return (await db.query("SELECT count FROM public.ai_usage WHERE user_id=$1 AND date=$2 AND feature='mentor'",
    [a, date])).rows[0]?.count;
}

test('a falha da primeira consulta libera só sua vaga, uma única vez', async () => {
  const first = await reserve(), second = await reserve();
  assert.notEqual(first, second);
  assert.equal(await reserve(), 'pending');
  assert.equal(await count(), 2);
  assert.equal(await refund(first, b), false);
  assert.equal(await refund(first, a, 'diagnosis'), false);
  assert.equal(await refund(first, a, 'mentor', '2026-12-19'), false);
  assert.equal(await refund(first), true);
  assert.equal(await count(), 1);
  const next = await reserve();
  assert.match(next, /^[a-f0-9-]{36}$/);
  assert.equal(await refund(first), false);
  assert.equal(await count(), 2);
  assert.equal(await refund(second), true);
  assert.equal(await refund(next), true);
  assert.equal(await count(), 0);
});

test('a última vaga fica temporária até o fim da janela ou a devolução', async () => {
  const first = await reserve(1);
  assert.match(first, /^[a-f0-9-]{36}$/);
  assert.equal(await reserve(1), 'pending');
  assert.equal(await count(), 1);
  assert.equal(await refund(first), true);
  const second = await reserve(1);
  assert.match(second, /^[a-f0-9-]{36}$/);
  assert.notEqual(second, first);
  // Avançar a idade do recibo sem alterar o relógio nem esperar 30 segundos.
  await db.query("UPDATE nq_ai.reservations SET issued_at=clock_timestamp()-interval '31 seconds' WHERE id=$1", [second]);
  assert.equal(await reserve(1), 'limit');
  assert.equal(await count(), 1);
  assert.equal((await db.query('SELECT id FROM nq_ai.reservations')).rows.length, 1);
});

test('recibo recente de outra pessoa, recurso ou dia não torna provisória uma recusa', async () => {
  await db.query("SELECT public.increment_ai_usage($1,'mentor',$2)", [a, day]);
  await db.query("SELECT public.reserve_ai_usage($1,'mentor',$2,1)", [b, day]);
  await db.query("SELECT public.reserve_ai_usage($1,'diagnosis',$2,1)", [a, day]);
  await reserve(1, '2026-12-17');
  assert.equal(await reserve(1), 'limit');
  assert.equal(await count(), 1);
});

test('a limpeza por lote alcança contas inativas e preserva ontem e os totais históricos', async () => {
  const old = '2026-12-16', yesterday = '2026-12-17';
  for (const date of [old, yesterday]) {
    await db.query("INSERT INTO public.ai_usage VALUES ($1,'diagnosis',$2,33)", [b, date]);
    await db.query("INSERT INTO nq_ai.reservations (user_id, feature, day) SELECT $1,'diagnosis',$2 FROM generate_series(1,33)", [b, date]);
  }
  const remaining = async date => (await db.query(
    "SELECT count(*)::int AS n FROM nq_ai.reservations WHERE user_id=$1 AND day=$2", [b, date])).rows[0].n;
  await db.exec('SET ROLE service_role');
  try {
    await reserve();
    assert.equal(await remaining(old), 1);
    assert.equal((await db.query("SELECT has_table_privilege('nq_ai.reservations','UPDATE') AS allowed")).rows[0].allowed, false);
    assert.equal(await remaining(yesterday), 33);
    await reserve();
    assert.equal(await remaining(old), 0);
    assert.equal(await remaining(yesterday), 33);
    assert.equal(await count(), 2);
    assert.deepEqual((await db.query("SELECT count FROM public.ai_usage WHERE user_id=$1 ORDER BY date", [b])).rows,
      [{ count: 33 }, { count: 33 }]);
  } finally { await db.exec('RESET ROLE'); }
});

test('preserva a contagem antiga e recusas não gastam uma futura ampliação', async () => {
  await db.query("SELECT public.increment_ai_usage($1,'mentor',$2)", [a, day]);
  for (const limit of [0, 101, null]) await assert.rejects(reserve(limit), /invalid AI limit/);
  assert.equal(await reserve(1), 'limit');
  assert.equal(await reserve(1), 'limit');
  assert.equal(await count(), 1);
  assert.match(await reserve(2), /^[a-f0-9-]{36}$/);
  assert.equal(await count(), 2);
});

test('na virada UTC, um erro de ontem não altera o uso de hoje', async () => {
  const first = await reserve(), second = await reserve();
  await reserve(2, '2026-12-19');
  assert.equal(await refund(first), true);
  assert.equal(await count('2026-12-19'), 1);
  await reserve(2, '2026-12-20');
  assert.equal(await refund(second), false);
  assert.equal(await count(), 1);
  assert.equal(await count('2026-12-20'), 1);
});

test('apenas o serviço acessa a reserva e a devolução', async () => {
  const roles = (await db.query(`SELECT rolname,
    has_function_privilege(rolname,'public.reserve_ai_usage(uuid,text,date,integer)','execute') AS reserve,
    has_function_privilege(rolname,'public.release_ai_usage(uuid,text,date,uuid)','execute') AS refund,
    has_schema_privilege(rolname,'nq_ai','usage') AS receipts
    FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role') ORDER BY rolname`)).rows;
  assert.deepEqual(roles.map(r => [r.rolname, r.reserve, r.refund, r.receipts]),
    [['anon',false,false,false],['authenticated',false,false,false],['service_role',true,true,true]]);
  await db.exec('SET ROLE service_role');
  try { assert.equal(await refund(await reserve()), true); }
  finally { await db.exec('RESET ROLE'); }
});

test('excluir a conta também remove os comprovantes', async () => {
  await reserve();
  await db.query('DELETE FROM auth.users WHERE id=$1', [a]);
  assert.equal((await db.query('SELECT * FROM nq_ai.reservations')).rows.length, 0);
  await db.query('INSERT INTO auth.users VALUES ($1)', [a]);
});

test('duas conexões disputam uma vaga e duas devoluções do mesmo recibo', {
  skip: !process.env.NQ_PAYMENTS_DATABASE_URL,
}, async () => {
  const { Client } = require('pg');
  const second = new Client({ connectionString: fixture.testConnectionString });
  await second.connect();
  try {
    const pair = await Promise.all([reserve(1), reserve(1, day, second)]);
    assert.equal(pair.filter(id => id === 'pending').length, 1);
    const receipt = pair.find(id => id !== 'pending');
    assert.match(receipt, /^[a-f0-9-]{36}$/);
    assert.equal(await count(), 1);
    const results = await Promise.all([refund(receipt), refund(receipt, a, 'mentor', day, second)]);
    assert.deepEqual(results.sort(), [false, true]);
    assert.equal(await count(), 0);
    assert.match(await reserve(1, day, second), /^[a-f0-9-]{36}$/);
    assert.equal(await count(), 1);
  } finally { await second.end(); }
});
