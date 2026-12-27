import { test, expect, Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });
async function openLibrary(page: Page) {
  await page.route('**/*', route => new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort());
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await page.locator('[data-portal-route="guest"]').click();
  await page.evaluate(() => { (window as any).isAdminUser = () => true; });
  await page.locator('[data-atrium-route="library"]').click();
  await expect(page.locator('#nqDashboard')).toHaveAttribute('data-dashboard-state', 'ready');
  await page.locator('[data-library-filter-toggle]').click();
}
test('leitura segue o favorito pelo teclado e mantém texto e foco ao fechar', async ({ page }) => {
  await openLibrary(page);
  const card = page.locator('[data-library-item]:visible').first();
  const key = await card.locator('.nqd-favorite').getAttribute('data-library-key');
  const original = await page.evaluate(key => {
    const item = key!.startsWith('__art_') ? (0, eval)('nefroArticles')[Number(key!.slice(6))] : (0, eval)('refsDB')[key!];
    return [item.resumo || 'Esta entrada não possui resumo cadastrado.', item.conclusao, item.curiosidade, item.impacto].filter(Boolean);
  }, key);
  const favorite = card.locator('.nqd-favorite');
  const read = card.getByRole('button', { name: 'Ler resumo', exact: true });
  await favorite.focus(); await page.keyboard.press('Tab');
  await expect(read).toBeFocused();
  await page.keyboard.press('Enter');
  const reader = page.locator('.bib-resumo-modal [role="dialog"]');
  await expect(reader).toBeVisible();
  expect(await reader.locator('.nqreader-sections p').allTextContents()).toEqual(original);
  await expect(reader.getByRole('button', { name: 'Concluir leitura', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(reader.getByRole('region')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(reader.getByRole('button', { name: 'Concluir leitura', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.bib-resumo-modal')).toHaveCount(0);
  await expect(read).toBeFocused();
  await favorite.click();
  await page.getByRole('tab', { name: 'Favoritos' }).click();
  await favorite.focus(); await page.keyboard.press('Space');
  await expect(card).toBeHidden();
  await expect(page.getByRole('tab', { name: 'Favoritos' })).toBeFocused();
});

test('volta à mesma posição com busca, ordenação e filtros após ler e reabrir o Grimório', async ({ page }) => {
  await openLibrary(page);
  const search = page.locator('#nqDashLibrarySearch');
  const sort = page.locator('#nqDashLibrarySort');
  const rare = page.locator('[data-library-rarity-filter="raro"]');
  const main = page.locator('#nqDashboard .nqd-main');
  await search.fill('20');
  await sort.selectOption('oldest');
  await rare.click();
  const read = page.locator('[data-library-item]:visible')
    .getByRole('button', { name: 'Ler resumo', exact: true }).nth(7);
  await read.scrollIntoViewIfNeeded();
  const before = {
    key: await read.getAttribute('data-library-read-key'),
    y: await read.evaluate(element => element.getBoundingClientRect().top),
    scroll: await main.evaluate(element => element.scrollTop),
  };
  expect(before.scroll).toBeGreaterThan(300);
  await read.click();
  await expect(page.locator('.bib-resumo-modal [role="dialog"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(read).toBeFocused();
  expect(await read.evaluate(element => element.getBoundingClientRect().top)).toBeCloseTo(before.y, 0);

  await page.keyboard.press('Escape');
  await expect(page.locator('#nqDashboard')).toHaveCount(0);
  await page.locator('[data-atrium-route="library"]').click();
  await expect(page.locator('#nqDashboard')).toHaveAttribute('data-dashboard-state', 'ready');
  await expect(search).toHaveValue('20');
  await expect(sort).toHaveValue('oldest');
  await expect(page.locator('[data-library-filter-toggle]')).toHaveAttribute('aria-expanded', 'true');
  await expect(rare).toHaveAttribute('aria-pressed', 'true');
  await expect(read).toHaveAttribute('data-library-read-key', before.key!);
  await expect.poll(() => main.evaluate(element => element.scrollTop)).toBeCloseTo(before.scroll, 0);
  expect(await read.evaluate(element => element.getBoundingClientRect().top)).toBeCloseTo(before.y, 0);
});

// Cada raridade abre seu leitor no mesmo limite de tempo dos demais cenários do CI.
for (const rarity of ['comum', 'raro', 'épico', 'lendário']) {
  test(`leitura de nível ${rarity} mantém comandos acessíveis em 320px e texto a 200%`, async ({ page }) => {
    await openLibrary(page);
    await page.setViewportSize({ width: 320, height: 700 });
    await page.evaluate(() => { document.documentElement.style.fontSize = '32px'; });
    await page.locator('[data-library-rarity-filter="' + rarity + '"]').click();
    const card = page.locator(`[data-library-item][data-library-rarity="${rarity}"]:not([hidden])`).first();
    await expect(card).toBeVisible();
    const read = card.getByRole('button', { name: 'Ler resumo', exact: true });
    const favorite = card.locator('.nqd-favorite');
    await favorite.scrollIntoViewIfNeeded();
    expect(await favorite.evaluate(el => {
      const r = el.getBoundingClientRect();
      return r.width >= 44 && r.height >= 44 && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }), rarity + ': favorito alcançável').toBe(true);
    await read.click();
    const reader = page.locator('.bib-resumo-modal [role="dialog"]');
    await expect(reader).toBeVisible();
    await expect(reader).toHaveAttribute('data-reader-rarity', rarity);
    expect(await reader.evaluate(el => el.scrollWidth <= el.clientWidth + 1), rarity + ': leitura sem corte horizontal').toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.locator('.bib-resumo-modal')).toHaveCount(0);
    await expect(read).toBeFocused();
  });
}

test('fonte longa mantém comandos acessíveis em 320px e texto a 200%', async ({ page }) => {
  await openLibrary(page);
  await page.setViewportSize({ width: 320, height: 700 });
  await page.evaluate(() => { document.documentElement.style.fontSize = '32px'; });
  await page.locator('#nqDashLibrarySearch').fill('ACR Manual');
  const source = page.locator('[data-library-item]:visible').first();
  await source.getByRole('button', { name: 'Ler resumo', exact: true }).click();
  await expect(page.locator('.bib-resumo-modal [role="dialog"]')).toBeVisible();
  const readerAudit = await new AxeBuilder({ page }).include('.bib-resumo-modal').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(readerAudit.violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(source.getByRole('button', { name: 'Ler resumo', exact: true })).toBeFocused();
  expect(await source.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  expect(await page.locator('.nqd-main').evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  const audit = await new AxeBuilder({ page }).include('[data-library-item]:not([hidden])').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(audit.violations).toEqual([]);
});
