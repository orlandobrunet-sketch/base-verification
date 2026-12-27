import { chamberAccount } from '../helpers/chamber';
import { test, expect, type Page } from '@playwright/test';
import { confirmCharacterStart } from '../helpers/cinema';
import { injectGameState } from '../helpers/game';
import { attachFailureEvidence } from '../helpers/failure-evidence';
import { routeTechnicalQuestionBank } from '../helpers/technical-question-bank';

test.use({ serviceWorkers: 'block', contextOptions:{reducedMotion:'reduce'} });

test.afterEach(async ({ page }, info) => {
  if (info.status !== info.expectedStatus) await attachFailureEvidence(page, info);
});

async function entrar(page: Page, modo: 'exam' | 'study') {
  await page.route('**/*', route => new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort());
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await page.locator('[data-portal-route="guest"]').click();
  await injectGameState(page);
  await page.waitForLoadState('load');
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => (window as any).openGameModesPopup());
  await page.locator(`[data-mode-route="${modo}"]`).click();
  await page.getByRole('button', { name: modo === 'exam' ? 'Começar prova' : 'Iniciar estudo livre', exact: true }).click();
  await expect(page.locator(modo === 'exam' ? '#examOpts button' : '#studyOptions button')).toHaveCount(4);
}

// O gesto do Android chega ao navegador como pedido de fechamento. Só o
// observador é simulado, sem produzir popstate ou emular navegação por URL.
async function simularVoltar(page: Page) {
  await page.addInitScript(() => {
    const ativos = new Set<EventTarget>();
    (window as any).CloseWatcher = class extends EventTarget {
      constructor() { super(); ativos.add(this); }
      destroy() { ativos.delete(this); }
    };
    (window as any).testVoltar = (fechar: boolean) => {
      const total = ativos.size;
      if (fechar && total === 1) [...ativos][0].dispatchEvent(new Event('close'));
      return total;
    };
  });
  return (fechar = false) => page.evaluate(fechar => (window as any).testVoltar(fechar), fechar);
}

async function abrirAtrioParaNavegacao(page: Page) {
  await page.route('**/*', route => {
    const req = route.request();
    return ['localhost', '127.0.0.1'].includes(new URL(req.url()).hostname) && req.method() === 'GET'
      ? route.continue() : route.abort();
  });
  await routeTechnicalQuestionBank(page, [{
    qid: 'modes-back', q: 'Qual opção completa o percurso?', opts: ['Um', 'Dois', 'Três', 'Quatro'],
    ans: 0, exp: 'Teste de navegação.', cat: 'geral', diff: 'medium', refs: [],
  }]);
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await page.locator('[data-portal-route="guest"]').click();
}

test('Voltar do sistema devolve o foco e libera Modos ao trocar de tela no Átrio e no chefe', { tag: '@webkit-rotas' }, async ({ page }) => {
  const voltar = await simularVoltar(page);
  await abrirAtrioParaNavegacao(page);
  const origem = page.locator('[data-atrium-route="modes"]');
  const painel = page.locator('#atriumModesPanel');
  const historico = () => page.evaluate(() => [history.length, location.href]);
  const antes = await historico();
  await origem.click();
  await expect(painel).toBeVisible();
  expect(await voltar(true)).toBe(1);
  await expect(origem).toBeFocused();
  await expect(origem).toHaveAttribute('aria-expanded', 'false');
  expect(await voltar()).toBe(0);
  await origem.click();
  await painel.locator('[data-mode-route="study"]').click();
  // O Estudo transfere o foco no próximo quadro. Escape deve chegar à tela já ativa.
  await expect(page.locator('.study-mode-popup [data-action="closeStudySetup"]')).toBeFocused();
  expect(await voltar()).toBe(0);
  await page.keyboard.press('Escape');
  await origem.click();
  // Uma rota fora do painel também pode ocultar o Átrio.
  await page.evaluate(() => (window as any).startBossPreview());
  await expect(page.locator('body')).toHaveAttribute('data-progress-sandbox', 'boss-preview');
  await expect(page.locator('#options .option')).toHaveCount(4);
  expect(await voltar()).toBe(0);
  const estado = () => page.evaluate(() => {
    const s = (0, eval)('state');
    return [s.idx, s.current.id, s.answered, s.score, s.lives, s.gold, s.xp, s.correctTotal, (window as any).getBossHP()];
  });
  const inicial = await estado();
  const botao = page.locator('.nql-journey-modes');
  await botao.click();
  await expect(page.locator('#gameModesOverlay')).toBeVisible();
  expect(await voltar(true)).toBe(1);
  await expect(botao).toBeFocused();
  expect(await voltar()).toBe(0);
  expect(await estado()).toEqual(inicial);
  expect(await historico()).toEqual(antes);
});

test('Início restaura as rotas após iniciar ou retomar a jornada sem CloseWatcher disponível', { tag: '@webkit-rotas' }, async ({ page }) => {
  await abrirAtrioParaNavegacao(page);
  const origem = page.locator('[data-atrium-route="modes"]');
  const painel = page.locator('#atriumModesPanel');
  const rotas = page.locator('.nql-atrium__routes');
  for (const iniciar of [true, false]) {
    // Sem suporte no WebKit ou construtor recusado em documento inativo.
    await page.evaluate(ausente => {
      Object.defineProperty(window, 'CloseWatcher', { configurable: true, value: ausente ? undefined : class {
        constructor() { throw new DOMException('Documento inativo', 'InvalidStateError'); }
      } });
    }, iniciar);
    await origem.click();
    await expect(painel).toBeVisible();
    await expect(origem).toHaveAttribute('aria-expanded', 'true');
    if (iniciar) {
      await page.locator('[data-action="startNewFromWelcome"]:visible').click();
      await page.locator('#diffConfirmBtn').click();
      await page.locator('#charSelectModal [data-char="aquaria"]').click();
      await confirmCharacterStart(page);
    } else {
      await page.locator('#welcomeContinueBtn').click();
    }
    await expect(page.locator('#mainApp:visible #options .option')).toHaveCount(4);
    await page.locator('[data-action="goToWelcomeFromGame"]:visible').first().click();
    await expect(page.locator('#welcomeScreen')).toBeVisible();
    await expect(painel).toHaveJSProperty('hidden', true);
    await expect(origem).toHaveAttribute('aria-expanded', 'false');
    await expect(rotas).not.toHaveAttribute('data-atrium-view', 'modes');
    await expect(origem).toBeVisible();
  }
});

test('retorno aos modos preserva a questão aberta e a correção ao visitar a Câmara', async ({ page, isMobile }) => {
  const voltar = await simularVoltar(page);
  await page.route('**/*', route => {
    const request = route.request();
    return ['localhost', '127.0.0.1'].includes(new URL(request.url()).hostname) && request.method() === 'GET'
      ? route.continue() : route.abort();
  });
  await routeTechnicalQuestionBank(page, [{
    qid: 'navigation-return', q: 'Qual opção completa o percurso?', opts: ['Um', 'Dois', 'Três', 'Quatro'],
    ans: 0, exp: 'Explicação para conferir a retomada.', cat: 'geral', diff: 'medium', refs: [],
  }]);
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await injectGameState(page, {}, { authUser: chamberAccount });
  const button = page.getByRole('button', { name: 'Voltar aos modos de jogo', exact: true });
  const modes = page.getByRole('dialog', { name: 'Modos de jogo' });
  const options = page.locator('#options .option');
  const question = await page.locator('#question').innerText();
  for (const answered of [false, true]) {
    if (answered) {
      const wrong = await page.evaluate(() => (0, eval)('(state.current.a + 1) % state.current.o.length'));
      await options.nth(wrong).click();
      await expect(page.locator('#feedback')).toContainText('Explicação para conferir a retomada.');
      // Sem uma nova escolha de foco, a explicação deve continuar acessível.
      await expect(page.locator('#feedback')).toBeInViewport();
    }
    const snapshot = () => page.evaluate(() => (0, eval)(
      '({ id:state.current.id, idx:state.idx, answered:state.answered, lives:state.lives, gold:state.gold, xp:state.xp, correct:state.correctTotal })'));
    const before = await snapshot();
    const answers = await options.allTextContents();
    expect(before.answered).toBe(answered);

    await button.scrollIntoViewIfNeeded();
    if (isMobile) await button.tap(); else await button.click();
    await expect(modes).toBeVisible();
    expect(await voltar(true)).toBe(1);
    await expect(button).toBeFocused();
    expect(await voltar()).toBe(0);
    await button.click();
    await modes.getByRole('button', { name: 'Fechar modos de jogo' }).click();
    await expect(button).toBeFocused();
    expect(await voltar()).toBe(0);
    await button.click();
    await modes.locator('[data-mode-route="balance"]').click();
    if (await page.locator('#nqEntryCinema[open]').count()) await page.keyboard.press('Escape');
    const exit = page.getByRole('button', { name: 'Sair da Câmara', exact: true });
    await expect(exit).toBeVisible();
    expect(await voltar()).toBe(0);
    await exit.click();
    await expect(page.locator('#mainApp')).toBeVisible();
    await expect(page.locator('#welcomeScreen')).toBeHidden();
    await expect(page.locator('#question')).toHaveText(question);
    expect(await options.allTextContents()).toEqual(answers);
    if (answered) {
      await expect(options.first()).toBeDisabled();
      await expect(page.locator('#feedback')).toContainText('Explicação para conferir a retomada.');
    } else await expect(options.first()).toBeEnabled();
    expect(await snapshot()).toEqual(before);
  }
});

for (const font of [16, 32]) for (const late of [false, true]) {
  test(`modos em paisagem: retorno acessível e foco visível ao reabrir com fonte ${font}px · ${late ? 'Tab após rolagem' : 'foco antes da rolagem'}`, async ({ page, isMobile }) => {
    await page.setViewportSize({ width: 740, height: 320 });
    const start = Date.now();
    await page.clock.install({ time: start });
    await page.route('**/*', route => {
      const request = route.request();
      return ['localhost', '127.0.0.1'].includes(new URL(request.url()).hostname) && request.method() === 'GET'
        ? route.continue() : route.abort();
    });
    await routeTechnicalQuestionBank(page, [{
      qid: 'navigation-landscape', q: 'Qual opção completa o percurso?', opts: ['Um', 'Dois', 'Três', 'Quatro'],
      ans: 0, exp: 'Explicação técnica para conferir o retorno aos modos.', cat: 'geral', diff: 'medium', refs: [],
    }]);
    await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
    await injectGameState(page, {}, { asGuest: true });
    await page.evaluate(async size => {
      document.documentElement.style.fontSize = size + 'px';
      await document.fonts.ready;
    }, font);
    // Controle os dois lados da rolagem de 80 ms sem depender da velocidade do aparelho.
    await page.clock.pauseAt(start + 60_000);
    const wrong = await page.evaluate(() => (0, eval)('(state.current.a + 1) % 4'));
    await page.locator('#options .option').nth(wrong).click();
    await expect(page.locator('#feedback')).toContainText('Explicação técnica');
    const back = page.getByRole('button', { name: 'Voltar aos modos de jogo', exact: true });
    const modes = page.getByRole('dialog', { name: 'Modos de jogo', exact: true });
    const first = modes.locator('[data-mode-route="directed"]');
    const last = modes.locator('[data-mode-route="rapid"]');
    if (late) {
      await page.clock.fastForward(1000);
      await page.clock.resume();
      for (let i = 0; i < 24 && !await back.evaluate(el => document.activeElement === el); i++) {
        await page.keyboard.press('Tab');
      }
    } else {
      await back.focus();
      await page.clock.fastForward(100);
      await page.clock.resume();
    }
    await expect(back).toBeFocused();
    await expect.poll(() => back.evaluate(el => {
      const rect = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
    })).toBe(true);
    if (isMobile) await back.tap(); else await back.click();
    for (let i = 0; i < 2; i++) {
      await expect(modes.locator('button:focus')).toBeInViewport();
      await expect(modes.getByRole('button', { name: 'Fechar modos de jogo' })).toBeInViewport();
      if (await first.evaluate(el => document.activeElement !== el)) await page.keyboard.press('Tab');
      await expect(first).toBeFocused();
      await expect(first).toBeInViewport();
      for (let n = 0; n < 4; n++) await page.keyboard.press('Tab');
      await expect(last).toBeFocused();
      await expect(last).toBeInViewport();
      await page.keyboard.press('Escape');
      await expect(back).toBeFocused();
      if (i === 0) await page.keyboard.press('Enter');
    }
    await expect(page.locator('#feedback')).toContainText('Explicação técnica');
  });
}

for (const foco of ['titulo', 'body'] as const) {
  test(`simulado preserva atalhos modificados com foco no ${foco}`, async ({ page }) => {
    await entrar(page, 'exam');
    if (foco === 'body') await page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
    else await page.locator('#examQuestaoTitulo').focus();
    for (const atalho of ['Control+a', 'Alt+a', 'Meta+a']) {
      await page.keyboard.press(atalho);
      expect(await page.evaluate(() => (0, eval)('_examState.answers.filter(Boolean).length')), atalho).toBe(0);
      expect(await page.evaluate(() => (0, eval)('state.answered'))).toBe(false);
    }
    await page.keyboard.press('a');
    expect(await page.evaluate(() => (0, eval)('_examState.answers.filter(Boolean).length'))).toBe(1);
    await expect(page.locator('#examCorrecao')).toBeFocused();
    expect(await page.evaluate(() => (0, eval)('state.answered'))).toBe(false);
  });
}

for (const entrada of ['clique', 'teclado'] as const) {
  test(`estudo transfere foco à correção após resposta por ${entrada}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await entrar(page, 'study');
    await page.evaluate(() => { document.documentElement.style.fontSize = '32px'; });
    const correta = await page.evaluate(() => (0, eval)('_studyPresentations[studyModeIndex].a'));
    const indice = entrada === 'clique' ? correta : (correta + 1) % 4;
    const alternativa = page.locator('#studyOptions button').nth(indice);
    if (entrada === 'clique') await alternativa.click();
    else { await alternativa.focus(); await page.keyboard.press(String(indice + 1)); }
    const feedback = page.locator('#studyFeedback');
    await expect(feedback).toBeVisible();
    await expect(feedback).toBeFocused();
    await expect(feedback).toBeInViewport();
    expect(await page.evaluate(() => (0, eval)('studyModeCorrect + studyModeWrong'))).toBe(1);
    await expect(page.locator('#studyOptions button:disabled')).toHaveCount(4);
    await page.keyboard.press('Tab');
    expect(await feedback.evaluate(el => el.contains(document.activeElement))).toBe(true);
    await page.locator('[data-action="nextStudyQuestion"]').click();
    await expect(page.locator('#studyQuestionArea')).toBeFocused();
    await expect(page.locator('#studyProgress')).toHaveText('2');
    await page.getByRole('button', { name: 'Pausar e voltar', exact: true }).click();
    await expect(page.locator('#mainApp')).toBeVisible();
    expect(await page.locator('#mainApp').evaluate((el: HTMLElement) => el.inert)).toBe(false);
    expect(await page.evaluate(() => (0, eval)('state.answered'))).toBe(false);
  });
}

for (const width of [1440, 1100, 844, 390, 320]) {
  for (const font of [16, 32]) {
    test(`legendas e valores do HUD cabem em suas colunas: ${width}px / fonte ${font}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.route('**/*', route => new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort());
      await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
      await page.locator('[data-portal-route="guest"]').click();
      await injectGameState(page);
      await page.waitForLoadState('load');
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(async size => {
        document.documentElement.style.fontSize = size + 'px';
        await new Promise(requestAnimationFrame); await new Promise(requestAnimationFrame);
      }, font);
      if (width <= 768 && !await page.locator('.panel.left.mobile-open').count()) {
        await page.locator('[data-action="openMobileDrawer"]:visible').first().click();
      }
      const hud = page.locator('#mainApp .hud');
      await hud.scrollIntoViewIfNeeded();
      await expect(hud).toBeInViewport();
      const cortes = await hud.evaluate(el => {
        const fora: string[] = [];
        for (const tile of el.querySelectorAll('.tile')) {
          if (!tile.querySelector('#level, #score, #best, #gold')) continue;
          const limite = tile.getBoundingClientRect();
          const walker = document.createTreeWalker(tile, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            if (!node.textContent?.trim()) continue;
            const range = document.createRange(); range.selectNodeContents(node);
            if ([...range.getClientRects()].some(r => r.width && (r.left < limite.left - 1 || r.right > limite.right + 1))) fora.push(node.textContent.trim());
          }
        }
        return fora;
      });
      expect(cortes, `${width}px / fonte ${font}px: texto invade a coluna vizinha`).toEqual([]);
    });
  }
}

test('fechar Modos de jogo devolve o foco ao botão mesmo quando o toque não o focou (Safari)', { tag: '@webkit-rotas' }, async ({ page }) => {
  await page.route('**/*', route => ['localhost', '127.0.0.1'].includes(new URL(route.request().url()).hostname) ? route.continue() : route.abort());
  await routeTechnicalQuestionBank(page, [{
    qid: 'focus-return', q: 'Pergunta para o foco?', opts: ['Um', 'Dois', 'Três', 'Quatro'],
    ans: 0, exp: 'Explicação.', cat: 'geral', diff: 'medium', refs: [],
  }]);
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await injectGameState(page, {}, { asGuest: true });
  const button = page.getByRole('button', { name: 'Voltar aos modos de jogo', exact: true });
  await expect(button).toBeVisible();
  // Clique sintético: como o toque no Safari, aciona o botão sem lhe dar foco.
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    document.querySelector('.nql-journey-modes')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  });
  const modes = page.getByRole('dialog', { name: 'Modos de jogo' });
  await expect(modes).toBeVisible();
  await modes.getByRole('button', { name: 'Fechar modos de jogo' }).click();
  await expect(button).toBeFocused();
});
