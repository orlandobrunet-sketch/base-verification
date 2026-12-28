import { grantChamberFixture } from '../helpers/chamber';
import { test, expect } from '@playwright/test';
import type { Server } from 'node:http';
import { openChamberCase } from '../helpers/chamber';
import { chamberCatalog } from '../helpers/chamber-catalog';

const { createLocalServer } = require('../helpers/local-static-server.cjs');
let server: Server;
let origin: string;

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

test.beforeAll(async () => {
  server = createLocalServer();
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Local Chamber server has no port');
  origin = `http://127.0.0.1:${address.port}`;
});

test.afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
});

test('a trilha permite rever o ato anterior e retomar o rascunho sem liberar uma etapa futura', async ({ page, context, isMobile }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await context.route('**/*', route => {
    const request = route.request();
    return request.method() === 'GET' && new URL(request.url()).origin === origin
      && request.resourceType() !== 'media' ? route.continue() : route.abort();
  });
  await context.routeWebSocket('**/*', socket => socket.close());
  await page.addInitScript(() => Math.random = () => 0.5);
  await page.goto(origin + '/jogar/?modo=jogo', { waitUntil: 'load' });
  await page.locator('[data-portal-route="guest"]').click();
  await page.locator('[data-atrium-route="modes"]').click();
  await grantChamberFixture(page);
  await page.locator('[data-mode-route="balance"]:visible').click();
  await expect(page.locator('#acidBaseOverlay')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Câmara do Equilíbrio', exact: true })).toBeFocused();
  await openChamberCase(page, 'aldric');
  await page.locator('[data-ab-start-acts]').click();
  const board = page.locator('.ab-act-board');
  await expect(board).toHaveAttribute('data-ab-act-kind', 'mc');
  await expect(board.locator('.ab-act-header .ab-progress')).toBeVisible();
  if (!isMobile) await expect(page.locator('#acidBaseOverlay')).toHaveClass(/nq-chamber-workspace/);
  await expect(page.getByRole('tablist', { name: 'Conteúdo do ato' })).toHaveCount(0);
  const firstOptions = await page.locator('[data-ab-pick]').allTextContents();
  const acts = chamberCatalog.find(patient => patient.id === 'aldric').acts;
  const wrongChoice = acts[0].options.find((option: any) => !option.correct).label;
  await page.getByRole('button', { name: wrongChoice, exact: true }).click();
  const next = page.locator('.ab-next');
  const outcome = page.locator('#abFeedbackOutcome');
  await expect(outcome).toBeVisible();
  await expect(outcome).toHaveText('A rever');
  await expect(next).toHaveAccessibleName(/Próximo Ato/);
  await expect(next).toHaveAccessibleDescription('A rever');
  await expect(next).toBeFocused();
  const progress = await page.evaluate(() => localStorage.getItem('nq-acidbase-progress'));
  await page.locator('.ab-next').click();
  await expect(board).toHaveAttribute('data-ab-act-kind', 'num');
  await expect(page.locator('#abFeedback')).toBeHidden();
  await page.locator('#abNumInput').fill('17.3');
  const secondPrompt = await page.locator('.ab-prompt').textContent();
  const trail = page.locator('.ab-progress');
  await expect(trail.locator('[aria-current="step"]')).toHaveCount(1);
  const future = trail.locator('.ab-dot').nth(2);
  expect(await future.evaluate(element => element.matches('button, a[href], [tabindex="0"], [data-ab-goto]'))).toBe(false);

  const review = trail.locator('[data-ab-goto="0"]');
  await expect(review).toHaveAccessibleName(/Rever Ato 1/);
  await review.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-ab-pick]')).toHaveText(firstOptions);
  await expect(page.locator('[data-ab-pick]:disabled')).toHaveCount(firstOptions.length);
  await expect(page.locator('#abFeedback')).toBeVisible();
  const resume = trail.locator('[data-ab-goto="1"]');
  await expect(resume).toHaveAccessibleName(/Retomar Ato 2/);
  await expect(trail.locator('[data-ab-goto="2"]')).toHaveCount(0);
  await resume.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.ab-prompt')).toHaveText(secondPrompt!);
  await expect(page.locator('#abNumInput')).toBeEnabled();
  await expect(page.locator('#abNumInput')).toHaveValue('17.3');
  await expect(page.locator('.ab-next')).toHaveCount(0);
  await expect(page.locator('[data-ab-grimoire]')).toBeVisible();
  await expect(trail.locator('[aria-current="step"]')).toHaveCount(1);
  expect(await page.evaluate(() => localStorage.getItem('nq-acidbase-progress'))).toBe(progress);
  await page.locator('#abNumInput').fill(String(acts[1].target));
  await page.locator('[data-ab-num-submit]').click();
  await expect(outcome).toBeVisible();
  await expect(outcome).toHaveText('Correto');
  await expect(next).toHaveAccessibleDescription('Correto');
  await expect(next).toBeFocused();
  await next.click();
  await page.locator('#abNumInput').fill(String(acts[2].target));
  await page.locator('[data-ab-num-submit]').click();
  await next.click();
  await expect(board).toHaveAttribute('data-ab-act-kind', 'cards');
  const include = board.locator('[data-ab-include]');
  if (isMobile) {
    const fold = page.locator('.abx-context-fold summary');
    await fold.click();
    await expect(page.locator('.ab-context .ab-gas-grid')).toBeVisible();
    await fold.click();
  } else {
    await expect(page.getByRole('tab', { name: 'Hipóteses', exact: true })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('tab', { name: 'História', exact: true }).click();
    await expect(page.locator('.ab-context .ab-narrative')).toBeVisible();
    await page.getByRole('tab', { name: 'Exames', exact: true }).click();
    const exams = await page.locator('.ab-context .ab-gas-grid').boundingBox();
    const prompt = await board.locator('.ab-prompt').boundingBox();
    expect(exams!.x + exams!.width).toBeLessThanOrEqual(prompt!.x);
    await expect(include).toBeInViewport({ ratio: 1 });
  }
  await include.scrollIntoViewIfNeeded();
  await expect(include).toBeInViewport({ ratio: 1 });
  await include.click({ trial: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  expect(errors).toEqual([]);
});
