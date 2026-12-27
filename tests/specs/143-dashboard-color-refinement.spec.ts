import {test, expect, type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {saveBase} from '../helpers/fixtures';

test.use({serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' }});
test.beforeEach(async ({context, baseURL}) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => route.request().method() === 'GET'
    && new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
});

async function openRefined(page: Page) {
  await page.goto('/jogar/', {waitUntil: 'domcontentloaded'});
  await page.evaluate(() => (window as any)._loadTopics());
  await page.evaluate(save => {
    localStorage.clear();
    localStorage.setItem('nefroquest-save', JSON.stringify(save));
    localStorage.setItem('nefroquest-detailed-stats', JSON.stringify({version: 1, totalQuestions: 300,
      totalCorrect: 200, totalWrong: 100, byCategory: {drc: {correct: 2, wrong: 8}}, byTopic: {},
      questionHistory: [], dailyActivity: {}, timeStats: {questionCount: 300, totalTime: 9000}, mostMissed: {}}));
    const id = (window as any).questionBank[0].id;
    localStorage.setItem('nefroquest-sr-data', JSON.stringify({[id]: {due: Date.now() - 86400000, interval: 3, reps: 2}}));
    const comp = (0, eval)('NQ_COMPETENCIES')[0];
    localStorage.setItem('nefroquest-comp-stats', JSON.stringify({[comp.id]: {c: 1, t: 8}}));
    document.getElementById('landingScreen')?.classList.add('hidden');
    (window as any).isAdminUser = () => false;
    return (window as any).openDashboard();
  }, saveBase({level: 3, correctTotal: 32}));
  await expect(page.locator('#nqDashboard')).toHaveAttribute('data-dashboard-state', 'ready');
  await page.evaluate(() => document.fonts.ready);
}

test('Agora prioriza a revisão e mantém a descrição neutra', async ({page}) => {
  await openRefined(page);
  const actions = page.locator('.nqd-next-actions');
  const item = actions.locator('[data-action-kind]');
  await expect(item).toHaveCount(1);
  await expect(item).toHaveAttribute('data-action-kind', 'review');
  const color = 'rgb(241, 207, 122)';
  await expect(item.locator('.nqd-next-action-copy small')).toHaveText('Revisão');
  await expect(item.locator('.nqd-next-action-copy small')).toHaveCSS('color', color);
  await expect(item.locator('.nqd-next-action-copy strong')).toHaveCSS('color', color);
  await expect(item.locator('.nqd-next-action-copy p')).not.toHaveCSS('color', color);
  await expect(actions.locator('[data-action-kind="review"] p')).toContainText(/cerca de 1 min/i);
  await expect(page.locator('.nqd-main')).toHaveCSS('background-color', 'rgb(7, 10, 19)');
});

const tabs = [['Visão geral', '#nqdPane-overview'], ['Estudo direcionado', '#nqdPane-mapa']] as const;

async function resizeDashboard(page: Page, project: string, size: number) {
  const width = project === 'mobile' ? (size === 16 ? 390 : 320) : 1280;
  await page.setViewportSize({width, height: 1000});
  await page.evaluate(value => { document.documentElement.style.fontSize = `${value}px`; }, size);
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe(`${size}px`);
  return width;
}

// O axe cria outra página a cada análise. Isole o custo sem mudar o limite dos testes
// e mantenha a troca de tamanho na mesma sessão no percurso de teclado abaixo.
for (const size of [16, 32]) {
  test(`contraste AA nas duas abas com texto de ${size}px`, async ({page}, info) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await openRefined(page);
    const width = await resizeDashboard(page, info.project.name, size);
    for (const [tab, pane] of tabs) {
      if (pane === '#nqdPane-mapa') await page.evaluate(() => (window as any).openDirectedStudy());
      else {
        if (await page.locator('#nqdPane-mapa').count()) {
          await page.evaluate(() => { const w = window as any; w.closeDashboard(); return w.openDashboard(); });
        }
        await page.getByRole('tab', {name: tab, exact: true}).click();
      }
      await expect(page.locator(pane)).toBeVisible();
      const contrast = await new AxeBuilder({page}).include(pane).withRules(['color-contrast']).analyze();
      expect(contrast.violations, `${tab}, ${width}px/${size}px: contraste AA`).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
}

test('superfícies distintas mantêm reflow e controles do Mapa com texto ampliado', async ({page}, info) => {
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  await openRefined(page);
  const progress = await page.evaluate(() => [localStorage.getItem('nefroquest-save'), localStorage.getItem('nefroquest-comp-stats')]);
  for (const size of [16, 32]) {
    const width = await resizeDashboard(page, info.project.name, size);
    for (const [tab, pane] of tabs) {
      if (pane === '#nqdPane-mapa') await page.evaluate(() => (window as any).openDirectedStudy());
      else {
        if (await page.locator('#nqdPane-mapa').count()) {
          await page.evaluate(() => { const w = window as any; w.closeDashboard(); return w.openDashboard(); });
        }
        await page.getByRole('tab', {name: tab, exact: true}).click();
      }
      await expect(page.locator(pane)).toBeVisible();
      const main = page.locator('.nqd-main');
      expect(await main.evaluate(el => el.scrollWidth <= el.clientWidth + 1), `${tab}, ${width}px/${size}px`).toBe(true);
      const paneGeometry = await page.locator(pane).evaluate(el => ({id: el.id, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth,
        width: el.getBoundingClientRect().width, fontSize: getComputedStyle(el).fontSize, fontFamily: getComputedStyle(el).fontFamily}));
      expect(paneGeometry.scrollWidth, `${tab}, ${width}px/${size}px: ${JSON.stringify(paneGeometry)}`).toBeLessThanOrEqual(paneGeometry.clientWidth + 1);
    }
    const areas = page.locator('[data-map-area]:visible');
    expect(await areas.count()).toBeGreaterThan(1);
    const accents = await areas.evaluateAll(elements => elements.map(el => getComputedStyle(el).borderLeftColor));
    expect(new Set(accents).size).toBeGreaterThan(1);
    const group = page.locator('[data-map-area]').first().locator('[data-map-group]');
    await group.locator(':scope > summary').focus();
    await page.keyboard.press('Enter');
    await expect(group).toHaveAttribute('open', '');
    await page.keyboard.press('Space');
    await expect(group).not.toHaveAttribute('open', '');
    const action = page.locator('[data-map-area]').first().locator('[data-action="_dashTrainCategories"]');
    await action.scrollIntoViewIfNeeded();
    const target = await action.evaluate(el => {
      const r = el.getBoundingClientRect();
      return {width: r.width, height: r.height, hit: el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))};
    });
    expect(target.width).toBeGreaterThanOrEqual(44);
    expect(target.height).toBeGreaterThanOrEqual(44);
    expect(target.hit).toBe(true);
  }
  expect(await page.evaluate(() => [localStorage.getItem('nefroquest-save'), localStorage.getItem('nefroquest-comp-stats')])).toEqual(progress);
  const action = page.locator('[data-map-area]').first().locator('[data-action="_dashTrainCategories"]');
  const category = await action.getAttribute('data-arg');
  await action.click();
  await expect(page.locator('#studyOptions button')).toHaveCount(4);
  expect(await page.evaluate(() => [...new Set((0, eval)('studyModeQuestions').map((q: any) => q.cat))])).toEqual([category]);
  expect(errors).toEqual([]);
});
