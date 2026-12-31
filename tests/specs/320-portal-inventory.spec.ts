import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { resolve } from 'node:path';

// Os números do site conferem com o inventário real e deixam explícito o que é
// múltipla escolha (Jornada, Estudo, Prova) e o que é Julgamento Rápido (V ou F).
const read = (file: string) => readFileSync(resolve(__dirname, '../..', file), 'utf8');
const data = createContext({});
runInContext(read('data/topics.js') + ';globalThis.choice = new Set(topics.map(q => q.qid)).size;', data);
runInContext(read('data/rapid-quiz.js') + ';globalThis.rapid = RAPID_QUIZ_QUESTIONS.length;', data);
runInContext(read('data/refs.js') + ';globalThis.refs = refsDB;', data);
runInContext(read('data/articles.js') + ';globalThis.articles = nefroArticles;', data);
const catalogue = require(resolve(__dirname, '../../js/library-catalog.js'));
const inventory = {
  choice: (data as any).choice as number,
  rapid: (data as any).rapid as number,
  // Contamos as fontes ativas e os artigos científicos distintos com resumo.
  sources: Object.keys((data as any).refs).filter(key => !catalogue.isRetiredReference(key)).length,
  studies: catalogue.researchArticleCount((data as any).articles, (data as any).refs) as number,
};

test('números do site batem com o inventário e separam os formatos', async ({ page }) => {
  await page.route('**/*', route => new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort());
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const ledger = page.locator('.proof-ledger .proof-item');
  const counts = await ledger.locator('[data-count]').evaluateAll(items => items.map(item => Number(item.getAttribute('data-count'))));
  expect(inventory.choice).toBeGreaterThanOrEqual(1000);
  expect(counts[0]).toBe(inventory.choice);
  await expect(ledger.first().locator('[data-count]')).toHaveAttribute('data-suffix', '+');
  expect(counts[1]).toBe(await page.locator('[data-guideline-source]').count());
  await expect(ledger.nth(0)).toContainText('múltipla escolha');
  await expect(ledger.nth(0)).toContainText(`${inventory.rapid} afirmações`);
  await expect(ledger.nth(0)).toContainText('Julgamento Rápido');
  expect(counts[2]).toBe(inventory.studies);
  await expect(ledger.nth(2)).toContainText('Artigos científicos resumidos');
  expect(counts[3]).toBe(inventory.sources);
  const evidence = await page.locator('.evidence-item b').allTextContents();
  expect(evidence).toEqual(expect.arrayContaining([String(inventory.sources), String(inventory.studies), String(counts[1])]));
  const description = await page.locator('meta[name="description"]').getAttribute('content');
  expect(description).toContain(`${inventory.studies} artigos`);
});

test('o índice conta publicações únicas e liga cada capa a uma fonte do acervo', async ({ page }) => {
  await page.route('**/*', route => new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort());
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const open = page.locator('[data-guideline-index]').first();
  await open.click();
  const index = page.locator('#guideline-index');
  await expect(index).toBeVisible();
  const sources = index.locator('[data-guideline-source]');
  const rows = await sources.evaluateAll(links => links.map(link => ({
    key: link.closest('li')!.dataset.guidelineRef!,
    label: link.textContent!.split('↗')[0].trim(),
    url: link.getAttribute('href')!,
  })));
  const urls = new Set(rows.map(row => row.url));
  expect(urls.size).toBe(rows.length);
  expect(new Set(rows.map(row => row.key)).size).toBe(rows.length);
  const external = JSON.parse(read('docs/editorial/diretrizes-publicas.json'));
  expect(rows.filter(row => row.key.startsWith('public:')).map(row => row.key).sort()).toEqual(Object.keys(external).sort());
  for (const {key, url, label} of rows) {
    if (key.startsWith('public:')) {
      const record = external[key];
      expect(url, key).toBe(record.url);
      expect(label, key).toBe(record.organization + ' · ' + record.year + ' ' + record.title);
    } else {
      expect((data as any).refs[key], key).toBeTruthy();
      expect(catalogue.isRetiredReference(key), key).toBeFalsy();
    }
    expect(new URL(url).protocol).toBe('https:');
  }
  const covers = await page.locator('a[data-guideline-cover]').evaluateAll(items => items.map(item => item.getAttribute('href')!));
  expect(new Set(covers).size).toBe(15);
  for (const href of covers) expect(urls.has(href), href).toBeTruthy();
  await expect(page.locator('.guideline-cover--more strong span')).toHaveText('+' + (rows.length - covers.length));

  const search = index.getByRole('searchbox');
  await search.fill('dialise PERITONITE');
  await expect(index.locator('[data-guideline-source]:visible')).toHaveCount(1);
  await expect(index.locator('[data-guideline-ref="ispd_peritonitis_guideline"]')).toContainText('Errata 2024');
  await search.fill('xxinexistente');
  await expect(index.locator('[data-guideline-empty]')).toBeVisible();
  await search.press('Escape');
  if (await index.isVisible()) await search.press('Escape');
  await expect(index).not.toBeVisible();
  await expect(open).toBeFocused();
});

test('o índice devolve o foco à capa de origem e reabre com a busca limpa', async ({ page }) => {
  await page.route('**/*', route => new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort());
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const open = page.locator('[data-guideline-index]').first();
  const cover = page.locator('.guideline-cover--more');
  const index = page.locator('#guideline-index');
  const search = index.getByRole('searchbox');
  await open.click();
  await search.fill('xxinexistente');
  await index.getByRole('button', { name: 'Fechar' }).click();
  await expect(open).toBeFocused();
  const first = page.locator('[data-guideline-cover]').first();
  await first.focus();
  await first.press('End');
  await expect(cover).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(index).toBeVisible();
  await expect(search).toHaveValue('');
  await expect(index.locator('[data-guideline-empty]')).toBeHidden();
  await index.getByRole('button', { name: 'Fechar' }).click();
  await expect(index).not.toBeVisible();
  await expect(cover).toBeFocused();
});

test('descrições de compartilhamento do jogo não somam os formatos', async ({ page }) => {
  await page.route('**/*', route => new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort());
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  for (const selector of ['meta[property="og:description"]', 'meta[name="twitter:description"]']) {
    const content = await page.locator(selector).getAttribute('content') || '';
    expect(content, selector).toContain('1.000+ questões de múltipla escolha');
    expect(content, selector).toContain('Modo Estudo');
    expect(content, selector).toContain('Modo Jogo');
    expect(content, selector).not.toContain(String(inventory.choice));
    expect(content, selector).not.toMatch(/\+\s*1\.?000/);
  }
});

test('a instalação mostra imagens reais dos dois modos nos dois formatos', async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  expect(['localhost', '127.0.0.1']).toContain(new URL(origin).hostname);
  await page.route('**/*', route => new URL(route.request().url()).origin === origin
    ? route.continue() : route.abort());
  await page.goto('/version.json');
  const preview = await page.evaluate(async () => {
    const manifest = await fetch('/manifest.json').then(r => r.json());
    const shots = [];
    for (const {src, sizes, label, form_factor} of manifest.screenshots) {
      const img = new Image();
      img.src = new URL(src, location.origin).href;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      const {data} = ctx.getImageData(0, 0, canvas.width, canvas.height);
      let bright = 0, opaque = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i+3] < 250) continue;
        opaque++;
        if (data[i] + data[i+1] + data[i+2] >= 480) bright++;
      }
      shots.push({src, sizes, label, form_factor, dimensions: canvas.width + 'x' + canvas.height,
        filled: opaque / (data.length / 4), highlights: bright / opaque});
    }
    return {description: manifest.description, shots, shortcuts: manifest.shortcuts};
  });
  for (const shot of preview.shots) {
    expect(shot.dimensions, shot.src).toBe(shot.sizes);
    expect(shot.filled, shot.src).toBeGreaterThan(.95);
    expect(shot.highlights, shot.src).toBeGreaterThan(.005);
  }
  for (const mode of ['Modo Estudo', 'Modo Jogo']) {
    expect(preview.description).toContain(mode);
    for (const form of ['narrow', 'wide']) {
      expect(preview.shots.some(s => s.label.includes(mode) && s.form_factor === form)).toBe(true);
    }
  }
  expect(new Set(preview.shots.map(s => s.src)).size).toBe(preview.shots.length);
  expect(preview.shortcuts).toContainEqual(expect.objectContaining({name: 'Modo Estudo', url: '/jogar/?mode=study'}));
});
