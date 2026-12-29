import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const atriumPath = '/jogar/';

async function enterAsGuest(page: import('@playwright/test').Page) {
  await page.goto(atriumPath, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-portal-route="guest"]').click();
  await expect(page.locator('#welcomeScreen')).toBeVisible();
}

async function enterWithSavedJourney(
  page: import('@playwright/test').Page,
  overrides: Record<string, unknown> = {}
) {
  await page.evaluate((save) => {
    localStorage.setItem('nefroquest-save', JSON.stringify(save));
  }, {
    schemaVersion: 6,
    character: 'nephros',
    level: 5,
    xp: 250,
    xpToNext: 9999,
    score: 535,
    lives: 3,
    maxLives: 4,
    timestamp: Date.now() - (2 * 24 * 60 * 60 * 1000),
    ...overrides,
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    (window as typeof window & { playAsGuest: () => void }).playAsGuest();
  });
  await expect(page.locator('#welcomeScreen')).toBeVisible();
  await expect(page.locator('#welcomeSavedInfo')).toBeVisible();
}

async function refreshVisibleJourney(page: import('@playwright/test').Page) {
  await page.evaluate(() => {
    window.dispatchEvent(new PageTransitionEvent('pageshow'));
  });
}

async function updateSavedJourney(
  page: import('@playwright/test').Page,
  changes: Record<string, unknown>
) {
  await page.evaluate((next) => {
    const current = JSON.parse(localStorage.getItem('nefroquest-save') || '{}');
    localStorage.setItem('nefroquest-save', JSON.stringify({ ...current, ...next }));
  }, changes);
  await refreshVisibleJourney(page);
}

async function layoutMetrics(page: import('@playwright/test').Page) {
  return page.locator('.nql-atrium__resume-shell').evaluate((shell) => {
    const primary = shell.querySelector('.nql-atrium__primary') as HTMLElement;
    const secondary = shell.querySelector('.nql-atrium__secondary') as HTMLElement;
    const saved = shell.querySelector('#welcomeSavedInfo') as HTMLElement;
    const metric = (element: HTMLElement) => ({
      width: element.offsetWidth,
      height: element.offsetHeight,
      left: element.offsetLeft,
      top: element.offsetTop,
    });
    return {
      shell: metric(shell as HTMLElement),
      saved: metric(saved),
      primary: metric(primary),
      secondary: metric(secondary),
    };
  });
}

test.describe('Página 2 — Átrio da Jornada Lúmen', () => {
  test.beforeEach(async ({ page }) => {
    await enterAsGuest(page);
  });

  test('carrega a página real e preserva os contratos funcionais', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Seu domínio deixa rastros.' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Onde continuar?' })).toBeVisible();
    const atrium = page.locator('#atriumMain');
    await expect(atrium.locator('.nql-atrium__continuum')).toHaveCount(0);
    await expect(atrium.getByText(/^(Decidir|Reter|Dominar)$/)).toHaveCount(0);
    await expect(atrium.locator('[data-choose-mode]')).toHaveAccessibleName('Ir para o Modo Estudo');
    for (const selector of ['#atriumTitle', '#atriumRoutesTitle']) {
      const lines = await page.locator(selector).evaluate((heading) =>
        Array.from(heading.children).map((line) => ({
          top: line.getBoundingClientRect().top,
          rects: line.getClientRects().length,
          whiteSpace: getComputedStyle(line).whiteSpace,
        }))
      );
      expect(lines).toHaveLength(2);
      if (selector === "#atriumTitle" || await page.evaluate(() => innerWidth >= 1024)) expect(lines.map((line) => line.rects)).toEqual([1, 1]);
      // Desde a 17.70 o título das rotas corre como uma frase só e, em telas largas,
      // fica numa linha para abrir espaço à vitrine. O título principal segue em duas.
      if (selector === '#atriumTitle') expect(lines[1].top).toBeGreaterThan(lines[0].top);
      else if (await page.evaluate(() => innerWidth >= 1024)) expect(Math.abs(lines[1].top - lines[0].top)).toBeLessThan(2);
      // Contrato: cada linha do título numa linha só (rects === 1 acima). O
      // nowrap que garantia isso cortava o título com texto a 200% (spec 74);
      // agora a linha quebra só quando não cabe, e aqui, com texto normal, cabe.
    }
    await expect(page.locator('#welcomeScreen')).toHaveAttribute('data-nq-ui', 'lumen');
    await expect(page.locator('#welcomeScreen')).toHaveAttribute('aria-hidden', 'false');
    await expect(page.locator('#welcomeScreen > .welcome-bg')).toBeHidden();
    await expect(page.locator('#welcomeScreen > .welcome-particles')).toBeHidden();

    await expect(page.locator('.mobile-sound-controls')).toBeHidden();
    await expect(page.locator('#welcomeSoundControls')).toBeVisible();
    await expect(page.getByRole('group', { name: 'Controles de áudio', exact: true })).toBeVisible();
    const stylesheets = await page.locator('link[rel="stylesheet"]').evaluateAll((links) =>
      links.map((link) => new URL((link as HTMLLinkElement).href).pathname + new URL((link as HTMLLinkElement).href).search)
    );
    expect(stylesheets.some(s => s.startsWith('/styles/lumen/atrium.css'))).toBe(true);
    await expect(page.locator('script[src^="js/atrium.js?v="]')).toHaveCount(1);
    await expect(page.locator('script[src^="js/auth.js?v="]')).toHaveCount(1);
    await expect(page.locator('script[src^="js/game.js?v="]')).toHaveCount(1);
    await expect(page.locator('link[href^="styles/lumen/difficulty.css?v="]')).toHaveCount(1);
    const atriumVisual = await page.locator('#welcomeScreen').evaluate((screen) => {
      const screenStyle = getComputedStyle(screen);
      const statsStyle = getComputedStyle(screen.querySelector('.nql-mastery-rail')!);
      const bestLevelStyle = getComputedStyle(screen.querySelector('#wsBestLevel')!);
      return {
        viewportWidth: window.innerWidth,
        background: screenStyle.backgroundImage,
        screenFilter: screenStyle.filter,
        screenBackdrop: screenStyle.backdropFilter,
        statsFilter: statsStyle.filter,
        statsBackdrop: statsStyle.backdropFilter,
        bestLevelFilter: bestLevelStyle.filter,
      };
    });
    expect(atriumVisual.background).toContain('radial-gradient');
    if (atriumVisual.viewportWidth > 880) {
      expect(atriumVisual.background).toContain('linear-gradient(103deg');
      expect(atriumVisual.background).toContain('rgb(8, 13, 24) 51%');
      expect(atriumVisual.background).toContain('rgb(13, 31, 54) 51%');
    } else {
      expect(atriumVisual.background).toContain('linear-gradient(166deg');
      expect(atriumVisual.background).toContain('rgb(8, 13, 24) 44%');
      expect(atriumVisual.background).toContain('rgb(13, 31, 54) 74%');
    }
    expect(atriumVisual.background).not.toContain('42.12%');
    expect([
      atriumVisual.screenFilter,
      atriumVisual.screenBackdrop,
      atriumVisual.statsFilter,
      atriumVisual.statsBackdrop,
      atriumVisual.bestLevelFilter,
    ]).toEqual(['none', 'none', 'none', 'none', 'none']);

    const railLayout = await page.locator('.nql-atrium').evaluate((atrium) => {
      const atriumRect = atrium.getBoundingClientRect();
      const journeyRect = atrium.querySelector('.nql-atrium__journey')!.getBoundingClientRect();
      const railStyle = getComputedStyle(atrium, '::before');
      return {
        visible: railStyle.display !== 'none',
        spacing: journeyRect.left - atriumRect.left - (railStyle.display === 'none' ? 0 : parseFloat(railStyle.left)),
      };
    });
    expect(railLayout.spacing).toBeGreaterThanOrEqual(railLayout.visible ? 24 : 12);

    const actions = await page.locator('#welcomeScreen [data-action]').evaluateAll((elements) =>
      elements.map((element) => ({
        action: (element as HTMLElement).dataset.action || '',
        available: typeof (window as unknown as Record<string, unknown>)[(element as HTMLElement).dataset.action || ''] === 'function',
      }))
    );
    expect(actions.filter(({ available }) => !available)).toEqual([]);
  });

  test('mantém a composição dentro da viewport nos breakpoints de aprovação', async ({ page }) => {
    for (const viewport of [
      { width: 1440, height: 900 },
      { width: 768, height: 900 },
      { width: 390, height: 844 },
      { width: 320, height: 568 },
    ]) {
      await page.setViewportSize(viewport);
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(metrics.scrollWidth, `${viewport.width}px criou overflow horizontal`).toBeLessThanOrEqual(metrics.clientWidth + 1);

      const newJourney = page.locator('[data-action="startNewFromWelcome"]');
      await newJourney.scrollIntoViewIfNeeded();
      await expect(newJourney).toBeVisible();
      const primaryBox = await newJourney.boundingBox();
      expect(primaryBox?.width || 0).toBeGreaterThanOrEqual(Math.min(220, viewport.width - 48));

      const library = page.locator('[data-atrium-route="library"]');
      await library.scrollIntoViewIfNeeded();
      await expect(library).toBeVisible();
      const routeBox = await library.boundingBox();
      expect(routeBox?.width || 0).toBeGreaterThanOrEqual(Math.min(288, viewport.width - 48));
    }
  });

  test('preserva todo o card salvo nas larguras intermediárias de duas colunas', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'geometria responsiva validada uma vez no navegador desktop');
    await enterWithSavedJourney(page);

    for (const width of [881, 1024, 1200]) {
      await page.setViewportSize({ width, height: 900 });
      const geometry = await page.locator('.wsaved-bottom').evaluate((bottom) => {
        const container = bottom.getBoundingClientRect();
        const children = Array.from(bottom.children).map((child) => {
          const rect = child.getBoundingClientRect();
          return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
        });
        return {
          clientWidth: bottom.clientWidth,
          scrollWidth: bottom.scrollWidth,
          columns: getComputedStyle(bottom).gridTemplateColumns.split(' ').length,
          clippedHorizontally: children.some(({ left, right }) => left < container.left - 1 || right > container.right + 1),
          clippedVertically: children.some(({ top, bottom: childBottom }) => top < container.top - 1 || childBottom > container.bottom + 1),
        };
      });

      expect(geometry.columns, `${width}px não ativou a composição intermediária`).toBe(2);
      expect(geometry.scrollWidth, `${width}px criou overflow interno`).toBeLessThanOrEqual(geometry.clientWidth + 1);
      expect(geometry.clippedHorizontally, `${width}px cortou progresso ou nível`).toBe(false);
      expect(geometry.clippedVertically, `${width}px cortou conteúdo na altura`).toBe(false);
    }
  });

  test('troca a aresta rígida por profundidade contínua quando as colunas empilham', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const background = await page.locator('#welcomeScreen').evaluate((screen) =>
      getComputedStyle(screen).backgroundImage
    );

    expect(background).toContain('linear-gradient(166deg');
    expect(background).toContain('rgb(8, 13, 24) 44%');
    expect(background).toContain('rgb(13, 31, 54) 74%');
    expect(background).not.toContain('42.12%');
  });

  test('oferece feedback de rota sem deslocar a lista', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const routeList = page.locator('.nql-atrium__route-list');
    const initial = await routeList.boundingBox();
    expect(initial).not.toBeNull();

    for (const route of ['modes', 'dashboard', 'ritual', 'ranking', 'library']) {
      const target = page.locator(`[data-atrium-route="${route}"]`);
      await target.hover();
      await expect(target).toHaveClass(/is-current/);
      await expect(page.locator('#atriumRouteStatus')).not.toHaveText('Você pode voltar à jornada a qualquer momento.');
      const current = await routeList.boundingBox();
      expect(Math.abs((current?.width || 0) - (initial?.width || 0)), `${route} alterou a largura`).toBeLessThan(1);
      expect(Math.abs((current?.height || 0) - (initial?.height || 0)), `${route} alterou a altura`).toBeLessThan(1);
    }
  });

  test('transforma uma jornada salva em convite real para retomar e evoluir', async ({ page }) => {
    await expect(page.locator('#welcomeScreen')).toHaveAttribute('data-journey-state', 'fresh');
    await enterWithSavedJourney(page, { difficulty: 'hard', correctTotal: 48 });
    await expect(page.locator('#welcomeScreen')).toHaveAttribute('data-journey-state', 'saved');

    await expect(page.locator('#wsSavedChar')).toHaveText('Dr. Nephros');
    await expect(page.locator('#wsSavedLevel')).toHaveText('05');
    await expect(page.locator('#wsSavedLives')).toHaveText('3');
    await expect(page.locator('#wsSavedLivesLabel')).toHaveText('vidas');
    await expect(page.locator('#wsSavedScore')).toHaveText('535');
    await expect(page.locator('#wsSavedTime')).toContainText('Última atualização há 2 dias');
    await expect(page.locator('#wsSavedDifficulty')).toHaveText('Difícil');
    await expect(page.locator('#wsSavedMilestone')).toHaveText('Faltam 99 XP e 2 acertos');
    await expect(page.locator('#wsSavedXpFlow')).toHaveAttribute('d', 'M8 16 H592');
    await expect(page.locator('#wsSavedXpMarker')).toHaveAttribute('cx', String(8 + 5.84 * 71));
    // Mede o traço pintado, não apenas o número do estado. Antes, o SVG
    // comprimido pintava além de 85% mesmo quando o progresso era de 71%.
    const painted = await page.locator('#wsSavedXpFlow').evaluate((element: SVGPathElement) => ({
      beforeEnd: element.isPointInStroke(new DOMPoint(8 + 584 * .70, 16)),
      afterEnd: element.isPointInStroke(new DOMPoint(8 + 584 * .85, 16)),
    }));
    expect(painted).toEqual({ beforeEnd: true, afterEnd: false });
    await expect(page.locator('#wsSavedNextLevel')).toHaveText('Nível 6');
    await expect(page.locator('#wsSavedXpText')).toHaveText('250/349 XP');
    await expect(page.locator('#wsSavedProgress')).toHaveAttribute('aria-valuenow', '71');
    await expect(page.locator('#wsSavedProgress')).toHaveAttribute('aria-valuetext', '71% da evolução para o nível 6. 250/349 XP.');
    await expect(page.locator('#wsSavedAvatar')).toBeVisible();
    await expect.poll(() => page.locator('#wsSavedAvatar').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    const resumeButton = page.getByRole('button', { name: /Retomar jornada/ });
    await expect(resumeButton).toBeVisible();
    await expect(resumeButton).toContainText('Continuar sua jornada salva');
    await expect(resumeButton).not.toContainText(/ponto exato/i);
    await expect(page.locator('#welcomeSavedInfo')).not.toContainText(/Último avanço/i);

    const rewardState = await page.locator('.nql-atrium__resume-shell').evaluate((element) => {
      const style = getComputedStyle(element);
      const pulse = getComputedStyle(element.querySelector('.wsaved-flow-pulse')!);
      const primary = getComputedStyle(document.querySelector('.nql-atrium__primary')!);
      return {
        background: style.backgroundImage,
        borderRadius: style.borderRadius,
        shadow: style.boxShadow,
        iterationCount: pulse.animationIterationCount,
        primaryShadow: primary.boxShadow,
        progress: style.getPropertyValue('--nql-saved-progress').trim(),
      };
    });
    expect(rewardState.background).toContain('gradient');
    expect(parseFloat(rewardState.borderRadius)).toBeGreaterThan(0);
    expect(rewardState.shadow).not.toBe('none');
    expect(rewardState.iterationCount).not.toBe('infinite');
    expect(rewardState.primaryShadow).not.toBe('none');
    expect(rewardState.progress).toBe('71');

    await page.setViewportSize({ width: 1536, height: 768 });
    const desktopRhythm = await page.evaluate(async () => {
      await document.fonts.ready;
      window.scrollTo(0, 0);
      const ledeElement = document.querySelector('#atriumMain [data-choose-mode]') as HTMLElement;
      const trigger = ledeElement.getBoundingClientRect();
      const title = document.querySelector('#atriumTitle')!.getBoundingClientRect();
      const shellElement = document.querySelector('.nql-atrium__resume-shell') as HTMLElement;
      const routesElement = document.querySelector('.nql-atrium__routes') as HTMLElement;
      const range = document.createRange();
      // Meça apenas o texto “Ir para o Modo Estudo”. O SVG gera um retângulo próprio.
      const label = Array.from(ledeElement.childNodes).find(node =>
        node.nodeType === Node.TEXT_NODE && node.textContent?.trim() === 'Ir para o Modo Estudo');
      if (!label) throw new Error('Faltou o rótulo do seletor de modo');
      range.selectNodeContents(label);
      const ledeRects = Array.from(range.getClientRects());
      const shell = shellElement.getBoundingClientRect();
      const routes = routesElement.getBoundingClientRect();
      const flow = document.querySelector('.wsaved-flow')!.getBoundingClientRect();
      const paths = Array.from(document.querySelectorAll('.wsaved-flow path'))
        .map((path) => path.getAttribute('d'));
      return {
        ledeLines: ledeRects.length,
        titleRight: title.right,
        triggerLeft: trigger.left,
        besideTitle: trigger.top < title.bottom && trigger.bottom > title.top,
        ledeTextRight: Math.max(...ledeRects.map((rect) => rect.right)),
        routesLeft: routes.left,
        shellWidth: shell.width,
        shellHeight: shell.height,
        shellRight: shell.right,
        flowHeight: flow.height,
        pathVariants: new Set(paths).size,
        viewportGap: window.innerHeight - shell.bottom,
      };
    });
    expect(desktopRhythm.ledeLines).toBe(1);
    expect(desktopRhythm.besideTitle).toBe(true);
    expect(desktopRhythm.triggerLeft).toBeGreaterThanOrEqual(desktopRhythm.titleRight - 1);
    expect(desktopRhythm.ledeTextRight).toBeLessThanOrEqual(desktopRhythm.routesLeft - 16);
    expect(desktopRhythm.shellWidth).toBeGreaterThanOrEqual(680);
    expect(desktopRhythm.shellWidth).toBeLessThanOrEqual(705);
    expect(desktopRhythm.shellHeight).toBeGreaterThanOrEqual(165);
    expect(desktopRhythm.shellHeight).toBeLessThanOrEqual(245);
    expect(desktopRhythm.shellWidth / desktopRhythm.shellHeight).toBeGreaterThanOrEqual(2.8);
    expect(desktopRhythm.shellRight).toBeLessThanOrEqual(desktopRhythm.routesLeft - 48);
    expect(desktopRhythm.flowHeight).toBeLessThanOrEqual(30);
    expect(desktopRhythm.pathVariants).toBe(1);
    expect(desktopRhythm.viewportGap).toBeGreaterThanOrEqual(48);

    const infiniteAnimations = await page.locator('.nql-atrium__resume-shell *').evaluateAll((elements) =>
      elements.flatMap((element) => {
        const style = getComputedStyle(element);
        return style.animationIterationCount.split(',').some((count) => count.trim() === 'infinite')
          ? [element.className]
          : [];
      })
    );
    expect(infiniteAnimations).toEqual([]);

    await page.setViewportSize({ width: 390, height: 844 });
    const mobileMetrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(mobileMetrics.scrollWidth).toBeLessThanOrEqual(mobileMetrics.clientWidth + 1);
    const primaryBox = await page.getByRole('button', { name: /Retomar jornada/ }).boundingBox();
    expect(primaryBox?.width || 0).toBeGreaterThanOrEqual(320);
    // Um nível legado acima do cap atual é preservado, sem pintar XP reservado.
    await updateSavedJourney(page, { correctTotal: 7 });
    await expect(page.locator('#wsSavedLevel')).toHaveText('05');
    await expect(page.locator('#wsSavedXpText')).toHaveText('0/349 XP');
    await expect(page.locator('#wsSavedProgress')).toHaveAttribute('aria-valuenow', '0');
    await expect(page.locator('#wsSavedXpMarker')).toHaveAttribute('cx', '8');
  });

  test('distingue XP completo, acertos pendentes e nível máximo no card', async ({ page }) => {
    test.setTimeout(90000);
    for (const scenario of [
      { level: 1, xp: 177, correctTotal: 5, label: '100/200 XP', text: 'Faltam 23 XP e 5 acertos', percent: '50' },
      { level: 1, xp: 200, correctTotal: 9, label: '180/200 XP', text: '1 acerto para evoluir', percent: '90' },
      { level: 1, xp: 100, correctTotal: 10, label: '100/200 XP', text: 'Acertos completos · faltam 100 XP', percent: '50' },
      { level: 1, xp: 200, correctTotal: 10, label: '0/229 XP', text: 'Evolução conquistada: nível 2. Retome a jornada.', percent: '0', next: 'Nível 3' },
      { level: 10, xp: 0, correctTotal: 90, label: 'Domínio máximo alcançado', text: '90 de 100 acertos na jornada', percent: '100' },
    ]) {
      const { label, text, percent, next, ...save } = scenario;
      await enterWithSavedJourney(page, save);
      await expect(page.locator('#wsSavedXpText')).toHaveText(label);
      await expect(page.locator('#wsSavedMilestone')).toHaveText(text);
      await expect(page.locator('#wsSavedProgress')).toHaveAttribute('aria-valuenow', percent);
      await expect(page.locator('#wsSavedNextLevel')).toHaveText(save.level === 10 ? 'Domínio máximo' : next || 'Nível 2');
    }
  });

  test('anima um avanço real uma única vez e nunca mantém movimento infinito', async ({ page }) => {
    await enterWithSavedJourney(page, { xp: 200, correctTotal: 49 });
    const shell = page.locator('.nql-atrium__resume-shell');
    const pulse = shell.locator('.wsaved-flow-pulse');

    // O pageshow inicial também atualiza o placar. O token existe antes
    // de is-rewarding entrar no próximo quadro e até o fim da animação.
    await page.waitForLoadState('load');
    await expect(shell).not.toHaveAttribute('data-reward-token', /.+/, { timeout: 2500 });
    await expect(shell).not.toHaveClass(/is-rewarding/, { timeout: 2500 });
    await refreshVisibleJourney(page);
    await page.waitForTimeout(100);
    await expect(shell).not.toHaveClass(/is-rewarding/);

    await pulse.evaluate((element) => {
      const view = window as typeof window & {
        __nqRewardSnapshot?: {
          name: string;
          duration: number;
          iterations: string;
          offset: number;
        } | null;
      };
      view.__nqRewardSnapshot = null;
      element.addEventListener('animationstart', () => {
        const style = getComputedStyle(element);
        view.__nqRewardSnapshot = {
          name: style.animationName,
          duration: parseFloat(style.animationDuration),
          iterations: style.animationIterationCount,
          offset: parseFloat(style.strokeDashoffset),
        };
      }, { once: true });
    });
    await updateSavedJourney(page, { xp: 300 });
    await page.waitForFunction(() => (
      (window as typeof window & { __nqRewardSnapshot?: unknown }).__nqRewardSnapshot != null
    ), undefined, { timeout: 2500 });
    await expect(shell).toHaveCSS('--nql-saved-progress', '85');
    await expect(page.locator('#wsSavedProgress')).toHaveAttribute('aria-valuenow', '85');

    const reward = await page.evaluate(() => (
      window as typeof window & {
        __nqRewardSnapshot: {
          name: string;
          duration: number;
          iterations: string;
          offset: number;
        };
      }
    ).__nqRewardSnapshot);
    expect(reward.name).toBe('nql-atrium-flow-reward');
    expect(reward.duration).toBeGreaterThan(0);
    expect(reward.duration).toBeLessThanOrEqual(1.5);
    expect(reward.iterations).toBe('1');
    expect(reward.offset).toBeCloseTo(15, 0);

    await expect(shell).not.toHaveClass(/is-rewarding/, { timeout: 2500 });
    await refreshVisibleJourney(page);
    await page.waitForTimeout(100);
    await expect(shell).not.toHaveClass(/is-rewarding/);
    await expect(pulse).toHaveCSS('animation-name', 'none');
    // XP guardado sem avanço aplicado não deve anunciar uma evolução visual.
    await updateSavedJourney(page, { correctTotal: 4, xp: 400 });
    await expect(page.locator('#wsSavedProgress')).toHaveAttribute('aria-valuenow', '0');
    await expect(page.locator('#wsSavedXpText')).toHaveText('0/349 XP');
    await page.waitForTimeout(100);
    await expect(shell).not.toHaveClass(/is-rewarding/);
    await expect(pulse).toHaveCSS('animation-name', 'none');
  });

  test('mantém a geometria de layout durante hover, foco e acionamento', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'hover fino é validado no desktop');
    await page.setViewportSize({ width: 1440, height: 900 });
    await enterWithSavedJourney(page);
    await expect(page.locator('.nql-atrium__resume-shell')).not.toHaveClass(/is-rewarding/, { timeout: 2500 });
    await page.evaluate(async () => { await document.fonts.ready; });

    await page.evaluate(() => {
      const observed: number[] = [];
      (window as typeof window & { __nqLayoutShifts?: number[] }).__nqLayoutShifts = observed;
      new PerformanceObserver((entries) => {
        for (const entry of entries.getEntries()) observed.push((entry as PerformanceEntry & { value: number }).value);
      }).observe({ type: 'layout-shift', buffered: false });
    });

    const primary = page.locator('#welcomeContinueBtn');
    const baseline = await layoutMetrics(page);
    await primary.hover();
    expect(await layoutMetrics(page)).toEqual(baseline);
    await expect(primary).not.toHaveCSS('transform', 'none');

    await primary.focus();
    expect(await layoutMetrics(page)).toEqual(baseline);
    await expect(primary).toBeFocused();

    const box = await primary.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.move((box?.x || 0) + (box?.width || 0) / 2, (box?.y || 0) + (box?.height || 0) / 2);
    await page.mouse.down();
    expect(await layoutMetrics(page)).toEqual(baseline);
    // O primeiro quadro após pointerdown ainda pode estar no começo da transição.
    await expect.poll(() => primary.evaluate((element) => {
      const transform = getComputedStyle(element).transform;
      return transform === 'none' ? 1 : new DOMMatrixReadOnly(transform).a;
    })).toBeLessThan(1);
    await page.mouse.up();

    const shiftTotal = await page.evaluate(() =>
      ((window as typeof window & { __nqLayoutShifts?: number[] }).__nqLayoutShifts || [])
        .reduce((sum, value) => sum + value, 0)
    );
    expect(shiftTotal).toBe(0);
  });

  test('bloqueia dupla ativação, anuncia carregamento e entrega o foco ao jogo', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'fluxo funcional independente do dispositivo');
    await enterWithSavedJourney(page);

    const primary = page.locator('#welcomeContinueBtn');
    // Keep the real load pending: separate Playwright commands can arrive after
    // a fast resume and its cleanup, so elapsed time alone is not a busy state.
    await page.evaluate(() => {
      const game = window as any;
      const original = game._loadTopics;
      if (typeof original !== 'function') throw new Error('Native question loader is unavailable');
      let release!: () => void;
      const pending = new Promise<void>(resolve => { release = resolve; });
      const gate = { original, release, calls: 0, delegated: 0 };
      game.__nqAtriumResumeGate = gate;
      game._loadTopics = function (this: unknown, ...args: unknown[]) {
        gate.calls++;
        return pending.then(() => {
          gate.delegated++;
          return original.apply(this, args);
        });
      };
    });
    try {
      await primary.focus();
      await primary.press('Enter');
      await page.waitForFunction(() => (window as any).__nqAtriumResumeGate?.calls === 1);
      const pendingState = await page.evaluate(async () => {
        const game = window as any;
        const button = document.getElementById('welcomeContinueBtn') as HTMLButtonElement | null;
        const duplicateResult = game.continueGame();
        const snapshot = {
          disabled: button?.disabled,
          busy: button?.getAttribute('aria-busy'),
          hasBusyClass: button?.classList.contains('is-busy'),
          text: button?.textContent,
          loaderCalls: game.__nqAtriumResumeGate.calls,
          delegatedLoads: game.__nqAtriumResumeGate.delegated,
        };
        return { duplicateWasRejected: await duplicateResult, ...snapshot };
      });
      expect(pendingState).toMatchObject({
        duplicateWasRejected: false,
        disabled: true,
        busy: 'true',
        hasBusyClass: true,
        loaderCalls: 1,
        delegatedLoads: 0,
      });
      expect(pendingState.text).toContain('Carregando jornada…');
      expect(pendingState.text).toContain('Preparando questões e progresso');
    } finally {
      await page.evaluate(() => {
        const game = window as any, gate = game.__nqAtriumResumeGate;
        if (!gate) return;
        game._loadTopics = gate.original;
        gate.release();
        delete game.__nqAtriumResumeGate;
      });
    }

    await page.waitForTimeout(100);

    await expect(page.locator('#mainApp')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#mainApp')).toBeFocused();
    await expect(page.locator('#journal p', { hasText: 'Jornada restaurada!' })).toHaveCount(1);
    await expect(primary).not.toHaveAttribute('aria-busy', 'true');
    await expect(primary).toBeEnabled();
  });

  test('oferece diálogo de dificuldade completo por teclado e restaura o foco', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'contrato de teclado validado no desktop');
    const launcher = page.locator('[data-action="startNewFromWelcome"]');
    await launcher.focus();
    await launcher.press('Space');

    const dialog = page.getByRole('dialog', { name: 'Calibre o ritmo da jornada.' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await expect(dialog).toHaveAttribute('aria-labelledby', 'diffSelectorTitle');
    await expect(dialog).toHaveAttribute('aria-describedby', 'diffSelectorDesc');
    const group = dialog.getByRole('radiogroup', { name: /dificuldade/i });
    await expect(group).toBeVisible();
    const radios = group.getByRole('radio');
    await expect(radios).toHaveCount(4);

    const normal = radios.filter({ hasText: 'Médio' });
    const hard = radios.filter({ hasText: 'Difícil' });
    const easy = radios.filter({ hasText: 'Fácil' });
    const hardcore = radios.filter({ hasText: 'Hardcore' });
    await expect(normal).toHaveAttribute('aria-checked', 'true');
    await expect(normal).toHaveAttribute('tabindex', '0');
    await expect(normal).toBeFocused();

    await normal.press('ArrowRight');
    await expect(hard).toHaveAttribute('aria-checked', 'true');
    await expect(hard).toBeFocused();
    await expect(normal).toHaveAttribute('aria-checked', 'false');
    await hard.press('Home');
    await expect(easy).toHaveAttribute('aria-checked', 'true');
    await expect(easy).toBeFocused();
    await easy.press('End');
    await expect(hardcore).toHaveAttribute('aria-checked', 'true');
    await expect(hardcore).toBeFocused();

    for (let index = 0; index < 6; index += 1) {
      await page.keyboard.press('Tab');
      expect(await page.locator('#diffSelectorOverlay').evaluate((overlay) =>
        overlay.contains(document.activeElement)
      )).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(launcher).toBeFocused();

    await launcher.press('Enter');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: /cancelar/i }).click();
    await expect(dialog).toBeHidden();
    await expect(launcher).toBeFocused();
  });

  test('mantém alvos de toque e não deixa hover preso no Pixel 7', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'contrato de toque validado no projeto Pixel 7');
    await enterWithSavedJourney(page);
    const primary = page.locator('#welcomeContinueBtn');
    const secondary = page.locator('[data-action="startNewFromWelcome"]');
    for (const target of [primary, secondary]) {
      const box = await target.boundingBox();
      expect(box?.height || 0).toBeGreaterThanOrEqual(44);
      expect(box?.width || 0).toBeGreaterThanOrEqual(44);
    }

    await secondary.tap();
    await expect(page.getByRole('dialog', { name: 'Calibre o ritmo da jornada.' })).toBeVisible();
    expect(await secondary.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches)).toBe(false);
    await expect(secondary).toHaveCSS('transform', 'none');

    const radios = page.getByRole('radiogroup', { name: /dificuldade/i }).getByRole('radio');
    for (let index = 0; index < await radios.count(); index += 1) {
      const box = await radios.nth(index).boundingBox();
      expect(box?.height || 0).toBeGreaterThanOrEqual(44);
      expect(box?.width || 0).toBeGreaterThanOrEqual(44);
    }
    await radios.filter({ hasText: 'Difícil' }).tap();
    await expect(radios.filter({ hasText: 'Difícil' })).toHaveAttribute('aria-checked', 'true');
  });

  test('assina a jornada salva com a paleta do personagem', async ({ page }, testInfo) => {
    const signatures = new Set<string>();
    const expectedTitles: Record<string, string> = {
      nephros: 'Guardião dos Néfrons',
      aquaria: 'Mestra das Águas',
      glomerulus: 'Lâmina dos Glomérulos',
    };
    for (const character of ['nephros', 'aquaria', 'glomerulus']) {
      await enterWithSavedJourney(page, { character });
      const shell = page.locator('.nql-atrium__resume-shell');
      await expect(shell).toHaveAttribute('data-character', character);
      const theme = await shell.evaluate((element) => {
        const style = getComputedStyle(element);
        const primaryStop = getComputedStyle(element.querySelector('.wsaved-flow-stop--primary')!);
        const secondaryStop = getComputedStyle(element.querySelector('.wsaved-flow-stop--secondary')!);
        const avatar = element.querySelector('.wsaved-avatar-frame')!.getBoundingClientRect();
        const progress = getComputedStyle(element.querySelector('.wsaved-flow-value')!);
        const primaryAction = getComputedStyle(element.querySelector('.nql-atrium__primary')!);
        return {
          primary: style.getPropertyValue('--nql-journey-primary').trim(),
          secondary: style.getPropertyValue('--nql-journey-secondary').trim(),
          primaryStop: primaryStop.stopColor,
          secondaryStop: secondaryStop.stopColor,
          avatarWidth: avatar.width,
          title: element.querySelector('#wsSavedCharacterTitle')?.textContent?.trim(),
          shellBackground: style.backgroundImage,
          shellShadow: style.boxShadow,
          progressStroke: progress.strokeWidth,
          primaryActionBackground: primaryAction.backgroundImage,
          primaryActionBorder: primaryAction.borderTopColor,
        };
      });
      expect(theme.primaryStop).not.toBe(theme.secondaryStop);
      expect(theme.title).toBe(expectedTitles[character]);
      expect(theme.shellBackground).toContain('radial-gradient');
      expect(theme.shellShadow).not.toBe('none');
      expect(parseFloat(theme.progressStroke)).toBeGreaterThanOrEqual(3);
      expect(theme.primaryActionBackground).toContain('linear-gradient');
      expect(theme.primaryActionBorder).toBe(theme.primaryStop);
      const minimumAvatarWidth = testInfo.project.name === 'mobile' ? 64 : 72;
      expect(theme.avatarWidth).toBeGreaterThanOrEqual(minimumAvatarWidth);
      signatures.add(`${theme.primary}|${theme.secondary}`);
    }
    expect(signatures.size).toBe(3);

    await page.evaluate(() => localStorage.removeItem('nefroquest-save'));
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      (window as typeof window & { playAsGuest: () => void }).playAsGuest();
    });
    await expect(page.locator('.nql-atrium__resume-shell')).not.toHaveAttribute('data-character', /.+/);
  });

  test('mantém o painel de áudio aberto ao acessar o volume e preserva teclado/toque', async ({ page, isMobile }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const button = page.locator('#welcomeSoundControls .nq-audio-button');
    const panel = page.locator('#welcomeSoundControlsAudioPanel');
    if (isMobile) await button.tap(); else await button.click();
    await expect(panel).toBeVisible();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    const slider = panel.locator('.music-vol');
    await expect(slider).toBeVisible();
    await slider.focus();
    const before = Number(await slider.inputValue());
    await page.keyboard.press('ArrowRight');
    expect(Number(await slider.inputValue())).toBeGreaterThan(before);
    await expect(panel).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(button).toBeFocused();
  });

  test('oferece navegação por teclado e alvos mínimos', async ({ page }) => {
    const skipLink = page.getByRole('link', { name: 'Ir para sua jornada' });
    await skipLink.focus();
    await skipLink.click();
    await expect(page).toHaveURL(/\/jogar\/#atriumMain$/);
    await expect(page.locator('#atriumMain')).toBeFocused();

    for (const route of ['modes', 'dashboard', 'ritual', 'ranking', 'library']) {
      const target = page.locator(`[data-atrium-route="${route}"]`);
      const box = await target.boundingBox();
      expect(box?.height || 0, `${route} menor que 44px`).toBeGreaterThanOrEqual(44);
      await target.focus();
      await expect(target).toHaveClass(/is-current/);
    }
  });

  test('respeita movimento reduzido e mantém o significado', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enterWithSavedJourney(page);
    const shell = page.locator('.nql-atrium__resume-shell');
    await shell.evaluate((element) => element.classList.add('is-rewarding'));
    const primary = page.locator('#welcomeContinueBtn');
    await primary.focus();
    await primary.hover();

    const state = await shell.evaluate((element) => {
      const selectors = [
        ':scope',
        '#welcomeSavedInfo',
        '.wsaved-avatar-frame',
        '.wsaved-flow-pulse',
        '.nql-atrium__primary',
        '.nql-atrium__primary svg',
        '.nql-atrium__secondary',
      ];
      return selectors.map((selector) => {
        const target = selector === ':scope' ? element : element.querySelector(selector)!;
        const style = getComputedStyle(target);
        return {
          selector,
          animation: style.animationName,
          transition: style.transitionDuration,
          transform: style.transform,
        };
      });
    });
    for (const item of state) {
      expect(item.animation, `${item.selector} ainda anima`).toBe('none');
      expect(item.transform, `${item.selector} ainda se desloca`).toBe('none');
      expect(
        item.transition.split(',').every((duration) => parseFloat(duration) <= 0.01),
        `${item.selector} ainda tem transição longa`
      ).toBe(true);
    }
    await expect(page.locator('.wsaved-flow-pulse')).toHaveCSS('opacity', '0');
    await expect(page.getByRole('heading', { name: 'Seu domínio deixa rastros.' })).toBeVisible();
  });

  test('não apresenta violações axe sérias ou críticas', async ({ page }) => {
    const results = await new AxeBuilder({ page }).include('#welcomeScreen').analyze();
    expect(results.violations.filter((item) => ['serious', 'critical'].includes(item.impact || ''))).toEqual([]);
  });
});
