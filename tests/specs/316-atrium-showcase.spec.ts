import { test, expect, type Page } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

async function enter(page: Page, saved = false) {
  await page.route('**/*', r => ['localhost', '127.0.0.1'].includes(new URL(r.request().url()).hostname) ? r.continue() : r.abort());
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  if (saved) {
    await page.evaluate(() => localStorage.setItem('nefroquest-save', JSON.stringify({ schemaVersion: 6, character: 'nephros', level: 1, xp: 20, xpToNext: 200, score: 265, lives: 5, maxLives: 5, difficulty: 'easy', timestamp: Date.now() - 8 * 864e5 })));
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.evaluate(() => (window as any).playAsGuest());
  } else {
    await page.locator('[data-portal-route="guest"]').click();
  }
  await expect(page.locator('#welcomeScreen')).toBeVisible();
  // O percurso de cinco destaques pertence à conta com acesso à expansão.
  await page.evaluate(() => {
    (window as any).authUser = { id: 'showcase-fixture', app_metadata: { chamber_all_cases: true } };
  });
}

test('as cinco rotas e cada banner cabem na janela com uma jornada salva', async ({page}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({width:1600,height:795});
  await enter(page,true);
  await page.evaluate(() => document.fonts.ready);
  for (const [width,height] of [[1600,795],[1536,763],[1920,954],[1366,768],[1280,720],[1024,768],[1280,650]]) {
    await page.setViewportSize({width,height});
    const geometry = await page.evaluate(() => {
      const showcase = document.querySelector('#atriumShowcase')!;
      return [...showcase.querySelectorAll<HTMLButtonElement>('[data-showcase-go]')].map(dot => {
        dot.click();
        const box = showcase.getBoundingClientRect();
        const cta = showcase.querySelector('[data-showcase-slide]:not([hidden]) button')!.getBoundingClientRect();
        return box.bottom <= innerHeight && cta.bottom <= box.bottom && cta.height >= 40 && window.scrollY === 0;
      });
    });
    expect(geometry, width+' × '+height).toEqual([true,true,true,true,true]);
  }
});

test('a vitrine apresenta os cinco modos abaixo das rotas e navega por botões e pontos', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page);
  const showcase = page.getByRole('region', { name: 'Conheça também' });
  await expect(showcase).toBeVisible();
  const library = await page.locator('[data-atrium-route="library"]').boundingBox();
  expect((await showcase.boundingBox())!.y).toBeGreaterThan(library!.y + library!.height);
  const current = showcase.locator('[data-showcase-slide]:visible');
  await expect(current).toHaveCount(1);
  await expect(current.locator('h3')).toHaveText('Câmara do Equilíbrio');
  // Com movimento reduzido nada troca sozinho.
  await page.waitForTimeout(7600);
  await expect(current.locator('h3')).toHaveText('Câmara do Equilíbrio');
  await expect(showcase.locator('[data-showcase-toggle]')).toHaveAttribute('aria-pressed', 'true');
  await showcase.getByRole('button', { name: 'Próximo modo' }).click();
  await expect(current.locator('h3')).toHaveText('Julgamento Rápido');
  await showcase.getByRole('button', { name: 'Modo anterior' }).click();
  await showcase.getByRole('button', { name: 'Modo anterior' }).click();
  await expect(current.locator('h3')).toHaveText('Estudo direcionado');
  await showcase.getByRole('button', { name: 'Prova Simulada', exact: true }).click();
  await expect(showcase.getByRole('button', { name: 'Prova Simulada', exact: true })).toHaveAttribute('aria-current', 'true');
  await expect(current.locator('h3')).toHaveText('Prova Simulada');
  await page.keyboard.press('ArrowRight');
  await expect(current.locator('h3')).toHaveText('Ponto Fraco');
  await expect(showcase.getByRole('button', { name: 'Ponto Fraco', exact: true })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
});

test('a vitrine preserva título, descrição e botão nos cinco modos com texto a 200%', async ({page}) => {
  await page.setViewportSize({width: 320, height: 740});
  await page.emulateMedia({reducedMotion: 'reduce'});
  await enter(page);
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  const showcase = page.locator('#atriumShowcase');
  const dots = showcase.locator('[data-showcase-go]');
  await expect(dots).toHaveCount(5);
  for (const dot of await dots.all()) {
    await dot.click();
    const leaks = await showcase.locator('.nql-showcase__head p, [data-showcase-slide]:visible :is(h3, p, button)').evaluateAll(items =>
      items.filter(el => el.scrollWidth > el.clientWidth + 1 ||
        el.getBoundingClientRect().right > innerWidth + 1).map(el => el.textContent?.trim()));
    expect(leaks).toEqual([]);
  }
});

test('a vitrine troca sozinha, para ao focar e pode ser pausada', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install();
  await enter(page);
  // The guest button can land under the first banner after the portal closes.
  // Move off the carousel to exercise automatic playback, then pause by focus.
  await page.mouse.move(0, 0);
  await expect(page.locator('#atriumShowcase:hover')).toHaveCount(0);
  const showcase = page.getByRole('region', { name: 'Conheça também' });
  const title = showcase.locator('[data-showcase-slide]:visible h3');
  await expect(title).toHaveText('Câmara do Equilíbrio');
  await page.clock.runFor(7100);
  await expect(title).toHaveText('Julgamento Rápido');
  await showcase.getByRole('button', { name: 'Pausar a apresentação dos modos' }).click();
  await page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
  await page.mouse.move(0, 0);
  await page.clock.runFor(15000);
  await expect(title).toHaveText('Julgamento Rápido');
  await showcase.getByRole('button', { name: 'Retomar a apresentação dos modos' }).click();
  await showcase.locator('.nql-showcase__cta:visible').focus();
  await page.clock.runFor(15000);
  await expect(title).toHaveText('Julgamento Rápido');
});

test('a vitrine volta a alternar após escolher uma indicação ou retomar sem tirar o ponteiro', async ({page, hasTouch}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install();
  await enter(page);
  const showcase = page.locator('#atriumShowcase');
  const title = showcase.locator('[data-showcase-slide]:visible h3');
  const exam = showcase.getByRole('button', { name: 'Prova Simulada', exact: true });
  if (hasTouch) await exam.tap();
  else await exam.click();
  await expect(title).toHaveText('Prova Simulada');
  await page.clock.fastForward(7100);
  await expect(title).toHaveText('Ponto Fraco');
  await showcase.getByRole('button', { name: 'Pausar a apresentação dos modos' }).click();
  await page.clock.fastForward(15000);
  await expect(title).toHaveText('Ponto Fraco');
  await showcase.getByRole('button', { name: 'Retomar a apresentação dos modos' }).click();
  await page.clock.fastForward(7100);
  await expect(title).toHaveText('Estudo direcionado');
  await title.hover();
  await page.clock.fastForward(7100);
  await expect(title).toHaveText('Câmara do Equilíbrio');
  await showcase.locator('.nql-showcase__cta:visible').hover();
  await page.clock.fastForward(7100);
  await expect(title).toHaveText('Câmara do Equilíbrio');
  await page.mouse.move(0, 0);
  await page.clock.fastForward(7100);
  await expect(title).toHaveText('Julgamento Rápido');
});

test('a vitrine congela em segundo plano e respeita mudanças de movimento reduzido', async ({page}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install();
  await enter(page);
  await page.mouse.move(0, 0);
  const showcase = page.locator('#atriumShowcase');
  const title = showcase.locator('[data-showcase-slide]:visible h3');
  const visibility = (hidden: boolean) => page.evaluate(value => {
    if (value) Object.defineProperty(document, 'hidden', { configurable: true, value });
    else Reflect.deleteProperty(document, 'hidden');
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
  await visibility(true);
  await page.clock.fastForward(15000);
  await expect(title).toHaveText('Câmara do Equilíbrio');
  await visibility(false);
  await page.clock.fastForward(7100);
  await expect(title).toHaveText('Julgamento Rápido');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(showcase.locator('[data-showcase-toggle]')).toHaveAttribute('aria-pressed', 'true');
  await page.clock.fastForward(7100);
  await expect(title).toHaveText('Julgamento Rápido');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(showcase.locator('[data-showcase-toggle]')).toHaveAttribute('aria-pressed', 'false');
  await page.clock.fastForward(7100);
  await expect(title).toHaveText('Prova Simulada');
});

test('o botão da vitrine abre o modo anunciado', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page);
  await page.getByRole('button', { name: 'Entrar na Câmara' }).click();
  await expect(page.locator('#acidBaseOverlay')).toBeVisible();
});

test('título das rotas cabe numa linha e o rótulo da Jornada ativa fica centrado na faixa', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, true);
  const lines = await page.locator('#atriumRoutesTitle').evaluate(h => {
    const line = parseFloat(getComputedStyle(h).lineHeight);
    return Math.round(h.getBoundingClientRect().height / line);
  });
  expect(lines).toBe(1);
  await page.evaluate(() => { const s = document.getElementById('cloudSyncStatus')!; s.hidden = false; s.textContent = 'Salvo na nuvem'; });
  const geometry = await page.evaluate(() => {
    const top = document.querySelector('#welcomeSavedInfo .wsaved-top')!.getBoundingClientRect();
    const label = document.querySelector('#welcomeSavedInfo .wsaved-label')!.getBoundingClientRect();
    return { above: label.top - top.top, below: top.bottom - label.bottom };
  });
  expect(Math.abs(geometry.above - geometry.below)).toBeLessThanOrEqual(3);
  expect(geometry.above).toBeGreaterThanOrEqual(8);
});
