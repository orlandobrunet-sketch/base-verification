import { test, expect } from '@playwright/test';

// Na landing, html e body têm overflow-x: hidden. Medir o scrollWidth do html
// (como faz o spec 145) não enxerga o excesso: com texto a 200% em 320 px,
// colunas cresciam até a palavra mais longa e o conteúdo ficava cortado fora da
// tela — a segunda coluna de números, o FAQ, o Oráculo e o fechamento.
test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

for (const largura of [320, 375]) {
  test(`landing com texto a 200% em ${largura} px não corta conteúdo`, async ({ page }) => {
    await page.route('**/*', r => new URL(r.request().url()).hostname === 'localhost' ? r.continue() : r.abort());
    await page.setViewportSize({ width: largura, height: 740 });
    await page.goto('/', { waitUntil: 'load' });
    await page.evaluate(async () => {
      document.documentElement.style.fontSize = '200%';
      await document.fonts.ready;
      document.querySelectorAll('.reveal-up,.reveal').forEach(e => e.classList.add('in'));
    });
    await page.waitForTimeout(300);
    const cortados = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      // O arquivo de diretrizes é um carrossel com rolagem própria (cartões e
      // legenda rolam juntos); o atlas do herói é decorativo e posicionado.
      const fora = (el: Element) => el.closest('svg, .guideline-flow, .hero-atlas, [aria-hidden="true"]');
      return [...document.querySelectorAll('body *')].filter(el => {
        if (fora(el)) return false;
        const s = getComputedStyle(el);
        if (s.display === 'none' || s.visibility === 'hidden' || s.position === 'fixed') return false;
        const r = el.getBoundingClientRect();
        const temTexto = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent!.trim());
        return temTexto && r.width > 0 && (r.right > vw + 1 || r.left < -1);
      }).map(el => `${el.tagName}.${el.className} "${(el.textContent || '').trim().slice(0, 30)}"`);
    });
    expect(cortados).toEqual([]);
    expect(await page.evaluate(() => document.body.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    // A quebra de palavra longa não alcança o cabeçalho: "Entrar" segue inteiro.
    const linhasEntrar = await page.locator('.nav-login').evaluate(el => { const r = document.createRange(); r.selectNodeContents(el); return new Set([...r.getClientRects()].map(c => Math.round(c.top))).size; });
    expect(linhasEntrar).toBe(1);
    // Os quatro números do painel continuam legíveis dentro da tela.
    for (const item of await page.locator('.proof-item').all()) {
      const caixa = (await item.boundingBox())!;
      expect(caixa.x).toBeGreaterThanOrEqual(0);
      expect(caixa.x + caixa.width).toBeLessThanOrEqual(largura + 1);
    }
  });
}

test('no tamanho normal, o painel de números segue em duas colunas no celular', async ({ page }) => {
  await page.route('**/*', r => new URL(r.request().url()).hostname === 'localhost' ? r.continue() : r.abort());
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/', { waitUntil: 'load' });
  const itens = page.locator('.proof-item');
  const [a, b] = [(await itens.nth(0).boundingBox())!, (await itens.nth(1).boundingBox())!];
  expect(b.y).toBe(a.y);
  expect(b.x).toBeGreaterThan(a.x);
});
