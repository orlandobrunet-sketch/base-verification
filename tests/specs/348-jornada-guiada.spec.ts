import { test, expect, type Page } from '@playwright/test';
import { chooseInitialMode, muteFirstVisit } from '../helpers/select-mode';

test.use({ storageState:{cookies:[],origins:[]}, serviceWorkers:'block', contextOptions:{ reducedMotion:'reduce' } });

const saved = (page: Page) => page.evaluate(() => Object.fromEntries(Object.entries(localStorage)
  .filter(([key]) => /save|answered|stats|badge|achievement|journey|unlock|chest|sr-data|history|record|gold|score/.test(key))));

test.beforeEach(async ({ page, context, baseURL }) => {
  const { origin, hostname } = new URL(baseURL!);
  test.skip(!['127.0.0.1', 'localhost'].includes(hostname));
  await muteFirstVisit(context);
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route('**/*', r => new URL(r.request().url()).origin === origin &&
    r.request().method() === 'GET' ? r.continue() : r.abort());
  await page.goto('/jogar/');
  const guest = page.locator('[data-portal-route=guest]');
  await expect(guest).toHaveText('Experimentar sem login');
  await guest.click();
  await chooseInitialMode(page, 'journey');
  await page.locator('#guestDemoStart').click();
  await expect(page.locator('#guestGuide')).toBeVisible();
});

async function swipe(page: Page, dx: number, selector = '#feedback') {
  await page.locator(selector).evaluate((target, delta) => {
    for (const name of ['touchstart','touchend']) {
      const e = new Event(name, { bubbles:true });
      Object.defineProperty(e, name === 'touchstart' ? 'touches' : 'changedTouches',
        {value:[{clientX:155 + (name === 'touchstart' ? 0 : delta), clientY:270}]});
      target.dispatchEvent(e);
    }
  }, dx);
}

test('@webkit-rotas Guia do visitante com Forja, gestos e Painel de exemplo', async ({ page }) => {
  const before = await saved(page);
  expect(await page.evaluate(() => {
    const { gold, character, equipment, queue } = (window as any).state;
    return [gold, character, Object.keys(equipment).length, new Set(queue.map((x:any) => x.id)).size];
  })).toEqual([1000, 'nephros', 6, 20]);
  await expect(page.locator('[data-action=openOraculoFromJourney]').first()).toBeDisabled();
  await expect(page.locator('video:visible')).toHaveCount(0);
  await page.locator('#guestGuideForge').click();
  await expect(page.locator('.nqg-attributes dt')).toHaveText(['Ataque', 'Defesa', 'Conhecimento', 'Sorte']);
  await page.getByRole('button',{name:'Forjar item aleatório', exact:true}).click();
  await page.locator('[data-action=decidirForja][data-arg=substituir]').click();
  await expect(page.locator('#forjaResultadoTitulo')).toHaveText('Forja concluída');
  await page.locator('[data-action=fecharResultadoForja]').first().click();
  await page.locator('[data-action=fecharForja]').first().click();
  expect(await page.evaluate(() => (window as any).state.gold)).toBeLessThan(1000);
  await page.locator('#options .option').first().click();
  await page.locator('#guestGesture button').click();
  await expect(page.locator('#nqGuestPanel')).toContainText('Exemplo');
  await expect(page.locator('#nqGuestSkills .nqs-vertex-point')).toHaveCount(7);
  await page.locator('[data-guest-panel-tab=achievements]').click();
  await expect(page.locator('[data-guest-achievement]')).toHaveCount(6);
  await page.locator('[data-guest-panel-close]').click();
  if (page.viewportSize()!.width <= 600) {
    await swipe(page, 110);
    await expect(page.locator('.panel.left')).toHaveClass(/mobile-open/);
    await page.locator('#mobileOverlay').evaluate((el:HTMLElement) => el.click());
    await swipe(page,-110);
  } else await page.locator('#nextBtn').click();
  await expect(page.locator('#guestGuide strong')).toContainText('2/20');
  await page.locator('#guestDemoExit').click();
  await expect(page.locator('#guestDemoStart')).toBeVisible();
  expect(await saved(page)).toEqual(before);
});

test.describe('Painel do herói em tela de toque', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('@webkit-rotas girar o celular com o herói aberto libera a rolagem e preserva a resposta', async ({ page }) => {
    await page.locator('#options .option').first().click();
    const tips = page.locator('#guestGesture .nqg-gestures > span');
    await expect(tips.last()).toBeVisible();
    await swipe(page, 110);
    await expect(page.locator('.panel.left.mobile-open .drawer-close-btn')).toBeVisible();
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.locator('.panel.left')).not.toHaveClass(/mobile-open/);
    await expect(page.locator('.panel.left .drawer-close-btn')).toBeHidden();
    await expect(tips.first()).toBeVisible();
    await expect(tips.last()).toBeHidden();
    await swipe(page, 110);
    await expect(page.locator('.panel.left')).not.toHaveClass(/mobile-open/);
    await expect(page.locator('#mobileOverlay')).not.toHaveClass(/active/);
    await expect(page.locator('body')).not.toHaveCSS('overflow-y', 'hidden');
    await expect(page.locator('#guestGuide strong')).toContainText('1/20');
    await swipe(page, -110);
    await expect(page.locator('#guestGuide strong')).toContainText('2/20');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('#mobileBottomDock [data-action=openMobileDrawer]').click();
    await page.locator('.panel.left .drawer-close-btn').click();
    await page.locator('#guestDemoExit').click();
    await expect(page.locator('#guestDemoStart')).toBeVisible();
    await swipe(page, 110, '#atriumMain');
    await expect(page.locator('.panel.left')).not.toHaveClass(/mobile-open/);
    await expect(page.locator('body')).not.toHaveCSS('overflow-y', 'hidden');
  });
});

for (const correct of [false, true]) test('@webkit-rotas Jornada de visitante fecha em 20 respostas com ' + (correct ? 'todos os acertos' : 'todos os erros'), async ({ page }) => {
  const before = await saved(page);
  const ids = new Set<string>();
  for(let idx = 1; idx <= 20; idx++) {
    await page.waitForFunction(n => {
      const s = (window as any).state;
      return s.idx === n && !s.answered && !(0,eval)('_loadingNextQuestion');
    }, idx, { timeout:4000 });
    const answer = await page.evaluate(right => {
      const s = (window as any).state, opts = document.querySelectorAll<HTMLElement>('#options .option');
      opts[(s.current.a + (right ? 0 : 1)) % opts.length].click();
      return [String(s.current.id), s.answered, s.lives, s.correctTotal];
    }, correct);
    ids.add(answer[0]);
    expect(answer.slice(1), 'questão ' + idx).toEqual([true,expect.any(Number),correct ? idx : 0]);
    expect(answer[2]).toBeGreaterThan(0);
    if (idx < 20) await page.locator('#nextBtn').evaluate((el:HTMLElement) => el.click());
  }
  expect(ids.size).toBe(20);
  await expect(page.locator('#nextBtn')).toHaveText('Ver resultado');
  await page.locator('#nextBtn').click();
  await expect(page.locator('#guestDemoEnd')).toContainText((correct ? '20' : '0') + ' de 20 acertos');
  await page.locator('#guestDemoReview').click();
  await expect(page.locator('#feedback')).toBeVisible();
  await page.locator('#nextBtn').click();
  await page.locator(correct ? '#guestDemoSignup' : '#guestDemoBack').click();
  await expect(page.locator(correct ? '#authModal' : '#guestDemoStart')).toBeVisible();
  expect(await saved(page)).toEqual(before);
});
