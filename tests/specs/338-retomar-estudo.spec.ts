import { muteFirstVisit, chooseInitialMode, selectMode } from '../helpers/select-mode';
import { test, expect, type Page } from '@playwright/test';

test.use({ serviceWorkers: 'block', storageState: {cookies: [], origins: []}, contextOptions: { reducedMotion: 'reduce' } });
test.beforeEach(async ({ page, context, baseURL }) => {
  await muteFirstVisit(context);
  const site = new URL(baseURL!);
  expect(['localhost', '127.0.0.1']).toContain(site.hostname);
  await context.route('**/*', route => new URL(route.request().url()).origin === site.origin &&
    route.request().method() === 'GET' ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await page.locator('[data-portal-route=guest]').click();
  await chooseInitialMode(page, 'study');
  await expect(page.locator('#studyDeskResume')).toBeHidden();
});

const saved = (page: Page) => page.evaluate(() => localStorage.getItem('nefroquest-study-state'));
const stats = (page: Page) => page.evaluate(() => localStorage.getItem('nefroquest-detailed-stats'));
const resume = (page: Page) => page.locator('#studyDeskResume');
const directed = (page: Page) => page.locator('#directStudy [data-action=openDirectedStudy]');
async function pause(page: Page, last = false) {
  await page.evaluate(async () => {
    await (window as any).startFreeStudyMode();
    (0, eval)('_requestStudyStart({questions:studyModeQuestions.slice(0, 2), title:"Livre", completedRaw:_studySavedRaw})');
  });
  const answer = () => page.locator('#studyOptions button').first().click();
  await answer();
  if (last) {
    await page.getByRole('button', { name: 'Próxima Questão' }).click();
    await answer();
    await expect(page.getByRole('button', { name: 'Ver Resultados' })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Pausar e voltar' }).click();
  await expect(resume(page)).toBeVisible();
  const meter = resume(page).getByRole('progressbar', {name:'Questões respondidas'});
  await expect(meter).toHaveJSProperty('max', 2);
  await expect(meter).toHaveJSProperty('value', last ? 2 : 1);
}

test('Modo Estudo retoma a questão salva pelo teclado, inclusive após recarregar @webkit-rotas', async ({page}) => {
  await pause(page);
  const before = await saved(page), history = await stats(page);
  await page.reload({ waitUntil: 'domcontentloaded' });
  // A entrada pode aparecer por um instante enquanto o visitante é restaurado.
  await expect(page.locator('#directStudy')).toBeVisible();
  await expect(resume(page)).toContainText('Você respondeu 1 de 2');
  await expect(directed(page)).toBeVisible();
  await expect(page.locator('#directStudy .nq-study-primary:visible')).toHaveCount(1);
  // Uma carga lenta pode disparar pageshow depois do primeiro toque.
  await page.evaluate(() => {
    const w = window as any;
    const load = w._loadTopics;
    w._loadTopics = async () => {
      w._loadTopics = load;
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false }));
      return load();
    };
  });
  await resume(page).press('Enter');
  await expect(page.locator('#studyOptions button').first()).toBeVisible({ timeout: 12_000 });
  await expect(page.locator('#nqDashboard')).toHaveCount(0);
  expect(await page.evaluate(() => (0, eval)('studyModeIndex'))).toBe(1);
  expect(await stats(page)).toBe(history);
  expect(await saved(page)).toBe(before);
  await page.getByRole('button', { name: 'Pausar e voltar' }).click();
  await expect(resume(page)).toBeFocused();
  await directed(page).click();
  await expect(page.locator('#nqdPane-mapa')).toBeVisible();
});

test('última resposta abre a correção, sem repetir a contagem @webkit-rotas', async ({page}) => {
  await pause(page, true);
  const before = await stats(page);
  await expect(resume(page)).toContainText('Ver última correção');
  await resume(page).click();
  await expect(page.locator('#studyFeedback')).toBeVisible();
  await page.getByRole('button', { name: 'Ver Resultados' }).click();
  expect(await stats(page)).toBe(before);
});

test('trocar de modo durante a espera cancela a retomada e mantém a sessão', async ({page}) => {
  await pause(page);
  const before = await saved(page);
  await page.evaluate(() => {
    const w = window as any;
    w._loadTopics = () => new Promise(resolve => { w.doneLoading = resolve; });
  });
  await resume(page).click();
  await expect(resume(page)).toHaveAttribute('aria-busy','true');
  await selectMode(page, 'journey');
  await page.evaluate(() => (window as any).doneLoading());
  await expect(page.locator('#atriumMain')).toBeVisible();
  await expect(page.locator('#studyModePage')).toHaveCount(0);
  await selectMode(page, 'study');
  await expect(resume(page)).toContainText('Você respondeu 1 de 2');
  expect(await saved(page)).toBe(before);
});

test('o seletor tem prioridade quando a retomada termina antes da escolha @webkit-rotas', async ({page}) => {
  await pause(page);
  const before = await saved(page), history = await stats(page);
  await page.evaluate(() => {
    const w = window as any, load = w._loadTopics;
    w._loadTopics = () => new Promise(resolve => {
      w._loadTopics = load;
      w.doneLoading = resolve;
    });
  });
  await resume(page).click();
  await expect(resume(page)).toHaveAttribute('aria-busy', 'true');
  await page.locator('#directStudy [data-choose-mode]').click();
  const dialog = page.locator('#nqModePicker');
  await expect(dialog).toBeVisible();
  await page.evaluate(() => (window as any).doneLoading());
  await expect(resume(page)).not.toHaveAttribute('aria-busy', 'true');
  await expect(page.locator('#studyModePage')).toHaveCount(0);
  await dialog.locator('[data-mode-option=journey]').click();
  await expect(page.locator('#atriumMain')).toBeVisible();
  await selectMode(page, 'study');
  await expect(page.locator('#directStudy [role=status]')).toBeEmpty();
  await expect(resume(page)).toContainText('Você respondeu 1 de 2');
  await resume(page).click();
  await expect(page.locator('#studyOptions button').first()).toBeVisible();
  expect(await saved(page)).toBe(before);
  expect(await stats(page)).toBe(history);
});

test('depois de 30 dias retoma a última correção sem duplicar estatísticas @webkit-rotas', async ({page}) => {
  await pause(page, true);
  const original = await page.evaluate(() => {
    const key = 'nefroquest-study-state';
    const state = JSON.parse(localStorage.getItem(key)!);
    state.savedAt = Date.now() - 30 * 86400000;
    const raw = JSON.stringify(state);
    localStorage.setItem(key, raw);
    return raw;
  });
  const history = await stats(page);
  await page.reload({waitUntil: 'domcontentloaded'});
  await expect(page.locator('#directStudy')).toBeVisible();
  await expect(resume(page)).toContainText('Ver última correção');
  expect(await saved(page)).toBe(original);
  await resume(page).click();
  await expect(page.locator('#studyFeedback')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ver Resultados' })).toBeVisible();
  expect(await stats(page)).toBe(history);
  expect(await saved(page)).toBe(original);
});

test('uma sessão futura, inválida ou encerrada não toma o lugar de Estudo direcionado', async ({page}) => {
  const old = {questions: ['stored'], index: 0, savedAt: Date.now() + 25 * 3600000};
  for (const raw of ['{', JSON.stringify(old), JSON.stringify({...old, savedAt: Date.now(), index: 1}),
    JSON.stringify({...old, savedAt: Date.now(), presentationVersion: 1, presentations: []})]) {
    await selectMode(page, 'journey');
    await page.evaluate(value => localStorage.setItem('nefroquest-study-state', value), raw);
    await selectMode(page, 'study');
    await expect(resume(page)).toBeHidden();
    await expect(directed(page)).toHaveClass(/nq-study-primary/);
    expect(await saved(page)).toBe(raw);
  }
});

test('alteração em outra aba durante a carga preserva a cópia mais recente', async ({page, context}) => {
  const other = await context.newPage();
  await other.goto('/version.json');
  await page.bringToFront();
  await pause(page);
  await page.evaluate(() => {
    const w = window as any;
    w._loadTopics = () => new Promise(resolve => { w.finishLoading = resolve; });
  });
  await resume(page).click();
  await expect(resume(page)).toHaveAttribute('aria-busy', 'true');
  const replacement = await other.evaluate(() => {
    const key = 'nefroquest-study-state', saved = JSON.parse(localStorage.getItem(key)!);
    saved.savedAt = Date.now();
    const raw = JSON.stringify(saved);
    localStorage.setItem(key, raw);
    return raw;
  });
  await expect(page.locator('#directStudy [role=status]')).toContainText('outra aba');
  await page.evaluate(() => (window as any).finishLoading());
  await expect(page.locator('#studyModePage')).toHaveCount(0);
  expect(await saved(page)).toBe(replacement);
});

test('falha de conexão mantém a sessão e permite tentar de novo', async ({page}) => {
  await pause(page);
  const before = await saved(page);
  await page.evaluate(() => {
    const w = window as any;
    const load = w._loadTopics;
    w._loadTopics = async () => { w._loadTopics = load; throw new Error('offline'); };
  });
  await resume(page).click();
  await expect(page.locator('#directStudy [role=status]')).toContainText('Tente novamente');
  await expect(resume(page)).not.toHaveAttribute('aria-busy', 'true');
  expect(await saved(page)).toBe(before);
  await resume(page).click();
  await expect(page.locator('#studyOptions button').first()).toBeVisible();
});

test('Visão geral desconta a resposta atual e retoma a correção após recarregar', async ({ page }) => {
  await page.evaluate(() => (window as any).startFreeStudyMode());
  await page.locator('#studyOptions button').first().waitFor();
  const wrong = await page.evaluate(() => (0, eval)('_studyPresentations[studyModeIndex].a') === 0 ? 1 : 0);
  await page.locator('#studyOptions button').nth(wrong).click();
  const feedback = page.locator('#studyFeedback');
  const reflection = feedback.locator('.nq-study-reflection');
  await expect(reflection).toHaveCount(1);
  const correction = await feedback.locator('.nq-study-feedback-card').innerText();
  const actions = await feedback.locator('.nq-study-feedback-actions').innerText();
  const before = await saved(page), history = await stats(page);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(resume(page)).toContainText('Você respondeu 1 de 20');
  await page.locator('#directStudy nav button:has-text("Visão geral")').click();
  await expect(page.locator('#nqdPane-overview .nqd-next-action')).toContainText('Retomar 19 questões restantes');
  await page.getByRole('button', { name: 'Retomar estudo' }).click();
  await expect(page.locator('#studyFeedback')).toBeVisible();
  expect(await feedback.locator('.nq-study-feedback-card').innerText()).toBe(correction);
  expect(await feedback.locator('.nq-study-feedback-actions').innerText()).toBe(actions);
  await expect(reflection).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('nefroquest-error-reasons'))).toBeNull();
  expect(await saved(page)).toBe(before);
  expect(await stats(page)).toBe(history);
  await page.getByRole('button', { name: 'Próxima Questão' }).click();
  expect(await page.evaluate(() => (0, eval)('studyModeIndex'))).toBe(1);
});

test('Modo Estudo mantém Competências e Visão geral quando a Biblioteca falha e permite tentar de novo @webkit-rotas', async ({ page }) => {
  await page.route('**/data/articles.js*', route => route.abort());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('#directStudy').getByRole('button', { name: /Competências/ }).click();
  await expect(page.locator('#nqdPane-skills')).toBeVisible();
  await expect(page.locator('#nqDashLibraryList')).toHaveCount(0);
  await page.locator('#nqdTab-library').click();
  const library = page.locator('#nqdPane-library');
  await expect(library.getByRole('alert')).toContainText('Não foi possível carregar a Biblioteca');
  await page.locator('#nqdTab-overview').click();
  await expect(page.locator('#nqdPane-overview .nqd-next-action')).toBeVisible();
  await page.unroute('**/data/articles.js*');
  await page.locator('#nqdTab-library').click();
  await library.getByRole('button', { name: 'Tentar novamente' }).click();
  const search = library.locator('#nqDashLibrarySearch');
  await search.fill('nenhumaobraexistente');
  await expect(library.locator('#nqDashLibraryNoResults')).toBeVisible();
  await page.locator('#nqdTab-skills').click();
  await page.locator('#nqdTab-library').click();
  await expect(search).toHaveValue('nenhumaobraexistente');
  await search.clear();
  await expect(library.locator('[data-library-entry]:visible').first()).toBeVisible();
});

test('Biblioteca lenta permite trocar de aba e descarta a resposta se mudar o leitor', async ({ page }) => {
  // Isole a carga do painel do download ocioso e do primeiro clique de visitante.
  await page.addInitScript(() => { window.requestIdleCallback = () => 1; });
  let requests = 0, release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/data/refs.js*', async route => {
    requests++;
    await gate;
    await route.continue();
  });
  try {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('#directStudy nav button:has-text("Visão geral")').click();
    await expect(page.locator('#nqdPane-overview')).toBeVisible();
    expect(requests).toBe(0);
    await page.locator('#nqdTab-library').click();
    await expect(page.locator('#nqdPane-library [role=status]')).toContainText('Carregando');
    await expect.poll(() => requests).toBe(1);
    await page.locator('#nqdTab-skills').click();
    await expect(page.locator('#nqdPane-skills')).toBeVisible();
    await page.locator('#nqdTab-library').click();
    expect(requests).toBe(1);
    await page.evaluate(() => { (window as any).authUser = { id: 'outro-leitor' }; });
  } finally {
    release();
  }
  await expect(page.locator('#nqDashboard')).toHaveCount(0);
  await expect(page.locator('#directStudy')).toBeVisible();
});

test('Biblioteca restaura o ponto de leitura ao voltar de Competências e limpa a posição ao mudar de perfil @webkit-rotas', async ({ page }) => {
  const main = page.locator('#nqDashboard .nqd-main');
  const search = page.locator('#nqDashLibrarySearch');
  const pos = () => main.evaluate(el => el.scrollTop);
  const open = async () => {
    await page.locator('#directStudy nav button:has-text("Biblioteca")').click();
    await expect(search).toBeVisible();
  };
  await open();
  await search.fill('20');
  const work = page.locator('#nqdPane-library [data-library-work]:visible').nth(16);
  await expect(work).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await work.scrollIntoViewIfNeeded();
  const before = await pos();
  expect(before).toBeGreaterThan(300);
  await page.locator('#nqdTab-skills').click();
  await expect(page.locator('#nqdPane-skills')).toBeVisible();
  await expect.poll(pos).toBe(0);
  await page.locator('#nqdTab-library').click();
  await expect(search).toHaveValue('20');
  await expect.poll(pos).toBeCloseTo(before, 0);
  await page.evaluate(() => { (window as any).authUser = { id: 'novo-leitor' }; });
  await expect(page.locator('#nqDashboard')).toHaveCount(0);
  await open();
  await expect(search).toHaveValue('');
  await expect.poll(pos).toBe(0);
});
