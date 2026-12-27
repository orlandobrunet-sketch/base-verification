import { test, expect, type Page } from '@playwright/test';
import { routeTechnicalQuestionBank } from '../helpers/technical-question-bank';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { resolve } from 'node:path';

// Um Pergaminho de baú herda o tema da publicação a que pertence, pelos
// vínculos editoriais que já existem (questões que citam a fonte da mesma obra).
test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });
const source = createContext({});
runInContext(readFileSync(resolve(__dirname, '../../data/refs.js'), 'utf8') + ';globalThis.refs = refsDB;', source);
const references = JSON.parse(JSON.stringify((source as any).refs));

async function open(page: Page, baseURL: string, unlocked: number[], favorites: string[]) {
  const origin = new URL(baseURL).origin;
  await page.context().route('**/*', route => {
    const request = route.request();
    return new URL(request.url()).origin === origin && ['GET', 'HEAD'].includes(request.method()) ? route.continue() : route.abort();
  });
  await routeTechnicalQuestionBank(page, [
    { qid: 'scroll-theme-318-a', cat: 'drc', diff: 'medium', q: 'Marcador técnico A.', opts: ['A', 'B', 'C', 'D'], ans: 0, exp: 'Teste.', refs: ['dapa'] },
    { qid: 'scroll-theme-318-b', cat: 'farmacologia', diff: 'medium', q: 'Marcador técnico B.', opts: ['A', 'B', 'C', 'D'], ans: 0, exp: 'Teste.', refs: ['credence'] },
  ], references);
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await page.locator('[data-portal-route="guest"]').click();
  await page.evaluate(async ({ unlocked, favorites }) => {
    localStorage.setItem('nq-unlocked-refs', JSON.stringify([]));
    localStorage.setItem('unlockedArticles', JSON.stringify(unlocked));
    localStorage.setItem('nq-bib-favorites', JSON.stringify(favorites));
    await (window as any)._loadTopics();
    await (window as any).carregarDadosGrimorio();
    (window as any).isAdminUser = () => false;
    (window as any).openDashboard({ tab: 'library' });
  }, { unlocked, favorites });
  await expect(page.locator('#nqdPane-library')).toBeVisible();
  await page.locator('[data-library-filter-toggle]').click();
}

const DAPA_TITLE = 'DAPA-CKD — Dapagliflozina em pacientes com doença renal crônica';
const scroll = (page: Page) => page.locator('[data-library-entry][data-library-kind="scroll"]').filter({ hasText: DAPA_TITLE });

test('Pergaminho DAPA-CKD continua visível ao filtrar pelo tema da publicação', async ({ page, baseURL }) => {
  await open(page, baseURL!, [14], ['__art_14']);
  await expect(scroll(page).first()).toBeVisible();
  const before = await scroll(page).first().evaluate(el => ({ rarity: el.getAttribute('data-library-rarity'), favorite: el.getAttribute('data-library-favorite'), unlocked: el.classList.contains('nqd-library-item') }));
  const themeOption = await page.locator('#nqDashLibraryFilter option[value^="theme:"]').evaluateAll(options =>
    options.map(option => (option as HTMLOptionElement).value));
  // A fonte DAPA-CKD é citada por uma questão de um único eixo.
  await expect(page.locator('[data-library-work="work:dapa_ckd"] [data-library-entry]')).toHaveCount(1);
  const dapaTheme = await scroll(page).getAttribute('data-library-theme');
  expect(dapaTheme).toMatch(/DRC|renal crônica/i);
  expect(themeOption).toContain(`theme:${dapaTheme}`);
  await page.locator('#nqDashLibraryFilter').selectOption(`theme:${dapaTheme}`);
  await expect(scroll(page).first()).toBeVisible();
  await expect(scroll(page).first()).toHaveAttribute('data-library-theme', dapaTheme!);
  // Raridade, favorito e desbloqueio não mudam.
  const after = await scroll(page).first().evaluate(el => ({ rarity: el.getAttribute('data-library-rarity'), favorite: el.getAttribute('data-library-favorite'), unlocked: el.classList.contains('nqd-library-item') }));
  expect(after).toEqual(before);
  expect(after.favorite).toBe('true');
  expect(after.unlocked).toBe(true);
  // Em outro tema, o pergaminho sai da lista.
  const other = themeOption.find(value => value !== `theme:${dapaTheme}`);
  expect(other).toBeTruthy();
  await page.locator('#nqDashLibraryFilter').selectOption(other!);
  await expect(scroll(page)).toHaveCount(1);
  for (const el of await scroll(page).all()) await expect(el).toBeHidden();
});

test('Pergaminho sem obra vinculada continua sem tema inventado', async ({ page, baseURL }) => {
  await open(page, baseURL!, [27], []);
  const sprint = page.locator('[data-library-entry][data-library-kind="scroll"]').filter({ hasText: /SPRINT/ }).first();
  await expect(sprint).toBeVisible();
  await expect(sprint).toHaveAttribute('data-library-theme', '');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('unlockedArticles') || '[]'))).toEqual([27]);
});
