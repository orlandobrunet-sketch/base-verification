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
    if (id === 'mireth' && act.kind === 'cards') await stableNextEdge(page);
    await page.locator('.ab-next').click();
  }
}

async function stableNextEdge(page: Page) {
  const next = page.locator('.ab-next');
  await next.scrollIntoViewIfNeeded();
  const original = await next.boundingBox();
  expect(original).not.toBeNull();
  const point = { x: original!.x + original!.width / 2, y: original!.y + original!.height - .5 };
  await page.mouse.move(point.x, point.y);
  const measure = () => next.evaluate((button, point) => {
    const box = button.getBoundingClientRect();
    return { x: box.x, y: box.y, width: box.width, height: box.height,
      hit: button.contains(document.elementFromPoint(point.x, point.y)), scrollY };
  }, point);
  const first = await measure();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const second = await measure();
  await test.info().attach('next-hover-edge', { contentType: 'application/json', body: JSON.stringify({ point, original, first, second }) });
  for (const key of ['x', 'y', 'width', 'height'] as const) {
    expect(first[key], `hover must preserve ${key}`).toBeCloseTo(original![key], 5);
    expect(second[key], `hover must keep ${key} stable`).toBeCloseTo(first[key], 5);
  }
  expect(first.hit).toBe(true); expect(second.hit).toBe(true);
  expect(second.scrollY).toBe(first.scrollY);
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

for (const motion of ['reduce', 'no-preference'] as const) test.describe('encerramento com movimento ' + motion, () => {
test.use({ contextOptions: { reducedMotion: motion } });
test('último caso encerra o percurso e mantém replay e catálogo disponíveis', async ({ page }) => {
  expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(motion === 'reduce');
  await open(page, 'mireth'); await finish(page, 'mireth');
  await expect(page.locator('.ab-summary-title')).toBeVisible();
  await expect(page.locator('[data-ab-continue-case]')).toHaveCount(0);
  await expect(page.locator('[data-ab-replay]')).toBeEnabled();
  await expect(page.locator('[data-ab-back]')).toBeEnabled();
  const completed = await page.evaluate(() => localStorage.getItem('nq-acidbase-progress'));
  expect(JSON.parse(completed!).completed).toHaveLength(20);
  const sanctuary = page.getByRole('button', { name: 'Entrar na Câmara do Equilíbrio', exact: true });
  await expect(sanctuary).toBeEnabled();
  await page.locator('[data-ab-replay]').click();
  await expect(page.locator('#acidBaseOverlay')).toHaveAttribute('data-ab-case-id', 'mireth');
  await expect(page.locator('.ab-context .ab-title')).toBeFocused();
  await page.getByRole('button', { name: 'Voltar à Câmara', exact: true }).click();
  await expect(page.locator('#acidBaseOverlay')).toHaveAttribute('data-ab-tela', 'hub');
  await expect(page.locator('#abHubNextTitle')).toHaveText('O equilíbrio foi restaurado');
  await expect(page.locator('[data-ab-next], [data-ab-route-locked]')).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Mapa dos casos', exact: true }).locator('[data-ab-map-case]')).toHaveCount(20);
  const catalog = page.getByRole('tab', { name: 'Casos clínicos (20)', exact: true });
  if (await catalog.isVisible()) await catalog.click();
  const cards = page.locator('.ab-grid [data-ab-case]');
  await expect(cards).toHaveCount(20);
  expect(await cards.evaluateAll(buttons => buttons.every(button => !(button as HTMLButtonElement).disabled))).toBe(true);
  const paging = page.getByRole('navigation', { name: 'Página', exact: true });
  if (await paging.count()) for (let index = 0; index < 5; index++) {
    const back = paging.getByRole('button', { name: 'Anterior', exact: true });
    if (!await back.isEnabled()) break;
    await back.click();
  }
  const seen = new Set<string>();
  for (let index = 0; index < 5; index++) {
    for (const id of await page.locator('.ab-grid [data-ab-case]:visible').evaluateAll(buttons => buttons.map(button => button.getAttribute('data-ab-case')!))) seen.add(id);
    const forward = paging.getByRole('button', { name: 'Próxima', exact: true });
    if (!await paging.count() || !await forward.isEnabled()) break;
    await forward.click();
  }
  expect([...seen].sort()).toEqual(chamberCatalog.map(patient => patient.id).sort());
  await openChamberCase(page, 'mireth');
  await page.getByRole('button', { name: 'Voltar à Câmara', exact: true }).click();
  await expect(page.locator('[data-ab-case="mireth"]')).toBeFocused();
  await expect(page.locator('[data-ab-case="mireth"]')).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => localStorage.getItem('nq-acidbase-progress'))).toBe(completed);
});
});

test('encerrar Mireth permite chegar ao santuário, revisitar o mapa e voltar ao jogo', async ({ page }) => {
  await open(page, 'mireth');
  await finish(page, 'mireth');
  const completed = await page.evaluate(() => localStorage.getItem('nq-acidbase-progress'));
  await page.getByRole('button', { name: 'Entrar na Câmara do Equilíbrio', exact: true }).click();
  await expect(page.locator('#acidBaseOverlay')).toHaveAttribute('data-ab-tela', 'santuario');
  await expect(page.getByRole('heading', { name: 'Câmara do Equilíbrio', exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'Revisitar o mapa' }).click();
  const gate = page.locator('.ab-atlas-gate');
  await expect(gate).toBeFocused();
  await gate.press('Enter');
  await page.getByRole('button', { name: 'Voltar ao jogo' }).click();
  await expect(page.locator('#acidBaseOverlay')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('nq-acidbase-progress'))).toBe(completed);
});
