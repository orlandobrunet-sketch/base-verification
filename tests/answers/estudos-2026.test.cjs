'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const catalog = require('../../js/library-catalog.js');
const manifest = require('../../docs/editorial/review-batches/RESIDENCIA-ESTUDOS-2026-12.json');
const batch = {
  ...manifest.estudos,
  questions: Object.fromEntries(Object.entries(manifest.questions).filter(([, q]) => !Object.hasOwn(q, 'lote'))),
  inventario: manifest.inventario,
};
assert.equal(Object.keys(batch.questions).length, 33);
const { load } = require('../../tools/build-question-revision-manifest.cjs');
const cards = load('data/refs.js', 'refsDB');
const articles = load('data/articles.js', 'nefroArticles');
const questions = load('data/topics.js', 'topics');
const studies = Object.entries(batch.questions).filter(([, review]) => review.action === 'add');

test('30 new critical appraisal questions link to 30 studies from 2025–2026 with matching rewards', () => {
  assert.equal(studies.length, 30);
  assert.equal(new Set(studies.map(([, review]) => review.fonte)).size, 30);
  assert.equal(new Set(Object.values(batch.artigos)).size, 30);
  const positions = new Set();
  for (const [qid, review] of studies) {
    const question = questions.find(q => q.qid === qid);
    assert.match(question.q, /Autoral/);
    assert.ok(['easy', 'medium', 'hard'].includes(question.diff));
    assert.equal(question.diff, review.dificuldade);
    assert.equal(new Set(question.opts).size, 4);
    assert.equal(question.opts[question.ans], review.decisao);
    positions.add(question.ans);
    assert.equal(question.exp, review.justificativa);
    assert.ok(review.score >= 18 && review.eliminatorios.length === 0);
    assert.equal(question.refs.length, 1);
    const [id] = question.refs;
    const key = batch.artigos[id], source = cards[id], a = articles[Number(key.slice(6))];
    assert.ok(a.ano === 2025 || a.ano === 2026);
    assert.equal(a.url, review.fonte);
    assert.match(a.url, /^https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/[0-9]+\/$/);
    assert.equal(a.titulo, review.publicacao_original);
    assert.match(a.resumo, /n=[0-9]/i);
    for (const field of ['ano','resumo','conclusao','impacto']) assert.equal(source[field], a[field]);
    const work = catalog.workKey({key, title:a.titulo, year:a.ano, source:a.jornal, url:a.url});
    assert.match(work, /^work:/);
    assert.equal(work, catalog.workKey({key:id, title:source.label, year:source.ano, source:source.journal, url:source.url}));
    assert.equal(catalog.articleUnlocked(key.slice(6), articles, []), false);
  }
  assert.equal(positions.size, 4);
});

test('active bibliographic records have useful text, HTTPS links, and complete question coverage', () => {
  for (const a of [...articles, ...Object.values(cards)]) {
    assert.ok(a.resumo.trim() && a.conclusao.trim() && a.impacto.trim());
    assert.equal(new URL(a.url).protocol, 'https:');
  }
  for (const q of questions) {
    assert.ok(q.exp.trim() && q.refs.length && q.refs.every(id => cards[id]), q.qid);
  }
  const portal = fs.readFileSync('index.html','utf8');
  assert.equal(catalog.researchArticleCount(articles, cards), batch.inventario.articles);
  assert.ok(portal.includes(batch.inventario.articles + ' artigos resumidos'));
  const guides = [...portal.matchAll(/data-guideline-ref="([^"]+)"/g)].map(match => match[1]);
  assert.equal(guides.length, 103);
  assert.equal(new Set(guides).size, guides.length);
  // O índice público também aponta para diretrizes sem ficha comentada no Grimório.
  const external = require('../../docs/editorial/diretrizes-publicas.json');
  const internal = guides.filter(id => !id.startsWith('public:'));
  assert.equal(internal.length, 87);
  assert.ok(internal.every(id => Object.hasOwn(cards, id) && !catalog.isRetiredReference(id)));
  assert.deepEqual(guides.filter(id => id.startsWith('public:')).sort(), Object.keys(external).sort());
  const urls = [...portal.matchAll(/<a data-guideline-source [^>]*href="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(urls).size, guides.length);
  for (const [key, record] of Object.entries(external)) {
    assert.ok(!Object.hasOwn(cards, key));
    assert.equal(new URL(record.url).protocol, 'https:');
    assert.ok(urls.includes(record.url), key);
  }
  assert.ok(portal.includes(guides.length + ' diretrizes e manuais'));
  assert.ok(portal.includes('1.000+ questões'));
  assert.ok(portal.includes('data-count="' + questions.length + '" data-suffix="+">1.000+</span>'));
  assert.ok(!portal.includes(questions.length + ' questões'));
});

test('retraction and supplementary sources appear only with the corresponding unlocked publication', () => {
  const rapid = load('data/rapid-quiz.js','RAPID_QUIZ_QUESTIONS').find(q => q.qid === 'c10be691');
  assert.match(rapid.exp,/10\.1056\/NEJMe2608684/);
  assert.equal(rapid.ans, true);
  for (const index of [35,36,63,64,352,461]) {
    const item = {key:'__art_' + index, url:articles[index].url};
    assert.equal(catalog.relatedSources(item).length, 0);
    assert.ok(catalog.relatedSources({...item, unlocked:true}).length);
    assert.equal(catalog.relatedSources({...item, url:articles[28].url, unlocked:true}).length, 0);
  }
});
