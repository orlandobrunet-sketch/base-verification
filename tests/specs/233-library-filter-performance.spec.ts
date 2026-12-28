import { test, expect, type Page } from '@playwright/test';

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

test.beforeEach(async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => {
    const request = route.request();
    return request.method() === 'GET' && new URL(request.url()).origin === origin &&
      !['image', 'media', 'font'].includes(request.resourceType()) ? route.continue() : route.abort();
  });
  await context.routeWebSocket('**/*', socket => socket.close());
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
});

test('o índice inicia enquanto os artigos aguardam, e fechar impede uma abertura tardia', async ({ page }) => {
  await page.evaluate(() => {
    const w = window as any;
    w.__started = false;
    w._loadTopicIndex = () => { w.__started = true; return Promise.resolve(); };
    // O aquecimento ocioso e o Painel compartilham a mesma carga de artigos.
    const pending = new Promise<void>(resolve => { w.__releaseArticles = resolve; });
    const original = w.carregarDadosGrimorio;
    w.carregarDadosGrimorio = (options?:any) => options?.refsOnly ? original(options) : pending;
    w.__dashboardPending = w.openDashboard({tab:'library'});
  });
  try {
    await expect.poll(() => page.evaluate(() => (window as any).__started)).toBe(true);
    await expect(page.locator('#nqDashboard')).toHaveAttribute('data-dashboard-state','loading');
  } finally {
    await page.evaluate(async () => {
      const w = window as any;
      w.closeDashboard();
      w.__releaseArticles();
      await w.__dashboardPending;
    });
  }
  await expect(page.locator('#nqDashboard')).toHaveCount(0);
});

test('o redimensionamento só atualiza as abas do Painel aberto', async ({ page }) => {
  const updates = await page.evaluate(async () => {
    const w = window as any;
    await w.openDashboard({ tab: 'skills' });
    const nav = document.querySelector<HTMLElement>('#nqDashboard .nqd-nav')!;
    const resize = () => {
      delete nav.dataset.fade;
      window.dispatchEvent(new Event('resize'));
      return nav.hasAttribute('data-fade');
    };
    const active = resize();
    w.closeDashboard({ restoreFocus: false });
    return { active, closed: resize() };
  });
  expect(updates).toEqual({ active: true, closed: false });
});

async function holdCatalog(page: Page) {
  await page.evaluate(() => {
    const w = window as any;
    const api = w.NQQuestionRevisions;
    const hold = new Promise<void>(resolve => { w.__finishLibraryPrep = resolve; });
    w.__libraryPrepCount = 0;
    w.NQQuestionRevisions = { ...api, async createCatalogAsync(options: unknown) {
      w.__libraryPrepCount++;
      w.__libraryPrep = api.createCatalogAsync(options);
      const catalog = await w.__libraryPrep;
      await hold;
      return catalog;
    } };
  });
  await page.locator('[data-portal-route="guest"]').click();
  await page.waitForFunction(() => (window as any).__libraryPrepCount === 1);
}

test('o Grimório abre durante a preparação das questões e o estudo espera o catálogo completo', async ({ page }) => {
  await holdCatalog(page);
  try {
    await page.locator('[data-atrium-route="library"]').click();
    await expect(page.locator('#nqDashboard')).toHaveAttribute('data-dashboard-state', 'ready');
    const filter = page.locator('#nqDashLibrarySearch');
    await filter.fill('10.1056/NEJMoa2024816');
    const results = page.locator('[data-library-entry]:not([hidden])');
    await expect(results).toHaveCount(1);
    await expect(page.locator('[data-library-work]:visible [data-variant]')).toHaveCount(0);
    await expect(results.first().locator('.nqd-library-read-locked')).toBeDisabled();
    // Keep publication on hold even after the real validation finishes.
    await page.evaluate(async () => { await (window as any).__libraryPrep; });
    await page.locator('#nqDashboard [data-dash-tab="skills"]').click();
    await page.locator('#nqDashboard .nqs-atlas-header [data-action="_dashExploreSkills"]').click();
    await expect(page.locator('#nqDashboard')).toBeVisible();
    await expect(page.locator('.study-mode-popup')).toHaveCount(0);
    expect(await page.evaluate(() => !!(window as any).questionRevisionCatalog)).toBe(false);
  } finally {
    await page.evaluate(() => (window as any).__finishLibraryPrep());
  }
  await expect(page.locator('.study-mode-popup').getByRole('button', {name: 'Voltar', exact: true})).toBeFocused();
  expect(await page.evaluate(() => (window as any).__libraryPrepCount)).toBe(1);
  expect(await page.evaluate(() => !!(window as any).questionRevisionCatalog)).toBe(true);
});

async function prepareDueReview(page: Page) {
  return page.evaluate(() => {
    const first = (window as any).questionBank[0];
    const id = first.id || first.qid;
    const due = new Date().setHours(0, 0, 0, 0);
    localStorage.setItem('nefroquest-sr-data', JSON.stringify({
      [id]: { S: 3, D: 5, due, interval: 3, last: due - 3 * 86400000, reps: 2, lapses: 0 },
    }));
    return id;
  });
}

const reviewAction = '#nqdPane-overview [data-action-kind="review"] [data-action="_dashStartSRStudy"]';

async function reviewFrom(page: Page, entry: 'dashboard' | 'library') {
  await holdCatalog(page);
  const dashboard = page.locator('#nqDashboard');
  const id = await prepareDueReview(page);
  const overview = dashboard.locator('[data-dash-tab="overview"]');
  try {
    await page.locator('[data-atrium-route="' + entry + '"]').click();
    await expect(dashboard).toHaveAttribute('data-dashboard-state', 'ready');
    if (entry === 'library') await overview.click();
    await expect(overview).toHaveAttribute('aria-selected', 'true');
    const review = dashboard.locator(reviewAction);
    await review.click();
    await expect(review).toBeDisabled();
    await expect(review).toHaveAttribute('aria-busy', 'true');
    await expect(review).toContainText('Preparando revisão…');
    // Também exercita o atalho por ação, independentemente do estado do botão.
    await page.evaluate(() => { (window as any)._dashStartSRStudy(); });
    await page.evaluate(async () => { await (window as any).__libraryPrep; });
    await expect(dashboard).toBeVisible();
    await expect(page.locator('#studyModePage')).toHaveCount(0);
    expect(await page.evaluate(() => !!(window as any).questionRevisionCatalog)).toBe(false);
  } finally {
    await page.evaluate(() => (window as any).__finishLibraryPrep());
  }
  await page.waitForFunction(() => !!(window as any).questionRevisionCatalog);
  await expect(page.locator('#studyOptions button')).toHaveCount(4);
  expect(await page.evaluate(() => (0, eval)('studyModeQuestions.map(q => q.qid || q.id)'))).toEqual([id]);
  await expect(page.locator('#studyModePage')).toHaveCount(1);
  await expect(page.locator('[data-study-resume-choice]')).toHaveCount(0);
  await expect(page.locator('#studyModePage').getByRole('heading', { name: 'Revisão agendada', exact: true })).toBeVisible();
  expect(await page.evaluate(() => (window as any).__libraryPrepCount)).toBe(1);
  await page.getByRole('button', { name: 'Pausar e voltar', exact: true }).click();
  await expect(dashboard).toHaveAttribute('data-dashboard-state', 'ready');
  await expect(overview).toHaveAttribute('aria-selected', 'true');
}

for (const entry of ['dashboard', 'library'] as const) {
  test(entry + ' abre antes do catálogo e inicia a revisão agendada só após a validação', async ({ page }) => {
    await reviewFrom(page, entry);
  });
}

for (const route of ['skills', 'skills-return', 'review'] as const) {
  test('trocar de aba cancela o início pendente de estudo · ' + route, async ({ page }) => {
    await holdCatalog(page);
    const dashboard = page.locator('#nqDashboard');
    const tab = (id: string) => dashboard.locator('[data-dash-tab="' + id + '"]');
    const origin = route === 'review' ? 'overview' : 'skills';
    try {
      if (route === 'review') await prepareDueReview(page);
      await page.locator('[data-atrium-route="library"]').click();
      await expect(dashboard).toHaveAttribute('data-dashboard-state', 'ready');
      await tab(origin).click();
      const action = route === 'review'
        ? dashboard.locator(reviewAction)
        : dashboard.locator('.nqs-atlas-header [data-action="_dashExploreSkills"]');
      await expect(action).toBeVisible();
      await action.click();
      await tab('library').click();
      if (route === 'review') {
        await expect(action).not.toHaveAttribute('aria-busy', 'true');
        await expect(action).toContainText('Revisar agora');
      }
      if (route === 'skills-return') await tab(origin).click();
      expect(await page.evaluate(() => !!(window as any).questionRevisionCatalog)).toBe(false);
    } finally {
      await page.evaluate(() => (window as any).__finishLibraryPrep());
    }
    await page.waitForFunction(() => !!(window as any).questionRevisionCatalog);
    await expect(dashboard).toBeVisible();
    await expect(tab(route === 'skills-return' ? origin : 'library')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('.study-mode-popup, #studyModePage')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('nefroquest-study-state'))).toBeNull();
  });
}

test('falha do validador mantém o acervo e impede a demonstração até recarregar', async ({ page }) => {
  const script = '**/js/question-revisions.js*';
  await page.route(script, route => route.abort());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-portal-route="guest"]').click();
  await page.locator('[data-atrium-route="library"]').click();
  await expect(page.locator('#nqDashboard')).toHaveAttribute('data-dashboard-state', 'ready');
  await expect(page.locator('[data-library-entry]').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#welcomeScreen')).toBeVisible();
  const save = () => page.evaluate(() => ['nefroquest-save', 'nefroquest-save-v7'].map(key => localStorage.getItem(key)));
  const before = await save();
  expect(await page.evaluate(() => !!(window as any).questionBank && !(window as any).NQQuestionRevisions)).toBe(true);
  await page.evaluate(() => (window as any).startBossPreview());
  await expect(page.locator('.nq-toast').filter({ hasText: 'Erro ao carregar a demonstração' })).toBeVisible();
  await expect(page.locator('#mainApp')).toBeHidden();
  expect(await save()).toEqual(before);

  await page.unroute(script);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('#welcomeScreen')).toBeVisible();
  await page.evaluate(() => (window as any).startBossPreview());
  await expect(page.locator('#mainApp')).toBeVisible();
  await expect(page.locator('#question')).not.toBeEmpty();
  expect(await page.evaluate(() => !!(window as any).questionRevisionCatalog)).toBe(true);
  expect(await save()).toEqual(before);
});

test('alternar o acervo preserva o foco e repetir um filtro não reescreve a lista', async ({ page }) => {
  await page.locator('[data-portal-route="guest"]').click();
  await page.evaluate(() => localStorage.setItem('unlockedArticles', JSON.stringify([0])));
  await page.locator('[data-atrium-route="library"]').click();
  await expect(page.locator('#nqDashboard')).toHaveAttribute('data-dashboard-state', 'ready');
  const toggle = page.locator('[data-library-filter-toggle]');
  if (await toggle.getAttribute('aria-expanded') === 'false') await toggle.click();
  const filter = page.locator('#nqDashLibraryDiscovery');
  const entries = page.locator('[data-library-entry]:not([hidden])');
  await filter.focus();
  await filter.selectOption('locked');
  const lockedCount = await entries.count();
  expect(lockedCount).toBeGreaterThan(100);
  await expect(entries.first().locator('.nqd-library-read-locked')).toBeDisabled();
  await filter.selectOption('unlocked');
  await expect(entries).toHaveCount(1);
  await expect(filter).toBeFocused();
  const read = entries.getByRole('button', { name: 'Ler resumo', exact: true });
  await read.focus();
  const writes = await filter.evaluate(select => {
    const list = document.getElementById('nqDashLibraryList')!;
    const observer = new MutationObserver(() => {});
    observer.observe(list, { attributes: true, childList: true, characterData: true, subtree: true });
    select.dispatchEvent(new Event('change', { bubbles: true }));
    const records = observer.takeRecords();
    observer.disconnect();
    return records.length;
  });
  await expect(read).toBeFocused();
  expect(writes).toBe(0);
  await filter.selectOption('locked');
  await expect(entries).toHaveCount(lockedCount);
  await expect(entries.locator('[data-action="_dashToggleArticle"]')).toHaveCount(0);
  await filter.selectOption('unlocked');
  await read.click();
  await expect(page.locator('.bib-resumo-modal')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(read).toBeFocused();
});

test('buscar no catálogo preserva os cartões e ordena por obra', async ({ page }) => {
  await page.locator('[data-portal-route="guest"]').click();
  await page.locator('[data-atrium-route="library"]').click();
  await expect(page.locator('#nqDashboard')).toHaveAttribute('data-dashboard-state', 'ready');
  const cards = page.locator('[data-library-entry]');
  const total = await cards.count();
  expect(total).toBeGreaterThan(100);
  const worksTotal = await page.locator('[data-library-work]').count();
  expect(worksTotal).toBe(total);
  const search = page.locator('#nqDashLibrarySearch');
  const query = (await cards.first().getAttribute('data-library-title'))!.slice(0, 24);
  await page.evaluate(() => {
    const win = window as any;
    const list = document.getElementById('nqDashLibraryList')!;
    win.__libraryNodes = [...list.children];
    win.__libraryCards = new Set(list.querySelectorAll('[data-library-entry]'));
    win.__libraryMoves = 0;
    new MutationObserver(records => {
      for (const record of records) win.__libraryMoves += record.addedNodes.length + record.removedNodes.length;
    }).observe(list, { childList: true });
  });
  await search.fill(query);
  await expect.poll(() => page.locator('[data-library-entry]:visible').count()).toBeLessThan(worksTotal);
  expect(await page.locator('[data-library-entry]:visible').count()).toBeGreaterThan(0);
  await expect(search).toBeFocused();
  await search.fill('');
  await expect(page.locator('[data-library-entry]:visible')).toHaveCount(worksTotal);
  expect(await page.evaluate(() => (window as any).__libraryMoves)).toBe(0);
  expect(await page.evaluate(() => [...document.getElementById('nqDashLibraryList')!.children]
    .every((node, index) => node === (window as any).__libraryNodes[index]))).toBe(true);
  await page.locator('#nqDashLibrarySort').selectOption('oldest');
  await expect.poll(() => page.evaluate(() => (window as any).__libraryMoves)).toBeGreaterThan(0);
  const works = page.locator('#nqDashLibraryList > [data-library-work]');
  const years = await works.evaluateAll(entries => entries.map(entry => Number.parseInt((entry as HTMLElement).dataset.libraryYear || '', 10))
    .filter(Number.isFinite));
  expect(years.length).toBeGreaterThan(1);
  expect(years).toEqual([...years].sort((a, b) => a - b));
  await page.evaluate(() => {
    (window as any).__libraryNodes = [...document.getElementById('nqDashLibraryList')!.children];
  });
  await search.fill(query);
  await expect.poll(() => page.locator('[data-library-entry]:visible').count()).toBeLessThan(worksTotal);
  await search.fill('');
  await expect(page.locator('[data-library-entry]:visible')).toHaveCount(worksTotal);
  // A busca pode trocar a variante que define a ordem da obra, sem recriar cartões.
  expect(await cards.evaluateAll(entries => entries.every(entry => (window as any).__libraryCards.has(entry)))).toBe(true);
  expect(await works.evaluateAll(entries => entries.every((entry, index) => entry === (window as any).__libraryNodes[index]))).toBe(true);
});
