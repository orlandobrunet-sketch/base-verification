import { expect, test, type Page } from '@playwright/test';
import { injectGameState } from '../helpers/game';

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });
test.beforeEach(async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => route.request().method() === 'GET'
    && new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await page.addInitScript(() => {
    const sounds: string[] = (window as any).__sounds = [];
    const playing = new WeakSet<HTMLMediaElement>();
    Object.defineProperty(HTMLMediaElement.prototype, 'paused', {
      configurable: true, get() { return !playing.has(this); }
    });
    HTMLMediaElement.prototype.play = function () {
      playing.add(this);
      const effect = this.src.match(/\/sounds\/(\w+)\.mp3/);
      if (effect) sounds.push(effect[1]);
      return Promise.resolve();
    };
    HTMLMediaElement.prototype.pause = function () { playing.delete(this); };
  });
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
});

test('Só estudo interrompe a música e a Jornada volta em silêncio até um toque', async ({ page }) => {
  await page.locator('[data-portal-route=guest]').click();
  const panel = page.locator('#welcomeSoundControls');
  const open = panel.locator('.nq-audio-button');
  const music = panel.locator('[data-action=toggleMusic]');
  const playing = () => page.evaluate(() => (0, eval)('!wmTrack.paused'));
  await open.click();
  await page.evaluate(() => (window as any).setMusicVolume(0.27));
  await music.click();
  await expect.poll(playing).toBe(true);
  await open.click();

  await page.locator('#atriumMain [data-nq-experience=study]').click();
  await expect(page.locator('#directStudy')).toBeVisible();
  await expect.poll(playing).toBe(false);
  await page.locator('#directStudy [data-nq-experience=journey]').click();
  await open.click();
  await expect(music).toHaveAccessibleName('Reproduzir música');
  await expect(music).toHaveAttribute('aria-pressed', 'false');
  await expect(panel.locator('.music-vol')).toHaveValue('0.27');
  await expect.poll(playing).toBe(false);
  await music.click();
  await expect.poll(playing).toBe(true);
  await expect(music).toHaveAccessibleName('Pausar música');
  await music.click();
  await expect.poll(playing).toBe(false);
});

async function answer(page: Page, streak: number, levelUp = false) {
  await injectGameState(page, {
    level: 1, xp: levelUp ? 199 : 0, xpToNext: 200, correctTotal: levelUp ? 9 : 3, streak,
    gold: levelUp ? 99 : 0, chestTarget: 7, chestCorrectCount: 0,
  }, { asGuest: true });
  const index = await page.evaluate(() => {
    (window as any).__sounds.length = 0;
    return (0, eval)('state.current.a');
  });
  await page.locator('#options .option[data-idx="' + index + '"]').click();
  await expect(page.locator('#nextBtn')).toBeVisible();
}

for (const [streak, cue] of [[2, 'streak'], [3, 'correct']] as const) {
  test('acerto com sequência de ' + (streak + 1) + ' usa apenas ' + cue, async ({ page }) => {
    await answer(page, streak);
    expect(await page.evaluate(() => (window as any).__sounds)).toEqual([cue]);
  });
}

test('a evolução tem prioridade sobre a sequência e não reinicia ao abrir o retrato', async ({ page }) => {
  await answer(page, 2, true);
  await expect(page.locator('.evolution-popup')).toBeVisible();
  await expect(page.locator('#goldMilestonePopup')).toBeAttached();
  expect(await page.evaluate(() => (window as any).__sounds)).toEqual(['levelup']);
});

test('cinema, silêncio, aba oculta e avisos simultâneos respeitam o canal de efeitos', async ({ page }) => {
  await page.waitForFunction(() => typeof (window as any).playSound === 'function');
  expect(await page.evaluate(() => {
    const w = window as any;
    w.__sounds.length = 0;
    w.setSfxVolume(0);
    w.playSound('click');
    w.setSfxVolume(.5);
    w.toggleSound();
    w.playSound('wrong');
    w.toggleSound();
    const release = w.NQNativeCinemaAudio.acquire();
    w.playSound('chest');
    release();
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    w.playSound('boss');
    delete (document as any).hidden;
    w.playSound('levelup');
    w.playSound('levelup');
    w.playSound('click');
    return w.__sounds;
  })).toEqual(['levelup', 'click']);
});
