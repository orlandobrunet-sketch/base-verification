import { expect, test } from '@playwright/test';
import { muteFirstVisit } from '../helpers/select-mode';

test.use({
  serviceWorkers: 'block', storageState: { cookies: [], origins: [] },
  contextOptions: { reducedMotion: 'reduce' }, viewport: { width: 390, height: 844 },
});

test.beforeEach(async ({ context, page, baseURL }) => {
  const { hostname, origin } = new URL(baseURL!);
  test.skip(!['localhost', '127.0.0.1'].includes(hostname), 'Somente com o servidor local.');
  await muteFirstVisit(context);
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route('**/*', route => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin !== origin || req.method() !== 'GET' || url.pathname.includes('/assets/vendor/supabase-') ||
        ['image', 'font', 'media'].includes(req.resourceType())) return route.abort();
    return route.continue();
  });
  await context.addInitScript(() => {
    const w = window as any;
    w.NQ_DURABLE_PROGRESS = true;
    w.NQ_OWNER_CLOUD_GUARD_VERIFIED = true;
  });
  await page.goto('/jogar/?modo=jogo');
  await page.locator('[data-portal-route=guest]').click();
  await expect(page.locator('#guestDemoStart')).toBeVisible();
});

test('@webkit-rotas abrir os modos enquanto o guia carrega cancela a entrada atrasada', async ({ page }) => {
  // Manter o catálogo real pronto para que até uma entrada indevida consiga iniciar.
  await page.evaluate(async () => {
    const w = window as any;
    const load = w._loadTopics;
    await load();
    w._loadTopics = () => new Promise<void>(resolve => {
      w._loadTopics = load;
      w.releaseGuestLoad = resolve;
    });
  });
  const start = page.locator('#guestDemoStart');
  await start.click();
  await expect(start).toBeDisabled();
  await page.locator('[data-atrium-route=modes]').click();
  const modes = page.locator('#atriumModesPanel');
  await expect(modes).toBeVisible();
  await page.evaluate(() => (window as any).releaseGuestLoad());
  await expect(start).toBeEnabled();
  await expect(modes).toBeVisible();
  await expect(page.locator('#mainApp')).toBeHidden();
  expect(await page.evaluate(() => (window as any).isProgressSandbox())).toBe(false);
  await modes.locator('[data-action=closeGameModesPopup]').click();
  await start.click();
  await expect(page.locator('#guestGuide')).toBeVisible();
});

test('@webkit-rotas o login em outra aba fecha o Herói e libera o Portal sem salvar a demonstração', async ({ context, page }) => {
  const owner = '00000000-0000-4000-8000-000000000349';
  expect(await page.evaluate(() => typeof (window as any).supabase)).toBe('undefined');
  await page.locator('#guestDemoStart').click();
  await expect(page.locator('#guestGuide')).toBeVisible({ timeout: 25000 });
  await page.locator('#mobileBottomDock [data-action=openMobileDrawer]').click();
  await expect(page.locator('.panel.left.mobile-open')).toBeVisible();
  await expect(page.locator('#mobileOverlay')).toHaveClass(/\bactive\b/);
  expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');

  // A primeira aba não recebe eventos do SDK. Só o armazenamento é compartilhado.
  const account = await context.newPage();
  await account.addInitScript(id => {
    const user = { id, email: 'teste@example.invalid', user_metadata: { nickname: 'Teste' }, app_metadata: {} };
    (window as any).supabase = { createClient: () => ({
      auth: {
        getSession: async () => ({ data: { session: { user } }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      },
      from() {
        const chain: any = {
          select: () => chain, eq: () => chain, maybeSingle: async () => ({ data: null, error: null }),
          single: async () => ({ data: null, error: { message: 'offline' } }),
        };
        return chain;
      },
    }) };
  }, owner);
  await account.goto('/jogar/?modo=estudo');
  await expect.poll(() => account.evaluate(() => (window as any).NQNormalProgress?.envelope().owner)).toBe(owner);
  await page.bringToFront();
  await expect(page.locator('#landingScreen')).toBeVisible();
  await expect(page.locator('#guestGuide, .panel.left.mobile-open, #mobileOverlay.active')).toHaveCount(0);
  await expect(page.locator('#mainApp')).toBeHidden();
  expect(await page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');
  expect(await page.evaluate(() => (window as any).isProgressSandbox())).toBe(false);
  await page.locator('[data-portal-route=guest]').click();
  await expect(page.locator('#landingScreen')).toBeVisible();
  expect(await account.evaluate(() => localStorage.getItem('nefroquest-save-v7'))).toBeNull();
  expect(await account.evaluate(() => (window as any).NQNormalProgress.envelope().owner)).toBe(owner);
});
