// Auditoria local opcional. Executa apenas --list e não inicia navegadores.
const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const path = require('node:path');

async function list(filters, generalShard) {
  const env = { ...process.env, CI: 'true' };
  delete env.NQ_GENERAL_SHARD;
  if (generalShard) env.NQ_GENERAL_SHARD = generalShard;
  const { stdout } = await promisify(execFile)(process.execPath, [
    require.resolve('@playwright/test/cli'), 'test', '--list', '--reporter=json', ...filters,
  ], { cwd: path.join(__dirname, '..'), env, maxBuffer: 64 * 1024 * 1024 });
  const report = JSON.parse(stdout);
  assert.deepEqual(report.errors, []);
  const cases = [];
  function visit(suite) {
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests) cases.push(test.projectName + '/' + spec.id);
    }
    for (const child of suite.suites ?? []) visit(child);
  }
  visit(report);
  assert.ok(cases.length, 'Empty selection: ' + (generalShard ?? filters.join(' ')));
  return cases;
}

async function verify() {
  const all = await list([]);
  const remaining = new Set(all);
  assert.equal(remaining.size, all.length, 'Duplicate ID in unfiltered suite');
  const counts = {};
  for (let i = 1; i <= 16; i++) {
    const shard = i + '/16';
    const [general, medical] = await Promise.all([
      list(['--grep-invert', '@medical-consolidation'], shard),
      list(['--grep', '@medical-consolidation', '--shard=' + shard]),
    ]);
    for (const [group, ids] of Object.entries({ general, medical })) {
      for (const id of ids) {
        assert.ok(remaining.delete(id), 'Duplicate or unknown test: ' + id);
        const key = group + '/' + id.split('/')[0];
        counts[key] = (counts[key] ?? 0) + 1;
      }
    }
    console.log(shard, { general: general.length, medical: medical.length });
  }
  assert.equal(remaining.size, 0, 'Missing IDs: ' + [...remaining].slice(0, 5).join(', '));
  console.log('Exact coverage:', all.length, counts);
}

verify().catch(error => {
  console.error(error.message, error.stderr ?? '');
  process.exitCode = 1;
});
