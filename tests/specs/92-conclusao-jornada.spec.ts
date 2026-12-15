import { test, expect, type Page } from '@playwright/test';
import { injectGameState } from '../helpers/game';
import { medirContraste } from '../helpers/contraste';

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });
async function abrir(page: Page, comTrofeu = false) {
  await page.route('**/*', r => new URL(r.request().url()).hostname === 'localhost' ? r.continue() : r.abort());
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await injectGameState(page, { gold: 0 });
  await page.waitForLoadState('load');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('#forgeBtn:visible, .mdock-btn.forge-item:visible').first().focus();
  if (comTrofeu) await page.evaluate(() => (0, eval)('saveUnlockedAchievements(["arqui_nefromante_slayer"])'));
  await page.evaluate(() => (0, eval)('state.score=25000;state.level=15;state.gold=800;state.correctTotal=100;state.gameCompleted=true;showGameCompletionModal();'));
  const card = page.getByRole('dialog', { name: 'Jornada concluída', exact: true });
  await expect(card).toBeVisible();
  return card;
}

test('conclusão mostra arte e resultados reais; continuar preserva a jornada', async ({ page }) => {
  const card = await abrir(page);
  await expect(card.locator('.nqvictory-stats dd')).toHaveText(['25.000', '15', '100', '800']);
  // O selo só aparece quando a conquista nativa foi de fato concedida (coberto no spec 173);
  // este estado injetado não a concede, então nenhum título é anunciado à toa.
  await expect(card.locator('.nqvictory-champion')).toHaveCount(0);
  await expect(card.getByRole('button', { name: 'Voltar à tela inicial', exact: true })).toBeVisible();
  await expect.poll(() => card.locator('img').evaluate((e: HTMLImageElement) => e.complete && e.naturalWidth > 0)).toBe(true);
  expect(await card.locator('img').evaluate(e => getComputedStyle(e).animationName)).toBe('none');
  const shareBox = (await card.getByRole('button', { name: 'Compartilhar', exact: true }).boundingBox())!;
  const cardBox = (await card.boundingBox())!;
  expect(Math.abs(shareBox.x + shareBox.width / 2 - cardBox.x - cardBox.width / 2)).toBeLessThanOrEqual(1);
  const button = card.getByRole('button', { name: 'Continuar jogando', exact: true });
  await expect(button).toBeFocused();
  for (const key of ['Tab', 'Tab', 'Tab', 'Shift+Tab']) {
    await page.keyboard.press(key);
    expect(await card.evaluate(e => e.contains(document.activeElement))).toBe(true);
  }
  if (process.env.NQ_CAPTURE_DIR) await page.screenshot({ path: process.env.NQ_CAPTURE_DIR + '/conclusao-integrada-' + test.info().project.name + '.png' });
  await button.click();
  await expect(page.locator('#victoryModal')).toHaveCount(0);
  await expect(page.locator('#mainApp')).toBeVisible();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('nefroquest-save')!).correctTotal)).toBe(100);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('nefroquest-save')!));
  expect(await page.evaluate(() => (0, eval)('state.completedGame'))).toBe(true);
  expect(saved.correctTotal).toBe(100);
  expect(saved.score).toBe(25000);
  await expect(page.locator('#forgeBtn:visible, .mdock-btn.forge-item:visible').first()).toBeFocused();
});

test('vitória com troféu mostra cena, resultados e ações juntos, mesmo em 320 × 568', async ({ page }) => {
  const card = await abrir(page, true);
  await expect(card.locator('.nqvictory-awarded strong')).toHaveText('Campeão da Nefrologia');
  await expect.poll(() => card.locator('img').evaluateAll(imgs => imgs.length === 2 &&
    imgs.every(img => (img as HTMLImageElement).naturalWidth > 0))).toBe(true);
  for (const viewport of [{width:1280, height:720}, {width:390, height:844}, {width:320, height:568}]) {
    await page.setViewportSize(viewport);
    await page.evaluate(() => document.fonts.ready);
    await expect(card.getByRole('button', { name: 'Continuar jogando' })).toBeFocused();
    await expect(card.locator('.nqvictory-awarded img')).toBeInViewport({ratio: .99});
    await expect(card.locator('.nqvictory-stats')).toBeInViewport({ratio: .99});
    await expect(card.locator('.nqvictory-end')).toBeInViewport({ratio: .99});
    expect(await card.evaluate(el => el.getAnimations({subtree: true}).length)).toBe(0);
    expect(await card.getByRole('region').evaluate(el => Math.max(
      el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth
    ))).toBeLessThanOrEqual(1);
  }
  await page.emulateMedia({reducedMotion:'no-preference'});
  await expect.poll(() => card.locator('.nqvictory-sparks g').first().evaluate(el => el.getAnimations().length)).toBeGreaterThan(0);
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect.poll(() => card.evaluate(el => el.getAnimations({subtree:true}).length)).toBe(0);
});

test('vitória em paisagem abre na cena e permite avançar até a última ação pelo teclado', async ({ page }) => {
  await page.setViewportSize({width:740, height:360});
  const card = await abrir(page, true);
  await expect(card.getByRole('region')).toBeFocused();
  expect(await card.evaluate(el => el.scrollTop)).toBe(0);
  await page.keyboard.press('Tab');
  await expect(card.getByRole('button', { name: 'Continuar jogando' })).toBeFocused();
  for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
  await expect(card.locator('.nqvictory-end')).toBeFocused();
  await expect(card.locator('.nqvictory-end')).toBeInViewport();
});

test('encerrar remove celebração e deixa o envio da pontuação acessível', async ({ page }) => {
  const card = await abrir(page);
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('nefroquest-stats') || '{}').gamesPlayed || 0);
  await card.getByRole('button', { name: 'Encerrar jornada', exact: true }).click();
  await expect(page.locator('#victoryModal')).toHaveCount(0);
  await expect(page.locator('#nameModal')).toHaveClass(/show/);
  await expect(page.locator('#playerName')).toBeFocused();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('nefroquest-stats') || '{}').gamesPlayed || 0)).toBe(before + 1);
  expect(await page.evaluate(() => (0, eval)('state.completedGame'))).toBe(true);
});

test('compartilhar mantém o resumo da conquista sem encerrar o jogo', async ({ page }) => {
  const card = await abrir(page);
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text: string) => { (window as any).victoryShareText = text; } } });
  });
  await card.getByRole('button', { name: 'Compartilhar', exact: true }).click();
  await expect.poll(() => page.evaluate(() => (window as any).victoryShareText || '')).toContain('25000 pontos · Nível 15');
  await expect(card).toBeVisible();
  expect(await page.evaluate(() => (0, eval)('state.completedGame'))).not.toBe(true);
});

test('a vitória inclui o link oficial uma vez e cancelar não copia nem abre outro site', async ({ page }) => {
  const card = await abrir(page);
  await page.evaluate(() => {
    const log: any = (window as any).shareLog = { calls: [], copies: 0, windows: 0 };
    window.open = () => { log.windows++; return null; };
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { log.copies++; } } });
    Object.defineProperty(navigator, 'share', { configurable: true, value: async (payload: ShareData) => {
      log.calls.push(payload);
      if (log.calls.length === 2) throw new DOMException('Cancelado', 'AbortError');
    } });
  });
  const share = card.getByRole('button', { name: 'Compartilhar', exact: true });
  await share.click();
  await share.click();
  const log = await page.evaluate(() => (window as any).shareLog);
  expect(log.calls).toHaveLength(2);
  const { text, url } = log.calls[0];
  expect(text).toContain('25000 pontos · Nível 15');
  expect([text, url].join(' ').match(/https?:\/\/\S+/g)).toEqual(['https://nefroquest.com']);
  expect(log.copies).toBe(0);
  expect(log.windows).toBe(0);
  await expect(page.getByRole('dialog', { name: 'Copiar resultado' })).toHaveCount(0);
  await expect(card).toBeVisible();
});

for (const failure of ['sem APIs', 'com permissão negada']) {
  test(`vitória ${failure} oferece cópia integral e volta ao resultado`, async ({ page }) => {
    const card = await abrir(page);
    await page.setViewportSize({ width: 320, height: 568 });
    await page.evaluate(failure => {
      const blocked = async () => { throw new DOMException('Negado', 'NotAllowedError'); };
      (window as any).externalWindow = false;
      window.open = () => { (window as any).externalWindow = true; return null; };
      Object.defineProperty(navigator, 'share', { configurable: true, value: failure === 'sem APIs' ? undefined : blocked });
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: failure === 'sem APIs' ? undefined : { writeText: blocked } });
    }, failure);
    const share = card.getByRole('button', { name: 'Compartilhar', exact: true });
    await share.click();
    const copy = page.getByRole('dialog', { name: 'Copiar resultado' });
    const text = copy.getByRole('textbox', { name: 'Resumo da jornada' });
    await expect(text).toBeFocused();
    await expect(text).toHaveJSProperty('readOnly', true);
    const value = await text.inputValue();
    expect(value).toContain('25000 pontos · Nível 15');
    expect(value).toContain('https://nefroquest.com');
    expect(await text.evaluate((el: HTMLTextAreaElement) => el.value.slice(el.selectionStart, el.selectionEnd))).toBe(value);
    for (const [width, height, fontSize] of [[320, 568, 16], [320, 568, 32], [640, 320, 16]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(size => document.documentElement.style.fontSize = size + 'px', fontSize);
      await expect(text).toBeInViewport({ ratio: .99 });
      await expect(copy.getByRole('button', { name: 'Fechar' })).toBeInViewport({ ratio: .99 });
      expect(await copy.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    }
    await copy.getByRole('button', { name: 'Fechar' }).click();
    await expect(copy).toHaveCount(0);
    await expect(share).toBeFocused();
    expect(await page.evaluate(() => (window as any).externalWindow)).toBe(false);
    await expect(card.locator('.nqvictory-stats dd')).toHaveText(['25.000', '15', '100', '800']);
  });
}

for (const width of [320, 390]) test('resultado a 200% mantém leitura e ações em ' + width, async ({ page }) => {
  await page.setViewportSize({ width, height: 700 });
  const card = await abrir(page);
  await page.evaluate(() => document.documentElement.style.fontSize = '32px');
  expect(await card.evaluate(e => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
  for (const button of await card.locator('button').all()) {
    const r = (await button.boundingBox())!;
    expect(r.x).toBeGreaterThanOrEqual(0);
    expect(r.x + r.width).toBeLessThanOrEqual(width);
    expect(r.y + r.height).toBeLessThanOrEqual(700);
    expect(r.height).toBeGreaterThanOrEqual(44);
  }
  const reading = card.getByRole('region');
  await reading.focus(); await page.keyboard.press('End');
  await expect.poll(() => reading.evaluate(e => e.scrollTop)).toBeGreaterThan(0);
  expect(await reading.evaluate(e => getComputedStyle(e).scrollbarWidth)).toBe('none');
  expect(await page.evaluate(medirContraste, '#victoryModal')).toEqual([]);
  if (process.env.NQ_CAPTURE_DIR) await page.screenshot({ path: process.env.NQ_CAPTURE_DIR + '/conclusao-integrada-' + width + '-200.png' });
});
