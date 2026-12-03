import { test, expect, type Page } from '@playwright/test';
import { openChamberCase } from '../helpers/chamber';
import { chamberCatalog } from '../helpers/chamber-catalog';

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

async function open(page: Page, id = 'aldric') {
  await page.route('**/*', route => route.request().method() === 'GET' && ['localhost', '127.0.0.1'].includes(new URL(route.request().url()).hostname) ? route.continue() : route.abort());
  await page.addInitScript(() => Math.random = () => 0.5);
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await page.locator('[data-portal-route="guest"]').click();
  const previous = chamberCatalog.slice(0, chamberCatalog.findIndex(c => c.id === id)).map(c => c.id);
  await page.evaluate(ids => localStorage.setItem('nq-acidbase-progress', JSON.stringify({ completed: ids })), previous);
  await page.locator('[data-atrium-route="modes"]').click();
  await page.locator('[data-mode-route="balance"]:visible').click();
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  if (await page.locator('#nqEntryCinema[open]').count()) await page.keyboard.press('Escape');
  await openChamberCase(page, id);
  await page.locator('[data-ab-start-acts]').click();
}

async function finish(page: Page, id = 'aldric', refuseSave = false) {
  const acts = chamberCatalog.find(c => c.id === id).acts;
  for (const [index, act] of acts.entries()) {
    if (act.kind === 'mc') await page.locator('.ab-option').filter({ hasText: act.options.find((o: any) => o.correct).label }).click();
    else if (act.kind === 'num') { await page.locator('#abNumInput').fill(String(act.target)); await page.locator('[data-ab-num-submit]').click(); }
    else { for (const card of act.cards.filter((c: any) => c.correct)) await page.locator(`[data-ab-card-id="${card.id}"]`).click(); await page.locator('[data-ab-cards-submit]').click(); }
    if (refuseSave && index === acts.length - 1) await page.evaluate(() => {
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) { if (key === 'nq-acidbase-progress') throw Error('Technical refusal'); return set.call(this, key, value); };
    });
    await page.locator('.ab-next').click();
  }
}

test('resultado segue ao próximo caso salvo sem voltar ao catálogo nem pular com clique duplicado', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 390, height: 844 });
  await open(page); await finish(page);
  const result = page.locator('.ab-summary-title');
  await expect(result).toBeFocused();
  await expect(result).toBeInViewport();
  await expect(page.getByRole('region', { name: 'Rever decisões' })).toHaveCount(0);
  const next = page.locator('[data-ab-continue-case="mara"]');
  await expect(next).toBeVisible();
  if (isMobile) {
    const beforeReferences = await next.evaluate(button => {
      const references = button.closest('.ab-summary-view')?.querySelector('.ab-refs');
      return !!references && !!(button.compareDocumentPosition(references) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    expect(beforeReferences).toBe(true);
  }
  const saved = await page.evaluate(() => localStorage.getItem('nq-acidbase-progress'));
  expect(JSON.parse(saved!).completed).toContain('aldric');
  await next.evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
  await expect(page.locator('.ab-context .ab-title')).toHaveText('Curandeira Mara');
  await expect(page.locator('.ab-context .ab-title')).toBeFocused();
  await expect(page.locator('[data-ab-start-acts]')).toBeEnabled();
  await expect(page.locator('.ab-grid')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('nq-acidbase-progress'))).toBe(saved);
});

test('próximo caso revalida a conclusão persistida e não recria progresso removido', async ({ page }) => {
  await open(page); await finish(page);
  await page.evaluate(() => localStorage.setItem('nq-acidbase-progress', JSON.stringify({ completed: [] })));
  const raw = await page.evaluate(() => localStorage.getItem('nq-acidbase-progress'));
  await page.locator('[data-ab-continue-case="mara"]').click();
  await expect(page.locator('.ab-summary-title')).toBeVisible();
  await expect(page.locator('.ab-context .ab-title')).toHaveText('Ferreiro Aldric');
  expect(await page.evaluate(() => localStorage.getItem('nq-acidbase-progress'))).toBe(raw);
});

test('falha ao confirmar conclusão não libera próximo caso', async ({ page }) => {
  await open(page); await finish(page, 'aldric', true);
  await expect(page.locator('.ab-summary-title, [data-ab-continue-case], .ab-summary-review')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('nq-acidbase-progress')!).completed)).not.toContain('aldric');
});

test('resultado revisa erros e consultas antes da resposta sem alterar o caso salvo', async ({ page }) => {
  await open(page);
  const acts = chamberCatalog.find(c => c.id === 'aldric').acts;
  const feedbacks: string[] = [];
  let wrongChoice = '';
  for (const [index, act] of acts.entries()) {
    const grimoire = page.locator('[data-ab-grimoire]');
    if (index === 2) { await grimoire.click(); await grimoire.click(); }
    if (act.kind === 'mc') {
      const choice = act.options.find((option: any) => option.correct === (index !== 0));
      if (index === 0) wrongChoice = choice.label;
      await page.locator('.ab-option').filter({ hasText: choice.label }).click();
    } else if (act.kind === 'num') {
      const value = index === 1 ? act.target + act.tolerance + 3 : act.target;
      await page.locator('#abNumInput').fill(String(value));
      await page.locator('[data-ab-num-submit]').click();
    } else {
      const choice = act.cards.find((option: any) => !option.correct);
      await page.locator(`[data-ab-card-id="${choice.id}"]`).click();
      await page.locator('[data-ab-cards-submit]').click();
    }
    feedbacks.push((await page.locator('#abFeedback .ab-feedback-body').textContent())!);
    if (index === acts.length - 1) { await grimoire.click(); await grimoire.click(); }
    await page.locator('.ab-next').click();
  }
  const saved = await page.evaluate(() => localStorage.getItem('nq-acidbase-progress'));
  expect(JSON.parse(saved!).completed).toContain('aldric');
  const review = page.getByRole('region', { name: 'Rever decisões' });
  await expect(review).toBeVisible();
  await expect(page.locator('.ab-summary-stats strong').nth(0)).toHaveText('3');
  await expect(page.locator('.ab-summary-stats strong').nth(1)).toHaveText('2×');
  const entries = review.locator('details');
  await expect(entries).toHaveCount(4);
  for (const [index, status] of ['A rever', 'A rever', 'Com Grimório', 'A rever'].entries()) {
    const entry = entries.nth(index);
    const label = entry.locator('summary');
    await expect(label).toContainText(`Ato ${index + 1}`);
    await expect(label).toContainText(status);
    await expect(entry.locator('.ab-review-feedback')).toBeHidden();
    await label.press('Enter');
    await expect(label).toBeFocused();
    await expect(entry.locator('.ab-review-feedback')).toBeVisible();
    await expect(entry.locator('.ab-review-feedback')).toHaveText(feedbacks[index]);
    expect(await entry.evaluate(panel => panel.scrollWidth <= panel.clientWidth)).toBe(true);
    if (index === 0) await expect(entry.locator('.ab-review-response')).toContainText(wrongChoice);
    await label.press('Space');
    await expect(entry.locator('.ab-review-feedback')).toBeHidden();
  }
  const references = page.getByRole('tab', { name: 'Referências' });
  if (await references.isVisible()) {
    await references.click();
    await expect(review).toBeHidden();
    await page.getByRole('tab', { name: 'Conclusão' }).click();
    await expect(review).toBeVisible();
  }
  expect(await page.evaluate(() => localStorage.getItem('nq-acidbase-progress'))).toBe(saved);
  await expect(page.locator('[data-ab-continue-case="mara"]')).toBeEnabled();
});

test('último caso encerra o percurso e mantém replay e catálogo disponíveis', async ({ page }) => {
  await open(page, 'mireth'); await finish(page, 'mireth');
  await expect(page.locator('.ab-summary-title')).toBeVisible();
  await expect(page.locator('[data-ab-continue-case]')).toHaveCount(0);
  await expect(page.locator('[data-ab-replay]')).toBeEnabled();
  await expect(page.locator('[data-ab-back]')).toBeEnabled();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('nq-acidbase-progress')!).completed.length)).toBe(20);
});
