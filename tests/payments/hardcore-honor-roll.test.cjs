const { strict: assert } = require('node:assert');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { test } = require('node:test');
const { PGlite } = require('@electric-sql/pglite');

test('only reviewed, opt-in Hardcore completions become public and leave with the account', async () => {
  const db = new PGlite();
  const player = '50000000-0000-4000-8000-000000000001';
  const privatePlayer = '50000000-0000-4000-8000-000000000002';
  try {
    await db.exec(`
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE ROLE service_role BYPASSRLS;
      CREATE SCHEMA auth;
      CREATE TABLE auth.users (id uuid PRIMARY KEY);
      INSERT INTO auth.users VALUES ('${player}'), ('${privatePlayer}');
      ALTER DEFAULT PRIVILEGES IN SCHEMA public
        GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO anon, authenticated;
    `);
    await db.exec(readFileSync(resolve(__dirname, '../../supabase/migrations/20261201123000_hardcore_honor_roll.sql'), 'utf8'));
    await db.exec('SET ROLE service_role');
    await db.exec(`
      INSERT INTO public.hardcore_honor_roll
        (user_id, display_name, completed_at, evidence_ref, publish_consent_at)
      VALUES ('${player}', 'Guardião do Reino', '2026-11-30', 'verificacao-1', '2026-11-30'),
        ('${privatePlayer}', 'Jogadora reservada', '2026-11-30', 'verificacao-2', NULL);
    `);
    await assert.rejects(db.exec(`
      INSERT INTO public.hardcore_honor_roll
        (user_id, display_name, completed_at, evidence_ref)
      VALUES ('${player}', 'Duplicado', '2026-11-30', 'verificacao-3');
    `), error => error.code === '23505');
    await db.exec('RESET ROLE');
    for (const role of ['anon', 'authenticated']) {
      await db.exec(`SET ROLE ${role}`);
      const { rows } = await db.query('SELECT display_name, completed_at FROM public.hardcore_honor_roll ORDER BY completed_at DESC');
      assert.deepEqual(rows.map(row => row.display_name), ['Guardião do Reino']);
      for (const query of [
        'SELECT user_id FROM public.hardcore_honor_roll',
        'SELECT evidence_ref FROM public.hardcore_honor_roll',
        "INSERT INTO public.hardcore_honor_roll (display_name) VALUES ('Falso vencedor')",
        "UPDATE public.hardcore_honor_roll SET display_name = 'Alterado'",
        'DELETE FROM public.hardcore_honor_roll',
      ]) await assert.rejects(db.exec(query), error => error.code === '42501');
      await db.exec('RESET ROLE');
    }
    await db.exec(`SET ROLE service_role;
      UPDATE public.hardcore_honor_roll SET publish_consent_at = NULL WHERE user_id = '${player}';
      RESET ROLE; SET ROLE anon;`);
    assert.deepEqual((await db.query('SELECT display_name FROM public.hardcore_honor_roll')).rows, []);
    await db.exec(`RESET ROLE; SET ROLE service_role;
      UPDATE public.hardcore_honor_roll SET publish_consent_at = now() WHERE user_id = '${player}';
      RESET ROLE;`);
    await db.exec(`DELETE FROM auth.users WHERE id = '${player}'; SET ROLE anon;`);
    const { rows } = await db.query('SELECT display_name FROM public.hardcore_honor_roll');
    assert.deepEqual(rows, []);
  } finally {
    await db.close();
  }
});
