'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {load, digest} = require('../../tools/build-question-revision-manifest.cjs');
const history = require('../../data/question-revision-history.js');
const batch = require('../../docs/editorial/review-batches/DIRETRIZES-2027-01-02-1880.json');
const cards = load('data/refs.js', 'refsDB');
const bank = new Map(load('data/topics.js', 'topics').map(q => [q.qid, q]));
const archive = new Map(history.map(row => [row.recordRevision, row]));
const catalog = require('../../js/library-catalog.js');

test('18.80 preserves answer keys and binds each decision to the reviewed sources', () => {
  assert.equal(Object.keys(batch.questions).length, 53);
  for (const [id, decision] of Object.entries(batch.questions)) {
    const before = archive.get(decision.antes);
    assert.equal(before?.qid, id);
    const signed = archive.get(decision.revisao_registro);
    const author = signed?.author ?? bank.get(id);
    assert.equal(author.qid, id);
    assert.equal(author.ans, before.author.ans);
    assert.equal(author.cat, before.author.cat);
    assert.equal(author.diff, before.author.diff);
    assert.equal(new Set(author.refs).size, author.refs.length);
    if (decision.action === 'refs_only') assert.equal(digest({...author, refs: before.author.refs}), before.authorRevision);
    const source = signed?.references ?? cards;
    const referenceRevisions = Object.fromEntries(author.refs.map(k => [k, digest(source[k])]));
    assert.equal(digest({authorRevision: digest(author), referenceRevisions}), decision.revisao_registro, id);
    assert.equal(decision.publicacao, 'LIBERADA');
  }
});

test('question links use the cited edition, never retired or non-HTTPS destinations', () => {
  for (const key of Object.keys(batch.references)) {
    assert.equal(catalog.questionSource(key, cards[key]).href, new URL(cards[key].url).href);
  }
  const old = {label: 'Edição & capítulo', url: 'https://example.org/old?a=1&b=2'};
  assert.equal(catalog.questionSource('nice_ng148_2024', old).href, old.url);
  assert.equal(catalog.questionSource('cmv_kdigo_tx', old), null);
  for (const url of [undefined, 'http://example.org', 'https://', 'https://user@example.org', 'javascript:void(0)']) {
    const source = catalog.questionSource('test', {...old, url});
    assert.equal(source.href, 'https://scholar.google.com/scholar?q=' + encodeURIComponent(old.label));
  }
});

test('new guideline cards correspond to home sources and have active questions', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const links = new Map(Array.from(html.matchAll(/data-guideline-ref="([^"]+)">\s*<a data-guideline-source [^>]*href="([^"]+)"/g), m => [m[1], m[2]]));
  const used = new Set(Array.from(bank.values()).flatMap(q => q.refs));
  const additions = Object.keys(batch.references);
  assert.equal(additions.length, 7);
  for (const key of additions) {
    assert.ok(used.has(key), key);
    assert.ok(!catalog.isRetiredReference(key), key);
    if (key !== 'sapphire_aki_2013') assert.equal(links.get(key), cards[key].url);
  }
  for (const key of Object.keys(batch.historical_reference_retention.references)) {
    assert.equal(used.has(key), false, key);
    assert.ok(history.some(row => row.author.refs.includes(key)), key);
  }
  for (const [id, expected] of Object.entries({
    'ed4ee573':'sapphire_aki_2013', '32f342fc':'nice_ng148_2024', '4ecfd6aa':'erknet_cistinuria_2021',
    '14af2b14':'eau_urolithiasis_2026', 'f3d5015d':'ukka_hyperkalemia_2026', '74dc7784':'kdigo_anemia_2026',
    'cf15d456':'aua_microhematuria_2025', '9ed46175':'ada_older_adults_2027', '4f6ab588':'hyperglycemic_crises_consensus_2024'
  })) assert.ok(bank.get(id).refs.includes(expected), id);
});
