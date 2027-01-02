'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const catalog = require('../../js/library-catalog.js');
const { load, digest } = require('../../tools/build-question-revision-manifest.cjs');
const articles = load('data/articles.js', 'nefroArticles');
const refs = load('data/refs.js', 'refsDB');
const copy = value => JSON.parse(JSON.stringify(value));
const payload = card => Object.fromEntries(Object.entries(card).filter(([field]) => field !== 'titulo'));
const contents = () => [
  ...Object.entries(refs).filter(([key]) => !catalog.isRetiredReference(key)).map(([key, card]) => ({ key, kind: 'source', title: card.label, source: card.journal, year: card.ano,
    url: card.url || '',
    summary: card.resumo, conclusion: card.conclusao, impact: card.impacto, curiosity: card.curiosidade,
    unlocked: false, discovered: false, favorite: false })),
  ...articles.map((card, index) => ({ key: '__art_' + index, kind: 'scroll', title: card.titulo, source: card.jornal, year: card.ano,
    url: card.url || '',
    summary: card.resumo, conclusion: card.conclusao, impact: card.impacto, curiosity: card.curiosidade,
    unlocked: false, discovered: false, favorite: false }))
];

test('verified titles add presentation metadata without replacing catalogue identities', () => {
  const raw = contents();
  const contentsByKey = new Map(raw.map(item => [item.key, item]));
  const collapsed = catalog.collapseLibraryItems(raw, { articles });
  const titles = [
    [['__art_27'], 'content:__art_27', 'Ensaio SPRINT — Controle intensivo versus padrão da pressão arterial', 'A Randomized Trial of Intensive versus Standard Blood-Pressure Control', 'https://www.nejm.org/doi/full/10.1056/NEJMoa1511939'],
    [['__art_10'], 'content:__art_10', 'KDIGO 2012 — Avaliação e manejo da doença renal crônica', 'KDIGO 2012 Clinical Practice Guideline for the Evaluation and Management of Chronic Kidney Disease', 'https://kdigo.org/wp-content/uploads/2017/02/KDIGO_2012_CKD_GL.pdf'],
    [['hypernatremia_yun_2023'], 'content:hypernatremia_yun_2023', 'Hipernatremia em adultos — Avaliação e manejo', 'Evaluation and management of hypernatremia in adults: clinical perspectives', 'https://www.kjim.org/journal/view.php?number=170760'],
    [['dapa', '__art_14'], 'work:dapa_ckd', 'DAPA-CKD — Dapagliflozina em pacientes com doença renal crônica', 'Dapagliflozin in Patients with Chronic Kidney Disease', 'https://www.nejm.org/doi/full/10.1056/NEJMoa2024816'],
    [['empa_kidney', '__art_16'], 'work:empa_kidney', 'EMPA-KIDNEY — Empagliflozina em pacientes com doença renal crônica', 'Empagliflozin in Patients with Chronic Kidney Disease', 'https://www.nejm.org/doi/full/10.1056/NEJMoa2204233'],
    [['credence', '__art_21'], 'work:credence', 'CREDENCE — Canagliflozina e desfechos renais em pacientes com diabetes tipo 2 e nefropatia', 'Canagliflozin and Renal Outcomes in Type 2 Diabetes and Nephropathy', 'https://www.nejm.org/doi/full/10.1056/NEJMoa1811744'],
    [['flow_study', '__art_30'], 'work:flow', 'FLOW — Semaglutida na doença renal crônica em pessoas com diabetes tipo 2', 'Effects of Semaglutide on Chronic Kidney Disease in Patients with Type 2 Diabetes', 'https://www.nejm.org/doi/full/10.1056/NEJMoa2403347'],
    [['canvas_program', '__art_12'], 'work:canvas_program', 'CANVAS — Canagliflozina e eventos cardiovasculares e renais no diabetes tipo 2', 'Canagliflozin and Cardiovascular and Renal Events in Type 2 Diabetes', 'https://www.nejm.org/doi/full/10.1056/NEJMoa1611925'],
    [['bproad', '__art_31'], 'work:bproad', 'BPROAD — Controle intensivo da pressão arterial no diabetes tipo 2', 'Intensive Blood-Pressure Control in Patients with Type 2 Diabetes', 'https://www.nejm.org/doi/full/10.1056/NEJMoa2412006'],
    [['rave_study', '__art_25'], 'work:rave', 'RAVE — Rituximabe versus ciclofosfamida na vasculite associada a ANCA', 'Rituximab versus Cyclophosphamide for ANCA-Associated Vasculitis', 'https://www.nejm.org/doi/full/10.1056/NEJMoa0909905'],
    [['rituxvas_study', '__art_39'], 'work:rituxvas', 'RITUXVAS — Rituximabe versus ciclofosfamida na vasculite renal associada a ANCA', 'Rituximab versus Cyclophosphamide in ANCA-Associated Renal Vasculitis', 'https://www.nejm.org/doi/full/10.1056/NEJMoa0909169'],
    [['convince_study', '__art_29'], 'work:convince_2023', 'CONVINCE — Mortalidade com hemodiafiltração ou hemodiálise na falência renal', 'Effect of Hemodiafiltration or Hemodialysis on Mortality in Kidney Failure', 'https://www.nejm.org/doi/full/10.1056/NEJMoa2304820'],
    [['fhn_daily_2010', '__art_173'], 'work:fhn_daily_2010', 'FHN Daily — Hemodiálise em centro seis versus três vezes por semana', 'In-Center Hemodialysis Six Times per Week versus Three Times per Week', 'https://www.nejm.org/doi/full/10.1056/NEJMoa1001593'],
    [['testing_study', '__art_32'], 'work:testing_2022', 'TESTING — Metilprednisolona oral na nefropatia por IgA', 'Effect of Oral Methylprednisolone on Decline in Kidney Function or Kidney Failure in Patients With IgA Nephropathy: The TESTING Randomized Clinical Trial', 'https://jamanetwork.com/journals/jama/fullarticle/2792252'],
    [['aurora_voclosporina', '__art_49'], 'work:aurora1_2021', 'AURORA 1 — Voclosporina versus placebo na nefrite lúpica', 'Efficacy and safety of voclosporin versus placebo for lupus nephritis (AURORA 1): a double-blind, randomised, multicentre, placebo-controlled, phase 3 trial', 'https://doi.org/10.1016/S0140-6736(21)00578-X'],
    [['fidelio_dkd', '__art_15'], 'work:fidelio_dkd', 'FIDELIO-DKD — Finerenona e desfechos renais no diabetes tipo 2', 'Effect of Finerenone on Chronic Kidney Disease Outcomes in Type 2 Diabetes', 'https://www.nejm.org/doi/full/10.1056/NEJMoa2025845'],
    [['figaro_dkd', '__art_24'], 'work:figaro_dkd', 'FIGARO-DKD — Finerenona e eventos cardiovasculares em pessoas com doença renal e diabetes tipo 2', 'Cardiovascular Events with Finerenone in Kidney Disease and Type 2 Diabetes', 'https://www.nejm.org/doi/full/10.1056/NEJMoa2110956'],
    [['kdigo_ckd_2024', 'kdigo_ckd', '__art_18'], 'work:kdigo_ckd_2024', 'KDIGO 2024 — Avaliação e manejo da doença renal crônica', 'KDIGO 2024 Clinical Practice Guideline for the Evaluation and Management of Chronic Kidney Disease', 'https://kdigo.org/wp-content/uploads/2024/03/KDIGO-2024-CKD-Guideline.pdf'],
    [['kdigo_gn', '__art_51', '__art_190'], 'work:kdigo_gn_2021', 'KDIGO 2021 — Manejo das doenças glomerulares', 'KDIGO 2021 Clinical Practice Guideline for the Management of Glomerular Diseases', 'https://kdigo.org/wp-content/uploads/2021/10/KDIGO-2021-Guideline-for-the-Management-of-Glomerular-Diseases.pdf'],
    [['akiki_trial', '__art_57'], 'work:akiki_2016', 'AKIKI — Estratégias para iniciar terapia renal substitutiva na UTI', 'Initiation Strategies for Renal-Replacement Therapy in the Intensive Care Unit', 'https://www.nejm.org/doi/full/10.1056/NEJMoa1603017'],
    [['elain_trial', '__art_185'], 'work:elain_2016', 'ELAIN — Início precoce ou tardio da terapia renal substitutiva na lesão renal aguda', 'Effect of Early vs Delayed Initiation of Renal Replacement Therapy on Mortality in Critically Ill Patients With Acute Kidney Injury: The ELAIN Randomized Clinical Trial', 'https://jamanetwork.com/journals/jama/fullarticle/2522434'],
    [['starrt_aki', '__art_58'], 'work:starrt_aki_2020', 'STARRT-AKI — Momento de iniciar terapia renal substitutiva na lesão renal aguda', 'Timing of Initiation of Renal-Replacement Therapy in Acute Kidney Injury', 'https://www.nejm.org/doi/full/10.1056/NEJMoa2000741'],
    [['kdigo_ckd_mbd_2017'], 'work:res1005_kdigo_ckd_mbd_2017', 'KDIGO 2017 — Atualização sobre distúrbios minerais e ósseos na doença renal crônica', 'KDIGO 2017 Clinical Practice Guideline Update for the Diagnosis, Evaluation, Prevention, and Treatment of Chronic Kidney Disease–Mineral and Bone Disorder (CKD-MBD)', 'https://kdigo.org/wp-content/uploads/2017/02/2017-KDIGO-CKD-MBD-GL-Update.pdf'],
    [['kdigo_anemia_2026'], 'work:res1005_kdigo_anemia_2026', 'KDIGO 2026 — Manejo da anemia na doença renal crônica', 'KDIGO 2026 Clinical Practice Guideline for the Management of Anemia in Chronic Kidney Disease (CKD)', 'https://kdigo.org/wp-content/uploads/2026/04/KDIGO-2026-Anemia-in-CKD-Guideline.pdf'],
    [['kdigo_igan_2025', 'kdigo_igan_igav_2025'], 'work:kdigo_igan_igav_2025', 'KDIGO 2025 — Manejo da nefropatia e da vasculite por IgA', 'KDIGO 2025 Clinical Practice Guideline for the Management of Immunoglobulin A Nephropathy (IgAN) and Immunoglobulin A Vasculitis (IgAV)', 'https://kdigo.org/wp-content/uploads/2024/08/KDIGO-2025-IgAN-IgAV-Guideline.pdf'],
    [['kdigo_adpkd_2025'], 'work:a20_kdigo_adpkd_2025', 'KDIGO 2025 — Avaliação, manejo e tratamento da doença renal policística autossômica dominante', 'KDIGO 2025 Clinical Practice Guideline for the Evaluation, Management, and Treatment of Autosomal Dominant Polycystic Kidney Disease (ADPKD)', 'https://kdigo.org/wp-content/uploads/2026/04/KDIGO-2025-ADPKD-Guideline.pdf'],
    [['kdigo_aki', '__art_20'], 'work:kdigo_aki_2012', 'KDIGO 2012 — Diretriz sobre lesão renal aguda', 'KDIGO Clinical Practice Guideline for Acute Kidney Injury', 'https://kdigo.org/wp-content/uploads/2016/10/KDIGO-2012-AKI-Guideline-English.pdf'],
    [['preserve_study', '__art_56'], 'work:preserve_2018', 'PRESERVE — Desfechos após angiografia com bicarbonato de sódio e acetilcisteína', 'Outcomes after Angiography with Sodium Bicarbonate and Acetylcysteine', 'https://www.nejm.org/doi/full/10.1056/NEJMoa1710933'],
    [['membranous_pla2r', '__art_34'], 'work:beck_pla2r_2009', 'PLA₂R como antígeno-alvo na nefropatia membranosa idiopática', 'M-Type Phospholipase A2 Receptor as Target Antigen in Idiopathic Membranous Nephropathy', 'https://www.nejm.org/doi/full/10.1056/NEJMoa0810457'],
    [['kdigo_bp_ckd_2021'], 'content:kdigo_bp_ckd_2021', 'KDIGO 2021 — Manejo da pressão arterial na doença renal crônica', 'KDIGO 2021 Clinical Practice Guideline for the Management of Blood Pressure in Chronic Kidney Disease', 'https://kdigo.org/wp-content/uploads/2023/12/KDIGO-2021-BP-Guideline.pdf'],
    [['kdigo_lipids_ckd_2013'], 'content:kdigo_lipids_ckd_2013', 'KDIGO 2013 — Manejo dos lipídios na doença renal crônica', 'KDIGO Clinical Practice Guideline for Lipid Management in Chronic Kidney Disease', 'https://kdigo.org/wp-content/uploads/2017/02/KDIGO-2013-Lipids-Guideline-English.pdf'],
  ];
  const aliasPairs = new Map([
    ['__art_14', ['__art_14', '__art_22']],
    ['__art_15', ['__art_15', '__art_23']],
  ]);
  assert.equal(collapsed.filter(item => item.displayTitle).length, 57);
  for (const [keys, work, display, original, publication] of titles) {
    for (const key of keys) {
      const item = collapsed.find(entry => entry.key === key);
      assert.equal(item.displayTitle, display);
      assert.equal(item.originalTitle, original);
      assert.equal(item.publicationUrl, publication);
      assert.equal(item.title, contentsByKey.get(key).title);
      assert.equal(item.summary, contentsByKey.get(key).summary);
      assert.equal(item.url, contentsByKey.get(key).url);
      assert.deepEqual(item.aliases, aliasPairs.get(key) || [key]);
      assert.equal(catalog.workKey(item), work);
      assert.equal(item.locked, true);
      assert.equal(item.discovered, false);
    }
  }
});

test('localized bibliography applies only to the pinned variant and publication', () => {
  const raw = contents();
  const scroll = raw.find(item => item.key === '__art_27');
  const yun = raw.find(item => item.key === 'hypernatremia_yun_2023');
  const dapa = raw.find(item => item.key === 'dapa');
  const guideline = raw.find(item => item.key === 'kdigo_ckd');
  const akiki = raw.find(item => item.key === 'akiki_trial');
  const mineralBone = raw.find(item => item.key === 'kdigo_ckd_mbd_2017');
  const iga = raw.find(item => item.key === 'kdigo_igan_2025');
  const kidneyInjury = raw.find(item => item.key === 'kdigo_aki');
  const preserve = raw.find(item => item.key === 'preserve_study');
  const beck = raw.find(item => item.key === 'membranous_pla2r');
  const bloodPressure = raw.find(item => item.key === 'kdigo_bp_ckd_2021');
  const lipids = raw.find(item => item.key === 'kdigo_lipids_ckd_2013');
  for (const variant of [
    { ...scroll, key: '__art_36', aliases: ['__art_27'] },
    { ...scroll, source: 'N Engl J Med 2021. DOI: 10.1056/NEJMoa1901281' },
    { ...scroll, year: 2021 },
    { ...scroll, kind: 'source' },
    { ...scroll, title: 'Another record' },
    { ...scroll, retired: true },
    { ...yun, url: 'https://pubmed.ncbi.nlm.nih.gov/26551272/' },
    { ...dapa, url: refs.credence.url },
    { ...guideline, year: 2012 },
    { ...guideline, url: refs.kdigo_gn.url },
    { ...akiki, url: refs.starrt_aki.url },
    { ...mineralBone, year: 2009, url: refs.kdigo_ckd_mbd_2009.url },
    { ...iga, url: 'https://doi.org/10.1016/j.kint.2025.04.003' },
    { ...kidneyInjury, url: refs.kdigo_aki_2026.url },
    { ...preserve, url: refs.akiki_trial.url },
    { ...beck, url: refs.rituxvas_study.url },
    { ...bloodPressure, source: 'Executive Summary' },
    { ...lipids, year: 2024 },
  ]) {
    const [item] = catalog.collapseLibraryItems([variant], { articles });
    assert.equal(item.displayTitle, undefined);
    assert.equal(item.originalTitle, undefined);
    assert.equal(item.publicationUrl, undefined);
  }
});

test('only the two declared pairs have identical complete non-title payloads; physical data stays stable', () => {
  assert.equal(articles.length, 463);
  for (const [a, b, expected] of [[14, 22, 'sha256:9124553ec0ffc0931de7ed051cc4357cbf3cec3c0f12f287a5cb9f9cb29fcf1d'],
    [15, 23, 'sha256:08c837f78b68ddbd5994688e6576b64bf5c54df2540cd0116b2c524d41f8251c']]) {
    assert.deepEqual(payload(articles[a]), payload(articles[b]));
    assert.equal(digest(payload(articles[a])), expected);
    assert.notEqual(articles[a].titulo, articles[b].titulo);
  }
  const before = JSON.stringify(articles);
  assert.equal(catalog.articleCount(articles), 461);
  assert.equal(JSON.stringify(articles), before);
});

test('either legacy index grants only its identical content and removes both copies from the reward pool', () => {
  for (const [a, b] of [[14, 22], [15, 23]]) {
    for (const stored of [[a], [b], [String(b)], [a, b, a]]) {
      assert.equal(catalog.articleUnlocked(a, articles, stored), true);
      assert.equal(catalog.articleUnlocked(b, articles, stored), true);
      const available = catalog.availableArticleIndices(articles, stored);
      assert.equal(available.length, 460);
      assert.equal(available.includes(a) || available.includes(b), false);
      assert.equal(catalog.unlockedArticleCount(articles, stored), 1);
      assert.equal(catalog.articleUnlocked(a === 14 ? 15 : 14, articles, stored), false);
    }
    assert.equal(catalog.articleUnlocked(a, articles, []), false);
  }
});

test('all logical works exhaust exactly 461 reward entries without fabricated indices or duplicate credits', () => {
  const stored = [], input = [];
  while (catalog.availableArticleIndices(articles, stored).length) {
    const next = catalog.availableArticleIndices(articles, stored)[0];
    assert.equal(stored.includes(next), false);
    stored.push(next); input.push(next);
  }
  assert.equal(stored.length, 461);
  assert.equal(stored.includes(22) || stored.includes(23), false);
  assert.deepEqual(stored, input);
  assert.equal(catalog.unlockedArticleCount(articles, stored), 461);
  assert.equal(catalog.unlockedArticleCount(articles, [...stored.slice(0, -1), 14, 22, 15, 23, null, false, '', -1, 463, '999999999999999999999']), 460);
});

test('alias fails closed after any non-title content edit or unavailable source record', () => {
  const changed = copy(articles); changed[22].conclusao += ' changed';
  assert.equal(catalog.articleCount(changed), 462);
  assert.equal(catalog.articleUnlocked(14, changed, [22]), false);
  assert.equal(catalog.availableArticleIndices(changed, [22]).includes(14), true);
  assert.equal(catalog.articleCount(articles.slice(0, 20)), 20);
});

test('untrusted storage values never count as index zero, a valid article, or a second discovery', () => {
  const values = [null, false, true, '', ' ', -1, 0.5, NaN, Infinity, {}, [], 463, '1e2', '0x0', '999999999999999999999'];
  assert.equal(catalog.unlockedArticleCount(articles, values), 0);
  assert.equal(catalog.unlockedArticleCount(articles, { length: 463 }), 0);
  assert.equal(catalog.unlockedArticleCount(articles, ['0', 0, ' 0 ']), 1);
});

test('legacy favorites remain represented and removal deletes only the aliases of that exact content', () => {
  const favorites = new Set(['__art_22', '__art_14', 'dapa', '__art_15', 'unrelated']);
  assert.equal(catalog.favoriteFor('__art_14', favorites, articles), true);
  const next = catalog.toggleFavorite('__art_22', favorites, articles);
  assert.deepEqual([...next], ['dapa', '__art_15', 'unrelated']);
  assert.equal(favorites.has('__art_22'), true);
  assert.deepEqual([...catalog.toggleFavorite('__art_23', [], articles)], ['__art_15']);
  assert.deepEqual([...catalog.toggleFavorite('dapa', next, articles)], ['__art_15', 'unrelated']);
});

test('one work retains distinct clinical payloads, locks and favorites independently', () => {
  const raw = contents();
  raw.find(item => item.key === 'dapa').unlocked = true;
  raw.find(item => item.key === 'dapa').discovered = true;
  raw.find(item => item.key === '__art_22').favorite = true;
  const collapsed = catalog.collapseLibraryItems(raw, { articles, favorites: ['dapa', '__art_22'] });
  assert.equal(collapsed.length, raw.length - 2);
  const work = catalog.groupLibraryItems(collapsed).find(group => group.key === 'work:dapa_ckd');
  assert.equal(work.variants.length, 2);
  const source = work.variants.find(item => item.key === 'dapa');
  const scroll = work.variants.find(item => item.key === '__art_14');
  assert.equal(source.unlocked, true);
  assert.equal(source.favorite, true);
  assert.equal(scroll.unlocked, false);
  assert.equal(scroll.favorite, true);
  assert.notEqual(source.summary, scroll.summary);
  assert.equal(source.summary, refs.dapa.resumo);
  assert.equal(scroll.summary, articles[14].resumo);
  assert.deepEqual(catalog.groupLibraryItems(work.variants.filter(item => !item.unlocked))[0].variants.map(item => item.key), ['__art_14']);

  const oldSave = contents();
  const oldScroll = oldSave.find(item => item.key === '__art_22');
  oldScroll.unlocked = true;
  oldScroll.discovered = true;
  const alias = catalog.collapseLibraryItems(oldSave, { articles }).find(item => item.key === '__art_14');
  assert.equal(alias.title, articles[22].titulo);
  assert.equal(alias.displayTitle, source.displayTitle);
  assert.equal(alias.originalTitle, source.originalTitle);
  assert.equal(alias.publicationUrl, source.publicationUrl);
  assert.equal(alias.summary, articles[22].resumo);
});

test('verified work map groups the current catalog while preserving every nonidentical variant and access state', () => {
  const raw = contents(), before = JSON.stringify(raw);
  const collapsed = catalog.collapseLibraryItems(raw, { articles, favorites: [] });
  assert.equal(raw.length, 1102);
  assert.equal(collapsed.length, 1100);
  assert.equal(catalog.works.length, 315);
  assert.equal(catalog.groupLibraryItems(collapsed).length, 779);
  for (const item of collapsed) {
    const original = raw.find(old => old.key === item.key);
    for (const field of ['summary', 'conclusion', 'impact', 'curiosity']) assert.equal(item[field], original[field]);
    assert.equal(item.unlocked, false);
    assert.equal(item.discovered, false);
  }
  assert.equal(JSON.stringify(raw), before);
  assert.equal(Object.isFrozen(catalog.works), true);
  assert.equal(catalog.works.every(work => Object.isFrozen(work) && Object.isFrozen(work.members)), true);
});

test('each verified publication yields one card, one favorite and only readable paragraphs', () => {
  const fields = ['summary', 'conclusion', 'impact', 'curiosity'];
  const paragraphs = v => [...fields.map(f => v[f]), ...(v.notes || [])].filter(Boolean)
    .map(text => text.normalize('NFC').trim().replace(/\s+/g, ' ')).filter(Boolean);
  const raw = contents().map(v => ({ ...v, unlocked: true, discovered: false }));
  const collapsed = catalog.collapseLibraryItems(raw, { articles, favorites: ['__art_22', 'dapa', 'other'] });
  const before = JSON.stringify(collapsed);
  const works = catalog.groupLibraryItems(collapsed);
  const cards = catalog.publicationItems(collapsed);
  assert.equal(cards.length, 779);
  assert.equal(new Set(cards.map(item => item.workKey)).size, cards.length);
  for (const [i, card] of cards.entries()) {
    const work = works[i];
    assert.equal(card.workKey, work.key);
    assert.equal(card.discovered, false, 'preview is not discovery');
    assert.deepEqual(new Set(paragraphs(card)), new Set(work.variants.flatMap(paragraphs)), work.key);
    if (work.variants.length > 1) {
      const main = new Set(fields.map(f => card[f]).filter(Boolean));
      for (const extra of card.notes) assert.equal(main.has(extra), false, work.key);
      assert.equal(new Set(card.notes).size, card.notes.length);
    }
  }
  assert.equal(cards.filter(card => card.favorite).length, 1);
  assert.equal(cards.find(card => card.key === 'evolve_trial').workKey, 'work:evolve_2012');
  assert.equal(cards.find(card => card.key === 'tarshish_nephrotic_ISKDC').workKey, 'work:iskdc_1978');
  // A synthesis also covering PROTECT is a different resource from DUPLEX alone.
  assert.notEqual(cards.find(card => card.key === 'duplex_fsgs').workKey, cards.find(card => card.key === '__art_36').workKey);
  const ada = cards.find(card => card.key === 'ada_ckd_2027');
  assert.deepEqual(ada.notes, []);
  const dapa = cards.find(card => card.key === 'dapa');
  assert.equal(dapa.favorite, true);
  assert.ok(dapa.notes.includes(articles[14].resumo));
  const saved = new Set(['__art_22', 'dapa', 'other']);
  assert.deepEqual([...catalog.togglePublicationFavorite(dapa, saved, articles)], ['other']);
  assert.deepEqual([...saved], ['__art_22', 'dapa', 'other']);
  assert.equal(JSON.stringify(collapsed), before);
});

test('a shared title never promotes a locked summary, a bookmark or a different publication to read access', () => {
  const records = contents().filter(v => ['dapa', '__art_14'].includes(v.key));
  const [ref, scroll] = records;
  ref.themes = ['DRC'];
  for (const openKey of ['', 'dapa', '__art_14']) {
    const input = records.map(v => ({ ...v, unlocked: v.key === openKey, discovered: v.key === openKey }));
    const [card] = catalog.publicationItems(catalog.collapseLibraryItems(input, { articles, favorites: ['__art_22'] }));
    assert.equal(card.favorite, true);
    assert.equal(card.discovered, !!openKey);
    assert.equal(card.unlocked, !!openKey);
    assert.deepEqual(card.themes, ['DRC']);
    assert.equal(card.notes?.length || 0, 0);
    if (openKey) assert.equal(card.summary, openKey === 'dapa' ? ref.summary : scroll.summary);
    else assert.equal(catalog.togglePublicationFavorite(card, new Set(), articles), null);
    for (const v of input.filter(v => !v.unlocked)) {
      assert.equal(card.publicationSearch.includes(v.impact), false);
      assert.equal(card.publicationSearch.includes(v.summary), false);
    }
  }
  const changed = [{ ...ref, url: 'https://example.invalid/different' }, scroll];
  assert.equal(catalog.publicationItems(catalog.collapseLibraryItems(changed, { articles })).length, 2);
});

test('FIDELIO localization follows either scroll index while its source keeps separate access', () => {
  for (const index of [15, 23]) {
    const raw = contents(), legacy = raw.find(item => item.key === '__art_' + index);
    legacy.unlocked = true;
    legacy.discovered = true;
    const items = catalog.collapseLibraryItems(raw, { articles, favorites: [legacy.key] });
    const work = catalog.groupLibraryItems(items).find(group => group.key === 'work:fidelio_dkd');
    const source = work.variants.find(item => item.key === 'fidelio_dkd');
    const scroll = work.variants.find(item => item.key === '__art_15');
    assert.equal(work.variants.length, 2);
    assert.equal(scroll.title, legacy.title);
    assert.equal(scroll.summary, legacy.summary);
    assert.equal(scroll.originalTitle, source.originalTitle);
    assert.equal(scroll.displayTitle, source.displayTitle);
    assert.equal(scroll.publicationUrl, source.publicationUrl);
    assert.deepEqual([scroll.unlocked, scroll.discovered, scroll.favorite], [true, true, true]);
    assert.deepEqual([source.unlocked, source.discovered, source.favorite], [false, false, false]);
  }
});

test('grouped publications keep distinct summaries, locks and favorites on each variant', () => {
  for (const [work, ids] of [
    ['work:aurora_rosuvastatin_2009', ['aurora_study', '__art_168']],
    ['work:illuminate_a_2021', ['lumasiran_trial', '__art_54']],
    ['work:achanti_szerlip_2023', ['acid_base_achanti_2023', 'achanti_szerlip_acidbase_2023']],
    ['work:kdigo_igan_igav_2025', ['kdigo_igan_2025', 'kdigo_igan_igav_2025', '__art_326']],
    ['work:kdigo_aki_2012', ['kdigo_aki', '__art_20']],
    ['work:preserve_2018', ['preserve_study', '__art_56']],
    ['work:beck_pla2r_2009', ['membranous_pla2r', '__art_34']],
  ]) {
    const raw = contents();
    const original = ids.map(id => raw.find(item => item.key === id));
    original[0].unlocked = true;
    original[0].discovered = true;
    const items = catalog.collapseLibraryItems(raw, { articles, favorites: [ids[1]] });
    const group = catalog.groupLibraryItems(items).find(group => group.key === work);
    assert.deepEqual(group.variants.map(item => item.key), ids);
    assert.deepEqual(group.variants.map(item => item.aliases), ids.map(id => [id]));
    assert.deepEqual(group.variants.map(item => [item.unlocked, item.discovered, item.favorite]),
      ids.map((_, i) => [i === 0, i === 0, i === 1]));
    assert.deepEqual(group.variants.map(item => item.summary), original.map(item => item.summary));
    assert.notEqual(original[0].summary, original[1].summary);
    assert.deepEqual([...catalog.toggleFavorite(ids[1], ids, articles)], ids.filter((_, i) => i !== 1));
  }
  const aurora1 = contents().find(item => item.key === 'aurora_voclosporina');
  assert.equal(catalog.workKey(aurora1), 'work:aurora1_2021');
});

test('repaired Captopril/MDRD works group without unlocking variants or conflating distinct experimental papers', () => {
  const data = catalog.collapseLibraryItems(contents(), { articles });
  const item = key => data.find(item => item.key === key);
  assert.equal(catalog.workKey(item('sharp_study')), catalog.workKey(item('__art_26')));
  assert.notEqual(item('sharp_study').summary, item('__art_26').summary);
  assert.equal(catalog.workKey(item('kdigo_ckd')), catalog.workKey(item('kdigo_ckd_2024')));
  assert.equal(catalog.workKey(item('kdigo_ckd')), catalog.workKey(item('__art_18')));
  assert.equal(catalog.articleUnlocked(26, articles, []), false);
  assert.notEqual(catalog.workKey(item('advocate_retraction_2026')), catalog.workKey(item('__art_35')));
  assert.equal(catalog.workKey(item('__art_9')), catalog.workKey(item('__art_40')));
  assert.equal(catalog.articleUnlocked(9, articles, [40]), false);
  assert.equal(catalog.workKey(item('lewis_ieca_dn_1993')), catalog.workKey(item('__art_6')));
  assert.equal(catalog.workKey(item('__art_7')), catalog.workKey(item('__art_122')));
  assert.equal(catalog.workKey(item('__art_7')), catalog.workKey(item('__art_132')));
  assert.equal(catalog.workKey(item('__art_43')), catalog.workKey(item('__art_125')));
  assert.notEqual(catalog.workKey(item('__art_7')), catalog.workKey(item('__art_43')));
  assert.notEqual(catalog.workKey(item('__art_5')), catalog.workKey(item('__art_117')));
  assert.equal(catalog.articleUnlocked(122, articles, [7]), false);
  assert.equal(catalog.articleUnlocked(132, articles, [7]), false);
  assert.equal(catalog.articleUnlocked(125, articles, [43]), false);
  assert.equal(catalog.workKey(item('fidelio_dkd')), catalog.workKey(item('__art_15')));
  assert.notEqual(item('fidelio_dkd').summary, item('__art_15').summary);
});

test('future publication metadata edits cannot silently keep an old work binding', () => {
  const item = contents().find(item => item.key === 'dapa');
  assert.equal(catalog.workKey(item), 'work:dapa_ckd');
  assert.equal(catalog.workKey({ ...item, source: 'A different publication' }), 'content:dapa');
  const iga = contents().find(item => item.key === 'kdigo_igan_2025');
  assert.equal(catalog.workKey(iga), 'work:kdigo_igan_igav_2025');
  assert.equal(catalog.workKey({ ...iga, url: 'https://doi.org/10.1016/j.kint.2025.04.003' }), 'content:kdigo_igan_2025');
  const kidneyInjury = contents().find(item => item.key === 'kdigo_aki');
  assert.equal(catalog.workKey(kidneyInjury), 'work:kdigo_aki_2012');
  assert.equal(catalog.workKey({ ...kidneyInjury, url: refs.kdigo_aki_2026.url }), 'content:kdigo_aki');
  const preserve = contents().find(item => item.key === '__art_56');
  assert.equal(catalog.workKey(preserve), 'work:preserve_2018');
  assert.equal(catalog.workKey({ ...preserve, url: refs.akiki_trial.url }), 'content:__art_56');
  const beck = contents().find(item => item.key === 'membranous_pla2r');
  assert.equal(catalog.workKey(beck), 'work:beck_pla2r_2009');
  assert.equal(catalog.workKey({ ...beck, url: refs.rituxvas_study.url }), 'content:membranous_pla2r');
});

test('collection achievement uses 461 distinct scrolls, rejects duplicate storage credit, and does not write progress', () => {
  const values = new Map(), writes = [];
  const storage = { getItem: key => values.get(key) || null, setItem: (key, value) => writes.push([key, value]) };
  const context = vm.createContext({ window: { NQLibraryCatalog: catalog, questionBank: [{ r: ['dapa'] }] },
    localStorage: storage, nqProgressStorage: () => storage, nefroArticles: articles, refsDB: refs,
    document: { addEventListener() {}, getElementById() { return null; }, createElement() { return {}; }, head: { appendChild() {} } }, console });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../../js/achievements.js'), 'utf8') + '\n;globalThis.progress=getGrimoireAchievementProgress;', context);
  values.set('nq-unlocked-refs', '["dapa"]');
  const all = catalog.availableArticleIndices(articles, []);
  values.set('unlockedArticles', JSON.stringify(all.map(index => index === 14 ? 22 : index === 15 ? 23 : index)));
  assert.equal(context.progress().complete, true);
  assert.equal(context.progress().target, 462);
  values.set('unlockedArticles', JSON.stringify([...all.slice(0, -1), 14, 22, 15, 23]));
  assert.equal(context.progress().complete, false);
  assert.deepEqual(writes, []);
});

test('no Grimório sem Painel, só o pergaminho liberado tem link HTTPS para o artigo', () => {
  const utils = fs.readFileSync(path.join(__dirname, '../../js/utils.js'), 'utf8');
  const context = vm.createContext({
    window: { NQLibraryCatalog: catalog }, URL, rarityScrollIcons: {},
    nefroArticles: copy(articles), _getUnlockedRefs: () => new Set(), _getBibFavorites: () => new Set(),
    _getUnlockedArticles: () => [], _bibArticleData: () => context.nefroArticles,
  });
  vm.runInContext(utils.slice(utils.indexOf('function _buildBibItems()'), utils.indexOf('const _acervoDisponivel =')), context);
  const entry = () => context._buildBibItems().find(item => item._bibKey === '__art_433');
  assert.equal(entry().locked, true);
  assert.equal(entry().url, '');
  context._getUnlockedArticles = () => [433];
  assert.equal(entry().locked, false);
  assert.match(articles[433].url, /^https:\/\//);
  assert.equal(entry().url, articles[433].url);
  for (const invalid of ['http://example.invalid/', 'javascript:void(0)', 'texto', 'https://']) {
    context.nefroArticles[433].url = invalid;
    assert.equal(entry().url, '');
  }
});

test('ADA 13 tem uma linha, favoritos preservados e leituras independentes por edição', () => {
  const current = 'ada_older_adults_2027', previous = 'ada_idosos_2026';
  for (const access of [[],[current],[previous],[current,previous]]) {
    const raw = contents().map(v => ({...v, unlocked:access.includes(v.key), discovered:access.includes(v.key)}));
    const collapsed = catalog.collapseLibraryItems(raw,{articles,favorites:['__art_383']});
    const list = catalog.readingList(collapsed);
    assert.equal(list.length,778);
    const entries = list.filter(v=>[current,previous].includes(v.key));
    assert.equal(entries.length,1);
    const [item] = entries;
    assert.equal(item.key,access.length===1 && access[0]===previous ? previous : current);
    assert.equal(item.favorite,true);
    assert.equal(item.discovered,!!access.length);
    assert.equal(item.unlocked,!!access.length);
    assert.equal(!!item.previousEdition,access.length===2);
    assert.deepEqual([...catalog.togglePublicationFavorite(item,new Set(['__art_383','other']),articles)],['other']);
    if (item.previousEdition) {
      assert.equal(item.previousEdition.url,refs[previous].url);
      assert.ok(item.previousEdition.paragraphs.includes(refs[previous].resumo));
      assert.ok(!item.notes?.includes(refs[previous].resumo));
      assert.ok(item.publicationSearch.join(' ').includes('2026'));
    }
  }
});
