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
  // Mesmos critérios do Grimório: fontes ativas e pergaminhos distintos.
  sources: Object.keys((data as any).refs).filter(key => !catalogue.isRetiredReference(key)).length,
  scrolls: catalogue.articleCount((data as any).articles) as number,
};

test('números do site batem com o inventário e separam os formatos', async ({ page }) => {
  await page.route('**/*', route => new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort());
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const ledger = page.locator('.proof-ledger .proof-item');
  const counts = await ledger.locator('[data-count]').evaluateAll(items => items.map(item => Number(item.getAttribute('data-count'))));
  expect(counts[0]).toBe(inventory.choice);
  await expect(ledger.nth(0)).toContainText('múltipla escolha');
  await expect(ledger.nth(0)).toContainText(`${inventory.rapid} afirmações`);
  await expect(ledger.nth(0)).toContainText('Julgamento Rápido');
  expect(counts[2]).toBe(inventory.scrolls);
  expect(counts[3]).toBe(inventory.sources);
  const evidence = await page.locator('.evidence-item b').allTextContents();
  expect(evidence).toEqual(expect.arrayContaining([String(inventory.sources), String(inventory.scrolls)]));
  const description = await page.locator('meta[name="description"]').getAttribute('content');
  expect(description).toContain(`${inventory.scrolls} artigos`);
});

test('descrições de compartilhamento do jogo não somam os formatos', async ({ page }) => {
  await page.route('**/*', route => new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort());
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  for (const selector of ['meta[property="og:description"]', 'meta[name="twitter:description"]']) {
    const content = await page.locator(selector).getAttribute('content') || '';
    expect(content, selector).toContain(`${inventory.choice} questões de múltipla escolha`);
    expect(content, selector).not.toMatch(/\+\s*1\.?000/);
  }
});
