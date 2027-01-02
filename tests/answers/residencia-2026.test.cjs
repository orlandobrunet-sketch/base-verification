'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../../tools/build-question-revision-manifest.cjs');
const manifest = require('../../docs/editorial/review-batches/RESIDENCIA-ESTUDOS-2026-12.json');
const historyByRecord = new Map(require('../../data/question-revision-history.js').map(r => [r.recordRevision, r.author]));
const batch = {
  ...manifest.residencia,
  questions: Object.fromEntries(Object.entries(manifest.questions).filter(([, q]) => Object.hasOwn(q, 'lote'))),
};
assert.equal(Object.keys(batch.questions).length, 283);
const positions = require('../../data/question-source-positions.js');
const catalog = require('../../js/library-catalog.js');
const bank = load('data/topics.js', 'topics');
const refs = load('data/refs.js', 'refsDB');
const articles = load('data/articles.js', 'nefroArticles');

// These letters refer to the authored order, before shuffling by the game.
// USP A20 corrected 15 Dec 2025, p. 17. R01–R18 source PDFs and answer keys are linked by ID.
const groups = [
  { id: 'A20', numbers: Array.from({length: 20}, (_, i) => i + 1), key: 'ADDBC' + 'CAACD' + 'ADCBA' + 'CCBBC' },
  { id: 'R01', numbers: [6, 6, 78, 8, 42, 62, 32, 5, 44, 19, 68, 111, 38, 4, 80], key: 'ABDBC' + 'CABDC' + 'BABDB' },
  { id: 'R02', numbers: [66, 39, 3, 50, 58, 7, 41, 99, 31, 10, 69, 28, 51, 28, 46], key: 'CACDBCACBCACBCA' },
  { id: 'R03', numbers: [14, 26, 18, 33, 15, 10, 44, 48, 45, 34, 19, 4, 20, 61, 57], key: 'BAABBDEBBBBCDBC', adapted: 'BADBCDABDBCADBC' },
  { id: "R04", numbers: [1,11,23,25,27,5,33,38,40,45,64,71,2,7,9], key: "AAAABCEBEDDBDAB", adapted: "CBDABDDBACDBDAA" },
  { id: "R05", numbers: [10,12,15,17,24,25,32,55,66,67,70,1,4,6,7], key: "EEBADCBBDBBECDB", adapted: "CBBADCCBDBCDCDB" },
  { id: "R06", numbers: [11,20,21,23,24,25,31,32,34,57,2,9,15,24,41], key: "DDDACAEEBEDEEDB", adapted: "ADAACABDBCDBADB" },
  { id: "R07", numbers: [43,56,60,74,76,66,4,19,52,72,1,2,17,19,20], key: "DEAAEEEAEABDBCC", adapted: "DCACDBCADABDCAD" },
  { id: "R08", numbers: [21,31,13,46,47,6,6,10,11,14,30,25,26,28,29], key: "DCBAEBDCDDBAABD", adapted: "BACBADCABDCBDAC" },
  { id: "R09", numbers: [35,36,37,38,46,1,50,38,39,17,20,34,8,10,11], key: "ABADBEBACEADADE", adapted: "DBACBADBCADCDAC" },
  { id: "R10", numbers: [12,43,44,48,49,32,49,50,16,17,24,48,7,11,18], key: "DEDCADADCAECABE", adapted: "BCABDACDBADBACD" },
  { id: "R11", numbers: [41,42,33,44,31,1,5,7,9,10,11,12,13,14,18], key: "BACDCDADCBCCBCC", adapted: "CBADBDADCBACBDA" },
  { id: "R12", numbers: [20,26,28,33,37,1,11,19,21,22,25,27,28,29,30], key: "CBCBDDDDDBCBCDA", adapted: "CBCBDDABCBDCADB" },
  { id: "R13", numbers: [31,32,36,37,40,16,17,23,25,33,50,80,22,42,62], key: "BAAADDCACCBADDD", adapted: "ACACBDCBACBADDB" },
  { id: "R14", numbers: [66,67,2,6,7,15,48,36,52,23,69,41,79,80,96], key: "DABCDDBCBADECCB", adapted: "CABCADACBCDBCBD" },
  { id: "R15", numbers: [2,6,7,15,26,27,28,38,45,46,51,65,67,70,71], key: "EECECCECCECEECE", adapted: "BACDDBACABDCABC" },
  { id: "R16", numbers: [74,76,79,84,91,92,93,94,95,98,1,4,5,6,9], key: "EECCCEECCEECCCE", adapted: "DADBBCACDBDCBCA" },
  { id: "R17", numbers: [10,11,12,16,20,21,23,29,37,45,52,49,31,67,69], key: "CEECCCCECCECBEC", adapted: "DAACBDCABDDABAC" },
  { id: "R18", numbers: [82,84,86,98,108,113,41,61], key: "CEECCCCA", adapted: "DBABCCDA" },
];

for (const group of groups) {
  test(group.id + ' retains the reviewed answers, exam numbers and stable source positions', () => {
    const rows = Object.entries(batch.questions).filter(([, row]) => row.lote === group.id)
      .sort(([a], [b]) => positions.position(a) - positions.position(b));
    assert.equal(rows.length, group.key.length);
    const start = positions.position(rows[0][0]);
    assert.ok(Number.isInteger(start));
    for (const [i, [id, review]] of rows.entries()) {
      const q = bank.find(entry => entry.qid === id);
      assert.ok(q, id);
      assert.equal(positions.position(id), start + i);
      assert.equal(review.numero, group.numbers[i]);
      assert.equal(review.gabarito_banca, group.key[i]);
      assert.equal(q.ans, 'ABCD'.indexOf((group.adapted || group.key)[i]));
      assert.equal(q.opts.length, 4);
      assert.equal(new Set(q.opts).size, 4);
      assert.ok(q.q.includes(' · ' + String(review.numero).padStart(2, '0') + ' (adaptada)'));
      assert.ok(q.exp.trim() && q.refs.length);
      // Match the original references to the exact signed-off edition, even after a guideline update.
      const reviewed = historyByRecord.get(review.revisao_registro) || q;
      assert.equal(reviewed.qid, id);
      assert.deepEqual(Array.from(reviewed.refs), review.refs);
      assert.equal(reviewed.ans, q.ans);
      assert.equal(reviewed.opts[reviewed.ans], q.opts[q.ans]);
      if (group.id === 'A20') {
        assert.equal(q.cat, 'transplante');
        assert.ok(q.q.includes('A20 · '));
      } else {
        assert.equal(review.codigo, group.id + '-' + String(i + 1).padStart(2, '0'));
        if (group.id === 'R03') {
          assert.equal(review.justificativas.length, 4);
          assert.ok(review.justificativas.every(s => s.trim()));
          assert.equal(review.veredito, 'aprovada');
          assert.ok(review.score >= 18 && review.score <= 20);
        }
        if (group.id !== 'R01') {
          assert.equal(review.veredito, 'aprovada');
          assert.ok(review.score >= 18 && review.score <= 20);
          assert.equal(review.publicacao, 'LIBERADA');
          assert.equal(review.pendencia, 'NENHUMA');
          assert.equal(review.evidencia, 'VERIFICADA');
          assert.ok(review.proximos.length > 0);
          assert.equal(review.dimensoes.length, 10);
          assert.equal(review.score, review.dimensoes.reduce((sum, value) => sum + value, 0));
          assert.equal(review.gabarito_adaptacao, 'ABCD'[q.ans]);
        }
        assert.equal(new URL(review.prova).hash, '#page=' + review.pagina_pdf);
        assert.equal(new URL(review.gabarito).protocol, 'https:');
      }
    }
  });
}

test('each cited publication has a summary and a unique article in the same library work', () => {
  const keys = new Set(Object.values(batch.questions).flatMap(row => row.refs));
  assert.deepEqual(new Set(Object.keys(batch.artigos)), keys);
  assert.equal(new Set(Object.values(batch.artigos)).size, keys.size);
  for (const id of keys) {
    const card = refs[id];
    const key = batch.artigos[id];
    assert.match(key, /^__art_\d+$/);
    const article = articles[Number(key.slice(6))];
    for (const entry of [card, article]) {
      assert.ok(entry.resumo.trim() && entry.conclusao.trim() && entry.impacto.trim(), id);
    }
    assert.equal(new URL(card.url).protocol, 'https:');
    assert.equal(article.ano, card.ano, id);
    const source = catalog.workKey({ key: id, title: card.label, source: card.journal, year: card.ano, url: card.url });
    const item = { key, kind: 'scroll', title: article.titulo, source: article.jornal, year: article.ano, url: article.url || '' };
    const [scroll] = catalog.collapseLibraryItems([item], {articles});
    assert.equal(new URL(scroll.publicationUrl || scroll.url).protocol, 'https:', id);
    assert.match(source, /^work:/);
    assert.equal(source, catalog.workKey(scroll), id);
  }
});

test('published questions in R04–R18 have distinct source positions, evidence and difficulty labels', () => {
  const sources = new Set();
  for (const [id, row] of Object.entries(batch.questions)) {
    if (!row.prova) continue;
    const source = decodeURIComponent(row.prova.split('#')[0]) + '#' + row.numero;
    assert.ok(!sources.has(source), source);
    sources.add(source);
    if (!/^R/.test(row.lote) || Number(row.lote.slice(1)) < 4) continue;
    const q = bank.find(x => x.qid === id);
    assert.equal(row.dificuldade, q.diff);
    assert.ok(['easy','medium','hard'].includes(q.diff));
    assert.ok(row.verificacao && row.recurso && row.objetivo_original && row.adaptacao);
    assert.match(row.gabarito_banca, /^(?:[A-E]|C|E)$/);
    assert.ok(!q.exp.includes('undefined'));
  }
});
