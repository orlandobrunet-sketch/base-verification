import { expect, test, type Page } from '@playwright/test';
import { muteFirstVisit } from '../helpers/select-mode';

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

const snapshot = (page: Page) => page.evaluate(() => ({
  save: localStorage.getItem('nefroquest-save'),
  stats: localStorage.getItem('nefroquest-detailed-stats'),
  awards: localStorage.getItem('nefroquest-achievements'),
  level: (window as any).state.level,
  writes: (window as any).panelWrites,
}));

test('@webkit-rotas Painel de exemplo usa as sete áreas, mostra troféus e preserva o perfil', async ({ context, page, baseURL }) => {
  const { hostname, origin } = new URL(baseURL!);
  test.skip(!['localhost', '127.0.0.1'].includes(hostname), 'Demonstração somente local.');
  await muteFirstVisit(context);
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route('**/*', route => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin !== origin || req.method() !== 'GET' || req.resourceType() === 'media' ||
        url.pathname.includes('/assets/vendor/supabase-')) return route.abort();
    return route.continue();
  });
  await page.goto('/jogar/');
  const panel = page.locator('#nqGuestPanel');
  // Só a presença da visita é simulada. Usar o isolamento real de game.js.
  const checks = await page.evaluate(() => {
    const w = window as any;
    const journey = { active: true };
    Object.defineProperty(window, 'NQGuestJourney', { value: journey, configurable: true });
    const outside = w.NQGuestPanel.open('skills');
    w.beginProgressSandbox('guest');
    journey.active = false;
    const inactive = w.NQGuestPanel.open('achievements');
    journey.active = true;
    const invalid = w.NQGuestPanel.open('ranking');
    w.state.level = 6;
    localStorage.setItem('nefroquest-detailed-stats', JSON.stringify({ byCategory: { dialise: { correct: 0, wrong: 70 } } }));
    localStorage.setItem('nefroquest-achievements', '["nephron_guardian"]');
    localStorage.setItem('nefroquest-save', '{"level":2,"character":"nephros"}');
    w.panelWrites = [];
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (/achievement|stats|save|badge|progress|profile|owner-authority|trophy/.test(key)) w.panelWrites.push(key);
      write.call(this, key, value);
    };
    return { outside, inactive, invalid };
  });
  expect(checks).toEqual({ outside: false, inactive: false, invalid: false });
  await expect(panel).toHaveCount(0);
  const before = await snapshot(page);
  const opener = page.locator('[data-portal-route="guest"]');
  await opener.focus();
  expect(await page.evaluate(() => (window as any).NQGuestPanel.open('skills'))).toBe(true);
  await expect(panel).toBeVisible();
  await expect(panel.locator('.nqgp-head')).toContainText('Exemplo');
  await expect(panel.locator('[data-guest-panel-level]')).toContainText('Nível 6');
  await expect(panel.locator('a, [data-action], [data-action-seq]')).toHaveCount(0);
  await expect(panel.locator('.nqs-vertex-point')).toHaveCount(7);
  await expect(panel.locator('[data-nqs-card]')).toHaveCount(7);
  const dialysis = panel.locator('.nqs-orbit-node[data-skill-id="dialise"]');
  await dialysis.click();
  await expect(panel.locator('[data-nqs-detail]:visible')).toContainText('54 acertos em 60 respostas');
  await dialysis.press('ArrowRight');
  await expect(panel.locator('[data-nqs-detail]:visible')).toContainText('Transplante renal');
  expect(await panel.locator('.nqgp-body').evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await panel.locator('[data-guest-panel-tab="achievements"]').click();
  const trophy = panel.locator('#nqGuestTrophy');
  await expect(trophy).toContainText('Mestre da Hemodiálise');
  await expect(trophy).toContainText('Requisito cumprido');
  await panel.locator('[data-guest-achievement="nephron_guardian"]').click();
  await expect(trophy).toContainText('24 de 100');
  await expect(trophy).toBeInViewport();
  await expect.poll(() => trophy.locator('img').evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  expect(await panel.locator('.nqgp-body').evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await panel.locator('[data-guest-panel-tab="skills"]').click();
  await expect(panel.locator('[data-nqs-detail]:visible')).toContainText('Transplante renal');
  await panel.locator('[data-nqs-card][data-skill-id="lra_critico"]').click();
  await expect(panel.locator('[data-nqs-detail]:visible')).toBeInViewport();
  await expect(panel.locator('[data-nqs-detail]:visible')).toContainText('9 acertos em 20 respostas');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(opener).toBeFocused();
  await page.evaluate(() => (window as any).openDashboard({ tab: 'achievements' }));
  await expect(trophy).toBeVisible();
  await expect(page.locator('#nqDashboard')).toHaveCount(0);
  await panel.locator('[data-guest-panel-close]').click();
  await expect(panel).toHaveCount(0);
  expect(await snapshot(page)).toEqual(before);
  await page.evaluate(() => {
    const w = window as any;
    w.NQGuestPanel.open('skills');
    w.NQGuestJourney.active = false;
    w._resetDashboardContext();
  });
  await expect(panel).toHaveCount(0);
  expect(await snapshot(page)).toEqual(before);
});
