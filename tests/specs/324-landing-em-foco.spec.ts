import { test, expect } from '@playwright/test';

// A legenda "Em foco" do acervo de diretrizes diz qual capa está no centro.
// No celular (e com movimento reduzido) o acervo rola de lado; a legenda
// ficava dentro da área que rola e saía da tela junto com as capas.
test.use({ serviceWorkers: 'block' });

// Espera a entrada animada da legenda terminar antes de medir.
async function legendaParada(page: import('@playwright/test').Page) {
  await page.waitForFunction(() => {
    const el = document.querySelector('.guideline-flow__status');
    if (!el) return false;
    const entrando = el.classList.contains('reveal-up') && document.documentElement.classList.contains('motion-ready') && !el.classList.contains('in');
    return !entrando && el.getAnimations().every(a => a.playState !== 'running');
  });
}

for (const largura of [320, 375, 760]) {
  test(`em ${largura} px, a legenda Em foco fica na tela ao percorrer o acervo`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await page.goto('/', { waitUntil: 'load' });
    const acervo = page.locator('[data-guideline-flow]');
    await acervo.scrollIntoViewIfNeeded();
    await legendaParada(page);
    const legenda = page.locator('.guideline-flow__status');
    const ativo = page.locator('[data-guideline-active]');
    const inicio = await legenda.boundingBox();
    expect(inicio).not.toBeNull();
    const textoInicial = await ativo.textContent();

    for (const destino of [400, 1200, 99999]) {
      await acervo.evaluate((el, x) => { el.scrollLeft = x; }, destino);
      await page.waitForTimeout(250);
      const caixa = await legenda.boundingBox();
      expect(caixa).not.toBeNull();
      // Mesmo lugar de antes de rolar, e inteira dentro da tela.
      expect(Math.abs(caixa!.x - inicio!.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(caixa!.y - inicio!.y)).toBeLessThanOrEqual(1);
      expect(caixa!.x).toBeGreaterThanOrEqual(0);
      expect(caixa!.x + caixa!.width).toBeLessThanOrEqual(largura + 1);
    }
    // E continua acompanhando a capa do centro.
    await expect(ativo).not.toHaveText(textoInicial || '');
    const total = await page.locator('[data-guideline-source]').count();
    const capas = await page.locator('a[data-guideline-cover]').count();
    await expect(ativo).toHaveText('+' + (total - capas) + ' diretrizes no acervo');
  });
}

test('em 1280 px, a legenda segue no rodapé do acervo, na largura da página', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/', { waitUntil: 'load' });
  const acervo = page.locator('[data-guideline-flow]');
  await acervo.scrollIntoViewIfNeeded();
  const caixaAcervo = (await acervo.boundingBox())!;
  const legenda = (await page.locator('.guideline-flow__status').boundingBox())!;
  expect(Math.round(legenda.x)).toBe(40);
  expect(Math.round(legenda.x + legenda.width)).toBe(1240);
  expect(legenda.y + legenda.height).toBeLessThanOrEqual(caixaAcervo.y + caixaAcervo.height);
  expect(legenda.y).toBeGreaterThan(caixaAcervo.y + caixaAcervo.height / 2);
});
