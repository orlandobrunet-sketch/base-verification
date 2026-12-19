const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { distribute, ignoreOtherShards } = require('./plan.cjs');
const seconds = require('./general-seconds.json');

test('largest first, stable ties, unknown file, zero cost and obsolete weight', () => {
  const weights = { a: 100, b: 60, c: 40, d: 0, removed: 1000 };
  const files = ['c', 'd', 'new', 'a', 'b'];
  const expected = [
    { seconds: 140, files: ['a', 'c'] },
    { seconds: 101, files: ['b', 'new', 'd'] },
  ];
  assert.deepEqual(distribute(files, 2, weights), expected);
  assert.deepEqual(distribute(files.reverse(), 2, weights), expected);
  assert.deepEqual(distribute(['b', 'a'], 2, {}).map(bin => bin.files), [['a'], ['b']]);
});

test('new nested paths and regex characters are matched literally', t => {
  const root = path.resolve(__dirname, 'specs (demo)');
  const files = ['a.spec.ts', 'sub/a.spec.ts', 'sub/a[1].test.mjs', 'sub/a1.test.mjs'];
  t.mock.method(fs, 'readdirSync', (dir, options) => {
    assert.equal(options.recursive, true);
    return files.map(file => ({
      isFile: () => true,
      parentPath: path.join(dir, path.dirname(file)),
      name: path.basename(file),
    }));
  });
  const filters = files.map((_, i) => ignoreOtherShards((i + 1) + '/4', root));
  for (const file of files) {
    const selected = filters.filter(patterns => !patterns.some(re => re.test(path.join(root, file))));
    assert.equal(selected.length, 1, file);
  }
});

test('every real file belongs to one nonempty group and all weights are valid', () => {
  for (const [file, value] of Object.entries(seconds)) {
    assert.ok(Number.isSafeInteger(value) && value >= 0, file);
  }
  const root = path.resolve(__dirname, '../specs');
  const files = fs.readdirSync(root, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile()).map(entry => path.join(entry.parentPath, entry.name));
  const seen = new Set();
  for (let i = 1; i <= 16; i++) {
    const ignored = ignoreOtherShards(i + '/16');
    const group = files.filter(file => !ignored.some(re => re.test(file)));
    assert.ok(group.length);
    for (const file of group) {
      assert.ok(!seen.has(file), file);
      seen.add(file);
    }
  }
  assert.equal(seen.size, files.length);
});

test('malformed group cannot silently run the whole suite', () => {
  for (const value of ['', '0/16', '17/16', 'x/16', '1/0', '1/2/3']) {
    assert.throws(() => ignoreOtherShards(value), /NQ_GENERAL_SHARD/);
  }
});
