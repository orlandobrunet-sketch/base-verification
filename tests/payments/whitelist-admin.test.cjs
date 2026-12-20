const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { isolatedDatabase } = require('./isolated-database.cjs');
const read = file => readFileSync(resolve(__dirname, '../../supabase/migrations', file), 'utf8');
const migration = read('20261220180258_whitelist_admin_invoker.sql');
const admin = { email: 'admin@example.invalid', app_metadata: { is_admin: true } };
const account = { email: 'one@example.invalid', user_metadata: { is_admin: true } };
let fixture, db;
async function session(role, claims = {}) {
  assert.ok(['anon', 'authenticated', 'service_role'].includes(role));
  await db.exec('RESET ROLE');
  await db.query("SELECT set_config('request.jwt.claims', $1, false)", [JSON.stringify(claims)]);
  await db.exec('SET ROLE ' + role);
}
const list = async () => (await db.query(
  'SELECT email, added_at FROM public.access_whitelist ORDER BY added_at DESC, email'
)).rows.map(r => r.email);
const denied = promise => assert.rejects(promise, {code: '42501'});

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
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE
      AS $$ SELECT nullif(current_setting('request.jwt.claims',true),'')::jsonb $$;
    CREATE FUNCTION auth.email() RETURNS text LANGUAGE sql STABLE AS $$ SELECT auth.jwt()->>'email' $$;
    GRANT USAGE ON SCHEMA auth TO authenticated, anon, service_role;
    CREATE TABLE public.access_whitelist(email text PRIMARY KEY, added_at timestamptz DEFAULT now());
    ALTER TABLE public.access_whitelist ENABLE ROW LEVEL SECURITY;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.access_whitelist TO anon, authenticated, service_role;
    ${read('016_is_admin_remove_email_fallback.sql')}
    ${read('013_function_execute_hardening.sql')}
    CREATE POLICY "Admin manages whitelist" ON public.access_whitelist
      FOR ALL USING(public.is_admin()) WITH CHECK(public.is_admin());
    CREATE POLICY "Users check own whitelist" ON public.access_whitelist
      FOR SELECT USING(email=(SELECT auth.email()));
    INSERT INTO public.access_whitelist(email) VALUES ('one@example.invalid'),('two@example.invalid');
  `);
  await db.exec(migration);
});
after(async () => fixture?.close());
beforeEach(async () => {
  await db.exec("RESET ROLE; TRUNCATE public.access_whitelist; INSERT INTO public.access_whitelist(email) VALUES ('one@example.invalid'),('two@example.invalid');");
});

test('a lista preserva a proteção por linha e usa uma política por operação', async () => {
  const r = (await db.query(`
    SELECT p.prosecdef, p.provolatile, c.relrowsecurity,
      (SELECT count(*)::int FROM pg_policy WHERE polrelid=c.oid) AS n,
      (SELECT count(DISTINCT polcmd)::int FROM pg_policy WHERE polrelid=c.oid) AS cmds
    FROM pg_proc p, pg_class c
    WHERE p.oid='public.is_admin()'::regprocedure AND c.oid='public.access_whitelist'::regclass
  `)).rows[0];
  assert.deepEqual(r, {prosecdef:false, provolatile:'s', relrowsecurity:true, n:4, cmds:4});
  assert.deepEqual(await list(), ['one@example.invalid','two@example.invalid']);
});

test('visitante não consulta a função, não vê endereços e não altera a lista', async () => {
  await session('anon');
  await denied(db.query('SELECT public.is_admin()'));
  assert.deepEqual(await list(), []);
  await denied(db.query("INSERT INTO public.access_whitelist(email) VALUES ('other@example.invalid')"));
  assert.equal((await db.query('DELETE FROM public.access_whitelist RETURNING email')).rows.length,0);
  await session('service_role');
  assert.equal((await list()).length,2);
});

test('a conta vê apenas a própria linha e os dados do usuário não dão poderes de administrador', async () => {
  await session('authenticated', account);
  assert.equal((await db.query('SELECT public.is_admin() AS ok')).rows[0].ok,false);
  assert.deepEqual(await list(), [account.email]);
  await denied(db.query("INSERT INTO public.access_whitelist(email) VALUES ('new@example.invalid')"));
  assert.deepEqual((await db.query("UPDATE public.access_whitelist SET email='new@example.invalid' RETURNING email")).rows,[]);
  assert.deepEqual((await db.query('DELETE FROM public.access_whitelist RETURNING email')).rows,[]);
  await session('service_role');
  assert.deepEqual(await list(), ['one@example.invalid','two@example.invalid']);
});

test('quem não consta da lista ou não tem e-mail não recebe acesso nem pode se incluir', async () => {
  for (const claims of [{}, {email:'missing@example.invalid'}, {email:'ONE@example.invalid',app_metadata:{is_admin:false}}]) {
    await session('authenticated',claims);
    assert.deepEqual(await list(),[]);
    await denied(db.query("INSERT INTO public.access_whitelist(email) VALUES ('missing@example.invalid')"));
  }
});

test('administrador mantém consulta, inclusão, atualização em conflito e remoção', async () => {
  await session('authenticated',admin);
  assert.equal((await db.query('SELECT public.is_admin() AS ok')).rows[0].ok,true);
  assert.equal((await list()).length,2);
  for (let i = 0; i < 2; i++) {
    const upsert = await db.query(`INSERT INTO public.access_whitelist (email) VALUES ('added@example.invalid')
      ON CONFLICT(email) DO UPDATE SET email=excluded.email RETURNING email`);
    assert.equal(upsert.rows.length,1);
  }
  assert.equal((await list()).length,3);
  const updated = await db.query("UPDATE public.access_whitelist SET email='renamed@example.invalid' WHERE email='two@example.invalid' RETURNING email");
  assert.equal(updated.rows.length,1);
  assert.equal((await db.query("DELETE FROM public.access_whitelist WHERE email='renamed@example.invalid' RETURNING email")).rows.length,1);
  await session('service_role');
  assert.deepEqual(await list(),['added@example.invalid','one@example.invalid']);
});

test('uma política inesperada interrompe a migração antes de alterar permissões ou dados', async () => {
  await assert.rejects(db.exec(migration),/Proteção da lista/);
  await db.exec('ROLLBACK');
  await session('authenticated',account);
  assert.deepEqual(await list(),[account.email]);
});
