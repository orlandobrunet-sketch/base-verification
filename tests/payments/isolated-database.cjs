// Uma base exclusiva por bateria, inclusive quando há duas conexões simultâneas.
const assert = require('node:assert/strict');
const { PGlite } = require('@electric-sql/pglite');
const connectionString = process.env.NQ_PAYMENTS_DATABASE_URL;

async function isolatedDatabase() {
  let db, control, databaseName, testConnectionString;
  async function close() {
    if (db) await (db.close ? db.close() : db.end());
    if (control) {
      if (databaseName) await control.query('DROP DATABASE "' + databaseName + '"');
      await control.end();
    }
  }
  try {
    if (connectionString) {
      const target = new URL(connectionString);
      if (!['localhost', '127.0.0.1'].includes(target.hostname) || target.pathname !== '/nq_payments_test' || target.search) {
        throw new Error('SQL tests require the disposable local nq_payments_test instance');
      }
      const { Client } = require('pg');
      control = new Client({ connectionString });
      await control.connect();
      const candidateName = 'nq_isolated_' + process.pid + '_' + Date.now();
      assert.match(candidateName, /^nq_isolated_\d+_\d+$/);
      await control.query('CREATE DATABASE "' + candidateName + '"');
      databaseName = candidateName;
      target.pathname = '/' + databaseName;
      testConnectionString = target.href;
      db = new Client({ connectionString: testConnectionString });
      await db.connect();
      db.exec = sql => db.query(sql);
      db.close = () => db.end();
    } else {
      db = new PGlite();
    }

    return { db, close, testConnectionString };
  } catch (error) {
    await close();
    throw error;
  }
}

module.exports = { isolatedDatabase };
