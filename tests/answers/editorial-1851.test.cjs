'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load, digest } = require('../../tools/build-question-revision-manifest.cjs');
const batch = require('../../docs/editorial/review-batches/RESIDENCIA-ESTUDOS-2026-12.json');
const history = require('../../data/question-revision-history.js');
const questions = load('data/topics.js', 'topics');
const refs = load('data/refs.js', 'refsDB');

// Later releases may replace a reviewed item or one of its sources. In that
// case, check the archived version rather than constraining future edits.
function reviewedItems() {
  const byId = new Map(questions.map(q => [q.qid, q]));
  const byRecord = new Map(history.map(h => [h.recordRevision, h]));
  return Object.entries(batch.questions).map(([id, approval]) => {
    assert.match(approval.revisao_registro, /^sha256:[a-f0-9]{64}$/, id);
    const archived = byRecord.get(approval.revisao_registro);
    const item = archived ? archived.author : byId.get(id);
    const sources = archived ? archived.references : refs;
    assert.equal(item?.qid, id);
    const referenceRevisions = Object.fromEntries(item.refs.map(key => {
      assert.ok(sources[key], id + ' / ' + key);
      return [key, digest(sources[key])];
    }));
    assert.equal(digest({ authorRevision: digest(item), referenceRevisions }), approval.revisao_registro, id);
    return item;
  });
}

test('18.51 binds each editorial decision to the reviewed question and its exact sources', () => {
  const items = reviewedItems();
  assert.equal(items.length, 316);
  const final = batch.conferencia_final;
  assert.equal(new Set(final.itens_reavaliados).size, 30);
  assert.equal(new Set(final.itens_ajustados).size, 17);
  for (const id of final.itens_reavaliados) {
    const review = batch.questions[id];
    assert.equal(review.publicacao, 'LIBERADA', id);
    assert.ok(review.conferencia_final.fundamento.trim() && review.conferencia_final.recurso.trim(), id);
  }
  assert.ok(final.itens_ajustados.every(id => final.itens_reavaliados.includes(id)));
});

test('18.51 removes length outliers among the 316 reviewed answers', () => {
  for (const { qid, ans, opts } of reviewedItems()) {
    const lengths = opts.map(s => [...s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()].length);
    const correct = lengths[ans];
    const others = lengths.filter((_, i) => i !== ans);
    const min = Math.min(...others), max = Math.max(...others);
    assert.ok(!(correct - max >= 12 && correct >= 1.2 * max), qid + ' long answer');
    assert.ok(!(min - correct >= 12 && min >= 1.2 * correct), qid + ' short answer');
  }
});
