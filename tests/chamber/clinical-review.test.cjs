'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const window = {};
vm.runInNewContext(read('js/chamber-clinical-review.js'), { window }, { timeout: 1000 });
const review = window.NQChamberClinicalReview;
const catalogScope = { window: {} };
const source = read('js/minigame-acidbase.js');
const exposed = source.replace('window.showAcidBaseMinigame = showAcidBaseMinigame;', 'window.reviewCaseIds=CASES.map(c=>c.id); window.showAcidBaseMinigame = showAcidBaseMinigame;');
assert.notEqual(exposed, source);
vm.runInNewContext(exposed, catalogScope, { timeout: 1000 });
const refScope = {};
vm.runInNewContext(read('data/refs.js') + '\nthis.reviewRefs=refsDB;', refScope, { timeout: 1000 });

test('clinical review covers each real Chamber case with two independent, stable cards', () => {
  assert.equal(review.schema, 1);
  assert.deepEqual(Object.keys(review.cases).sort(), Array.from(catalogScope.window.reviewCaseIds).sort());
  assert.equal(Object.keys(review.cases).length, 20);
  const ids = new Set();
  const motifs = new Set(['lung', 'kidney', 'gut', 'dialysis', 'metabolism', 'balance']);
  for (const [caseId, entry] of Object.entries(review.cases)) {
    assert.equal(entry.cards.length, 2, caseId);
    assert.ok(motifs.has(entry.motif), caseId);
    for (const card of entry.cards) {
      assert.ok(card.id.startsWith(caseId + '-'));
      assert.ok(!ids.has(card.id), card.id); ids.add(card.id);
      for (const field of ['front', 'context', 'back']) assert.ok(typeof card[field] === 'string' && card[field].trim(), card.id + '.' + field);
      assert.doesNotMatch(card.front + card.context, /[<>]/);
      assert.doesNotMatch(card.back, /<(?!\/?(?:p|strong|em|sub|sup|br)\b)/i);
      assert.ok(Object.isFrozen(card)); assert.ok(Object.isFrozen(card.links));
    }
  }
  assert.equal(ids.size, 40);
});

test('every informational link declares its relationship and every card resolves existing source IDs', () => {
  const relations = new Set(['cause', 'compensation', 'association']);
  for (const entry of Object.values(review.cases)) for (const card of entry.cards) {
    assert.ok(card.links.length >= 1 && card.links.length <= 2, card.id);
    for (const link of card.links) {
      assert.ok(relations.has(link.relation), card.id);
      for (const field of ['from', 'to', 'caption']) assert.ok(typeof link[field] === 'string' && link[field].trim(), card.id + '.' + field);
      assert.ok(Object.isFrozen(link));
    }
    assert.ok(card.references.length >= 1 && card.references.length <= 4, card.id);
    for (const reference of card.references) {
      assert.ok(refScope.reviewRefs[reference.id], card.id + ': unknown source ' + reference.id);
      assert.ok(reference.label.trim()); assert.equal(new URL(reference.url).protocol, 'https:');
    }
  }
  assert.deepEqual(Object.keys(window), ['NQChamberClinicalReview']);
});
