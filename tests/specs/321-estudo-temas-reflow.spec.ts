import { test, expect } from '@playwright/test';

// Na escolha de temas do Estudo quem rola é o body, não o html (overflow-x:
// hidden). Medir o html escondia o estouro: com texto a 200% em 320 px o
// título era cortado e "Iniciar Sessão" ficava fora da tela.
test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });
test.beforeEach(async ({ page }) => {
  await page.route('**/*', route => new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort());
  await page.goto('/jogar/');
  await page.locator('[data-portal-route="guest"]').click();
});

async function abrirTemas(page: import('@playwright/test').Page, fonte: string) {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.evaluate(f => { document.documentElement.style.fontSize = f; }, fonte);
  await page.evaluate(() => (window as any).showTopicSelector());
  await page.getByRole('button', { name: 'Selecionar Temas' }).click();
  const setup = page.getByRole('main', { name: 'Escolha os temas de estudo' });
  await expect(setup).toBeVisible();
  return setup;
}

for (const fonte of ['16px', '32px']) {
  test(`temas cabem sem rolagem lateral em 320 px (fonte ${fonte})`, async ({ page }) => {
    const setup = await abrirTemas(page, fonte);
    const largura = await page.evaluate(() => document.documentElement.clientWidth);
    for (const scroller of ['html', 'body', '.nqs-temas-pagina', '.nqs-temas', '.nqs-temas-topo', '.nqs-temas-rodape']) {
      const excesso = await page.evaluate(sel => { const el = document.querySelector(sel)!; return el.scrollWidth - el.clientWidth; }, scroller);
      expect(excesso, scroller).toBeLessThanOrEqual(1);
    }
    for (const alvo of [setup.getByRole('heading', { name: 'Escolha os temas' }), setup.getByRole('button', { name: 'Voltar' }), setup.getByRole('button', { name: 'Iniciar Sessão' })]) {
      const caixa = (await alvo.boundingBox())!;
      expect(caixa.x).toBeGreaterThanOrEqual(0);
      expect(caixa.x + caixa.width).toBeLessThanOrEqual(largura + 1);
    }
    const cartoesEstourados = await page.locator('.nqs-tema').evaluateAll(els => els.filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.id));
    expect(cartoesEstourados).toEqual([]);
    const titulo = setup.getByRole('heading', { name: 'Escolha os temas' });
    expect(await titulo.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    const iniciar = setup.getByRole('button', { name: 'Iniciar Sessão' });
    expect((await iniciar.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  });
}

test('em tela larga o cabeçalho segue lado a lado e o rodapé numa linha', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => (window as any).showTopicSelector());
  await page.getByRole('button', { name: 'Selecionar Temas' }).click();
  const setup = page.getByRole('main', { name: 'Escolha os temas de estudo' });
  const voltar = (await setup.getByRole('button', { name: 'Voltar' }).boundingBox())!;
  const titulo = (await setup.getByRole('heading', { name: 'Escolha os temas' }).boundingBox())!;
  expect(titulo.x).toBeGreaterThan(voltar.x + voltar.width);
  const resumo = (await page.locator('#nqsTemasResumo').boundingBox())!;
  const iniciar = (await setup.getByRole('button', { name: 'Iniciar Sessão' }).boundingBox())!;
  expect(iniciar.x).toBeGreaterThan(resumo.x + resumo.width);
});
