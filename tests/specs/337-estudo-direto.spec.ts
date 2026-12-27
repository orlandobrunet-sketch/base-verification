import { test, expect, type Page } from '@playwright/test';

test.use({ serviceWorkers: 'block' });
test.beforeEach(async ({ context, page, baseURL }) => {
  const site = new URL(baseURL!);
  expect(['localhost', '127.0.0.1']).toContain(site.hostname);
  await context.route('**/*', route => new URL(route.request().url()).origin === site.origin
    && route.request().method() === 'GET' ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await page.locator('[data-portal-route=guest]').waitFor();
});
async function guest(page: Page, study = false) {
  if (study) await page.locator('#landingScreen [data-nq-experience=study]').click();
  await page.locator('[data-portal-route=guest]').click();
  await page.locator(study ? '#directStudy' : '#atriumMain').waitFor();
}
test('o link Só estudo da Home seleciona o modo uma vez e a troca no Átrio continua disponível @webkit-rotas', async ({page,baseURL}) => {
  await page.goto('/');
  const direct = page.getByRole('link', { name: 'Só estudo', exact:true });
  await expect(direct).toHaveAttribute('href', 'https://nefroquest.com/jogar/?modo=estudo');
  // Executar o destino na cópia local, sem acessar o serviço publicado.
  const href = new URL((await direct.getAttribute('href'))!);
  await page.goto(new URL(href.pathname + href.search + '&origem=teste',baseURL).href);
  const mode = page.getByRole('button', { name:'Só estudo', exact:true });
  await expect(mode).toHaveAttribute('aria-pressed','true');
  await expect(page).toHaveURL(/\/jogar\/\?origem=teste$/);
  await page.locator('[data-portal-route=guest]').click();
  await expect(page.locator('#directStudy')).toBeVisible();
  await page.getByRole('button', {name:'Mudar para Jornada'}).click();
  await expect(mode).toHaveAttribute('aria-pressed','false');
  await page.reload();
  await expect(page.locator('#atriumMain')).toBeVisible();
  await mode.click();
  await expect(page.locator('#directStudy')).toBeVisible();
});

test('a escolha persiste sem eliminar a Jornada e o painel direto contém só o estudo', async ({ page }) => {
  await guest(page, true);
  await expect(page.locator('#atriumMain')).toBeHidden();
  await page.locator('#directStudy nav button').nth(1).click();
  await expect(page.locator('#nqdPane-skills')).toBeVisible();
  await expect(page.locator('#nqdTab-ranking, #nqdTab-achievements, #nqdTab-mapa')).toHaveCount(0);
  await page.locator('#nqDashboard [data-action=closeDashboard]:visible').first().click();
  await page.reload({ waitUntil: 'domcontentloaded' });
  // O retorno deve acontecer sem um segundo clique em Entrar como visitante.
  await expect(page.locator('#directStudy')).toBeVisible();
  await page.locator('#directStudy [data-nq-experience=journey]').click();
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
test('Biblioteca no Só estudo filtra obras, limpa o acesso e preserva a busca @webkit-rotas', async ({ page }) => {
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
  const work = pane.locator('[data-library-work].has-variants:not([hidden])').first();
  await expect(work.locator('[data-library-entry]:not([hidden])')).toHaveCount(1);
  await expect(work.locator('[data-library-entry]:not([hidden]) [data-library-read-key]')).toBeDisabled();
  await page.locator('#nqDashboard [data-action=closeDashboard]:visible').first().click();
  await page.locator('#directStudy [data-nq-experience=journey]').click();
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
test('uma publicação aparece uma vez e permite trocar a leitura e ver a referência original', async ({page}) => {
  await guest(page);
  await page.evaluate(async () => {
    (window as any).isAdminUser = () => true;
    await (window as any).openDashboard({tab: 'library'});
  });
  const search = page.locator('#nqDashLibrarySearch');
  await search.fill('Chronic Kidney Disease and Risk Management');
  const work = page.locator('[data-library-work].has-variants:not([hidden])').first();
  const entry = work.locator('[data-library-entry]:not([hidden])');
  await expect(entry).toHaveCount(1);
  await expect(entry.locator('h3')).toHaveText(/^Chronic Kidney Disease and Risk Management/);
  const reader = entry.locator('[data-library-read-key]');
  const key = await reader.getAttribute('data-library-read-key');
  await work.locator('[data-variant][aria-pressed=false]').first().click();
  await expect(reader).not.toHaveAttribute('data-library-read-key', key!);
  await expect(entry).toHaveCount(1);
  await entry.locator('.nqd-library-full-title summary').click();
  await expect(entry.locator('.nqd-library-full-title p')).toContainText('Standards of Care in Diabetes');
  await search.fill('Guideline on the Primary Prevention of Cardiovascular');
  await expect(page.locator('[data-library-work]:not([hidden]) [data-library-entry]:not([hidden]) h3').first()).toHaveText('Prevenção primária de doenças cardiovasculares');
});
