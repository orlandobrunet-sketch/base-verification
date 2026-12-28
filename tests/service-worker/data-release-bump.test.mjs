import {createHash} from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve, dirname, join, sep} from 'node:path';
import {execFileSync} from 'node:child_process';

const pathManifest = 'data/question-revision-manifest.js';
const history = 'const history=[];\n';
const topics = q => 'const topics=' + JSON.stringify([{qid: '11111111', q,
  opts: ['A', 'B', 'C', 'D'], ans: 0, exp: 'Technical fixture', refs: ['ref_a']}]) + ';';
const source = file => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'nq-data-release-'));
  t.after(() => {
    const absolute = resolve(directory), temporary = resolve(tmpdir()) + sep;
    assert(absolute.startsWith(temporary) && absolute.split(sep).at(-1).startsWith('nq-data-release-'));
    rmSync(absolute, {recursive: true, force: true});
  });
  const write = (file, body) => {mkdirSync(dirname(join(directory, file)), {recursive: true}); writeFileSync(join(directory, file), body);};
  const read = file => readFileSync(join(directory, file), 'utf8');
  const run = (command, args) => execFileSync(command, args, {cwd: directory, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']});
  const commit = title => {run('git', ['add', '.']); run('git', ['commit', '--quiet', '-m', title]);};
  const release = action => run(process.execPath, ['scripts/bump-release.mjs', action, '--base', 'HEAD']);
  const manifest = () => JSON.parse(read(pathManifest).match(/^const manifest=(.*);$/m)[1]);
  const seal = () => read('sw.js').match(/const OFFLINE_FILES = \[[\s\S]*?\n\];/)[0];
  for (const file of ['scripts/bump-release.mjs', 'scripts/editorial-batch/manifest-release.mjs',
    'tools/build-question-revision-manifest.cjs', 'js/answer-presentation.js']) write(file, source(file));
  write('version.json', '{"version":"1.0","displayVersion":"2.0"}\n');
  write('index.html', '<script>const release="nefroquest@1.0";</script>');
  write('jogar/index.html', '<script src="js/game.js?v=1.0"></script><script src="js/utils.js?v=1.0"></script><script src="data/question-revision-manifest.js?release=1.0"></script>');
  const urls = ['/js/answer-presentation.js?v=1.0', '/data/question-revision-manifest.js?release=1.0',
    '/data/question-revision-history.js?release=1.0', '/js/question-revisions.js?v=1.0', '/data/topics.js?release=1.0'];
  write('offline.html', urls.map(url => '<script src="' + url + '"></script>').join(''));
  write('js/game.js', 'const questionURL="data/topics.js?release=1.0";');
  write('js/utils.js', 'const refsURL="data/refs.js?release=1.0", articleURL="data/articles.js?release=1.0";');
  write('js/question-revisions.js', 'const revisions={};');
  write('data/topics.js', topics('Old technical token'));
  write('data/refs.js', 'const refsDB={ref_a:{label:"Old fixture"}};');
  write('data/articles.js', 'const articles=[];');
  write('data/question-revision-history.js', history);
  write('data/question-source-positions.js', 'exports.position=(_, index)=>index;');
  write('.gitattributes', 'data/question-revision-history.js text eol=lf\ndata/question-revision-manifest.js text eol=lf\n');
  run(process.execPath, ['tools/build-question-revision-manifest.cjs', '1.0']);
  const paths = ['/js/game.js', '/js/utils.js', '/data/refs.js', '/data/articles.js', ...urls.map(url => url.split('?')[0])];
  write('sw.js', [
    '// NefroQuest Service Worker — v1.0', "const CACHE = 'nefroquest-v1.0';",
    "const STATIC_ASSETS = ['" + paths.join("','") + "'];",
    '// bump-release:asset-versions:início', "const ASSET_VERSIONS = { '/data/question-revision-manifest.js': '1.0' };",
    '// bump-release:asset-versions:fim', '// bump-release:offline-integrity:início',
    'const OFFLINE_FILES = [];', '// bump-release:offline-integrity:fim', '',
  ].join('\n'));
  run('git', ['init', '--quiet']);
  run('git', ['config', 'user.email', 'technical-fixture@example.invalid']);
  run('git', ['config', 'user.name', 'Technical fixture']);
  commit('Fixture baseline');
  release('--sync');
  commit('Seal fixture');
  return {write, read, release, commit, manifest, seal};
}

test('Home versions only changed CSS and JS with ?release=, independently of the game', t => {
  const {write, read, commit, release, seal} = fixture(t);
  const home = (css, js) => [
    '<link rel="stylesheet" href="/landing/styles.css?release=' + css + '">',
    '<link rel="preload" href="./landing/styles.css?release=' + css + '&amp;theme=dark" as="style">',
    "<script src='/landing/script.js?release=" + js + "'></script>",
    '<link rel="icon" href="/landing/assets/favicon-q.ico?v=0.8">',
    '<script src="https://example.invalid/landing/script.js?release=0.5"></script>',
  ].join('\n');
  write('index.html', home('1.0', '0.9'));
  write('landing/styles.css', 'body{}');
  write('landing/script.js', 'const landing = 1;');
  commit('Home baseline');
  const app = read('jogar/index.html'), offline = seal();
  release('--check');
  for (const invalid of ['', '?v=1.0']) {
    write('index.html', home('1.0', '0.9').replace('?release=1.0', invalid));
    assert.throws(() => release('--check'), /A Home requer .*landing\/styles\.css/);
  }
  write('index.html', home('1.0', '0.9'));

  write('landing/styles.css', 'body{color:red}');
  assert.throws(() => release('--check'), /versão técnica precisa avançar/);
  release('--sync');
  assert.equal(read('index.html'), home('1.0', '0.9'));
  release('1.1');
  assert.equal(read('index.html'), home('1.1', '0.9'));
  release('--check');
  write('index.html', home('1.0', '0.9'));
  assert.throws(() => release('--check'), error => error.stdout.includes('landing/styles.css'));
  assert.equal(read('index.html'), home('1.0', '0.9'), '--check must not repair the file');
  write('index.html', home('1.1', '1.1'));
  assert.throws(() => release('--check'), error => error.stdout.includes('landing/script.js'));
  write('index.html', home('1.1', '0.9'));
  commit('Home CSS');

  write('landing/script.js', 'const landing = 2;');
  release('1.2');
  assert.equal(read('index.html'), home('1.1', '1.2'));
  release('--check');
  write('index.html', home('1.1', '0.9'));
  assert.throws(() => release('--check'), error => error.stdout.includes('landing/script.js'));
  release('1.2');
  release('--check');
  assert.equal(read('jogar/index.html'), app);
  assert.equal(seal(), offline);
  assert.doesNotMatch(read('sw.js'), /\/landing\//);
});

test('Home e Portal avançam juntos quando o seletor muda', t => {
  const {write, read, commit, release} = fixture(t);
  const home = version => '<link href="/styles/lumen/experience-picker.css?release=1.0">' +
    '<script src="/js/experience-picker.js?release=' + version + '"></script>';
  write('index.html', home('1.0'));
  write('jogar/index.html', read('jogar/index.html') +
    '<link href="styles/lumen/experience-picker.css?v=1.0"><script src="js/experience-picker.js?v=1.0"></script>');
  write('styles/lumen/experience-picker.css', 'dialog { color: white; }');
  write('js/experience-picker.js', 'const study = false;');
  release('--sync');
  commit('Opções de estudo');
  write('js/experience-picker.js', 'const study = true;');
  release('1.1');
  assert.equal(read('index.html'), home('1.1'));
  assert.match(read('jogar/index.html'), /experience-picker\.js\?v=1\.1/);
  assert.match(read('jogar/index.html'), /experience-picker\.css\?v=1\.0/);
  release('--check');
  write('index.html', home('1.0'));
  assert.throws(() => release('--check'), error => error.stdout.includes('js/experience-picker.js'));
});

test('a data-only release updates every real consumer and its loader without rebusting unchanged data', t => {
  const {write, read, release, manifest} = fixture(t);
  write('data/topics.js', topics('New technical token'));
  assert.throws(() => release('1.0'), /versão técnica precisa avançar/);
  release('1.1');
  assert.equal(manifest().release, '1.1');
  assert.match(read('js/game.js'), /data\/topics\.js\?release=1\.1/);
  assert.match(read('offline.html'), /data\/topics\.js\?release=1\.1/);
  assert.match(read('jogar/index.html'), /js\/game\.js\?v=1\.1/);
  assert.match(read('jogar/index.html'), /data\/question-revision-manifest\.js\?release=1\.1/);
  assert.match(read('js/utils.js'), /data\/refs\.js\?release=1\.0/);
  assert.match(read('js/utils.js'), /data\/articles\.js\?release=1\.0/);
  assert.match(read('jogar/index.html'), /js\/utils\.js\?v=1\.0/);
  const workerBeforeSync = read('sw.js');
  assert.match(workerBeforeSync, /'\/data\/topics\.js': '1\.1'/);
  assert.match(workerBeforeSync, /'\/data\/refs\.js': '1\.0'/);
  release('--sync');
  assert.equal(read('sw.js'), workerBeforeSync, 'sync must preserve the generated data release map');
  release('--check');
  // Switching branches can leave CRLF in place even after Git adds eol=lf.
  write('data/question-revision-history.js', history.replace(/\n/g, '\r\n'));
  release('--sync');
  assert.equal(read('sw.js'), workerBeforeSync, 'the seal must use the LF bytes published by Git');
  write('data/question-revision-history.js', 'const history=["wrong but valid JavaScript"];');
  assert.throws(() => release('--check'),
    'check must reject a stale integrity digest');
  write('data/question-revision-history.js', history);
  // A matching SW map must not hide an accidentally stale data URL.
  write('js/game.js', read('js/game.js').replace('topics.js?release=1.1', 'topics.js?release=1.0'));
  write('offline.html', read('offline.html').replace('topics.js?release=1.1', 'topics.js?release=1.0'));
  release('--sync');
  assert.throws(() => release('--check'),
    'check must reject changed data whose release URL still points to the baseline');
  write('js/game.js', read('js/game.js').replace('topics.js?release=1.0', 'topics.js?release=1.1'));
  write('offline.html', read('offline.html').replace('topics.js?release=1.0', 'topics.js?release=1.1'));
  release('--sync');
  release('--check');
});

test('two interface releases keep the exact catalog bytes, both URLs and the sealed offline bundle', t => {
  const {write, read, release, commit, seal} = fixture(t);
  const original = read(pathManifest), offline = read('offline.html'), offlineSeal = seal();
  for (const version of ['1.1', '1.2']) {
    write('js/game.js', read('js/game.js') + '\n// UI ' + version);
    release(version);
    release('--check');
    assert.deepEqual(JSON.parse(read('version.json')), {version, displayVersion: '2.0'});
    assert(read('sw.js').includes("const CACHE = 'nefroquest-v" + version + "';"));
    assert(read('jogar/index.html').includes('js/game.js?v=' + version));
    assert.equal(read(pathManifest), original);
    assert.match(read('jogar/index.html'), /data\/question-revision-manifest\.js\?release=1\.0/);
    assert.match(read('sw.js'), /'\/data\/question-revision-manifest\.js': '1\.0'/);
    assert.equal(read('offline.html'), offline);
    assert.equal(seal(), offlineSeal);
    commit('Interface ' + version);
  }
  write(pathManifest, original.replace(/\n/g, '\r\n'));
  release('--check');
  // A valid JavaScript file and a fresh offline seal do not prove that the data matches the sources.
  write(pathManifest, original.replace(/"recordRevision":"sha256:[0-9a-f]{64}"/, '"recordRevision":"sha256:' + '0'.repeat(64) + '"'));
  release('--sync');
  assert.throws(() => release('--check'), error => /Manifesto de questões divergente/.test(error.stdout));
  assert.notEqual(read(pathManifest), original, 'check must never write');
  // Even when a previous tool advanced every version consistently, a pure metadata change is stale.
  write(pathManifest, original.replace('"release":"1.0"', '"release":"1.2"'));
  for (const html of ['jogar/index.html', 'offline.html'])
    write(html, read(html).replace(pathManifest + '?release=1.0', pathManifest + '?release=1.2'));
  release('--sync');
  assert.throws(() => release('--check'), /URL do manifesto divergente/);
  release('1.3');
  assert.equal(read(pathManifest), original);
  assert.equal(read('offline.html'), offline);
  assert.equal(seal(), offlineSeal);
  release('--check');
});

test('changes limited to reference cards, source positions or replacement policy publish a new catalog', t => {
  const {write, read, release, commit, manifest, seal} = fixture(t);
  const record = () => manifest().current['11111111'];
  const before = record();
  for (const [version, file, text] of [
    ['1.1', 'data/refs.js', 'const refsDB={ref_a:{label:"New fixture"}};'],
    ['1.2', 'data/question-source-positions.js', 'exports.position=(_, index)=>index+25;'],
    ['1.3', 'data/question-replacements.json', JSON.stringify({version: 1, replacements: {
      '22222222': {qid: '11111111', recordRevision: 'sha256:' + '1'.repeat(64)},
    }})],
  ]) {
    const last = record(), previousSeal = seal();
    write(file, text);
    release(version);
    release('--check');
    assert.equal(manifest().release, version);
    assert.equal(record().authorRevision, before.authorRevision);
    assert.equal(read('data/topics.js'), topics('Old technical token'));
    for (const html of ['jogar/index.html', 'offline.html']) assert(read(html).includes(pathManifest + '?release=' + version));
    assert.notEqual(seal(), previousSeal);
    if (version === '1.1') {
      assert.notEqual(record().recordRevision, last.recordRevision);
      assert.deepEqual(record().sourceRevisions, last.sourceRevisions);
      assert.match(read('js/utils.js'), /data\/refs\.js\?release=1\.1/);
    } else if (version === '1.2') {
      assert.equal(record().recordRevision, last.recordRevision);
      assert.notEqual(record().sourceRevisions.main, last.sourceRevisions.main);
    } else {
      assert.deepEqual(record(), last);
      assert.equal(manifest().replacements['22222222'].qid, '11111111');
    }
    commit('Change ' + file);
  }
});

test('a matching local release cannot override a conflicting published manifest in the Git base', t => {
  const {write, read, release, commit} = fixture(t);
  const original = read(pathManifest);
  write(pathManifest, original.replace('"release":"1.0"', '"release":"0.9"'));
  commit('Inconsistent base');
  write(pathManifest, original);
  for (const command of ['--check', '1.1']) assert.throws(() => release(command), /Manifesto da base incompatível/);
  assert.equal(JSON.parse(read('version.json')).version, '1.0');
});

test('o Julgamento Rápido usa a mesma revisão na página e no pré-cache', t => {
  const {write, read, commit, release, seal} = fixture(t);
  const path = 'data/rapid-quiz.js';
  write(path, 'const RAPID_QUIZ_QUESTIONS=[];');
  write('jogar/index.html', read('jogar/index.html') + '<script src="' + path + '?rev=1.0"></script>');
  write('sw.js', read('sw.js').replace('const STATIC_ASSETS = [', "const STATIC_ASSETS = ['/data/rapid-quiz.js',"));
  release('--sync');
  commit('Julgamento Rápido');
  const offline = seal();
  write(path, 'const RAPID_QUIZ_QUESTIONS=[{}];');
  assert.throws(() => release('--check'), /versão técnica precisa avançar/);
  release('1.1');
  release('--check');
  assert.ok(read('jogar/index.html').includes(path + '?rev=1.1'));
  assert.ok(read('sw.js').includes("'/data/rapid-quiz.js': '1.1'"));
  assert.equal(seal(), offline);
  const valid = read('jogar/index.html');
  write('jogar/index.html', valid.replace('rapid-quiz.js?rev=', 'rapid-quiz.js?release='));
  assert.throws(() => release('--check'), /Parâmetro de versão incompatível/);
  write('jogar/index.html', valid);
  commit('Atualização do Julgamento');
  release('1.2');
  release('--check');
  assert.ok(read('jogar/index.html').includes(path + '?rev=1.1'));
});

test('duas prévias com a mesma URL não compartilham a identidade de pacotes offline diferentes', t => {
  const {write, read, release, seal} = fixture(t);
  const docId = () => JSON.parse(seal().match(/^\s*(\["\/offline\.html","[a-f0-9]{64}"\]),/m)[1])[1];
  const path = 'js/question-revisions.js';
  write(path, '// primeira prévia\n');
  release('1.1');
  release('--check');
  const id = docId(), html = read('offline.html');
  assert.match(html, /question-revisions\.js\?v=1\.1/);
  write(path, '// segunda prévia\n');
  release('1.1');
  release('--check');
  const updated = read('offline.html');
  assert.match(updated, /question-revisions\.js\?v=1\.1/);
  assert.notEqual(docId(), id, 'o worker mantém o documento e os cinco scripts sob a identidade do documento');
  assert.notEqual(updated, html);
  const verified = seal();
  assert.equal((updated.match(/<!-- nq-offline-files:/g) || []).length, 1);
  assert.equal(updated.replace(/<!-- nq-offline-files:[a-f0-9]{64} -->\n/, ''),
    html.replace(/<!-- nq-offline-files:[a-f0-9]{64} -->\n/, ''));
  release('--sync');
  assert.equal(read('offline.html'), updated);
  assert.equal(seal(), verified);
  write('offline.html', html);
  assert.throws(() => release('--check'));
  assert.equal(read('offline.html'), html, 'a conferência é somente leitura');
  release('--sync');
  assert.equal(read('offline.html'), updated);
  assert.equal(seal(), verified);
  release('--check');
});

test('o mapa sela o código por conteúdo, mesmo quando a URL da prévia é idêntica', t => {
  const {read, write, release} = fixture(t);
  const digest = () => createHash('sha256').update(read('js/game.js').replace(/\r\n/g, '\n')).digest('hex');
  const before = digest();
  assert(read('sw.js').includes(before));
  write('js/game.js', read('js/game.js') + '\r\n// local preview\r\n');
  release('--sync');
  assert(!read('sw.js').includes(before));
  assert(read('sw.js').includes(digest()));
  assert(read('jogar/index.html').includes('js/game.js?v=1.0'));
});
