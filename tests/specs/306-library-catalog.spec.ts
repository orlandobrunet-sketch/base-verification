import { test, expect, type Page } from '@playwright/test';
import { routeTechnicalQuestionBank } from '../helpers/technical-question-bank';
import { injectGameState } from '../helpers/game';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { resolve } from 'node:path';

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });
const source = createContext({});
runInContext(readFileSync(resolve(__dirname, '../../data/refs.js'), 'utf8') + ';globalThis.refs = refsDB;', source);
runInContext(readFileSync(resolve(__dirname, '../../data/articles.js'), 'utf8') + ';globalThis.articles = nefroArticles;', source);
runInContext(readFileSync(resolve(__dirname, '../../data/question-revision-history.js'), 'utf8'), source);
const references = JSON.parse(JSON.stringify((source as any).refs));
const articles = JSON.parse(JSON.stringify((source as any).articles));
const retiredCmvSnapshot = JSON.parse(JSON.stringify((source as any).NQQuestionRevisionHistory
  .find((entry: any) => entry.qid === '2c86b3a0' && entry.release === '17.27').references.cmv_kdigo_tx));
const errors = new WeakMap<Page, string[]>();
const ledger = (page: Page) => page.evaluate(() => ['nq-unlocked-refs', 'unlockedArticles', 'nq-bib-favorites']
  .map(key => localStorage.getItem(key)));

test.beforeEach(async ({ page, context, baseURL }) => {
  const failures: string[] = []; errors.set(page, failures);
  page.on('pageerror', error => failures.push(error.message));
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => {
    const request = route.request();
    return new URL(request.url()).origin === origin && ['GET', 'HEAD'].includes(request.method()) ? route.continue() : route.abort();
  });
  await context.routeWebSocket('**/*', socket => socket.close());
  await routeTechnicalQuestionBank(page, [{ qid: 'catalogue-306-technical', cat: 'geral', diff: 'medium',
    q: 'Marcador técnico de navegação.', opts: ['Marcador A', 'Marcador B', 'Marcador C', 'Marcador D'],
    ans: 0, exp: 'Conteúdo técnico de teste.', refs: ['dapa'] }], references);
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await page.locator('[data-portal-route="guest"]').click();
  await page.evaluate(async () => {
    await (window as any)._loadTopics({ refsOnly: true });
    await (window as any).carregarDadosGrimorio();
    (window as any).isAdminUser = () => false;
  });
});

test.afterEach(async ({ page }, info) => {
  await info.attach('catalogue-page-errors', { body: JSON.stringify(errors.get(page)), contentType: 'application/json' });
  expect(errors.get(page)).toEqual([]);
});

async function seed(page: Page, refs: string[], unlocked: number[], favorites: string[]) {
  await page.evaluate(({ refs, unlocked, favorites }) => {
    localStorage.setItem('nq-unlocked-refs', JSON.stringify(refs));
    localStorage.setItem('unlockedArticles', JSON.stringify(unlocked));
    localStorage.setItem('nq-bib-favorites', JSON.stringify(favorites));
  }, { refs, unlocked, favorites });
}
async function library(page: Page) {
  await page.evaluate(() => (window as any).openDashboard({ tab: 'library' }));
  await expect(page.locator('#nqdPane-library')).toBeVisible();
}

const titlePilot = [
  { key: '__art_27', work: 'content:__art_27', title: 'Ensaio SPRINT — Controle intensivo versus padrão da pressão arterial',
    original: 'A Randomized Trial of Intensive versus Standard Blood-Pressure Control',
    legacy: 'SPRINT Trial e DRC', url: 'https://www.nejm.org/doi/full/10.1056/NEJMoa1511939' },
  { key: 'hypernatremia_yun_2023', work: 'content:hypernatremia_yun_2023', title: 'Hipernatremia em adultos — Avaliação e manejo',
    original: 'Evaluation and management of hypernatremia in adults: clinical perspectives',
    legacy: references.hypernatremia_yun_2023.label, url: 'https://www.kjim.org/journal/view.php?number=170760' },
  { key: '__art_10', work: 'content:__art_10', title: 'KDIGO 2012 — Avaliação e manejo da doença renal crônica',
    original: 'KDIGO 2012 Clinical Practice Guideline for the Evaluation and Management of Chronic Kidney Disease',
    legacy: 'KDIGO CKD Classification 2012', url: 'https://kdigo.org/wp-content/uploads/2017/02/KDIGO_2012_CKD_GL.pdf' },
];

const renalTrialTitles = {
  credence: { key: '__art_21', work: 'work:credence',
    title: 'CREDENCE — Canagliflozina e desfechos renais em pacientes com diabetes tipo 2 e nefropatia',
    original: 'Canagliflozin and Renal Outcomes in Type 2 Diabetes and Nephropathy',
    legacy: 'CREDENCE Trial', url: 'https://www.nejm.org/doi/full/10.1056/NEJMoa1811744' },
  dapa: { key: '__art_22', work: 'work:dapa_ckd',
    title: 'DAPA-CKD — Dapagliflozina em pacientes com doença renal crônica',
    original: 'Dapagliflozin in Patients with Chronic Kidney Disease',
    legacy: 'DAPA-CKD Trial', url: 'https://www.nejm.org/doi/full/10.1056/NEJMoa2024816' },
  empa: { key: 'empa_kidney', work: 'work:empa_kidney',
    title: 'EMPA-KIDNEY — Empagliflozina em pacientes com doença renal crônica',
    original: 'Empagliflozin in Patients with Chronic Kidney Disease',
    legacy: references.empa_kidney.label, url: 'https://www.nejm.org/doi/full/10.1056/NEJMoa2204233' },
};

const flow = {
  key: '__art_30', work: 'work:flow', title: 'FLOW — Semaglutida na doença renal crônica em pessoas com diabetes tipo 2',
  original: 'Effects of Semaglutide on Chronic Kidney Disease in Patients with Type 2 Diabetes',
  legacy: 'FLOW Trial', url: 'https://www.nejm.org/doi/full/10.1056/NEJMoa2403347',
};
const verifiedTitles = [...Object.values(renalTrialTitles), ...titlePilot, flow].sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));

// A ordenação e os favoritos sempre usam o conjunto inteiro. Limite apenas o
// número de ciclos de busca, cópia e leitura por contexto com rastreamento.
const titlesPerTest = 3;
for (let start = 0; start < verifiedTitles.length; start += titlesPerTest) {
  const batch = verifiedTitles.slice(start, start + titlesPerTest);
  const group = batch.map(item => item.key).join(', ');
  test(`verified bibliography preserves discovery and searches, sorts, copies and opens the intended titles (${group})`, async ({ page }) => {
    await seed(page, ['hypernatremia_yun_2023', 'empa_kidney'], [27, 10, 21, 22, 30], verifiedTitles.map(item => item.key));
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
        writeText: async (text: string) => { (window as any).__catalogueCopiedTitle = text; },
      } });
    });
    await library(page);
    const before = await ledger(page);
    const collectionCount = page.locator('#nqDashLibraryTab-all [data-library-count]');
    const total = await collectionCount.textContent();
    await page.getByRole('tab', { name: 'Favoritos', exact: false }).click();
    await page.locator('#nqDashLibrarySort').selectOption('title');
    const works = page.locator('[data-library-work]:visible');
    await expect(works.locator('[data-library-entry]:visible h3')).toHaveText(verifiedTitles.map(item => item.title));
    const search = page.locator('#nqDashLibrarySearch');
    const reader = page.locator('.bib-resumo-modal');
    for (const item of batch) {
      const work = page.locator(`[data-library-work="${item.work}"]`);
      for (const query of [item.title, item.original, item.legacy]) {
        await search.fill(query);
        await expect(works).toHaveCount(1);
        await expect(work).toBeVisible();
      }
      await expect(work).toHaveAccessibleName(item.title);
      const copy = work.locator('[data-copy-title]');
      await expect(copy).toHaveAccessibleName('Copiar título');
      await copy.click();
      await expect(copy).toHaveText('Copiado');
      expect(await page.evaluate(() => (window as any).__catalogueCopiedTitle)).toBe(item.original);
      await expect(work.getByRole('link', { name: /Abrir artigo/ })).toHaveAttribute('href', item.url);
      await work.getByRole('button', { name: 'Ler resumo' }).click();
      await expect(reader.getByRole('heading', { name: item.title })).toBeVisible();
      await expect(reader.locator('cite[lang="en"]')).toHaveText(item.original);
      if (item.key === 'hypernatremia_yun_2023') await expect(reader).toContainText('Yun G, Baek SH, Kim S');
      await page.keyboard.press('Escape');
      await expect(reader).toHaveCount(0);
    }
    await expect(collectionCount).toHaveText(total!);
    expect(await ledger(page)).toEqual(before);
  });
}

test('FIDELIO legacy scroll finds and copies its original title with the source still locked', async ({ page }) => {
  const title = 'FIDELIO-DKD — Finerenona e desfechos renais no diabetes tipo 2';
  const original = 'Effect of Finerenone on Chronic Kidney Disease Outcomes in Type 2 Diabetes';
  await seed(page, [], [23], ['__art_23']);
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: async (text: string) => { (window as any).__catalogueCopiedTitle = text; },
    } });
  });
  await library(page);
  const before = await ledger(page);
  const work = page.locator('[data-library-work="work:fidelio_dkd"]');
  const scroll = work.locator('[data-library-read-key="__art_15"]');
  const source = work.locator('[data-library-read-key="fidelio_dkd"]');
  const search = page.locator('#nqDashLibrarySearch');
  for (const query of ['FIDELIO-DKD Trial', title, original]) {
    await search.fill(query);
    await expect(page.locator('[data-library-work]:visible')).toHaveCount(1);
    await expect(scroll).toBeVisible();
  }
  await expect(work.locator('[data-library-entry]:visible')).toHaveCount(1);
  await expect(work.locator('[data-variant]')).toHaveCount(0);
  await expect(scroll).toBeEnabled();
  await expect(source).toHaveCount(0);
  await expect(work.locator('[data-library-key="__art_15"]')).toHaveAttribute('aria-pressed', 'true');
  await work.getByRole('button', { name: 'Copiar título' }).click();
  expect(await page.evaluate(() => (window as any).__catalogueCopiedTitle)).toBe(original);
  await expect(work.getByRole('link', { name: /Abrir artigo/ })).toHaveAttribute('href', 'https://www.nejm.org/doi/full/10.1056/NEJMoa2025845');
  await scroll.click();
  const reader = page.locator('.bib-resumo-modal');
  await expect(reader).toContainText(articles[23].resumo);
  await expect(reader.locator('cite[lang="en"]')).toHaveText(original);
  await page.keyboard.press('Escape');
  await expect(scroll).toBeFocused();
  expect(await ledger(page)).toEqual(before);
});

const localizedDiscoveries = [
  { name: 'KDIGO 2024', work: 'work:kdigo_ckd_2024', key: 'kdigo_ckd', refs: ['kdigo_ckd'], scrolls: [],
    locked: ['kdigo_ckd_2024', '__art_18'], display: 'KDIGO 2024 — Avaliação e manejo da doença renal crônica',
    original: 'KDIGO 2024 Clinical Practice Guideline for the Evaluation and Management of Chronic Kidney Disease',
    legacy: references.kdigo_ckd.label, url: 'https://kdigo.org/wp-content/uploads/2024/03/KDIGO-2024-CKD-Guideline.pdf' },
  { name: 'STARRT-AKI', work: 'work:starrt_aki_2020', key: '__art_58', refs: [], scrolls: [58],
    locked: ['starrt_aki'], display: 'STARRT-AKI — Momento de iniciar terapia renal substitutiva na lesão renal aguda',
    original: 'Timing of Initiation of Renal-Replacement Therapy in Acute Kidney Injury',
    legacy: articles[58].titulo, url: 'https://www.nejm.org/doi/full/10.1056/NEJMoa2000741' },
  { name: 'KDIGO IgA 2025', work: 'work:kdigo_igan_igav_2025', key: 'kdigo_igan_igav_2025', refs: ['kdigo_igan_igav_2025'], scrolls: [],
    locked: ['kdigo_igan_2025', '__art_326'], display: 'KDIGO 2025 — Manejo da nefropatia e da vasculite por IgA',
    original: 'KDIGO 2025 Clinical Practice Guideline for the Management of Immunoglobulin A Nephropathy (IgAN) and Immunoglobulin A Vasculitis (IgAV)',
    legacy: references.kdigo_igan_igav_2025.label, lockedLegacy: references.kdigo_igan_2025.label,
    summary: references.kdigo_igan_igav_2025.resumo, url: 'https://kdigo.org/wp-content/uploads/2024/08/KDIGO-2025-IgAN-IgAV-Guideline.pdf' },
  { name: 'KDIGO LRA 2012', work: 'work:kdigo_aki_2012', key: '__art_20', refs: [], scrolls: [20],
    locked: ['kdigo_aki'], display: 'KDIGO 2012 — Diretriz sobre lesão renal aguda',
    original: 'KDIGO Clinical Practice Guideline for Acute Kidney Injury', legacy: articles[20].titulo,
    summary: articles[20].resumo, url: 'https://kdigo.org/wp-content/uploads/2016/10/KDIGO-2012-AKI-Guideline-English.pdf' },
  { name: 'PRESERVE 2018', work: 'work:preserve_2018', key: '__art_56', refs: [], scrolls: [56],
    locked: ['preserve_study'], display: 'PRESERVE — Desfechos após angiografia com bicarbonato de sódio e acetilcisteína',
    original: 'Outcomes after Angiography with Sodium Bicarbonate and Acetylcysteine',
    legacy: articles[56].titulo, lockedLegacy: references.preserve_study.label,
    summary: articles[56].resumo, url: 'https://www.nejm.org/doi/full/10.1056/NEJMoa1710933' },
  { name: 'Beck PLA2R 2009', work: 'work:beck_pla2r_2009', key: '__art_34', refs: [], scrolls: [34],
    locked: ['membranous_pla2r'], display: 'PLA₂R como antígeno-alvo na nefropatia membranosa idiopática',
    original: 'M-Type Phospholipase A2 Receptor as Target Antigen in Idiopathic Membranous Nephropathy',
    legacy: articles[34].titulo, lockedLegacy: references.membranous_pla2r.label,
    summary: articles[34].resumo, url: 'https://www.nejm.org/doi/full/10.1056/NEJMoa0810457' },
  { name: 'KDIGO pressão arterial 2021', work: 'content:kdigo_bp_ckd_2021', key: 'kdigo_bp_ckd_2021',
    refs: ['kdigo_bp_ckd_2021'], scrolls: [], locked: [],
    display: 'KDIGO 2021 — Manejo da pressão arterial na doença renal crônica',
    original: 'KDIGO 2021 Clinical Practice Guideline for the Management of Blood Pressure in Chronic Kidney Disease',
    legacy: references.kdigo_bp_ckd_2021.label,
    summary: references.kdigo_bp_ckd_2021.resumo, url: 'https://kdigo.org/wp-content/uploads/2023/12/KDIGO-2021-BP-Guideline.pdf' },
  { name: 'KDIGO lipídios 2013', work: 'content:kdigo_lipids_ckd_2013', key: 'kdigo_lipids_ckd_2013',
    refs: ['kdigo_lipids_ckd_2013'], scrolls: [], locked: [],
    display: 'KDIGO 2013 — Manejo dos lipídios na doença renal crônica',
    original: 'KDIGO Clinical Practice Guideline for Lipid Management in Chronic Kidney Disease',
    legacy: references.kdigo_lipids_ckd_2013.label,
    summary: references.kdigo_lipids_ckd_2013.resumo, url: 'https://kdigo.org/wp-content/uploads/2017/02/KDIGO-2013-Lipids-Guideline-English.pdf' },
];
for (const item of localizedDiscoveries) {
  test(`${item.name} localized title preserves separate discoveries in the reader`, async ({ page }) => {
    await seed(page, item.refs, item.scrolls, [item.key]);
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
        writeText: async (text: string) => { (window as any).__catalogueCopiedTitle = text; },
      } });
    });
    await library(page);
    const before = await ledger(page);
    const search = page.locator('#nqDashLibrarySearch');
    const reader = page.locator('.bib-resumo-modal');
    const work = page.locator(`[data-library-work="${item.work}"]`);
    const open = work.locator(`[data-library-read-key="${item.key}"]`);
    if (item.lockedLegacy) {
      await search.fill(item.lockedLegacy);
      const other = work.locator(`[data-library-read-key="${item.locked[0]}"]`);
      await expect(other).toHaveCount(0);
      await expect(open).toBeVisible();
    }
    for (const query of [item.legacy, item.display, item.original]) {
      await search.fill(query);
      await expect(open).toBeVisible();
      await expect(page.locator('[data-library-work]:visible')).toHaveCount(1);
    }
    await expect(work.locator('[data-library-entry]:visible')).toHaveCount(1);
    await expect(work.locator('[data-variant]')).toHaveCount(0);
    await expect(open).toBeEnabled();
    await expect(work.locator(`[data-library-key="${item.key}"]`)).toHaveAttribute('aria-pressed', 'true');
    for (const key of item.locked) {
      await expect(work.locator(`[data-library-read-key="${key}"]`)).toHaveCount(0);
      await page.evaluate(key => (window as any)._dashToggleArticle({ dataset: { libraryReadKey: key } }), key);
      await expect(reader).toHaveCount(0);
      await expect(work.locator(`[data-library-key="${key}"]`)).toHaveCount(0);
    }
    await work.getByRole('button', { name: 'Copiar título' }).click();
    expect(await page.evaluate(() => (window as any).__catalogueCopiedTitle)).toBe(item.original);
    await expect(work.getByRole('link', { name: /Abrir artigo/ })).toHaveAttribute('href', item.url);
    await open.click();
    await expect(reader.getByRole('heading', { name: item.display })).toBeVisible();
    await expect(reader.locator('cite[lang="en"]')).toHaveText(item.original);
    if (item.summary) await expect(reader).toContainText(item.summary);
    await page.keyboard.press('Escape');
    await expect(open).toBeFocused();
    expect(await ledger(page)).toEqual(before);
  });
}

test('localized titles preserve blocked favorites and the legacy reader contract', async ({ page }) => {
  const [sprint, yun, kdigo] = titlePilot;
  await seed(page, [], [27, 10], [yun.key]);
  await library(page);
  const before = await ledger(page);
  const locked = page.locator(`[data-library-work="content:${yun.key}"]`);
  await expect(locked.getByRole('heading', { name: yun.title })).toBeVisible();
  await expect(locked.getByRole('button', { name: 'Resumo bloqueado' })).toBeDisabled();
  await expect(locked.locator('a, [data-copy-title]')).toHaveCount(0);
  await page.evaluate(() => {
    const w = window as any;
    w._dashToggleArticle({ dataset: { libraryReadKey: 'hypernatremia_yun_2023' } });
  });
  await expect(page.locator('.bib-resumo-modal')).toHaveCount(0);
  await page.evaluate(() => {
    const w = window as any;
    w.closeDashboard();
    w.openDashboard = undefined;
    w.openBibliotecaModal();
  });
  const legacySearch = page.locator('#bibSearch');
  const legacyWork = page.locator(`[data-bib-work="content:${sprint.key}"]`);
  const legacyTitles = page.locator(`[data-bib-work="content:${sprint.key}"] a, [data-bib-work="content:${kdigo.key}"] a`);
  await expect(legacyTitles).toHaveText([sprint.title, kdigo.title]);
  await legacySearch.fill(sprint.original);
  await expect(legacyWork.getByRole('link', { name: sprint.title })).toHaveAttribute('href', sprint.url);
  await legacySearch.fill(sprint.title);
  await legacyWork.locator('[data-action="openBibResumo"]').click();
  const reader = page.locator('.bib-resumo-modal');
  await expect(reader.getByRole('heading', { name: sprint.title })).toBeVisible();
  await expect(reader.locator('cite[lang="en"]')).toHaveText(sprint.original);
  expect(await ledger(page)).toEqual(before);
});

test('legacy scroll alias is one content, preserves its favorite, and never grants the source variant', async ({ page }) => {
  await seed(page, [], [22], ['__art_22', 'unrelated-legacy-key']);
  await library(page);
  const before = await ledger(page), work = page.locator('[data-library-work="work:dapa_ckd"]');
  await expect(work).toHaveCount(1);
  await expect(work.locator('[data-library-entry]')).toHaveCount(1);
  await expect(work).toHaveAccessibleName(renalTrialTitles.dapa.title);
  await expect(work.getByRole('heading', { name: renalTrialTitles.dapa.title })).toHaveCount(1);
  const scroll = work.locator('[data-library-read-key="__art_14"]');
  await expect(scroll).toBeEnabled();
  await page.evaluate(() => (window as any)._dashToggleArticle({ dataset: { libraryReadKey: 'dapa' } }));
  await expect(page.locator('.bib-resumo-modal')).toHaveCount(0);
  await scroll.click();
  await expect(page.locator('.bib-resumo-modal')).toContainText(articles[22].resumo);
  await expect(page.locator('.bib-resumo-modal')).not.toContainText(references.dapa.resumo);
  await expect(page.locator('.bib-resumo-modal cite[lang="en"]')).toHaveText(renalTrialTitles.dapa.original);
  await page.keyboard.press('Escape');
  const favorite = work.locator('[data-library-key="__art_14"]');
  await expect(favorite).toHaveAttribute('aria-pressed', 'true');
  await favorite.click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('nq-bib-favorites')!))).toEqual(['unrelated-legacy-key']);
  expect((await ledger(page)).slice(0, 2)).toEqual(before.slice(0, 2));
  await page.locator('#nqDashLibrarySearch').fill('DAPA-CKD Trial');
  await expect(work).toBeVisible();
  await page.locator('[data-library-filter-toggle]').click();
  await page.locator('#nqDashLibraryDiscovery').selectOption('locked');
  await expect(work).toBeHidden();
  await expect(work.locator('[data-variant]')).toHaveCount(0);
  await page.evaluate(() => (window as any)._dashToggleArticle({ dataset: { libraryReadKey: 'dapa' } }));
  await expect(page.locator('.bib-resumo-modal')).toHaveCount(0);
});

test('one open source gives a single reading without revealing the locked scroll on desktop and mobile', async ({ page }, info) => {
  await seed(page, ['dapa'], [], ['dapa']);
  await library(page);
  const before = await ledger(page), work = page.locator('[data-library-work="work:dapa_ckd"]');
  await info.attach('publication-with-one-unlocked-source', { body: await work.screenshot(), contentType: 'image/png' });
  await work.locator('[data-library-read-key="dapa"]').click();
  await expect(page.locator('.bib-resumo-modal')).toContainText(references.dapa.resumo);
  await expect(page.locator('.bib-resumo-modal')).not.toContainText(articles[22].resumo);
  await expect(work.locator('[data-library-read-key]')).toHaveCount(1);
  await expect(page.locator('.bib-resumo-modal cite[lang="en"]')).toHaveText(renalTrialTitles.dapa.original);
  await page.keyboard.press('Escape');
  await page.evaluate(() => (window as any)._dashToggleArticle({ dataset: { libraryReadKey: '__art_22' } }));
  await expect(page.locator('.bib-resumo-modal')).toHaveCount(0);
  await page.getByRole('tab', { name: 'Favoritos', exact: false }).click();
  await expect(work.locator('[data-library-entry]:visible')).toHaveCount(1);
  await expect(work.getByRole('heading', { name: renalTrialTitles.dapa.title })).toBeVisible();
  expect(await ledger(page)).toEqual(before);
  const overflow = await work.evaluate(node => node.getBoundingClientRect().right > window.innerWidth + 1);
  expect(overflow).toBe(false);
});

test('Beck 2009 has one bookmark and a single reading with additional material in Todos and Favoritos', async ({ page }) => {
  const keys = ['membranous_pla2r', '__art_34'];
  await seed(page, [keys[0]], [34], []);
  await library(page);
  const before = await ledger(page), work = page.locator('[data-library-work="work:beck_pla2r_2009"]');
  await page.locator('#nqDashLibrarySearch').fill('M-Type Phospholipase A2 Receptor as Target Antigen');
  await expect(page.locator('[data-library-work]:visible')).toHaveCount(1);
  const cards = work.locator('[data-library-entry]:visible');
  const star = work.locator('[data-library-key]');
  const read = work.locator('[data-library-read-key]');
  const reader = page.locator('.bib-resumo-modal');
  await expect(cards).toHaveCount(1);
  await expect(work.locator('[data-variant]')).toHaveCount(0);
  await expect(star).toHaveCount(1);
  await expect(read).toHaveCount(1);
  await read.click();
  await expect(reader.locator('.nqreader-resumo')).toContainText(references.membranous_pla2r.resumo);
  const notes = reader.locator('.nqreader-notes');
  await expect(notes.locator('p').first()).toBeHidden();
  await notes.locator('summary').click();
  await expect(notes.locator('p').first()).toBeVisible();
  await expect(notes).toContainText(articles[34].resumo);
  await expect(reader.locator('h2')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(read).toBeFocused();
  expect(await ledger(page)).toEqual(before);
  await star.click();
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('tab', { name: 'Favoritos', exact: false }).click();
  await expect(cards).toHaveCount(1);
  expect(await ledger(page)).toEqual([before[0], before[1], JSON.stringify([keys[0]])]);
  await star.click();
  await expect(work).toBeHidden();
  await expect(page.locator('#nqDashLibraryTab-favorites')).toBeFocused();
  await page.getByRole('tab', { name: 'Todos', exact: false }).click();
  await expect(cards).toHaveCount(1);
  await expect(star).toHaveAttribute('aria-pressed', 'false');
  expect(await ledger(page)).toEqual(before);
});

test('three grouped publications carry over historical favorites to the accessible content', async ({ page }) => {
  const pairs = [
    { work: 'aurora_rosuvastatin_2009', open: 'aurora_study', locked: '__art_168', summary: references.aurora_study.resumo },
    { work: 'illuminate_a_2021', open: '__art_54', locked: 'lumasiran_trial', summary: articles[54].resumo },
    { work: 'achanti_szerlip_2023', open: 'acid_base_achanti_2023', locked: 'achanti_szerlip_acidbase_2023', summary: references.acid_base_achanti_2023.resumo },
  ];
  await seed(page, ['aurora_study', 'acid_base_achanti_2023'], [54], pairs.map(pair => pair.locked));
  await library(page);
  const before = await ledger(page);
  await expect(page.locator('[data-library-work]:visible')).toHaveCount(778);
  await expect(page.locator('[data-library-entry]')).toHaveCount(778);
  await expect(page.locator('[data-library-entry]:visible')).toHaveCount(778);

  const reader = page.locator('.bib-resumo-modal');
  for (const pair of pairs) {
    const work = page.locator(`[data-library-work="work:${pair.work}"]`);
    await expect(work.locator('[data-library-entry]:visible')).toHaveCount(1);
    await expect(work.locator('[data-variant]')).toHaveCount(0);
    const open = work.locator(`[data-library-read-key="${pair.open}"]`);
    const blocked = work.locator(`[data-library-read-key="${pair.locked}"]`);
    await expect(open).toBeEnabled();
    await expect(blocked).toHaveCount(0);
    await expect(work.locator('[data-library-key]')).toHaveAttribute('aria-pressed', 'true');
    await page.evaluate(key => (window as any)._dashToggleArticle({ dataset: { libraryReadKey: key } }), pair.locked);
    await expect(reader).toHaveCount(0);
    await open.click();
    await expect(reader).toContainText(pair.summary);
    await page.keyboard.press('Escape');
    await expect(reader).toHaveCount(0);
    await expect(open).toBeFocused();
  }

  await page.getByRole('tab', { name: 'Favoritos', exact: false }).click();
  await expect(page.locator('[data-library-work]:visible')).toHaveCount(3);
  for (const pair of pairs) {
    const work = page.locator(`[data-library-work="work:${pair.work}"]`);
    await expect(work.locator('[data-library-entry]:visible')).toHaveCount(1);
    await expect(work.locator('[data-library-read-key]')).toBeEnabled();
    await expect(work.getByRole('button', { name: 'Resumo bloqueado' })).toHaveCount(0);
  }
  expect(await ledger(page)).toEqual(before);

  await page.locator(`[data-library-key="${pairs[0].open}"]`).click();
  await expect(page.locator('[data-library-work]:visible')).toHaveCount(2);
  expect(await ledger(page)).toEqual([before[0], before[1], JSON.stringify(pairs.slice(1).map(pair => pair.locked))]);
});

test('filter and ordering keep one primary date and both dates searchable', async ({ page }) => {
  await seed(page, ['bproad'], [31], []);
  await library(page);
  const before = await ledger(page), work = page.locator('[data-library-work="work:bproad"]');
  await expect(work.locator('[data-library-entry]:visible')).toHaveCount(1);
  await expect(work.locator('[data-variant]')).toHaveCount(0);
  await page.locator('#nqDashLibrarySort').selectOption('oldest');
  await expect(work).toHaveAttribute('data-library-year', '2025');
  await page.locator('[data-library-filter-toggle]').click();
  const rarity = page.locator('[data-library-rarity-filter="' + articles[31].raridade + '"]');
  await rarity.click();
  await page.locator('#nqDashLibrarySort').selectOption('recent');
  await expect(work.locator('[data-library-entry]:visible')).toHaveCount(1);
  await expect(work.locator('[data-variant]')).toHaveCount(0);
  await expect(work).toHaveAttribute('data-library-year', '2025');
  for (const year of ['2024', '2025']) {
    await page.locator('#nqDashLibrarySearch').fill(year);
    await expect(work).toBeVisible();
  }
  await rarity.click();
  await expect(work.locator('[data-library-entry]:visible')).toHaveCount(1);
  await expect(work.locator('[data-variant]')).toHaveCount(0);
  await expect(work).toHaveAttribute('data-library-year', '2025');
  expect(await ledger(page)).toEqual(before);
});

test('legacy library groups the publication and resolves an old favorite without unlocking the different body', async ({ page }) => {
  await seed(page, [], [22], ['__art_22', 'unrelated-legacy-key']);
  const before = await ledger(page);
  await page.evaluate(() => { (window as any).openDashboard = undefined; (window as any).openBibliotecaModal(); });
  const work = page.locator('[data-bib-work="work:dapa_ckd"]');
  await expect(work).toHaveCount(1);
  await expect(work.locator('.bib-card')).toHaveCount(1);
  await expect(work).not.toContainText('Fonte clínica');
  await expect(work.locator('[data-action="openBibResumo"]')).toHaveCount(1);
  await work.locator('[data-action="openBibResumo"]').click();
  await expect(page.locator('.bib-resumo-modal')).toContainText(articles[22].resumo);
  await page.keyboard.press('Escape');
  await page.evaluate(() => {
    const index = (0, eval)('_bibVisibleItems.findIndex(item => item._bibKey === "dapa")');
    (window as any).openBibResumo({ dataset: { itemIdx: String(index) } });
  });
  await expect(page.locator('.bib-resumo-modal')).toHaveCount(0);
  await expect(work.locator('.bib-fav-btn')).toHaveClass(/active/);
  await work.locator('.bib-fav-btn').click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('nq-bib-favorites')!))).toEqual(['unrelated-legacy-key']);
  expect((await ledger(page)).slice(0, 2)).toEqual(before.slice(0, 2));
});

test('all three real chest paths award the remaining unique scroll and retain the legacy index without extra credit', async ({ page }) => {
  await injectGameState(page, { gold: 1000, score: 1000, correctTotal: 15, chestsOpened: 2 }, { asGuest: true });
  await page.evaluate(() => (window as any).carregarDadosGrimorio());
  for (const method of ['_openChestDirect', 'openChest', 'claimChestReward']) {
    const result = await page.evaluate(method => {
      const w = window as any;
      const unlocked = (0, eval)('nefroArticles.map((_, index) => index).filter(index => ![14, 15, 22, 23].includes(index))');
      unlocked.push(22);
      (0, eval)('unlockedArticles = ' + JSON.stringify(unlocked) + '; chestCost = 100;');
      localStorage.setItem('unlockedArticles', JSON.stringify(unlocked));
      localStorage.setItem('nq-unlocked-refs', '["dapa"]');
      w.state.gold = 1000; w.state.score = 1000; w.state.chestsOpened = 2; w.state.gameOver = false;
      const random = Math.random;
      try { Math.random = () => 0; (0, eval)(method + '()'); } finally { Math.random = random; }
      return { unlocked: (0, eval)('unlockedArticles.slice()'), gold: w.state.gold, score: w.state.score,
        chests: w.state.chestsOpened, remaining: w.NQLibraryCatalog.availableArticleIndices((0, eval)('nefroArticles'), (0, eval)('unlockedArticles')),
        achievement: w.getGrimoireAchievementProgress() };
    }, method);
    expect(result.unlocked.at(-1)).toBe(15);
    expect(result.unlocked.filter((index: number) => index === 22)).toHaveLength(1);
    expect(result.unlocked.includes(14) || result.unlocked.includes(23)).toBe(false);
    expect(result.remaining).toEqual([]);
    expect(result.gold).toBe(method === 'claimChestReward' ? 1000 : 900);
    expect(result.score).toBe(1060);
    expect(result.chests).toBe(3);
    expect(result.achievement.complete).toBe(true);
    await expect(page.locator('#chestModal')).toHaveClass(/show/);
    await page.locator('#chestModal').getByRole('button', { name: 'Continuar', exact: true }).click();
  }
});

test('repaired MDRD work uses only the unlocked text and merges historical bookmarks on explicit removal', async ({ page }, info) => {
  await seed(page, [], [7], ['__art_122', '__art_132']);
  await library(page);
  const before = await ledger(page), work = page.locator('[data-library-work="work:mdrd_intervention_1994"]');
  await expect(work.locator('[data-library-entry]')).toHaveCount(1);
  await info.attach('mdrd-with-one-reading', { body: await work.screenshot(), contentType: 'image/png' });
  await work.locator('[data-library-read-key="__art_7"]').click();
  await expect(page.locator('.bib-resumo-modal')).toContainText(articles[7].resumo);
  for (const index of [122, 132]) await expect(page.locator('.bib-resumo-modal')).not.toContainText(articles[index].resumo);
  await page.keyboard.press('Escape');
  for (const index of [122, 132]) {
    await expect(work.locator('[data-library-read-key="__art_' + index + '"]')).toHaveCount(0);
    await page.evaluate(index => (window as any)._dashToggleArticle({ dataset: { libraryReadKey: '__art_' + index } }), index);
    await expect(page.locator('.bib-resumo-modal')).toHaveCount(0);
    await expect(work.locator('[data-library-key="__art_' + index + '"]')).toHaveCount(0);
  }
  await page.locator('[data-library-filter-toggle]').click();
  await page.locator('#nqDashLibraryDiscovery').selectOption('locked');
  await expect(work).toBeHidden();
  expect(await ledger(page)).toEqual(before);
  expect(await work.evaluate(node => node.getBoundingClientRect().right > window.innerWidth + 1)).toBe(false);
  await page.getByRole('tab', { name: 'Favoritos', exact: false }).click();
  await expect(work.locator('[data-library-entry]:visible')).toHaveCount(1);
  const oldFavorite = work.locator('[data-library-key]');
  await expect(oldFavorite).toHaveAttribute('aria-pressed', 'true');
  await oldFavorite.click();
  await expect(work).toBeHidden();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('nq-bib-favorites')!))).toEqual([]);
  await page.evaluate(() => (window as any)._dashToggleFavorite({ dataset: { libraryKey: '__art_122' } }));
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('nq-bib-favorites')!))).toEqual([]);
  expect((await ledger(page)).slice(0, 2)).toEqual(before.slice(0, 2));
});

test('repaired Captopril and FIDELIO metadata preserve independent source and scroll access', async ({ page }) => {
  await seed(page, ['fidelio_dkd'], [6], ['lewis_ieca_dn_1993', '__art_23']);
  await library(page);
  const before = await ledger(page), captopril = page.locator('[data-library-work="work:captopril_diabetic_nephropathy_1993"]');
  await expect(captopril.locator('[data-library-entry]')).toHaveCount(1);
  await expect(captopril.locator('[data-library-read-key="lewis_ieca_dn_1993"]')).toHaveCount(0);
  await captopril.locator('[data-library-read-key="__art_6"]').click();
  await expect(page.locator('.bib-resumo-modal')).toContainText(articles[6].resumo);
  await page.keyboard.press('Escape');
  const fidelio = page.locator('[data-library-work="work:fidelio_dkd"]');
  await expect(fidelio.locator('[data-library-entry]')).toHaveCount(1);
  await fidelio.locator('[data-library-read-key="fidelio_dkd"]').click();
  await expect(page.locator('.bib-resumo-modal')).toContainText(references.fidelio_dkd.resumo);
  await page.keyboard.press('Escape');
  await expect(fidelio.locator('[data-library-read-key="__art_15"]')).toHaveCount(0);
  await expect(fidelio.locator('[data-library-key="fidelio_dkd"]')).toHaveAttribute('aria-pressed', 'true');
  expect(await ledger(page)).toEqual(before);
  await page.evaluate(() => { (window as any).closeDashboard(); (window as any).openDashboard = undefined; (window as any).openBibliotecaModal(); });
  await page.evaluate(() => (window as any)._setBibFilter('favorites'));
  const legacy = page.locator('[data-bib-work="work:captopril_diabetic_nephropathy_1993"]');
  await expect(legacy.locator('.bib-card')).toHaveCount(1);
  await expect(legacy.locator('.bib-resumo-btn')).toBeEnabled();
  await legacy.locator('.bib-resumo-btn').click();
  await expect(page.locator('.bib-resumo-modal')).toContainText(articles[6].resumo);
  await expect(page.locator('.nqreader-notes')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.evaluate(() => {
    const index = (0, eval)('_bibVisibleItems.findIndex(item => item._bibKey === "lewis_ieca_dn_1993")');
    (window as any).openBibResumo({ dataset: { itemIdx: String(index) } });
  });
  await expect(page.locator('.bib-resumo-modal')).toHaveCount(0);
  expect(await ledger(page)).toEqual(before);
  await legacy.locator('.bib-fav-btn').click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('nq-bib-favorites')!))).toEqual(['__art_23']);
  expect((await ledger(page)).slice(0, 2)).toEqual(before.slice(0, 2));
});

test('retired CMV historical discovery and favorite never unlock TTS and stay separate from active works', async ({ page }, info) => {
  await seed(page, ['cmv_kdigo_tx'], [], ['cmv_kdigo_tx']);
  await library(page);
  const before = await ledger(page), allCount = await page.locator('#nqDashLibraryTab-all [data-library-count]').textContent();
  const notice = page.locator('[data-library-entry][data-library-retired="true"]');
  await expect(notice).toBeVisible();
  await expect(notice).toContainText('Referência retirada');
  await expect(notice).toContainText('Sua descoberta anterior continua registrada');
  await expect(notice.locator('[data-library-read-key]')).toBeDisabled();
  await page.evaluate(() => {
    for (const key of ['cmv_kdigo_tx', 'cmv_consensus_tts_2025']) (window as any)._dashToggleArticle({ dataset: { libraryReadKey: key } });
    (window as any).openRefResumo('cmv_kdigo_tx');
  });
  await expect(page.locator('.bib-resumo-modal')).toHaveCount(0);
  expect(await ledger(page)).toEqual(before);
  await page.locator('#nqDashLibrarySearch').fill('CMV');
  await expect(notice).toBeVisible();
  await expect(page.locator('#nqDashLibraryCollectionCount')).toContainText('1 registro histórico');
  await page.locator('[data-library-filter-toggle]').click();
  await page.locator('#nqDashLibraryDiscovery').selectOption('unlocked');
  await expect(notice).toBeVisible();
  await page.locator('#nqDashLibraryDiscovery').selectOption('locked');
  await expect(notice).toBeHidden();
  await page.getByRole('tab', { name: 'Favoritos', exact: false }).click();
  await expect(notice).toBeVisible();
  await expect(page.locator('#nqDashLibraryCollectionCount')).toContainText('0 obras favoritas');
  await info.attach('retired-cmv-historical-favorite', { body: await notice.screenshot(), contentType: 'image/png' });
  await notice.locator('[data-action="_dashToggleFavorite"]').click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('nq-bib-favorites')!))).toEqual([]);
  await page.evaluate(() => (window as any)._dashToggleFavorite({ dataset: { libraryKey: 'cmv_kdigo_tx' } }));
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('nq-bib-favorites')!))).toEqual([]);
  expect((await ledger(page)).slice(0, 2)).toEqual(before.slice(0, 2));
  await page.getByRole('tab', { name: 'Todos', exact: false }).click();
  await expect(page.locator('#nqDashLibraryTab-all [data-library-count]')).toHaveText(allCount!);
  await page.evaluate(() => {
    (window as any).closeDashboard(); (window as any).isAdminUser = () => true;
    (window as any).openDashboard({ tab: 'library' });
  });
  await expect(page.locator('[data-library-entry][data-library-retired="true"] [data-library-read-key]')).toBeDisabled();
  await page.evaluate(() => { (window as any)._dashToggleArticle({ dataset: { libraryReadKey: 'cmv_kdigo_tx' } }); (window as any).openRefResumo('cmv_kdigo_tx'); });
  await expect(page.locator('.bib-resumo-modal')).toHaveCount(0);
  expect((await ledger(page)).slice(0, 2)).toEqual(before.slice(0, 2));
});

test('retired CMV saved-question snapshot and legacy catalog block the invalid reader for guest and admin', async ({ page }, info) => {
  await seed(page, ['cmv_kdigo_tx'], [], ['cmv_kdigo_tx']);
  const before = await ledger(page);
  await injectGameState(page, { gold: 0 }, { asGuest: true });
  await page.evaluate(() => (window as any).carregarDadosGrimorio());
  await page.locator('#options .option').first().click();
  await expect(page.locator('#nextBtn')).toBeVisible();
  await seed(page, ['cmv_kdigo_tx'], [], ['cmv_kdigo_tx']);
  for (const admin of [false, true]) {
    await page.evaluate(({ admin, snapshot }) => {
      (window as any).isAdminUser = () => admin;
      (window as any).renderRefs(['cmv_kdigo_tx'], { cmv_kdigo_tx: snapshot });
      (window as any).openRefResumo('cmv_kdigo_tx');
    }, { admin, snapshot: retiredCmvSnapshot });
    const retired = page.locator('[data-ref-retired="true"]');
    await expect(retired).toBeVisible();
    await expect(retired).toContainText('Referência retirada');
    await expect(retired.locator('.ref-resumo-btn')).toBeDisabled();
    await expect(retired.locator('a, [data-action="_copyRefBtn"]')).toHaveCount(0);
    await expect(retired).not.toContainText(retiredCmvSnapshot.resumo);
    await expect(page.locator('.bib-resumo-modal')).toHaveCount(0);
    expect(await retired.evaluate(node => node.getBoundingClientRect().height)).toBeGreaterThan(60);
  }
  await info.attach('retired-source-in-saved-question', { body: await page.locator('[data-ref-retired="true"]').screenshot(), contentType: 'image/png' });
  await page.evaluate(() => { (window as any).isAdminUser = () => false; (window as any).openDashboard = undefined; (window as any).openBibliotecaModal(); });
  await page.evaluate(() => (window as any)._setBibFilter('favorites'));
  await page.locator('#bibSearch').fill('CMV');
  const historical = page.locator('[data-bib-work="content:cmv_kdigo_tx"]');
  await expect(historical).toBeVisible();
  await expect(historical).toContainText('HISTÓRICO');
  await expect(historical.locator('.bib-resumo-btn')).toBeDisabled();
  await page.evaluate(() => {
    const index = (0, eval)('_bibVisibleItems.findIndex(item => item._bibKey === "cmv_kdigo_tx")');
    (window as any).openBibResumo({ dataset: { itemIdx: String(index) } });
  });
  await expect(page.locator('.bib-resumo-modal')).toHaveCount(0);
  expect(await ledger(page)).toEqual(before);
  await historical.locator('.bib-fav-btn').click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('nq-bib-favorites')!))).toEqual([]);
  await page.evaluate(() => (window as any)._toggleBibFav('cmv_kdigo_tx'));
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('nq-bib-favorites')!))).toEqual([]);
  expect((await ledger(page)).slice(0, 2)).toEqual(before.slice(0, 2));
});

test('missing mandatory catalog blocks cached readers and chest claims, then recovers without losing the pending reward', async ({ page }, info) => {
  await injectGameState(page, { gold: 0 }, { asGuest: true });
  await page.evaluate(() => (window as any).carregarDadosGrimorio());
  await page.locator('#options .option').first().click();
  await expect(page.locator('#nextBtn')).toBeVisible();
  await seed(page, ['cmv_kdigo_tx', 'dapa'], [22], ['cmv_kdigo_tx', 'dapa']);
  await library(page);
  await expect(page.locator('[data-library-entry]').first()).toBeVisible();
  const catalog = '**/js/library-catalog.js*';
  const blockCatalog = () => page.route(catalog, route => route.abort());
  const restoreCatalog = async () => {
    // O carregador compartilha a tentativa em curso. Deixe a falha terminar
    // antes de liberar a rede, para não reaproveitá-la na recuperação.
    await expect(page.evaluate(() => (window as any).carregarDadosGrimorio()))
      .rejects.toThrow(/Não foi possível carregar .*library-catalog/);
    await page.unroute(catalog);
  };
  await blockCatalog();
  await page.evaluate(() => {
    const w = window as any; w.closeDashboard(); w.__catalog306 = w.NQLibraryCatalog;
    w.NQLibraryCatalog = undefined; w.state.gold = 1000; w.state.correctTotal = 15; w.state.chestsOpened = 2;
    (0, eval)('_queueChestReward(_captureChestRewardBinding(), performance.now())');
  });
  const before = await ledger(page);
  const resources = () => page.evaluate(() => ({ gold: (window as any).state.gold,
    score: (window as any).state.score, chests: (window as any).state.chestsOpened }));
  const oldResources = await resources();
  await page.evaluate(() => (window as any).openDashboard({ tab: 'library' }));
  await expect(page.locator('#nqDashboard')).toHaveAttribute('data-dashboard-state', 'error');
  await expect(page.locator('#nqDashboard')).toContainText('Não foi possível carregar o Grimório');
  await expect(page.locator('#nqDashboard [data-action="closeDashboard"]').first()).toBeEnabled();
  await expect(page.locator('[data-library-entry]')).toHaveCount(0);
  await page.evaluate(() => {
    const w = window as any;
    w._dashToggleArticle({ dataset: { libraryReadKey: 'dapa' } });
    w._dashToggleArticle({ dataset: { libraryReadKey: 'cmv_kdigo_tx' } });
    w.openRefResumo('cmv_kdigo_tx'); w.openRefResumo('dapa');
    w._dashToggleFavorite({ dataset: { libraryKey: 'dapa' } });
  });
  await expect(page.locator('.bib-resumo-modal')).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).getGrimoireAchievementProgress())).toMatchObject({ value: 0, target: 0, complete: false });
  await page.evaluate(snapshot => {
    const w = window as any; w.closeDashboard(); w.renderRefs(['cmv_kdigo_tx'], { cmv_kdigo_tx: snapshot });
  }, retiredCmvSnapshot);
  await expect(page.locator('#refs')).toContainText('Fontes indisponíveis neste momento');
  await expect(page.locator('#refs a, #refs [data-action]')).toHaveCount(0);
  await expect(page.locator('#options')).toBeVisible();
  await expect(page.locator('#nextBtn')).toBeEnabled();
  await page.locator('#refs').evaluate(node => node.scrollIntoView({ block: 'center' }));
  await info.attach('mandatory-catalog-unavailable', { body: await page.locator('#refs').screenshot(), contentType: 'image/png' });
  await page.evaluate(() => {
    const w = window as any; w.__dashboard306 = w.openDashboard; w.openDashboard = undefined; w.openBibliotecaModal();
  });
  await expect(page.locator('#bibList')).toContainText('O acervo não pôde ser carregado');
  await expect(page.locator('#bibList .bib-resumo-btn')).toHaveCount(0);
  await page.evaluate(() => {
    const w = window as any;
    w.openChest(); (0, eval)('_openChestDirect()'); w.claimChestReward(); w.triggerChestRewardPopup();
  });
  await expect(page.locator('#autoChestPopup')).toHaveCount(0);
  expect(await resources()).toEqual(oldResources);
  expect(await ledger(page)).toEqual(before);
  await restoreCatalog();
  await page.locator('#bibList [data-action="_bibTentarNovamente"]').click();
  await expect(page.locator('#bibList .bib-work').first()).toBeVisible();
  await page.evaluate(() => {
    const w = window as any; w.closeBibliotecaModal(); w.openDashboard = w.__dashboard306;
    document.querySelector<HTMLElement>('#nextBtn')!.focus(); window.dispatchEvent(new Event('pageshow'));
  });
  await expect(page.locator('#autoChestPopup')).toBeVisible();
  await blockCatalog();
  // Simule a perda no instante do clique, antes da delegação em document.
  // Se o catálogo sumisse antes, o observador poderia recolher o baú a tempo.
  const trigger = page.locator('#autoChestPopup .nqch-trigger');
  await trigger.evaluate(button => button.addEventListener('click', () => {
    (window as any).NQLibraryCatalog = undefined;
  }, { once: true }));
  await page.evaluate(() => { window.dispatchEvent(new Event('pageshow')); });
  await trigger.click();
  expect(await page.evaluate(() => !!(window as any).NQLibraryCatalog)).toBe(false);
  await expect(page.locator('#autoChestPopup')).toHaveCount(0);
  expect(await resources()).toEqual(oldResources);
  expect(await ledger(page)).toEqual(before);
  await restoreCatalog();
  await page.evaluate(async () => {
    await (window as any).carregarDadosGrimorio();
    document.querySelector<HTMLElement>('#nextBtn')!.focus(); window.dispatchEvent(new Event('pageshow'));
  });
  await expect(page.locator('#autoChestPopup')).toBeVisible();
  await blockCatalog();
  const opening = await page.evaluate(() => {
    const w = window as any;
    const popup = document.querySelector<HTMLElement>('#autoChestPopup')!;
    w._animateAndClaimChest(popup.querySelector('.nqch-trigger'));
    const busy = popup.querySelector('.nqch-dialog')?.getAttribute('aria-busy');
    w.NQLibraryCatalog = undefined;
    return busy;
  });
  expect(opening).toBe('true');
  await expect(page.locator('#autoChestPopup')).toHaveCount(0);
  expect(await resources()).toEqual(oldResources);
  expect(await ledger(page)).toEqual(before);
  await restoreCatalog();
  await page.evaluate(async () => {
    const w = window as any; await w.carregarDadosGrimorio();
    document.querySelector<HTMLElement>('#nextBtn')!.focus(); window.dispatchEvent(new Event('pageshow'));
    w.__random306 = Math.random; Math.random = () => 0;
  });
  await expect(page.locator('#autoChestPopup')).toBeVisible();
  await page.locator('#autoChestPopup .nqch-trigger').click();
  await expect(page.locator('#autoChestPopup')).toHaveCount(0);
  await expect(page.locator('#chestModal')).toHaveClass(/show/);
  await page.evaluate(() => { Math.random = (window as any).__random306; });
  expect((await resources()).chests).toBe(oldResources.chests + 1);
  await page.locator('#chestModal').getByRole('button', { name: 'Continuar', exact: true }).click();
  await page.locator('#nextBtn').click();
  await expect(page.locator('#options .option')).toHaveCount(4);
  await expect(page.locator('#options .option').first()).toBeEnabled();
});

test('current answer retains its published discovery while the library module is missing', async ({ page }) => {
  await injectGameState(page, { gold: 0 }, { asGuest: true });
  await seed(page, [], [], ['cmv_kdigo_tx']);
  await page.route('**/js/library-catalog.js*', route => route.abort());
  await page.evaluate(() => { (window as any).NQLibraryCatalog = undefined; });
  const correctIndex = await page.evaluate(() => (window as any).state.current.a);
  await page.locator('#options .option').nth(correctIndex).click();
  await expect(page.locator('#nextBtn')).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('nq-unlocked-refs')!))).toEqual(['dapa']);
  await page.evaluate(() => {
    (0, eval)('_unlockRefsFromQuestion(["forged", "cmv_kdigo_tx"], state.current.id)');
    (window as any).openRefResumo('dapa'); (window as any).openRefResumo('cmv_kdigo_tx');
  });
  await expect(page.locator('.bib-resumo-modal')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('nq-unlocked-refs')!))).toEqual(['dapa']);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('nq-bib-favorites')!))).toEqual(['cmv_kdigo_tx']);
  await page.locator('#nextBtn').click();
  await expect(page.locator('#options .option')).toHaveCount(4);
  await expect(page.locator('#options .option').first()).toBeEnabled();
  await expect(page.locator('#refs')).toContainText('Fontes indisponíveis neste momento');
});

test('ADA 13 só aparece uma vez com a edição anterior no leitor', async ({page}) => {
  await seed(page,['ada_idosos_2026','ada_older_adults_2027'],[],['ada_idosos_2026']);
  await library(page);
  const before = await ledger(page);
  const card = page.locator('[data-library-entry]:visible').filter({has:page.getByRole('heading',{name:/^Older Adults · 202[67]$/})});
  await expect(card).toHaveCount(1);
  await expect(card).toContainText('2027');
  await expect(card.locator('[data-library-key]')).toHaveAttribute('aria-pressed','true');
  await card.locator('[data-library-read-key]').click();
  const reader=page.locator('.bib-resumo-modal');
  await expect(reader).toContainText(references.ada_older_adults_2027.resumo);
  await reader.getByText('Edição anterior · 2026',{exact:true}).click();
  await expect(reader.locator('details[open]')).toContainText(references.ada_idosos_2026.resumo);
  await expect(reader.getByRole('link',{name:'Abrir edição de 2026'})).toHaveAttribute('href',references.ada_idosos_2026.url);
  await page.keyboard.press('Escape');
  expect(await ledger(page)).toEqual(before);
});
