import { test, expect, type Page } from '@playwright/test';
import { injectGameState, injectBossState } from '../helpers/game';

test.use({ serviceWorkers: 'block' });

const CELULAR = { width: 390, height: 844 };
const NOTEBOOK = { width: 1280, height: 720 };

async function abrir(page: Page, viewport: { width: number; height: number }, overrides: Record<string, unknown> = {}) {
  await page.setViewportSize(viewport);
  await page.route('**/*', route => new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort());
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await injectGameState(page, { gold: 130, character: 'nephros', ...overrides }, { asGuest: true });
  await page.waitForFunction(() => !(0, eval)('_loadingNextQuestion'));
}

const alternativaCerta = (page: Page) => page.evaluate(() => (0, eval)('state.current.a') as number);
const noQuadro = (page: Page, seletor: string) => page.locator(seletor).evaluate(el => {
  const r = el.getBoundingClientRect();
  return r.top >= 0 && r.bottom <= innerHeight;
});

async function perder(page: Page) {
  await page.evaluate(() => (0, eval)(`state.lives = 1;
    const errada = (state.current.a + 1) % state.current.o.length;
    answer(errada, document.querySelectorAll('#options .option')[errada]);`));
  await expect(page.locator('#defeatScreen')).toBeVisible();
}

test('celular: Próxima fica à mão e a faixa acompanha a rolagem', async ({ page }) => {
  await abrir(page, CELULAR);
  const faixa = page.locator('#mobileStatusBar');
  await expect(faixa).toBeVisible();
  await expect(page.locator('#msbCorrect')).toHaveText('15/100');
  await expect(page.locator('#msbLivesIcons')).toBeVisible();

  await page.locator('#options .option').nth(await alternativaCerta(page)).click();
  await expect(page.locator('#nextBtn')).toBeVisible();
  await expect.poll(() => noQuadro(page, '#nextBtn')).toBe(true);
  // A barra inferior continua ali para o Oráculo, sem cobrir o botão.
  const proxima = (await page.locator('#nextBtn').boundingBox())!;
  const barra = (await page.locator('#mobileBottomDock').boundingBox())!;
  expect(proxima.y + proxima.height).toBeLessThanOrEqual(barra.y);

  await page.evaluate(() => window.scrollTo(0, 600));
  await expect.poll(() => faixa.evaluate(el => Math.round(el.getBoundingClientRect().top))).toBe(0);

  await page.locator('#nextBtn').click();
  await expect(page.locator('#nextBtn')).toBeHidden();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test('notebook: explicação à vista, Próxima no painel e atalhos de teclado', async ({ page }) => {
  await abrir(page, NOTEBOOK);
  // No computador vidas, sequência e ouro ficam só no painel do herói.
  await expect(page.locator('#mobileStatusBar')).toBeHidden();
  await expect(page.locator('#lives')).toBeVisible();

  await page.keyboard.press(String(await alternativaCerta(page) + 1));
  await expect(page.locator('#nextBtn')).toBeVisible();
  await expect.poll(() => noQuadro(page, '#feedback .nql-answer-result')).toBe(true);
  await expect.poll(() => noQuadro(page, '#dockNextBtn')).toBe(true);

  await page.waitForTimeout(750); // o guarda do Enter segura o repique do reflexo
  await page.keyboard.press('Enter');
  await expect(page.locator('#nextBtn')).toBeHidden();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test('progresso mostra a meta de 100 acertos e o próximo selo', async ({ page }) => {
  await abrir(page, NOTEBOOK);
  await expect(page.locator('#questionCounterTxt')).toHaveText('15/100 acertos · selo aos 20');
});

test('derrota de convidado mostra o resumo antes do ranking', async ({ page }) => {
  await abrir(page, NOTEBOOK);
  await perder(page);
  const tela = page.getByRole('dialog', { name: 'Derrota', exact: true });
  await expect(tela).toContainText('As vidas acabaram.');
  await expect(tela).toContainText('0 de 3 vidas');
  await expect(tela.locator('.nqdefeat-hearts span')).toHaveCount(3);
  await expect(tela.locator('.nqdefeat-scene img')).toHaveAttribute('src', /clerigo_renal\/nivel_05/);
  await expect(tela).toContainText('15 de 100 acertos');
  await expect(tela).toContainText('Faltaram 5 para o selo Vórtice do Néfron');
  await expect(tela.getByRole('button', { name: 'Tentar de novo' })).toBeFocused();
  await expect(page.locator('#nameModal')).not.toHaveClass(/show/);

  await tela.getByRole('button', { name: 'Registrar no ranking' }).click();
  await expect(page.locator('#nameModal')).toHaveClass(/show/);
  await expect(page.locator('#playerName')).toBeFocused();
  await page.locator('#nameModal [data-action="closeNameModal"]').click();
  await expect(tela).toBeVisible();

  await tela.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(page.locator('#defeatScreen')).toHaveCount(0);
  await expect(page.locator('#diffSelectorOverlay')).toBeVisible();
});

test('após a derrota, compartilhar preserva o botão e oferece o resumo inteiro se a cópia falhar', async ({ page }) => {
  await abrir(page, CELULAR);
  await perder(page);
  await page.keyboard.press('Escape');
  await expect(page.locator('#defeatScreen')).toHaveCount(0);
  const button = page.locator('#options button').last();
  await expect(button).toHaveAccessibleName(/Compartilhar Resultado/);
  const original = await button.innerHTML();
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: async (text: string) => { (window as any).defeatSummary = text; }
    } });
  });
  await button.click();
  const summary = await page.evaluate(() => (window as any).defeatSummary);
  expect(summary).toContain('15/16 corretas');
  expect(summary).toContain('https://nefroquest.com');
  expect.soft(await button.innerHTML()).toBe(original);

  await page.evaluate(() => {
    navigator.clipboard.writeText = async () => { throw new DOMException('Negado', 'NotAllowedError'); };
  });
  await button.press('Enter');
  const copy = page.getByRole('dialog', { name: 'Copiar resultado' });
  const field = copy.getByRole('textbox', { name: 'Resumo da jornada' });
  await expect(field).toHaveValue(summary);
  await expect(field).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(copy).toHaveCount(0);
  await expect(button).toBeFocused();
  expect(await button.innerHTML()).toBe(original);
  await expect(page.locator('#defeatScreen')).toHaveCount(0);
});

test('derrota exibe as vidas máximas reais, incluindo o equipamento', async ({ page }) => {
  await abrir(page, NOTEBOOK, { character: 'aquaria', lives: 1, maxLives: 4 });
  await page.evaluate(() => {
    (0, eval)(`state.equipment.armor = { n: 'Égide Dialítica', rar: 'epic', atk: 2, def: 7, kno: 3, luck: 1 };`);
    Math.random = () => .99; // Remove o bloqueio probabilístico da armadura neste cenário.
  });
  const errada = (await alternativaCerta(page) + 1) % 4;
  await page.locator('#options .option').nth(errada).click();
  const tela = page.getByRole('dialog', { name: 'Derrota', exact: true });
  await expect(tela).toBeVisible();
  await expect(tela).toContainText('0 de 5 vidas');
  await expect(tela.locator('.nqdefeat-hearts span')).toHaveCount(5);
  await expect(tela.locator('.nqdefeat-scene img')).toHaveAttribute('src', /maga_metabolica\/nivel_05/);
  await page.keyboard.press('Escape');
  await expect(tela).toHaveCount(0);
});

test('derrota mostra os selos da jornada e a revisão devolve o foco à mesma ação', async ({page}) => {
  await abrir(page, {width:320, height:568}, {correctTotal:64, gold:2000});
  await perder(page);
  const tela = page.getByRole('dialog', {name:'Derrota', exact:true});
  const caminho = tela.locator('.nqdefeat-path');
  await expect(caminho.locator('li')).toHaveCount(5);
  await expect(caminho.locator('.is-earned')).toHaveCount(3);
  await expect(caminho.locator('.is-next')).toContainText('Árbitro dos Rins');
  await expect(tela.locator('.nqdefeat-next')).toContainText('Faltaram 16');
  await expect.poll(() => caminho.locator('img').evaluateAll(images => images.every(img => (img as HTMLImageElement).naturalWidth > 0))).toBe(true);
  expect(await caminho.evaluate(el => el.style.getPropertyValue('--nqdefeat-fill'))).toBe('64%');
  const revisar = tela.getByRole('button', {name:'Revisar 1 erro', exact:true});
  await expect(revisar).toBeInViewport({ratio:1});
  await revisar.click();
  const modal = page.locator('.session-review-popup');
  await modal.getByRole('button', {name:'Fechar'}).click();
  await expect(modal).toHaveCount(0);
  await expect(revisar).toBeFocused();
  await expect(tela).toBeVisible();
});

test('derrota com texto ampliado mantém resumo e ações acessíveis na mesma rolagem', async ({page}) => {
  await page.emulateMedia({ reducedMotion:'reduce' });
  await abrir(page, {width:320,height:568}, {correctTotal:19, gold:2000});
  await page.evaluate(() => {document.documentElement.style.fontSize = '32px';});
  await perder(page);
  const tela = page.getByRole('dialog', {name:'Derrota', exact:true});
  await expect(tela.locator('.nqdefeat-next')).toContainText('Faltou 1 acerto');
  await expect(tela.locator('.nqdefeat-path .is-earned')).toHaveCount(0);
  const resumo = tela.getByRole('region', {name:'Resumo da jornada'});
  await expect(resumo).toBeFocused();
  expect(await resumo.evaluate(el => el.clientHeight)).toBeGreaterThan(480);
  // As duas teclas podem chegar no mesmo quadro, antes do fim da rolagem nativa.
  const edges = await resumo.evaluate(el => {
    const press = (key: string, opts: KeyboardEventInit = {}, target: Element = el) => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...opts });
      target.dispatchEvent(event);
      return { handled: event.defaultPrevented, top: el.scrollTop };
    };
    const max = el.scrollHeight - el.clientHeight;
    const end = press('End'), home = press('Home');
    const ignored = [
      press('End', { shiftKey: true }), press('End', { ctrlKey: true }),
      press('End', { altKey: true }), press('End', { metaKey: true }),
      press('End', { isComposing: true }), press('End', {}, el.querySelector('[data-defeat="restart"]')!),
    ];
    return { max, end, home, ignored, focused: document.activeElement === el };
  });
  expect(edges.max).toBeGreaterThan(0);
  expect(edges.end.handled).toBe(true);
  expect(Math.abs(edges.end.top - edges.max)).toBeLessThanOrEqual(1);
  expect(edges.home).toEqual({ handled: true, top: 0 });
  for (const event of edges.ignored) expect(event).toEqual({ handled: false, top: 0 });
  expect(edges.focused).toBe(true);
  expect(await resumo.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  expect(await tela.evaluate(el => el.getAnimations({subtree:true}).length)).toBe(0);
  await page.keyboard.press('End');
  await expect(tela.locator('[data-defeat="ranking"]')).toBeInViewport({ratio:1});
  await page.keyboard.press('Home');
  await expect(tela.getByRole('heading', {name:'Derrota'})).toBeInViewport({ratio:1});
});

test('quem perde a pergunta bônus chega à tela final sem contar outra partida', async ({ page }) => {
  await abrir(page, NOTEBOOK, { gold: 2000 });
  await perder(page);
  const partidas = await page.evaluate(() => JSON.parse(localStorage.getItem('nefroquest-stats') || '{}').gamesPlayed);
  await page.getByRole('button', { name: 'Usar pergunta bônus (1500 ouro)' }).click();
  await expect(page.locator('#defeatScreen')).toHaveCount(0);
  await page.waitForFunction(() => !(0, eval)('_loadingNextQuestion') && !(0, eval)('state.answered'));
  // A compra custa ouro e dá uma vida; acertos e pontos da jornada continuam.
  expect(await page.evaluate(() => (0, eval)('[state.gold, state.lives, state.correctTotal, !!state.current]'))).toEqual([500, 1, 15, true]);
  await perder(page);
  await expect(page.getByRole('button', { name: /pergunta bônus/ })).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('nefroquest-stats') || '{}').gamesPlayed)).toBe(partidas);
});

test.describe('preços', () => {
  test.use({ locale: 'en-US' });
  test('navegador em inglês vê reais, e o mensal não promete renovação', async ({ page }) => {
    await abrir(page, NOTEBOOK);
    await page.evaluate(() => (window as any).showPricingModal());
    const precos = page.locator('.pricing-wrap');
    await expect(precos).toContainText('R$14,90');
    await expect(precos).toContainText('R$199,00');
    await expect(precos).not.toContainText('US$');
    await expect(precos).toContainText('32 days of access');
    await expect(precos).not.toContainText(/cancel anytime/i);
  });
});

test.describe('preços em português', () => {
  test.use({ locale: 'pt-BR' });
  test('mensal diz o que é', async ({ page }) => {
    await abrir(page, NOTEBOOK);
    await page.evaluate(() => (window as any).showPricingModal());
    const precos = page.locator('.pricing-wrap');
    await expect(precos).toContainText('32 dias de acesso · sem renovação automática');
    await expect(precos.getByRole('button', { name: 'Comprar 32 dias' })).toBeVisible();
    await expect(precos).not.toContainText(/cancele|assinar/i);
  });
});

test('portal apresenta o acesso de visitante em uma única linha', async ({ page }) => {
  await page.route('**/*', route => new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort());
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('[data-portal-route="guest"]')).toHaveText('Experimentar sem login');
  await expect(page.locator('[data-portal-route="guest"]')).toHaveAccessibleName('Experimentar sem login');
});

for (const viewport of [{ width: 1366, height: 768 }, NOTEBOOK]) {
  test(`chefe em ${viewport.width}×${viewport.height}: alternativas de pergunta curta ficam na tela`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.route('**/*', route => new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort());
    await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => (window as any).playAsGuest());
    await injectBossState(page);
    await page.locator('#question').evaluate(el => { el.textContent = 'Pergunta curta?'; });
    // O sorteio do banco não define a geometria deste teste de apresentação.
    // Duas linhas por alternativa reproduzem o transbordamento observado na CI.
    await page.locator('#options .opt-body').evaluateAll(els => els.forEach(el => {
      el.textContent = 'Alternativa demonstrativa com informações adicionais para validar a leitura e a escolha em uma janela de notebook.';
    }));
    const lines = await page.locator('#options .opt-body').evaluateAll(els => els.map(el => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)));
    expect(lines.every(count => count >= 1.9 && count <= 2.1)).toBe(true);
    await expect.poll(() => page.locator('#options .option').last().evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(viewport.height);
  });
}

for (const viewport of [NOTEBOOK, CELULAR]) {
  test(`chefe em ${viewport.width}px: respostas longas continuam completas e acessíveis por Tab`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.route('**/*', route => new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort());
    await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
    await page.locator('[data-portal-route="guest"]').click();
    await injectBossState(page);
    const text = 'Alternativa demonstrativa com informações adicionais para validar a leitura e a escolha em uma janela de notebook. '.repeat(3).trim();
    await page.locator('#question').evaluate(el => { el.textContent = 'Pergunta de demonstração com respostas longas.'; });
    const options = page.locator('#options .option');
    await expect(options).toHaveCount(4);
    await options.locator('.opt-body').evaluateAll((els, text) => els.forEach(el => { el.textContent = text; }), text);
    await options.first().focus();
    for (let index = 1; index < 4; index++) await page.keyboard.press('Tab');
    const last = options.last(); await expect(last).toBeFocused();
    await last.scrollIntoViewIfNeeded();
    const geometry = await last.evaluate(el => {
      const body = el.querySelector('.opt-body')!, rect = el.getBoundingClientRect(), textRect = body.getBoundingClientRect();
      return { height: rect.height, textHeight: textRect.height, overflow: body.scrollWidth > body.clientWidth + 1,
        hit: el.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)) };
    });
    expect(geometry.height).toBeGreaterThanOrEqual(44);
    expect(geometry.height).toBeGreaterThanOrEqual(geometry.textHeight);
    expect(geometry.overflow).toBe(false); expect(geometry.hit).toBe(true);
    await expect(last.locator('.opt-body')).toHaveText(text);
    expect(await page.locator('#mainApp').evaluate(el => el.scrollWidth <= innerWidth)).toBe(true);
  });
}

for (const viewport of [NOTEBOOK, CELULAR]) {
  test(`classes em ${viewport.width}px: cada card diz como escolher`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.route('**/*', route => new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort());
    await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => document.getElementById('charSelectModal')!.classList.add('show'));
    await expect(page.locator('.nqc-choose')).toHaveCount(3);
    if (viewport === NOTEBOOK) for (const botao of await page.locator('.nqc-choose').all()) {
      await expect.poll(() => botao.evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(viewport.height);
    }
    expect(await page.evaluate(() => document.getElementById('charSelectModal')!.scrollWidth <= innerWidth)).toBe(true);
  });
}
