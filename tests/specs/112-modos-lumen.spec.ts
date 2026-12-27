import { test, expect, type Page } from '@playwright/test';
import { injectGameState } from '../helpers/game';
import { medirContraste } from '../helpers/contraste';

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

async function abrir(page: Page, largura = 390, grande = false, altura = 844) {
  await page.setViewportSize({ width: largura, height: altura });
  await page.route('**/*', r => new URL(r.request().url()).hostname === 'localhost' ? r.continue() : r.abort());
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await injectGameState(page);
  await page.waitForLoadState('load');
  if (grande) await page.addStyleTag({ content: 'html { font-size: 32px !important; }' });
  const origem = page.locator('#forgeBtn:visible, .mdock-btn.forge-item:visible').first();
  await origem.focus();
  await page.evaluate(() => (window as any).openGameModesPopup());
  const dialogo = page.getByRole('dialog', { name: 'Modos de jogo', exact: true });
  await expect(dialogo).toBeVisible();
  await expect.poll(async () => dialogo.evaluate(element => {
    let opacity = 1;
    let current: Element | null = element;
    while (current && current !== document.documentElement) {
      opacity *= Number.parseFloat(getComputedStyle(current).opacity) || 0;
      current = current.parentElement;
    }
    return opacity;
  }), { message: 'O diálogo de modos deve estar visível antes da auditoria' }).toBe(1);
  return { dialogo, origem };
}

for (const largura of [320, 390, 1280]) {
  test('Modos de jogo mantém leitura e toque em ' + largura + ' px', async ({ page }) => {
    const { dialogo } = await abrir(page, largura, true);
    await expect(dialogo).toHaveAttribute('aria-modal', 'true');
    await expect(dialogo.getByRole('button', { name: /Estudo direcionado/ })).toBeFocused();
    await expect(dialogo.locator('[data-mode-route="balance"]')).toBeHidden();
    await expect(dialogo.locator('.nqmodes-route:visible')).toHaveCount(5);
    const falhas = await page.evaluate(medirContraste, '.nqmodes-dialog');
    expect(falhas, JSON.stringify(falhas)).toEqual([]);
    const geometria = await dialogo.evaluate(el => {
      const erros: string[] = [];
      for (const b of el.querySelectorAll('button:not([hidden])')) {
        const r = b.getBoundingClientRect();
        if (r.width < 44 || r.height < 44) erros.push('alvo: ' + b.textContent);
      }
      const textos = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = textos.nextNode(); n; n = textos.nextNode()) {
        if (!(n.textContent || '').trim()) continue;
        const g = document.createRange(); g.selectNodeContents(n);
        if ([...g.getClientRects()].some(r => r.width && (r.left < -1 || r.right > innerWidth + 1))) erros.push('texto: ' + n.textContent);
      }
      if (el.scrollWidth > el.clientWidth + 1) erros.push('rolagem horizontal');
      return erros;
    });
    expect(geometria).toEqual([]);
  });
}

test('Modos permite alcançar a última rota em paisagem com texto a 200%', async ({ page }) => {
  const { dialogo } = await abrir(page, 844, true, 320);
  const fechar = dialogo.getByRole('button', { name: 'Fechar modos de jogo', exact: true });
  await expect(fechar).toBeInViewport();
  await expect(dialogo.locator('[data-mode-route="balance"]')).toBeHidden();
  const ultimaRota = dialogo.locator('.nqmodes-route:visible').last();
  await expect(ultimaRota).toHaveAttribute('data-mode-route', 'rapid');
  await ultimaRota.scrollIntoViewIfNeeded();
  await expect(ultimaRota).toBeInViewport({ ratio: 0.9 });
  await ultimaRota.focus();
  await expect(ultimaRota).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialogo).not.toBeVisible();
});

test('Tab, Escape e reabertura preservam o foco e o estado da jornada', async ({ page }) => {
  const { dialogo, origem } = await abrir(page);
  const estado = await page.evaluate(() => {
    const s = (window as any).state;
    return JSON.stringify({ score: s.score, lives: s.lives, difficulty: s.difficulty, gold: s.gold, idx: s.idx, correctTotal: s.correctTotal });
  });
  for (let rodada = 0; rodada < 3; rodada++) {
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press(i % 2 ? 'Shift+Tab' : 'Tab');
      expect(await dialogo.evaluate(el => el.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(dialogo).not.toBeVisible();
    await expect(origem).toBeFocused();
    expect(await page.evaluate(() => {
      const s = (window as any).state;
      return JSON.stringify({ score: s.score, lives: s.lives, difficulty: s.difficulty, gold: s.gold, idx: s.idx, correctTotal: s.correctTotal });
    })).toBe(estado);
    if (rodada < 2) {
      await page.evaluate(() => (window as any).openGameModesPopup());
      await expect(dialogo).toBeVisible();
      await expect(dialogo.getByRole('button', { name: /Estudo direcionado/ })).toBeFocused();
    }
  }
});

test('fechar pelo botão e tocar o fundo preservam o contrato', async ({ page }) => {
  const { dialogo, origem } = await abrir(page);
  await page.locator('#gameModesOverlay').click({ position: { x: 2, y: 2 } });
  await expect(dialogo).toBeVisible();
  await dialogo.getByRole('button', { name: 'Fechar modos de jogo', exact: true }).click();
  await expect(dialogo).not.toBeVisible();
  await expect(origem).toBeFocused();
});

test('escolher Estudo entrega o foco ao seletor existente', async ({ page }) => {
  const { dialogo } = await abrir(page);
  await dialogo.getByRole('button', { name: /Estudo e revisão/ }).click();
  await expect(dialogo).not.toBeVisible();
  const estudo = page.locator('.study-mode-popup');
  await expect(estudo).toBeVisible();
  expect(await estudo.evaluate(el => el.contains(document.activeElement))).toBe(true);
});

test('Pixel 7 abre e fecha modos por toque e entrega Estudo sem alterar a jornada', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'contrato de toque executado no projeto Pixel 7');
  const { dialogo, origem } = await abrir(page, 390, true);
  const snapshot = () => page.evaluate(() => {
    const s = (window as any).state;
    return JSON.stringify({ gold: s.gold, score: s.score, lives: s.lives, xp: s.xp, idx: s.idx, correctTotal: s.correctTotal });
  });
  const antes = await snapshot();
  await dialogo.getByRole('button', { name: 'Fechar modos de jogo', exact: true }).tap();
  await expect(dialogo).not.toBeVisible();
  await expect(origem).toBeFocused();
  await page.evaluate(() => (window as any).openGameModesPopup());
  await expect(dialogo).toBeVisible();
  await dialogo.getByRole('button', { name: /Estudo e revisão/ }).tap();
  await expect(dialogo).not.toBeVisible();
  const estudo = page.locator('.study-mode-popup');
  await expect(estudo).toBeVisible();
  expect(await estudo.evaluate(el => el.contains(document.activeElement))).toBe(true);
  expect(await snapshot()).toBe(antes);
});
