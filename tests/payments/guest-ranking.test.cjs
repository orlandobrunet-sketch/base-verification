const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { isolatedDatabase } = require('./isolated-database.cjs');

const read = file => readFileSync(resolve(__dirname, '../../supabase/migrations', file), 'utf8');
const user = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000002';
const receipt = '10000000-0000-4000-8000-000000000001';
const distinct = '10000000-0000-4000-8000-000000000002';
let fixture, db, legacy, originalAccess;

async function session(role, id, client = db) {
  assert.ok(['anon', 'authenticated'].includes(role));
  await client.query('RESET ROLE');
  await client.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [id || '']);
  await client.query('SET ROLE ' + role);
}

const access = async () => (await db.query(`
  SELECT c.relrowsecurity, c.relacl::text AS grants,
         (SELECT json_agg(p ORDER BY p.policyname) FROM pg_policies p
          WHERE schemaname='public' AND tablename='leaderboard') AS policies
  FROM pg_class c WHERE c.oid='public.leaderboard'::regclass
`)).rows[0];

const list = async () => (await db.query(
  'SELECT id::int, player_name, score, user_id FROM public.leaderboard ORDER BY id'
)).rows;
const guest = async (id, score = 100, client = db) => (await client.query(`
  INSERT INTO public.leaderboard(player_name, score, guest_entry_id) VALUES ('Visitante', $1, $2)
  ON CONFLICT (guest_entry_id) DO NOTHING RETURNING score
`, [score, id])).rows;

before(async () => {
  fixture = await isolatedDatabase();
  db = fixture.db;
  await db.exec(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon; END IF;
      IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated; END IF;
    END $$;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY);
    INSERT INTO auth.users VALUES ('${user}'), ('${other}');
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
      AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO anon, authenticated;
    CREATE TABLE public.leaderboard (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      player_name text NOT NULL, score int DEFAULT 0, level int DEFAULT 1
    );
    GRANT SELECT, INSERT ON public.leaderboard TO anon, authenticated;
    GRANT UPDATE ON public.leaderboard TO authenticated;
    ${read('002_leaderboard_rls.sql')}
    ${read('012_rls_perf_and_hardening.sql')}
    ${read('015_rls_perf_consolidation.sql')}
    INSERT INTO public.leaderboard(player_name, score, user_id)
    VALUES ('Anterior', 44, NULL), ('Anterior', 44, NULL), ('Conta', 95, '${user}');
  `);
  legacy = await list();
  originalAccess = await access();
  await db.exec(read('20261220192020_guest_ranking_receipt.sql'));
});
after(async () => fixture?.close());
beforeEach(async () => {
  await db.exec('RESET ROLE; DELETE FROM public.leaderboard WHERE id > 3;');
});

test('a migração conserva linhas, permissões, políticas e o acesso por linha do Ranking', async () => {
  assert.equal(originalAccess.relrowsecurity, true);
  assert.deepEqual(await access(), originalAccess);
  assert.deepEqual(await list(), legacy);
  const ids = (await db.query('SELECT guest_entry_id FROM public.leaderboard')).rows;
  assert.deepEqual(ids.map(row => row.guest_entry_id), [null, null, null]);
  const column = (await db.query(`
    SELECT udt_name, is_nullable, column_default FROM information_schema.columns
    WHERE table_schema='public' AND table_name='leaderboard' AND column_name='guest_entry_id'
  `)).rows;
  assert.deepEqual(column, [{udt_name:'uuid', is_nullable:'YES', column_default:null}]);
});

test('os clientes anteriores ainda podem enviar duas partidas sem recibo', async () => {
  await session('anon');
  await db.exec("INSERT INTO public.leaderboard(player_name,score) VALUES ('Antigo',90), ('Antigo',90)");
  assert.deepEqual(await guest(null), [{score:100}]);
  assert.deepEqual(await guest(null), [{score:100}]);
  assert.equal((await list()).length, legacy.length + 4);
});

test('o reenvio após perder a resposta não duplica nem sobrescreve a primeira pontuação', async () => {
  await session('anon');
  assert.deepEqual(await guest(receipt), [{score:100}]);
  assert.deepEqual(await guest(receipt, 500), []);
  assert.deepEqual(await guest(distinct), [{score:100}]);
  await session('authenticated', other);
  assert.deepEqual(await guest(receipt, 900), []);
  assert.deepEqual((await list()).slice(legacy.length).map(r => r.score), [100,100]);
  const changed = await db.query('UPDATE public.leaderboard SET score=1 WHERE guest_entry_id=$1 RETURNING score', [receipt]);
  assert.deepEqual(changed.rows, []);
});

test('contas mantêm a titularidade e não podem associar uma pontuação a um recibo de visitante', async () => {
  const add = (owner, id) => db.query(`
    INSERT INTO public.leaderboard(player_name, score, user_id, guest_entry_id)
    VALUES ('Conta', 150, $1, $2) ON CONFLICT (guest_entry_id) DO NOTHING
  `, [owner, id]);
  await session('anon');
  await assert.rejects(add(other, null), {code:'42501'});
  await session('authenticated', other);
  await assert.rejects(add(user, null), {code:'42501'});
  await assert.rejects(add(other, receipt), {code:'23514'});
  await add(other, null);
  await assert.rejects(add(other, null), {code:'23505'});
  await assert.rejects(db.query('UPDATE public.leaderboard SET guest_entry_id=$1 WHERE user_id=$2', [receipt, other]), {code:'23514'});
  await db.query('UPDATE public.leaderboard SET score=200');
  assert.deepEqual((await list()).filter(r => r.user_id).map(r => r.score), [95,200]);
});

test('duas conexões aguardam a decisão sobre o mesmo recibo e só uma grava', {
  skip: !process.env.NQ_PAYMENTS_DATABASE_URL,
}, async () => {
  const { Client } = require('pg');
  const second = new Client({connectionString:fixture.testConnectionString});
  await second.connect();
  try {
    await session('anon');
    await session('anon', null, second);
    const pid = (await second.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
    for (const [id, commit] of [[receipt, true], [distinct, false]]) {
      await db.query('BEGIN');
      try {
        assert.deepEqual(await guest(id), [{score:100}]);
        const retry = guest(id, 250, second);
        retry.catch(() => {});
        const until = Date.now() + 5000;
        let blocked = false;
        do {
          blocked = (await db.query('SELECT pg_backend_pid()=ANY(pg_blocking_pids($1)) AS blocked', [pid])).rows[0].blocked;
          if (!blocked) await new Promise(resolve => setTimeout(resolve, 10));
        } while (!blocked && Date.now() < until);
        assert.equal(blocked, true);
        await db.query(commit ? 'COMMIT' : 'ROLLBACK');
        assert.deepEqual(await retry, commit ? [] : [{score:250}]);
      } catch (err) {
        await db.query('ROLLBACK');
        throw err;
      }
    }
    assert.deepEqual((await list()).slice(legacy.length).map(r => r.score), [100,250]);
  } finally {
    await second.end();
  }
});
