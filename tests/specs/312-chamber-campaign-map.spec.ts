import { test, expect, type Locator, type Page } from '@playwright/test';
import type { Server } from 'node:http';
import { chamberCatalog } from '../helpers/chamber-catalog';
import { answerCouncil, openChamberCase } from '../helpers/chamber';
import { desktopCinemaEligible } from '../helpers/cinema';

const { createLocalServer } = require('../helpers/local-static-server.cjs');
let server: Server;
let origin: string;
const progress = (page: Page) => page.evaluate(() => localStorage.getItem('nq-acidbase-progress'));
const map = (page: Page) => page.getByRole('navigation', { name: 'Mapa dos casos', exact: true });

async function expectWholeMarker(marker: Locator) {
  // Percent-positioned pins have fractional CSS coordinates. Intersection
  // ratios round differently across Linux Chrome and mobile emulation.
  await expect.poll(() => marker.evaluate(node => new Promise<boolean>(resolve => {
    const observer = new IntersectionObserver(([entry]) => {
      observer.disconnect();
      const box = entry.boundingClientRect, intersection = entry.intersectionRect;
      const pixel = 1 / devicePixelRatio;
      resolve(entry.isIntersecting && box.width >= 44 && box.height >= 44 &&
        intersection.width >= box.width - pixel && intersection.height >= box.height - pixel);
    });
    observer.observe(node);
  }))).toBe(true);
}

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

test.beforeAll(async () => {
  server = createLocalServer();
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Local Chamber server has no port');
  origin = `http://127.0.0.1:${address.port}`;
});

test.afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
});

test.beforeEach(async ({ page, context }) => {
  await context.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    // An aborted movie closes immediately in Chromium but can leave WebKit
    // waiting for media. Load the local film and use the real skip control.
    return request.method() === 'GET' && url.origin === origin
      && (request.resourceType() !== 'media' || url.pathname.endsWith('.mp4')) ? route.continue() : route.abort();
  });
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.addInitScript(() => {
    localStorage.setItem('nefroquest-sound', 'off');
    localStorage.setItem('nefroquest-music', 'off');
  });
  await page.goto(origin + '/jogar/', { waitUntil: 'load' });
  await page.locator('[data-portal-route="guest"]').click();
});

async function enterChamber(page: Page, waitForFrame = false) {
  const cinematic = await desktopCinemaEligible(page);
  const intro = page.locator('#nqEntryCinema[open]');
  await page.locator('[data-atrium-route="modes"]').click();
  await page.locator('[data-mode-route="balance"]:visible').click();
  if (cinematic) {
    await expect(intro).toHaveAttribute('data-kind', 'camara');
    const skip = intro.getByRole('button', { name: 'Pular introdução', exact: true });
    if (waitForFrame) {
      await expect(intro).toHaveAttribute('data-stage', 'ready', { timeout: 10000 });
      await expect(intro.locator('video')).toHaveJSProperty('muted', true);
      await expect(intro.locator('video')).toHaveJSProperty('paused', true);
    }
    await expect(skip).toBeFocused();
    await skip.click();
  }
  await expect(intro).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Câmara do Equilíbrio', exact: true })).toBeFocused();
}

async function setSession(page: Page, app: Record<string, unknown>, user: Record<string, unknown> = {}) {
  await page.evaluate(({ app, user }) => {
    (window as any).authUser = { id: 'chamber-access-test', app_metadata: app, user_metadata: user };
  }, { app, user });
}

for (const width of [1100, 1440]) {
  test(`pular o filme preserva mapa, legenda e progresso a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 768 });
    test.skip(!await desktopCinemaEligible(page), 'A abertura com filme exige tela larga e ponteiro preciso');
    await page.evaluate(() => localStorage.setItem('nq-acidbase-progress', JSON.stringify({ completed: ['aldric'] })));
    const before = await progress(page);
    await enterChamber(page, true);
    await page.evaluate(() => document.fonts.ready);
    const campaign = map(page);
    const legend = campaign.getByRole('list', { name: 'Legenda dos casos' });
    await expect(legend.locator('li')).toHaveText(['Próximo', 'Concluído', 'Bloqueado']);
    await expect(legend).toBeInViewport({ ratio: 1 });
    const title = await campaign.getByRole('heading').boundingBox();
    const key = await legend.boundingBox();
    expect(title && key && (title.x + title.width <= key.x || title.y + title.height <= key.y)).toBeTruthy();
    await expect(campaign.locator('[aria-current="step"]')).toHaveAttribute('data-ab-map-case', 'mara');
    await expect(campaign.locator('.ab-campaign-node')).toHaveCount(20);
    await expectWholeMarker(campaign.locator('.ab-atlas-gate'));
    await expect(campaign.locator('.ab-atlas-gate > span')).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => scrollY)).toBe(0);
    expect(await progress(page)).toBe(before);
  });
}

test('os 21 alvos do mapa ficam inteiros e separados na primeira tela', async ({page, isMobile}) => {
  // Start at the breakpoint. In WebKit a scrollbar there used to leave the
  // taller mobile layout mounted after the following resize to 1159 px.
  const sizes = isMobile ? [[320,568],[375,667],[390,844],[412,915]] : [[961,650],[1159,684],[1280,720],[1600,795],[1920,954]];
  await page.setViewportSize({width:sizes[0][0],height:sizes[0][1]});
  await enterChamber(page);
  const targets = map(page).locator('.ab-campaign-node,.ab-atlas-gate');
  await expect(targets).toHaveCount(21);
  for (const [width,height] of sizes) {
    await page.setViewportSize({width,height});
    const conflicts = await targets.evaluateAll(nodes => {
      const boxes = nodes.map(n => n.getBoundingClientRect());
      return boxes.flatMap((box,i) => {
        const issues = [];
        if (box.width < 44 || box.height < 44 || box.left < 0 || box.top < 0 ||
            box.right > innerWidth + 1 || box.bottom > innerHeight + 1) issues.push('fora ' + (i+1));
        boxes.slice(0,i).forEach((b,j) => {
          if (box.left < b.right && b.left < box.right && box.top < b.bottom && b.top < box.bottom)
            issues.push((i+1)+' sobre '+(j+1));
        });
        return issues;
      });
    });
    expect(conflicts,width+' × '+height).toEqual([]);
  }
  if (isMobile) {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.evaluate(ids => {
      localStorage.setItem('nq-acidbase-progress', JSON.stringify({ completed: ids }));
      (window as any).showAcidBaseMinigame();
    }, chamberCatalog.map(c => c.id));
    await expect(page.locator('.ab-next-case [data-ab-sanctuary]')).toBeInViewport({ ratio: 1 });
    await expectWholeMarker(map(page).locator('.ab-atlas-gate'));
  }
});

test('a coroa, os vinte destinos e o portão final cabem juntos na abertura', async ({page}) => {
  test.skip(!await page.evaluate(() => matchMedia('(pointer:fine)').matches), 'Janela de computador');
  await page.setViewportSize({width:1600,height:795});
  await enterChamber(page);
  await expect(map(page).getByRole('heading')).toHaveText('Jornada para a Câmara do Equilíbrio');
  await expect(map(page).locator('.ab-campaign-node')).toHaveCount(20);
  await page.locator('.ab-lab-art').first().evaluate(img => (img as HTMLImageElement).decode());
  await page.evaluate(() => document.fonts.ready);
  for (const [width,height] of [[1600,795],[1536,763],[1920,954],[1280,720],[1366,768],[1024,768],[1280,650]]) {
    await page.setViewportSize({width,height});
    const measurements = await page.evaluate(() => {
      const banner = document.querySelector('.ab-hub-banner')!.getBoundingClientRect();
      const plane = document.querySelector('.ab-hub-optics-plane')!.getBoundingClientRect();
      const stops = [...document.querySelectorAll('.ab-campaign-node,.ab-atlas-gate,.ab-atlas-gate span')];
      return {
        visible: stops.every(el => {
          const r = el.getBoundingClientRect();
          return r.top >= 0 && r.left >= 0 && r.right <= innerWidth+1 && r.bottom <= innerHeight+1;
        }),
        top: plane.top + plane.height * 52/720 - banner.top,
        bottom: banner.bottom - plane.top - plane.height * 381/720,
        scrollY
      };
    });
    expect(measurements.visible, width+' × '+height).toBe(true);
    expect(measurements.top).toBeGreaterThan(6);
    expect(measurements.bottom).toBeGreaterThan(6);
    expect(measurements.scrollY).toBe(0);
  }
});

async function finishWithoutInterpreting(page: Page) {
  await page.locator('[data-ab-start-acts]').click();
  for (let step = 0; step < 10 && !await page.locator('.ab-summary-view').count(); step++) {
    if (await page.locator('[data-ab-pick]:not(:disabled)').count()) await page.locator('[data-ab-pick]:not(:disabled)').first().click();
    else if (await page.locator('#abNumInput:not(:disabled)').count()) {
      await page.locator('#abNumInput').fill('0');
      await page.locator('[data-ab-num-submit]').click();
    } else {
      await answerCouncil(page);
    }
    await page.locator('.ab-next').click();
  }
  await expect(page.locator('.ab-summary-title')).toBeFocused();
}

test('mapa inspeciona etapas bloqueadas sem iniciar casos e devolve o foco após reflow', async ({ page }) => {
  await enterChamber(page);
  const before = await progress(page);
  const campaign = map(page);
  await expect(campaign).toBeVisible();
  await expect(campaign.locator('.ab-campaign-node')).toHaveCount(20);
  await expect(campaign.locator('button[data-ab-map-case]')).toHaveCount(1);
  const first = campaign.locator('[data-ab-map-case="aldric"]');
  await expect(first).toBeEnabled();
  await expect(first).toHaveAttribute('aria-current', 'step');
  const locked = campaign.locator('button.ab-campaign-node[data-ab-route-locked]');
  await expect(locked).toHaveCount(19);
  await expect(locked.locator('[data-ab-map-case]')).toHaveCount(0);
  expect(await locked.evaluateAll(nodes => nodes.every(node => !node.hasAttribute('data-ab-map-case')))).toBe(true);
  const details = page.locator('#abLockedDestination');
  await expect(details).toHaveCount(1);
  await expect(details).toBeHidden();
  const blockedMara = campaign.locator('[data-ab-route-locked="mara"]');
  await blockedMara.focus();
  await page.keyboard.press('Enter');
  await expect(details).toBeVisible();
  await expect(blockedMara).toHaveAttribute('aria-expanded', 'true');
  await expect(details).toContainText(chamberCatalog[1].title);
  await expect(details).toContainText(chamberCatalog[1].character);
  await expect(details).toContainText(chamberCatalog[0].title);
  await expect(page.locator('[data-ab-start-acts]')).toHaveCount(0);
  await expect(page.locator('#acidBaseOverlay')).toHaveAttribute('data-ab-tela', 'hub');
  expect(await progress(page)).toBe(before);
  await page.keyboard.press('Escape');
  await expect(details).toBeHidden();
  await expect(blockedMara).toHaveAttribute('aria-expanded', 'false');
  await expect(blockedMara).toBeFocused();
  const blockedTheron = campaign.locator('[data-ab-route-locked="theron"]');
  await blockedTheron.click();
  await expect(details).toHaveCount(1);
  await expect(details).toBeVisible();
  await expect(details).toContainText(chamberCatalog[2].title);
  await expect(details).toContainText(chamberCatalog[1].title);
  await details.locator('[data-ab-route-close]').press('Enter');
  await expect(details).toBeHidden();
  await expect(blockedTheron).toBeFocused();
  await expect(blockedTheron).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#acidBaseOverlay')).toHaveAttribute('data-ab-tela', 'hub');
  expect(await progress(page)).toBe(before);

  await first.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#acidBaseOverlay')).toHaveAttribute('data-ab-case-id', 'aldric');
  await expect(page.locator('.ab-context .ab-title')).toBeFocused();
  await page.setViewportSize({ width: 320, height: 900 });
  await page.evaluate(() => document.documentElement.style.fontSize = '32px');
  await page.getByRole('button', { name: 'Voltar à Câmara', exact: true }).click();
  await expect(first).toBeFocused();
  await expectWholeMarker(first);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => document.documentElement.style.fontSize = '16px');
  await expect(first).toBeFocused();
  await expectWholeMarker(first);
  expect(await progress(page)).toBe(before);
});

test('conclusão libera o próximo marcador e replay retorna ao mesmo caso sem alterar progresso', async ({ page }) => {
  await enterChamber(page);
  await map(page).locator('[data-ab-map-case="aldric"]').click();
  await finishWithoutInterpreting(page);
  const completed = await progress(page);
  expect(JSON.parse(completed!).completed).toEqual(['aldric']);
  await expect(page.locator('[data-ab-continue-case="mara"]')).toBeEnabled();
  await page.locator('[data-ab-replay]').click();
  await expect(page.locator('.ab-context .ab-title')).toBeFocused();
  await expect(page.locator('#acidBaseOverlay')).toHaveAttribute('data-ab-case-id', 'aldric');
  expect(await progress(page)).toBe(completed);
  await page.getByRole('button', { name: 'Voltar à Câmara', exact: true }).click();

  const campaign = map(page);
  const original = campaign.locator('[data-ab-map-case="aldric"]');
  await expect(original).toBeFocused();
  await expectWholeMarker(original);
  await expect(campaign.locator('.ab-campaign-node')).toHaveCount(20);
  await expect(campaign.locator('button[data-ab-map-case]')).toHaveCount(2);
  await expect(campaign.locator('[aria-current="step"]')).toHaveAttribute('data-ab-map-case', 'mara');
  await expect(campaign.locator('[data-ab-map-case="theron"]')).toHaveCount(0);
  const next = page.locator('[data-ab-next="mara"]:visible');
  await expect(next).toBeEnabled();
  await next.click();
  await expect(page.locator('#acidBaseOverlay')).toHaveAttribute('data-ab-case-id', 'mara');
  await page.getByRole('button', { name: 'Voltar à Câmara', exact: true }).click();
  await expect(next).toBeFocused();
  await expect(next).toBeInViewport({ ratio: 1 });
  expect(await progress(page)).toBe(completed);
});

test('voltar pelo toque não cobre o mapa com uma dica de mouse', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Requer tela sensível ao toque sem mouse');
  await page.setViewportSize({ width: 390, height: 664 });
  await page.evaluate(ids => localStorage.setItem('nq-acidbase-progress', JSON.stringify({ completed: ids })),
    chamberCatalog.slice(0, 12).map(item => item.id));
  await enterChamber(page);
  const campaign = map(page);
  const markers = campaign.locator('.ab-campaign-node');
  await markers.nth(12).tap();
  await page.getByRole('button', { name: 'Voltar à Câmara', exact: true }).tap();
  await expect(markers.nth(12)).toBeFocused();
  // O WebKit pode emitir este evento no novo elemento sob o dedo após a troca de tela.
  await markers.nth(8).dispatchEvent('pointerover', { pointerType: 'mouse' });
  await expect(campaign.locator('.ab-map-hint')).toBeHidden();
  await markers.first().tap();
  await expect(page.locator('#acidBaseOverlay')).toHaveAttribute('data-ab-case-id', 'aldric');
});

test('destino final explica o requisito e as dicas acompanham mouse e teclado', async ({ page, isMobile }) => {
  await enterChamber(page);
  const campaign = map(page);
  const origin = campaign.locator('[data-ab-map-case="aldric"]');
  const gate = campaign.locator('[data-ab-sanctuary]');
  const hint = campaign.locator('.ab-map-hint');
  const before = await progress(page);
  if (!isMobile) {
    await origin.hover();
    await expect(hint).toContainText(chamberCatalog[0].title);
    await expect(hint).toContainText(chamberCatalog[0].character);
    await hint.hover();
    await expect(hint).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(hint).toBeHidden();
    await page.locator('#abHubNextTitle').hover();
  }
  await origin.focus();
  await page.keyboard.press('Tab');
  await expect(hint).toContainText(chamberCatalog[1].title);
  await expect(hint).toBeVisible();
  await gate.click();
  await expect(page.locator('#abLockedDestination')).toContainText('Conclua os 20 atendimentos');
  await expect(page.locator('#abLockedDestination')).toBeFocused();
  await expect(page.locator('[data-ab-sanctuary-map]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(gate).toBeFocused();
  expect(await progress(page)).toBe(before);
});

test('permissão individual abre os 20 casos no mapa e no catálogo sem conceder conclusões', async ({ page }) => {
  await setSession(page, { chamber_all_cases: true });
  const before = await progress(page);
  await enterChamber(page);
  const campaign = map(page);
  const legend = campaign.getByRole('list', { name: 'Legenda dos casos' });
  await expect(campaign.locator('[data-ab-map-case]')).toHaveCount(20);
  await expect(legend.getByText('Disponível', { exact: true })).toBeVisible();
  await expect(legend.getByText('Bloqueado', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('progressbar', { name: 'Casos concluídos' })).toHaveAttribute('value', '0');

  const last = campaign.getByRole('button', { name: /Caso XX .*Mireth.*Disponível/ });
  await last.click();
  await expect(page.locator('#acidBaseOverlay')).toHaveAttribute('data-ab-case-id', 'mireth');
  await page.getByRole('button', { name: 'Voltar à Câmara', exact: true }).click();
  await expect(last).toBeFocused();
  await campaign.locator('[data-ab-sanctuary]').click();
  await expect(page.locator('#abLockedDestination')).toContainText('Conclua os 20 atendimentos');
  await page.locator('[data-ab-route-close]').click();

  await expect(page.locator('.ab-grid button[data-ab-case]:enabled')).toHaveCount(20);
  await openChamberCase(page, 'mireth');
  await expect(page.locator('#acidBaseOverlay')).toHaveAttribute('data-ab-case-id', 'mireth');
  await page.getByRole('button', { name: 'Voltar à Câmara', exact: true }).click();
  expect(await progress(page)).toBe(before);
});

const sequentialSessions = [
  { name: 'conta comum', app: {} },
  { name: 'Premium', app: { premium: true } },
  { name: 'outro administrador', app: { is_admin: true } },
  { name: 'preferência editável', app: {}, user: { chamber_all_cases: true } },
  { name: 'permissão em texto', app: { chamber_all_cases: 'true' } },
];

for (const session of sequentialSessions) {
  test(`sequência de casos permanece para ${session.name}`, async ({ page }) => {
    await setSession(page, session.app, session.user);
    await enterChamber(page);
    const campaign = map(page);
    await expect(campaign.locator('[data-ab-map-case]')).toHaveCount(1);
    await expect(campaign.locator('[data-ab-map-case="aldric"]')).toHaveAttribute('aria-current', 'step');
    await expect(campaign.locator('[data-ab-route-locked="mireth"]')).toHaveAccessibleName(/Bloqueado/);
    await expect(campaign.getByRole('list', { name: 'Legenda dos casos' }).getByText('Bloqueado', { exact: true })).toBeVisible();
    await expect(page.locator('.ab-grid button:disabled')).toHaveCount(19);
  });
}

test('a sessão atualiza o mapa aberto e a saída encerra o caso privativo', async ({ page }) => {
  await setSession(page, {});
  await enterChamber(page);
  const before = await progress(page);
  await setSession(page, { chamber_all_cases: true });
  await expect(map(page).locator('[data-ab-map-case]')).toHaveCount(20);
  await map(page).locator('[data-ab-map-case="mireth"]').click();
  await setSession(page, {});
  await expect(map(page).locator('[data-ab-map-case]')).toHaveCount(1);
  await setSession(page, { chamber_all_cases: true });
  await map(page).locator('[data-ab-map-case="mireth"]').click();
  await page.evaluate(() => { (window as any).authUser = null; });
  await expect(page.locator('#acidBaseOverlay')).toHaveCount(0);
  expect(await progress(page)).toBe(before);
});

test('o fundo decorativo termina junto da arte móvel e libera o cenário ao sair', async ({ page, isMobile }) => {
  const layersBehindGame = page.locator('body > .bg-layer, body > .bg-overlay');
  const backgrounds = () => layersBehindGame.evaluateAll(layers => layers.map(node => getComputedStyle(node).display));
  await page.setViewportSize({ width: 390, height: 844 });
  await enterChamber(page);
  const previous = await backgrounds();
  expect(previous).toHaveLength(2);
  await map(page).locator('[data-ab-map-case="aldric"]').click();
  await page.locator('[data-ab-start-acts]').click();
  const stage = page.locator('#acidBaseOverlay[data-abx-stage="act"]');
  await expect(stage.locator('.ab-prompt')).toBeVisible();
  const decoration = stage.locator('.abx-atmosphere');
  const size = () => decoration.evaluate(el => ({
    height: el.getBoundingClientRect().height,
    fade: 25 * parseFloat(getComputedStyle(document.documentElement).fontSize),
    card: el.parentElement!.clientHeight,
  }));
  const narrow = await size();
  expect(narrow.height).toBeGreaterThan(0);
  expect(narrow.height).toBeLessThanOrEqual(narrow.fade + 1);
  expect(await backgrounds()).toEqual(['none', 'none']);

  if (!isMobile && await page.evaluate(() => matchMedia('(pointer:fine)').matches)) {
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect.poll(async () => {
      const wide = await size();
      return wide.height > wide.fade && Math.abs(wide.height - wide.card) <= 1;
    }).toBe(true);
    await page.setViewportSize({ width: 390, height: 844 });
  }
  await page.getByRole('button', { name: 'Sair da Câmara', exact: true }).click();
  await expect(page.locator('#acidBaseOverlay')).toHaveCount(0);
  await expect.poll(backgrounds).toEqual(previous);
  await expect(page.locator('#welcomeScreen')).toBeVisible();
});
