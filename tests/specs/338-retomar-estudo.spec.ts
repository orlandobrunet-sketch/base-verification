import { test, expect, type Page } from '@playwright/test';

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });
test.beforeEach(async ({ page, context, baseURL }) => {
  const site = new URL(baseURL!);
  expect(['localhost', '127.0.0.1']).toContain(site.hostname);
  await context.route('**/*', route => new URL(route.request().url()).origin === site.origin &&
    route.request().method() === 'GET' ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await page.locator('#landingScreen [data-nq-experience=study]').click();
  await page.locator('[data-portal-route=guest]').click();
  await expect(page.locator('#directStudy')).toBeVisible();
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
}

test('Só estudo retoma a questão salva pelo teclado, inclusive após recarregar @webkit-rotas', async ({page}) => {
  await pause(page);
  const before = await saved(page), history = await stats(page);
  await page.reload({ waitUntil: 'domcontentloaded' });
  // A entrada pode aparecer por um instante enquanto o visitante é restaurado.
  await expect(page.locator('#directStudy')).toBeVisible();
  await expect(resume(page)).toContainText('Questão 2 de 2');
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
  await page.locator('#directStudy [data-nq-experience=journey]').click();
  await page.evaluate(() => (window as any).doneLoading());
  await expect(page.locator('#atriumMain')).toBeVisible();
  await expect(page.locator('#studyModePage')).toHaveCount(0);
  await page.locator('#atriumMain [data-nq-experience=study]').click();
  await expect(resume(page)).toContainText('Questão 2 de 2');
  expect(await saved(page)).toBe(before);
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
  const guest = page.locator('[data-portal-route=guest]');
  await expect(guest.or(resume(page)).filter({visible: true}).first()).toBeVisible();
  if (await guest.isVisible()) await guest.click();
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
    await page.locator('#directStudy [data-nq-experience=journey]').click();
    await page.evaluate(value => localStorage.setItem('nefroquest-study-state', value), raw);
    await page.locator('#atriumMain [data-nq-experience=study]').click();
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
