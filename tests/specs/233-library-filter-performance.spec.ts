import { test, expect } from '@playwright/test';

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
  await page.locator('[data-portal-route="guest"]').click();
});

test('alternar o acervo preserva o foco e repetir um filtro não reescreve a lista', async ({ page }) => {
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
  await page.locator('[data-atrium-route="library"]').click();
  await expect(page.locator('#nqDashboard')).toHaveAttribute('data-dashboard-state', 'ready');
  const cards = page.locator('[data-library-entry]');
  const total = await cards.count();
  expect(total).toBeGreaterThan(100);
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
  await expect.poll(() => page.locator('[data-library-entry]:visible').count()).toBeLessThan(total);
  expect(await page.locator('[data-library-entry]:visible').count()).toBeGreaterThan(0);
  await expect(search).toBeFocused();
  await search.fill('');
  await expect(page.locator('[data-library-entry]:visible')).toHaveCount(total);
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
  await expect.poll(() => page.locator('[data-library-entry]:visible').count()).toBeLessThan(total);
  await search.fill('');
  await expect(page.locator('[data-library-entry]:visible')).toHaveCount(total);
  // A busca pode trocar a variante que define a ordem da obra, sem recriar cartões.
  expect(await cards.evaluateAll(entries => entries.every(entry => (window as any).__libraryCards.has(entry)))).toBe(true);
  expect(await works.evaluateAll(entries => entries.every((entry, index) => entry === (window as any).__libraryNodes[index]))).toBe(true);
});
