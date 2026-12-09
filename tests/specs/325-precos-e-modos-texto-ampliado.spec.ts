import { test, expect, type Page } from '@playwright/test';
import { injectGameState } from '../helpers/game';

// Com o texto a 200% em celular estreito, o preço "R$199,00" (aviso de fim
// das questões gratuitas e escolha de planos), um item da lista de planos e o
// título "Modos de jogo" passavam da própria caixa. No tamanho normal, tudo
// deve continuar igual: preço numa linha só e título no tamanho de sempre.
test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

async function preparar(page: Page, largura: number, ampliado: boolean) {
  await page.setViewportSize({ width: largura, height: 740 });
  await page.route('**/*', r => new URL(r.request().url()).hostname === 'localhost' ? r.continue() : r.abort());
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await injectGameState(page);
  if (ampliado) await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
}

// Elementos com texto próprio que passam da tela, da caixa do pai ou da
// própria largura (texto cortado/vazando).
function vazamentos(page: Page, seletor: string) {
  return page.evaluate((s) => {
    const raiz = document.querySelector(s);
    if (!raiz) return ['sem ' + s];
    const out: string[] = [];
    raiz.querySelectorAll('*').forEach(el => {
      if (!Array.from(el.childNodes).some(n => n.nodeType === 3 && n.textContent!.trim())) return;
      const r = el.getBoundingClientRect();
      if (!r.width) return;
      const pai = el.parentElement!.getBoundingClientRect();
      const sobra = (el as HTMLElement).scrollWidth - (el as HTMLElement).clientWidth;
      if (r.left < -0.5 || r.right > innerWidth + 0.5 || r.right > pai.right + 0.5 || sobra > 1)
        out.push(`${el.className || el.tagName} "${el.textContent!.trim().slice(0, 30)}" sobra ${Math.round(Math.max(sobra, r.right - pai.right))}`);
    });
    return out;
  }, seletor);
}

for (const largura of [320, 375]) {
  test(`${largura} px a 200%: preços e lista de planos cabem nas caixas`, async ({ page }) => {
    await preparar(page, largura, true);
    await page.evaluate(() => (window as any).showPaywallModal());
    await expect(page.locator('#paywallModal .price-amount')).toBeVisible();
    expect(await vazamentos(page, '#paywallModal')).toEqual([]);
    await page.evaluate(() => { document.getElementById('paywallModal')!.classList.remove('show'); (window as any).showPricingModal(); });
    await expect(page.locator('#pricingModal .pricing-amount').last()).toBeVisible();
    expect(await vazamentos(page, '#pricingModal')).toEqual([]);
    // O número nunca quebra no meio: "199,00" fica inteiro numa linha.
    const linhas = await page.locator('#pricingModal .pricing-amount, #paywallModal .price-amount').evaluateAll(els => els.map(el => el.textContent));
    for (const texto of linhas) expect(texto).toMatch(/^R\$(0|\d+,\d{2})$/);
  });

  test(`${largura} px a 200%: o título Modos de jogo cabe ao lado do Fechar`, async ({ page }) => {
    await preparar(page, largura, true);
    await page.evaluate(() => (window as any).openGameModesPopup());
    const titulo = page.locator('#gameModesTitle');
    await expect(titulo).toBeVisible();
    const medida = await titulo.evaluate(h => ({ sobra: h.scrollWidth - h.clientWidth, fonte: parseFloat(getComputedStyle(h).fontSize) }));
    expect(medida.sobra).toBeLessThanOrEqual(1);
    // Continua bem maior que o texto do corpo (32 px a 200%).
    expect(medida.fonte).toBeGreaterThan(40);
    const titulo2 = (await titulo.boundingBox())!;
    const fechar = (await page.locator('.nqmodes-close').boundingBox())!;
    expect(titulo2.x + titulo2.width).toBeLessThanOrEqual(fechar.x + 0.5);
  });
}

test('tamanho normal: preço numa linha só e título no tamanho de sempre', async ({ page }) => {
  await preparar(page, 320, false);
  await page.evaluate(() => (window as any).showPricingModal());
  for (const preco of await page.locator('#pricingModal .pricing-amount').all()) {
    const { altura, linha } = await preco.evaluate(el => ({ altura: el.getBoundingClientRect().height, linha: parseFloat(getComputedStyle(el).fontSize) }));
    expect(altura).toBeLessThan(linha * 1.6);
  }
  await page.evaluate(() => { document.getElementById('pricingModal')?.remove(); (window as any).openGameModesPopup(); });
  const fonte = await page.locator('#gameModesTitle').evaluate(h => getComputedStyle(h).fontSize);
  expect(fonte).toBe('27.2px'); // 1.7rem, como antes
});
