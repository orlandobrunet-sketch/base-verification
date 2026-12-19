'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const positions = require('../data/question-source-positions.js');
const ROOT = path.resolve(__dirname, '..');
const canonical = value => Array.isArray(value) ? '[' + value.map(canonical).join(',') + ']'
  : value && typeof value === 'object' ? '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}'
    : JSON.stringify(value);
const digest = value => 'sha256:' + crypto.createHash('sha256').update(canonical(value), 'utf8').digest('hex');
function load(relative, name) {
  const context = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(ROOT, relative), 'utf8') + '\n;globalThis.result=' + name + ';', context,
    { filename: relative, timeout: 1000 });
  return JSON.parse(JSON.stringify(context.result));
}
function sources(topic, index) {
  index = positions.position(topic.qid, index);
  const main = {
    id: topic.qid || String(index + 1),
    d: topic.diff === 'hard' ? Math.min(12, 8 + Math.floor(index / 30)) : Math.min(12, 4 + Math.floor(index / 25)),
    _d: topic.diff || topic.d || 'medium', q: topic.q,
    o: (topic.opts || topic.o || []).slice(),
    a: topic.ans !== undefined ? topic.ans : topic.a !== undefined ? topic.a : 0,
    e: topic.exp || topic.e || '', r: topic.refs || topic.r || [], c: topic.cat || topic.c || 'geral',
  };
  return { main, exam: main,
    study: { id: topic.qid || topic.id || topic.q.substring(0, 40), q: topic.q, o: [...topic.opts], a: topic.ans,
      e: topic.exp || '', refs: [...(topic.refs || [])] },
    offline: { id: topic.qid, q: topic.q, o: [...topic.opts], a: topic.ans, e: topic.exp || topic.e || '' } };
}
function build(topics, references, release, replacements = {}) {
  assert(Array.isArray(topics) && topics.length > 0, 'A nonempty authored bank is required.');
  const current = {};
  topics.forEach((author, index) => {
    assert.equal(typeof author.qid, 'string');
    assert(author.qid && !Object.hasOwn(current, author.qid));
    const referenceRevisions = {};
    for (const id of author.refs || author.r || []) referenceRevisions[id] = references[id] ? digest(references[id]) : null;
    const authorRevision = digest(author);
    current[author.qid] = { authorRevision, recordRevision: digest({ authorRevision, referenceRevisions }),
      sourceRevisions: Object.fromEntries(Object.entries(sources(author, index)).map(([profile, source]) => [profile, digest(source)])),
      referenceRevisions };
  });
  assert(replacements && typeof replacements === 'object' && !Array.isArray(replacements));
  return { version: 1, release, current, ...(Object.keys(replacements).length ? {replacements: JSON.parse(JSON.stringify(replacements))} : {}) };
}
function generate(release) {
  assert(/^\d+\.\d+$/.test(release), 'Pass the catalog release explicitly.');
  const topics = load('data/topics.js', 'topics');
  const references = load('data/refs.js', 'refsDB');
  const policyPath = path.join(ROOT, 'data/question-replacements.json');
  const policy = fs.existsSync(policyPath) ? JSON.parse(fs.readFileSync(policyPath, 'utf8')) : {version: 1, replacements: {}};
  assert.equal(policy.version, 1, 'Supported replacement policy required.');
  const manifest = build(topics, references, release, policy.replacements);
  const answers = require('../js/answer-presentation.js');
  for (const [index, author] of topics.entries()) for (const [profile, source] of Object.entries(sources(author, index))) {
    const presentation = answers.present(source, { preserveOrder: true });
    assert(presentation, author.qid + ':' + profile);
    assert.equal(presentation._answerPresentation.sourceRevision, manifest.current[author.qid].sourceRevisions[profile]);
  }
  return manifest;
}

const prefix = '/* Generated from the authored bank and reference registry; never from browser saves. */\n'
  + '(function(root){\n\'use strict\';\nconst manifest=';
const suffix = ';\nif(typeof module===\'object\'&&module.exports)module.exports=manifest;\n'
  + 'root.NQQuestionRevisionManifest=manifest;\n})(typeof globalThis!==\'undefined\'?globalThis:this);\n';
const serialize = manifest => prefix + JSON.stringify(manifest) + suffix;

// Never run the JavaScript wrapper from a Git snapshot.
function parseGenerated(body) {
  assert(body.startsWith(prefix) && body.endsWith(suffix), 'Invalid manifest wrapper.');
  const manifest = JSON.parse(body.slice(prefix.length, -suffix.length));
  assert(manifest?.version === 1 && serialize(manifest) === body, 'Invalid generated manifest.');
  return manifest;
}

if (require.main === module) {
  const manifest = generate(process.argv[2]);
  const release = manifest.release, questions = Object.keys(manifest.current).length;
  const file = path.join(ROOT, 'data/question-revision-manifest.js');
  const body = serialize(manifest);
  fs.writeFileSync(file, body);
  console.log(JSON.stringify({ file: 'data/question-revision-manifest.js', release, questions,
    profiles: questions * 4, bytes: Buffer.byteLength(body), sha256: crypto.createHash('sha256').update(body).digest('hex'),
    allProfileDigestsMatchRealAnswerHelper: true }));
}
module.exports = { canonical, digest, sources, build, load, generate, serialize, parseGenerated };
