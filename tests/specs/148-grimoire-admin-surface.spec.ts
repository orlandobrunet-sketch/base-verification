import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });
test.beforeEach(async ({ context, baseURL, page }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => route.request().method() === 'GET'
    && new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
});

test('admin surface stays scoped to the local admin preview without granting discoveries', async ({ page }) => {
  await page.locator('[data-portal-route="guest"]').click();
  await page.locator('[data-atrium-route="library"]').click();
  const summary = page.locator('.nqd-library-summary');
  await expect(summary).toBeVisible();
  await expect(page.locator('#nqDashLibraryDiscovery')).toHaveValue('all');
  await expect(page.locator('[data-library-item]')).toHaveCount(0);
  const before = await page.evaluate(() => [localStorage.getItem('unlockedArticles'), localStorage.getItem('nq-unlocked-refs')]);
  await page.keyboard.press('Escape');
  await page.evaluate(() => { (window as any).isAdminUser = () => true; void (window as any).openBibliotecaModal(); });
  await expect(summary).toContainText('Obras com conteúdo descoberto: 0/');
  await expect(page.locator('#nqDashLibraryDiscovery')).toHaveValue('all');
  expect(await page.locator('[data-library-item]').count()).toBeGreaterThan(0);
  const contrast = await new AxeBuilder({ page }).include('.nqd-library-summary').withRules(['color-contrast']).analyze();
  expect(contrast.violations).toEqual([]);
  expect(await page.evaluate(() => [localStorage.getItem('unlockedArticles'), localStorage.getItem('nq-unlocked-refs')])).toEqual(before);
  await page.keyboard.press('Escape');
  await page.evaluate(() => { (window as any).isAdminUser = () => false; void (window as any).openBibliotecaModal(); });
  await expect(summary).toContainText('Obras com conteúdo descoberto: 0/');
  await expect(page.locator('#nqDashLibraryDiscovery')).toHaveValue('all');
  await expect(page.locator('[data-library-item]')).toHaveCount(0);
});

test('admin summary reflows at 320px with enlarged text and preserves keyboard access', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.locator('[data-portal-route="guest"]').click();
  await page.evaluate(() => { (window as any).isAdminUser = () => true; });
  await page.locator('[data-atrium-route="library"]').click();
  await expect(page.locator('.nqd-library-summary')).toContainText('Obras com conteúdo descoberto: 0/');
  await page.evaluate(() => { document.documentElement.style.fontSize = '32px'; });
  const box = await page.locator('.nqd-library-summary').evaluate(el => ({ scroll: el.scrollWidth, client: el.clientWidth }));
  expect(box.scroll).toBeLessThanOrEqual(box.client + 1);
  const contrast = await new AxeBuilder({ page }).include('.nqd-library-summary').withRules(['color-contrast']).analyze();
  expect(contrast.violations).toEqual([]);
});

test('collection count follows discoveries and the full admin catalogue without granting discoveries', async ({ page }) => {
  await page.locator('[data-portal-route="guest"]').click();
  await page.evaluate(() => { (window as any).isAdminUser = () => true; });
  await page.locator('[data-atrium-route="library"]').click();
  await expect(page.locator('#nqDashboard')).toHaveAttribute('data-dashboard-state', 'ready');
  const works = page.locator('[data-library-work]');
  const total = await works.count();
  const discovered = await works.filter({ has: page.locator('[data-library-entry][data-library-discovered="true"]') }).count();
  expect(total).toBeGreaterThan(0);
  expect(discovered).toBe(0);
  const badge = page.locator('#nqDashLibraryTab-all [data-library-count]');
  const before = await page.evaluate(() => [localStorage.getItem('unlockedArticles'), localStorage.getItem('nq-unlocked-refs')]);
  await expect(badge).toHaveText(String(total));
  await expect(page.locator('#nqDashLibraryCollectionCount')).toHaveText(`${total} obras`);
  await expect(page.locator('#nqDashLibraryDiscovery')).toHaveValue('all');
  await expect(page.locator('.nqd-library-summary')).toHaveText(`Obras com conteúdo descoberto: ${discovered}/${total}`);
  await page.locator('#nqDashLibrarySearch').fill('zzzz-sem-resultado');
  await expect(page.locator('#nqDashLibraryCollectionCount')).toHaveText('0 obras nesta busca');
  await expect(badge).toHaveText(String(total));
  expect(await page.evaluate(() => [localStorage.getItem('unlockedArticles'), localStorage.getItem('nq-unlocked-refs')])).toEqual(before);
});

test('a lista usa divisórias finas e distingue raridades sem deslocar o texto', async ({ page }) => {
  await page.locator('[data-portal-route="guest"]').click();
  await page.evaluate(() => { (window as any).isAdminUser = () => true; });
  await page.locator('[data-atrium-route="library"]').click();
  await expect(page.locator('#nqDashboard')).toHaveAttribute('data-dashboard-state', 'ready');
  const cards = page.locator('[data-library-item]');
  expect(await cards.count()).toBeGreaterThan(0);
  const sample = page.locator('[data-library-item]:visible').first();
  await expect(sample).toHaveCSS('border-left-width', '0px');
  await expect(sample).toHaveCSS('border-bottom-width', '1px');
  const geometry = () => sample.evaluate(el => {
    const r = el.getBoundingClientRect(), content = el.querySelector('.nqd-library-main')!.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height, contentX: content.x, contentWidth: content.width };
  });
  const current = await geometry();
  expect(current.contentWidth).toBeGreaterThan(0);
  const accent = sample.locator('.nqd-library-kicker');
  const before = await accent.evaluate(el => getComputedStyle(el).color);
  const override = await page.addStyleTag({ content: '#nqDashboard .nqd-library-item { --library-accent: #f66661 !important }' });
  expect(await accent.evaluate(el => getComputedStyle(el).color)).not.toEqual(before);
  expect(await geometry()).toEqual(current);
  await override.evaluate(el => el.remove());
  expect(await geometry()).toEqual(current);
  const palette = await page.locator('[data-library-item] .nqd-library-rarity').evaluateAll(badges =>
    badges.map(el => getComputedStyle(el).borderLeftColor));
  expect(new Set(palette).size).toBeGreaterThanOrEqual(3);
});
