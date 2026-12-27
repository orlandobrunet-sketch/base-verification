import { test, expect, type Page } from '@playwright/test';

// Busca do Grimório: sem acento, siglas com ou sem separador e DOI, cada um
// testado em separado sobre o acervo real (somente leitura, sem progresso real).
test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

test.beforeEach(async ({ page }) => {
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await page.locator('[data-portal-route="guest"]').click();
  await page.evaluate(async () => {
    await (window as any)._loadTopics();
    await (window as any).carregarDadosGrimorio();
    (window as any).isAdminUser = () => false;
    (window as any).openDashboard({ tab: 'library' });
  });
  await expect(page.locator('#nqdPane-library')).toBeVisible();
});

async function search(page: Page, query: string) {
  await page.locator('#nqDashLibrarySearch').fill(query);
  // O filtro atualiza a lista no próprio evento input.
  await expect(page.locator('#nqDashLibraryCollectionCount')).toContainText('nesta busca');
  return page.locator('[data-library-entry]:not([hidden])');
}
const count = async (page: Page, query: string) => (await search(page, query)).count();
const titles = async (page: Page, query: string) => (await search(page, query))
  .evaluateAll(items => items.map(item => item.getAttribute('data-library-title') || ''));

test('busca sem acento encontra o mesmo que com acento', async ({ page }) => {
  for (const [accented, plain] of [['diálise', 'dialise'], ['potássio', 'potassio'], ['Ácido-base', 'acido-base']]) {
    const expected = await count(page, accented);
    expect(expected, accented).toBeGreaterThan(0);
    expect(await count(page, plain), plain).toBe(expected);
    expect(await count(page, plain.toUpperCase()), plain.toUpperCase()).toBe(expected);
  }
});

test('siglas valem com hífen, espaço ou juntas', async ({ page }) => {
  const dapa = await titles(page, 'DAPA-CKD');
  expect(dapa.some(title => /^DAPA-CKD — Dapagliflozina/.test(title))).toBe(true);
  for (const variant of ['dapa ckd', 'dapackd', 'DAPA CKD']) {
    expect(await titles(page, variant), variant).toEqual(dapa);
  }
  const sglt2 = await count(page, 'SGLT2');
  expect(sglt2).toBeGreaterThan(0);
  expect(await count(page, 'sglt-2')).toBe(sglt2);
  expect(await count(page, 'SGLT 2')).toBe(sglt2);
});

test('DOI encontra a fonte e o pergaminho da mesma publicação', async ({ page }) => {
  const found = await titles(page, '10.1056/NEJMoa2024816');
  expect(found.filter(title => /^DAPA-CKD — Dapagliflozina/.test(title))).toHaveLength(1);
  const work = page.locator('[data-library-work="work:dapa_ckd"]:visible');
  await expect(work).toHaveCount(1);
  const variants = work.locator('[data-variant]:visible');
  await expect(variants).toHaveCount(2);
  const active = work.locator('[data-library-entry]:visible');
  const keys: (string | null)[] = [];
  for (const choice of await variants.all()) {
    await choice.click();
    await expect(choice).toHaveAttribute('aria-pressed', 'true');
    await expect(active).toHaveCount(1);
    await expect(active.locator('[data-library-read-key]')).toBeDisabled();
    keys.push(await active.locator('[data-library-read-key]').getAttribute('data-library-read-key'));
  }
  // Sem descoberta, o pergaminho usa a chave canônica. __art_22 é seu alias legado.
  expect(keys.sort()).toEqual(['__art_14', 'dapa']);
  expect(await titles(page, '10.1056/nejmoa2024816')).toEqual(found);
  expect(await titles(page, 'https://doi.org/10.1056/NEJMoa2024816')).toEqual(found);
  // Uma fonte cujo DOI só aparece na URL também é encontrada pelo DOI.
  const credence = await titles(page, '10.1056/NEJMoa1811744');
  expect(credence.some(title => /CREDENCE/.test(title))).toBe(true);
});
