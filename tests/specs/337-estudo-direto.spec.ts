import { muteFirstVisit, chooseInitialMode, selectMode } from '../helpers/select-mode';
import { test, expect, type Page } from '@playwright/test';

test.use({ serviceWorkers: 'block', storageState: {cookies: [], origins: []} });
test.beforeEach(async ({ context, page, baseURL }) => {
  await muteFirstVisit(context);
  const site = new URL(baseURL!);
  expect(['localhost', '127.0.0.1']).toContain(site.hostname);
  await context.route('**/*', route => new URL(route.request().url()).origin === site.origin
    && route.request().method() === 'GET' ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await page.locator('[data-portal-route=guest]').waitFor();
});
async function guest(page: Page, study = false) {
  await page.locator('[data-portal-route=guest]').click();
  await chooseInitialMode(page, study ? 'study' : 'journey');
}
test('a prévia usa os pontos reais do painel e mantém a amostra incompleta aberta', async ({page}) => {
  await guest(page, true);
  const preview = page.locator('#directStudy .nq-atlas-preview');
  await expect(preview.locator('.nq-sector')).toHaveCount(7);
  await expect(preview.locator('.nqs-vertex')).toHaveCount(0);
  const populate = (count: number) => page.evaluate(count => {
    const app = window as any;
    const stats = app.getDetailedStats();
    stats.byCategory = Object.fromEntries(app.getCoreSkillsStats(stats).slice(0, count).map((skill: any, i: number) =>
      [skill.categories[0], {correct: [8,6,9,7,5,10,8][i], wrong: [2,4,1,3,5,0,2][i]}]));
    stats.totalQuestions = count * 10;
    app.saveDetailedStats(stats);
    window.dispatchEvent(new StorageEvent('storage', {key: 'nefroquest-detailed-stats'}));
  }, count);
  await populate(2);
  await expect(preview.locator('.nqs-vertex')).toHaveCount(0);
  await populate(3);
  await expect(preview.locator('.nqs-vertex')).toHaveCount(3);
  await expect(preview.locator('.nqs-profile-line')).toHaveCount(2);
  await expect(preview.locator('.nqs-profile-fill')).toHaveCount(0);
  await populate(7);
  const shape = await preview.locator('.nqs-profile-fill').getAttribute('points');
  await page.locator('#directStudy .nq-atlas-link').click();
  await expect(page.locator('#nqDashboard .nqs-profile-fill')).toHaveAttribute('points', shape!);
});

test('a prova abre direto e Voltar devolve o foco sem escolher um guardião @webkit-rotas', async ({page}) => {
  await guest(page, true);
  const exam = page.locator('#directStudy').getByRole('button', {name: /Prova simulada/});
  await exam.press('Enter');
  await expect(page.locator('#examPage #examQuestionCount')).toBeVisible();
  await page.locator('#examPage').getByRole('button', {name:'Voltar'}).click();
  await expect(exam).toBeFocused();
  await expect(page.locator('#atriumMain')).toBeHidden();
});

test('o link de estudo da Home leva ao Portal, a escolha vem após entrar e o Átrio permite trocar @webkit-rotas', async ({page}) => {
  await page.goto('/');
  const direct = page.locator('[data-cta=hero-study]');
  await expect(direct).toHaveAccessibleName('Modo Estudo');
  await expect(direct).toHaveAttribute('href', '/jogar/');
  await direct.click();
  await expect(page).toHaveURL(/\/jogar\/$/);
  await expect(page.locator('#nqModePicker')).toBeHidden();
  await expect(page.locator('#landingScreen [data-current-mode], #landingScreen [data-choose-mode]')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('nq-experience-v1'))).toBeNull();
  await guest(page, true);
  await selectMode(page, 'journey');
  await expect(page.locator('#atriumMain')).toBeFocused();
  await page.reload();
  await expect(page.locator('#atriumMain')).toBeVisible();
  await expect(page.locator('#nqModePicker')).toBeHidden();
  await selectMode(page, 'study');
  await expect(page.locator('#directStudy')).toBeVisible();
});

test('o modo é consumido uma vez e mantém os demais parâmetros', async ({ page }) => {
  await page.goto('/jogar/?modo=estudo&origem=teste#portalMain');
  await expect(page.locator('html')).toHaveAttribute('data-experience','study');
  await expect(page).toHaveURL(/\/jogar\/\?origem=teste#portalMain$/);
  await page.goto('/jogar/?modo=jogo&origem=teste');
  await expect(page.locator('html')).toHaveAttribute('data-experience','journey');
  await expect(page).toHaveURL(/\/jogar\/\?origem=teste$/);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-experience','journey');
  await page.locator('[data-portal-route=guest]').click();
  await expect(page.locator('#atriumMain')).toBeVisible();
  await expect(page.locator('#nqModePicker')).toBeHidden();
});

test('a escolha persiste sem eliminar a Jornada e o painel direto contém só o estudo', async ({ page }) => {
  await guest(page, true);
  await expect(page.locator('#atriumMain')).toBeHidden();
  await page.locator('#directStudy').getByRole('button', {name:/Competências/}).click();
  await expect(page.locator('#nqdPane-skills')).toBeVisible();
  await expect(page.locator('#nqdTab-ranking, #nqdTab-achievements, #nqdTab-mapa')).toHaveCount(0);
  await page.locator('#nqDashboard [data-action=closeDashboard]:visible').first().click();
  await page.reload({ waitUntil: 'domcontentloaded' });
  // O retorno deve acontecer sem um segundo clique em Entrar como visitante.
  await expect(page.locator('#directStudy')).toBeVisible();
  await expect(page.locator('#nqModePicker')).toBeHidden();
  await selectMode(page, 'journey');
  await expect(page.locator('#atriumMain')).toBeVisible();
  await expect(page.locator('#directStudy')).toBeHidden();
});
test('voltar do Estudo direcionado restaura o acesso aos modos pelo teclado', async ({page}) => {
  await guest(page);
  const modes = page.locator('[data-atrium-route=modes]');
  await modes.focus();
  await page.keyboard.press('Enter');
  const panel = page.locator('#atriumModesPanel');
  await expect(panel.locator('[data-mode-route=directed]')).toBeFocused();
  await expect(panel.locator('[data-mode-route=balance]')).toBeHidden();
  await page.keyboard.press('Enter');
  await expect(page.locator('#nqdDirectedTitle')).toBeFocused();
  await page.locator('.nqd-directed [data-action=closeDashboard]').click();
  await expect(modes).toBeFocused();
  await expect(panel).toBeHidden();
});
async function holdStudyCatalog(page: Page) {
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  let loading = false;
  await page.route('**/data/question-revision-history.js*', async route => {
    loading = true;
    await wait;
    await route.continue();
  });
  return { release, pending: () => expect.poll(() => loading).toBe(true) };
}
test('clique duplo na área durante o carregamento abre uma única sessão', async ({ page }) => {
  const catalog = await holdStudyCatalog(page);
  await guest(page, true);
  await page.locator('#directStudy [data-action=openDirectedStudy]').click();
  const area = page.locator('#nqdPane-mapa .nqd-map-area [data-action=_dashTrainCategories]').first();
  try {
    await area.click();
    await catalog.pending();
    await area.dispatchEvent('click');
    await expect(page.locator('#studyModePage')).toHaveCount(0);
  } finally {
    catalog.release();
  }
  await expect(page.locator('#studyOptions button').first()).toBeVisible();
  await expect(page.locator('[data-study-confirm-start]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Pausar e voltar' }).click();
  await expect(page.locator('#nqdPane-mapa')).toBeVisible();
});
test('Retomar na Visão geral exige nova escolha se outra aba trocou a sessão', async ({ page, context }) => {
  const area = (tab: Page, index: number) =>
    tab.locator('#nqdPane-mapa .nqd-map-area [data-action=_dashTrainCategories]').nth(index);
  const pause = async (tab: Page) => {
    await tab.getByRole('button', { name: 'Pausar e voltar' }).click();
    await expect(tab.locator('#nqdPane-mapa')).toBeVisible();
  };
  await guest(page, true);
  await page.locator('#directStudy [data-action=openDirectedStudy]').click();
  await area(page, 0).click();
  await page.locator('#studyOptions button').first().click();
  await pause(page);
  await page.locator('.nqd-directed .nqd-back').click();
  await page.locator('#directStudy nav button:has-text("Visão geral")').click();
  const recommendation = page.locator('#nqdPane-overview .nqd-next-action');
  const resume = recommendation.locator('[data-action=_dashContinueStudy]');
  await expect(recommendation).toContainText('Retomar 19 questões restantes');

  const other = await context.newPage();
  await other.goto('/jogar/');
  await other.locator('#directStudy [data-action=openDirectedStudy]').click();
  await area(other, 1).click();
  await other.locator('[data-study-confirm-start]').click();
  await expect(other.locator('#studyOptions button').first()).toBeVisible();
  const question = await other.locator('#studyQuestionArea').innerText();
  await pause(other);
  const saved = () => page.evaluate(() => localStorage.getItem('nefroquest-study-state'));
  const replacement = await saved();
  expect(replacement).toBeTruthy();
  await page.bringToFront();
  await resume.click();
  await expect(recommendation).toContainText('Retomar 20 questões restantes');
  await expect(recommendation.getByRole('status')).toContainText('A sessão mudou');
  await expect(page.locator('#studyModePage')).toHaveCount(0);
  expect(await saved()).toBe(replacement);
  await expect(resume).toBeFocused();
  await resume.click();
  await expect(page.locator('#studyOptions button').first()).toBeVisible();
  expect(await page.locator('#studyQuestionArea').innerText()).toBe(question);
});
test('Retomar confere novamente a sessão se outra aba a remove durante o download', async ({ page, context }) => {
  await guest(page, true);
  await page.locator('#directStudy [data-action=openDirectedStudy]').click();
  await page.locator('#nqdPane-mapa .nqd-map-area [data-action=_dashTrainCategories]').first().click();
  await page.getByRole('button', { name: 'Pausar e voltar' }).click();
  await expect(page.locator('#nqdPane-mapa')).toBeVisible();
  const other = await context.newPage();
  const catalog = await holdStudyCatalog(other);
  await other.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await other.locator('#directStudy nav button:has-text("Visão geral")').click();
  const recommendation = other.locator('#nqdPane-overview .nqd-next-action');
  try {
    await recommendation.locator('[data-action=_dashContinueStudy]').click();
    await catalog.pending();
    await page.evaluate(() => localStorage.removeItem('nefroquest-study-state'));
  } finally {
    catalog.release();
  }
  await expect(recommendation.getByRole('status')).toContainText('A sessão mudou');
  await expect(recommendation.locator('[data-action=openDirectedStudy]')).toBeFocused();
  await expect(other.locator('#studyModePage')).toHaveCount(0);
  expect(await other.evaluate(() => localStorage.getItem('nefroquest-study-state'))).toBeNull();
});
test('estudar uma área fora do painel, acertar, descobrir e voltar à escolha de áreas', async ({ page }) => {
  await guest(page, true);
  await page.locator('#directStudy .nq-study-primary').click();
  await expect(page.locator('#nqdPane-mapa h1')).toHaveText('Estudo direcionado');
  await expect(page.locator('#nqdTab-overview')).toHaveCount(0);
  await page.locator('#nqdPane-mapa [data-action="_dashTrainCategories"]').first().click();
  const options = page.locator('#studyModePage .study-option-btn');
  await expect(options.first()).toBeVisible();
  const { index, refs } = await page.evaluate(() => {
    const q = (0, eval)('studyModeQuestions[studyModeIndex]');
    const index = (0, eval)('_studyPresentations[studyModeIndex].a');
    return { index, refs: q.refs as string[] };
  });
  await options.nth(index).click();
  await expect(page.locator('#studyFeedback')).toBeVisible();
  expect(refs?.length).toBeGreaterThan(0);
  expect(await page.evaluate(() => [...(0, eval)('_getUnlockedRefs()')])).toEqual(expect.arrayContaining(refs));
  await page.locator('#studyModePage [data-action="exitStudyMode"]').first().click();
  await expect(page.locator('#nqdPane-mapa')).toBeVisible();
  await page.locator('.nqd-directed .nqd-back').click();
  await page.locator('#directStudy nav button:has-text("Biblioteca")').click();
  const unlocked = page.locator('.nqd-reading-header p');
  await expect(unlocked).toHaveText(/^[1-9]\d* obras? liberadas?$/);
  const favorite = page.locator('[data-library-item]:visible [data-action="_dashToggleFavorite"]').first();
  const key = await favorite.getAttribute('data-library-key');
  await favorite.click();
  await page.locator('#nqDashLibraryTab-favorites').click();
  await expect(page.locator('#nqDashLibraryTab-favorites [data-library-count]')).toHaveText('1');
  await expect(page.locator('[data-library-item]:visible [data-library-key][aria-pressed=true]')).toHaveAttribute('data-library-key', key!);
});
test('Biblioteca no Modo Estudo filtra obras, limpa o acesso e preserva a busca @webkit-rotas', async ({ page }) => {
  await guest(page, true);
  await page.locator('#directStudy nav button:has-text("Biblioteca")').click();
  const pane = page.locator('#nqdPane-library');
  const search = pane.locator('#nqDashLibrarySearch');
  const count = pane.locator('#nqDashLibraryCollectionCount');
  const toggle = pane.locator('[data-library-filter-toggle]');
  const theme = pane.locator('#nqDashLibraryFilter');
  const access = pane.locator('#nqDashLibraryDiscovery');
  const clear = pane.locator('[data-library-clear-filter]');
  const empty = pane.locator('#nqDashLibraryNoResults');
  await expect(pane.locator('h1')).toHaveText('Biblioteca');
  await expect(count).toHaveClass(/nqd-sr-only/);
  await toggle.click();
  await expect(pane.locator('#nqDashLibraryFilters')).not.toContainText(/raridade/i);
  await expect(pane.locator('[data-library-rarity-filter], #nqDashExploreHint')).toHaveCount(0);
  await expect(clear).toBeHidden();
  await access.selectOption('unlocked');
  await expect(count).not.toHaveClass(/nqd-sr-only/);
  await expect(empty).toContainText('Nenhuma obra liberada ainda');
  await expect(toggle).toHaveAttribute('data-filter-active', 'true');
  await pane.locator('#nqDashLibraryTab-favorites').click();
  await expect(empty).toContainText('Nenhum favorito ainda');
  await expect(toggle).toBeHidden();
  await pane.locator('#nqDashLibraryTab-all').click();
  await expect(access).toHaveValue('unlocked');
  await theme.selectOption({ index: 1 });
  await search.fill('Chronic Kidney Disease and Risk Management');
  await expect(empty).toContainText('Nenhum resultado');
  await clear.click();
  await expect(theme).toBeFocused();
  await expect(theme).toHaveValue('all');
  await expect(access).toHaveValue('all');
  await expect(clear).toBeHidden();
  await expect(search).toHaveValue('Chronic Kidney Disease and Risk Management');
  await expect(count).toContainText('nesta busca');
  await expect(empty).toBeHidden();
  const work = pane.locator('[data-library-work]:not([hidden])').first();
  await expect(work.locator('[data-library-entry]:not([hidden])')).toHaveCount(1);
  await expect(work.locator('[data-library-entry]:not([hidden]) [data-library-read-key]')).toBeDisabled();
  await page.locator('#nqDashboard [data-action=closeDashboard]:visible').first().click();
  await selectMode(page, 'journey');
  await page.locator('#atriumMain').waitFor();
  await page.evaluate(() => (window as any).openDashboard({ tab: 'library' }));
  await expect(pane.locator('h1')).toHaveText('Grimório');
  await toggle.click();
  await expect(pane.locator('[data-library-rarity-filter]').first()).toBeVisible();
});
test('a Câmara exige o direito na conta e se fecha quando ele é revogado', async ({ page }) => {
  await guest(page);
  const setAccount = (permission: boolean) => page.evaluate(value => {
    (window as any).authUser = { id: 'fixture', app_metadata: { chamber_all_cases: value } };
    (window as any).showAcidBaseMinigame();
  }, permission);
  await setAccount(false);
  await expect(page.locator('#acidBaseOverlay')).toHaveCount(0);
  await expect(page.locator('[data-mode-route=balance]:visible')).toHaveCount(0);
  await setAccount(true);
  await expect(page.locator('#acidBaseOverlay')).toBeVisible();
  await setAccount(false);
  await expect(page.locator('#acidBaseOverlay')).toHaveCount(0);
  await expect(page.locator('[data-showcase-slide=balance]:visible')).toHaveCount(0);
});
test('o painel recomenda uma ação e exibe diretamente o ranking e as conquistas', async ({page}) => {
  await guest(page);
  await page.evaluate(() => (window as any).openDashboard());
  await expect(page.locator('#nqdTab-mapa')).toHaveCount(0);
  await expect(page.locator('#nqdPane-overview .nqd-next-action')).toHaveCount(1);
  await page.locator('#nqdTab-ranking').click();
  const ranking = page.locator('#nqdPane-ranking');
  await expect(ranking).toBeVisible();
  await expect(ranking.locator('input, [role=tab]')).toHaveCount(0);
  await expect(ranking).not.toContainText(/ultrapassar a posição|Melhor partida|Compare seu resultado/);
  await page.locator('#nqdTab-achievements').click();
  await expect(page.locator('#nqdPane-achievements')).not.toContainText('Sua galeria de troféus');
});
test('uma ficha por publicação, com edição e referência original @webkit-rotas', async ({page}) => {
  await guest(page);
  await page.evaluate(async () => {
    (window as any).isAdminUser = () => true;
    await (window as any).openDashboard({tab: 'library'});
  });
  const search = page.locator('#nqDashLibrarySearch');
  await search.fill('Chronic Kidney Disease and Risk Management');
  const work = page.locator('[data-library-work]:not([hidden])').first();
  const entry = work.locator('[data-library-entry]:not([hidden])');
  await expect(entry).toHaveCount(1);
  await expect(entry.locator('h3')).toHaveText('Chronic Kidney Disease and Risk Management · 2027');
  const reader = entry.locator('[data-library-read-key]');
  await expect(work.locator('[data-variant]')).toHaveCount(0);
  await expect(work).not.toContainText('Fonte clínica');
  await expect(work.locator('[data-library-entry]')).toHaveCount(1);
  await reader.click();
  const modal = page.locator('.bib-resumo-modal');
  await expect(modal.locator('.nqreader-resumo')).toBeVisible();
  await expect(modal.locator('.nqreader-notes')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(reader).toBeFocused();
  await entry.locator('.nqd-library-full-title summary').click();
  await expect(entry.locator('.nqd-library-full-title p')).toContainText('Standards of Care in Diabetes');
  await search.fill('Older Adults: Standards of Care in Diabetes');
  await expect(page.locator('[data-library-entry]:not([hidden]) h3')).toHaveText(['Older Adults · 2027', 'Older Adults · 2026']);
  await search.fill('Guideline on the Primary Prevention of Cardiovascular');
  await expect(page.locator('[data-library-work]:not([hidden]) [data-library-entry]:not([hidden]) h3').first()).toHaveText('Prevenção primária de doenças cardiovasculares');
});

test('busca pelas legendas da Biblioteca mantém os filtros e o bloqueio dos resumos', async ({ page }) => {
  await guest(page, true);
  await page.locator('#directStudy nav button:has-text("Biblioteca")').click();
  const pane = page.locator('#nqdPane-library');
  const search = pane.locator('#nqDashLibrarySearch');
  await pane.locator('[data-library-filter-toggle]').click();
  const access = pane.locator('#nqDashLibraryDiscovery');
  await access.selectOption('locked');
  const entries = pane.locator('[data-library-work]:not([hidden]) [data-library-entry]:not([hidden])');
  await search.fill('ADA · Cap. 11');
  const chapter = entries.filter({ hasText: 'Chronic Kidney Disease and Risk Management · 2027' });
  await expect(chapter).toContainText('ADA · Cap. 11');
  await expect(chapter.locator('[data-library-read-key]')).toBeDisabled();
  await access.selectOption('unlocked');
  await expect(entries).toHaveCount(0);
  await access.selectOption('locked');
  await search.fill('Diretriz');
  const recommendation = entries.filter({ hasText: 'EXTRIP — Methanol Poisoning Recommendations' });
  await expect(recommendation.locator('small')).toContainText('Diretriz');
  await search.fill('https://doi.org/10.1056/NEJMoa2024816');
  await expect(entries).toHaveCount(1);
  await expect(entries.locator('[data-library-read-key]')).toBeDisabled();
  await expect(access).toHaveValue('locked');
});

test('o convite do Oráculo para visitante no Modo Estudo mantém o foco no estudo', async ({ page }) => {
  await guest(page, true);
  await page.locator('#directStudy [data-action=openDirectedStudy]').click();
  await page.locator('#nqdPane-mapa [data-action="_dashTrainCategories"]').first().click();
  const options = page.locator('#studyModePage .study-option-btn');
  await expect(options.first()).toBeVisible();
  const correct = await page.evaluate(() => (0, eval)('_studyPresentations[studyModeIndex].a'));
  await options.nth(correct === 0 ? 1 : 0).click();
  await page.locator('#studyFeedback [data-action=openMentorModal]').click();
  const invite = page.locator('#oraclePage .mentor-access-panel');
  await expect(invite).toBeVisible();
  await expect(invite).not.toContainText(/ranking|jogo|jornada/i);
  await expect(invite.getByRole('button', {name: 'Criar conta gratuita'})).toBeVisible();
  await expect(invite.getByRole('button', {name: 'Fazer login'})).toBeVisible();
  await page.locator('#oraclePage .nq-oracle-back').click();
  await expect(page.locator('#studyFeedback')).toBeVisible();
});
