'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {load, digest} = require('../../tools/build-question-revision-manifest.cjs');
const batch = require('../../docs/editorial/review-batches/DIRETRIZES-2027-01-02-1882.json');
const rapid = require('../../docs/editorial/reviews/DIRETRIZES-2027-01-02-1882.json');
const history = require('../../data/question-revision-history.js');
const refs = load('data/refs.js', 'refsDB');
const q = load('data/topics.js','topics');
const t = load('data/rapid-quiz.js','RAPID_QUIZ_QUESTIONS');
const html = fs.readFileSync('index.html','utf8');
const links = new Map(Array.from(html.matchAll(/data-guideline-ref="([^"]+)">\s*<a data-guideline-source [^>]*href="([^"]+)"/g), m => [m[1], m[2].replaceAll('&amp;', '&')]));

test('18.82 conserva as duas decisões, a fonte de fisiologia e as referências assinadas', () => {
  assert.deepEqual(Object.keys(batch.questions).sort(), ['236ed8f1','4b27ea54']);
  for (const [id, approval] of Object.entries(batch.questions)) {
    const original = history.find(x => x.recordRevision === approval.antes);
    const past = history.find(x => x.recordRevision === approval.revisao_registro);
    const item = past?.author || q.find(x => x.qid === id);
    assert.equal(original.qid, id);
    assert.deepEqual({...item, refs: original.author.refs}, original.author);
    assert.deepEqual(item.refs, ['ukka_bp_dialysis_2025','kdigo_bp_volume_dialysis_2020']);
    const cards = past?.references || refs;
    const referenceRevisions = Object.fromEntries(item.refs.map(k=>[k,digest(cards[k])]));
    assert.equal(digest({authorRevision:digest(item), referenceRevisions}), approval.revisao_registro);
    assert.equal(links.get(item.refs[0]), cards[item.refs[0]].url);
  }
});

test('o Julgamento tem 350 identidades e as seis revisões apontam para fontes do índice ou do acervo', () => {
  const current = new Map(t.map(x=>[x.qid,x]));
  assert.equal(t.length, 350);
  assert.equal(current.size, 350);
  assert.equal(Object.keys(rapid).length, 6);
  const index = new Set(links.values());
  for (const [key, revision] of Object.entries(rapid)) {
    const item = current.get(revision.after);
    assert.equal(revision.before.qid, key);
    assert.equal(digest(item), revision.digest);
    assert.ok(item.sources.length > 0);
    if (key !== revision.after) {
      assert.ok(!current.has(key));
      assert.ok(!q.some(x=>x.qid===item.qid) && !history.some(x=>x.qid===item.qid));
    } else {
      assert.equal(item.ans, revision.before.ans);
      assert.equal(item.q, revision.before.q);
    }
    for (const source of item.sources) {
      const chapter = refs.eau_urological_infections_2026.url;
      assert.ok(index.has(source.url) || source.url === refs.acmt_salicylate_2015.url ||
        (source.url === chapter && chapter === links.get('eau_urological_infections_2026') + '/chapter/the-guideline'), source.url);
      assert.ok(source.label.trim());
    }
  }
  assert.ok(current.get('5a2cc330').sources.some(s=>s.url===refs.extrip_salicylates_2015.url));
});
