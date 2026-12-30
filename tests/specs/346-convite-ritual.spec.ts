import { test, expect, type Page } from '@playwright/test';
import { chooseInitialMode, selectMode } from '../helpers/select-mode';

test.use({
  serviceWorkers: 'block', storageState: { cookies: [], origins: [] },
  contextOptions: { reducedMotion: 'reduce' },
});

const invite = '#welcomeRitualInvite';

test.beforeEach(async ({ context, baseURL, page }) => {
  const site = new URL(baseURL!);
  expect(['localhost', '127.0.0.1']).toContain(site.hostname);
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route('**/*', route => {
    const req = route.request(), url = new URL(req.url());
    return url.origin === site.origin && req.method() === 'GET' &&
      !url.pathname.includes('/assets/vendor/supabase-') ? route.continue() : route.abort();
  });
  await page.addInitScript(() => {
    localStorage.setItem('nefroquest-sound', 'off');
    localStorage.setItem('nefroquest-music', 'off');
    const w = window as any;
    const now = new Date().toISOString();
    const old = new Date(Date.now() - 7 * 86400000).toISOString();
    const session = (id: string) => ({ user: {
      id, email: 'teste@example.invalid', app_metadata: {}, user_metadata: { nickname: 'Teste' },
      created_at: old, email_confirmed_at: id === 'old' ? old : now, last_sign_in_at: now,
    } });
    const none = async () => ({data: null, error: null});
    const chain = { select: () => chain, eq: () => chain, single: none, maybeSingle: none };
    w.supabase = { createClient: () => ({
      auth: {
        getSession: async () => ({ data: { session: location.search === '?guest' ? null : session('first') }, error: null }),
        onAuthStateChange(callback: (event: string, session: unknown) => Promise<void>) {
          w.changeUser = (id: string) => callback('SIGNED_IN', session(id));
        },
      },
      from: () => chain,
    }) };
  });
});

async function settled(page: Page) {
  await page.evaluate(() => new Promise<void>(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}

test('@webkit-rotas o visitante continua direto ao Átrio sem sugestão para uma conta nova', async ({page}) => {
  await page.goto('/jogar/?guest');
  await page.locator('[data-portal-route=guest]').click();
  await chooseInitialMode(page, 'journey');
  await expect(page.locator('#atriumMain')).toBeVisible();
  await settled(page);
  await expect(page.locator(invite)).toHaveCount(0);
});

test('@webkit-rotas o aviso de pagamento e a escolha de modo têm prioridade sobre o convite', async ({page}) => {
  await page.goto('/jogar/?payment=failed');
  const close = page.locator('[data-payment-close]');
  await expect(close).toBeVisible();
  await expect(page.locator(invite)).toHaveCount(0);
  await close.click();
  await chooseInitialMode(page, 'journey');
  await expect(page.locator(invite)).toBeVisible();
  await expect(page.locator(invite).getByRole('button')).toHaveCount(2);
  expect(await page.locator(invite).evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('@webkit-rotas o convite é opcional, vem após a escolha e não reaparece após dispensar e recarregar', async ({page}) => {
  await page.goto('/jogar/');
  await expect(page.locator('#nqModePicker')).toBeVisible();
  await expect(page.locator(invite)).toHaveCount(0);
  await chooseInitialMode(page, 'journey');
  const suggestion = page.locator(invite);
  await expect(suggestion).toContainText('8 questões');
  await expect(page.locator('#welcomeStats')).toBeHidden();
  if (await page.evaluate(() => matchMedia('(max-width: 55rem)').matches)) {
    const gap = await suggestion.evaluate(el =>
      document.getElementById('atriumRoutesTitle')!.getBoundingClientRect().top - el.getBoundingClientRect().bottom);
    expect(gap).toBeGreaterThanOrEqual(12);
    expect(gap).toBeLessThanOrEqual(28);
  }
  await expect(page.locator('#ritualPage')).toHaveCount(0);
  await expect(page.locator('#atriumMain')).toBeFocused();
  await suggestion.getByRole('button', {name: 'Agora não'}).click();
  await expect(suggestion).toHaveCount(0);
  await expect(page.locator('#atriumMain [data-action=startNewFromWelcome]')).toBeFocused();
  await page.reload();
  await expect(page.locator('#atriumMain')).toBeVisible();
  await settled(page);
  await expect(suggestion).toHaveCount(0);
  await expect(page.locator('#welcomeRitualBtn')).toBeVisible();
});

test('@webkit-rotas os atalhos acomodam o texto a 200% após mudanças de largura', async ({page}) => {
  await page.goto('/jogar/');
  await chooseInitialMode(page, 'journey');
  await expect(page.locator(invite)).toBeVisible();
  await page.evaluate(() => { document.documentElement.style.fontSize = '32px'; });
  const routes = page.locator('#welcomeScreen .nql-atrium__route');
  await expect(routes).toHaveCount(5);
  for (const width of [390, 320, 375, 390, 375]) {
    await page.setViewportSize({ width, height: 667 });
    await settled(page);
    await expect.poll(() => routes.evaluateAll(buttons => buttons.flatMap(button => {
      const bounds = button.getBoundingClientRect();
      const text = document.createRange();
      text.selectNodeContents(button.querySelector('small')!);
      const box = text.getBoundingClientRect();
      return box.height > 0 && box.bottom <= bounds.bottom + 1 && box.right <= bounds.right + 1 &&
        box.left >= bounds.left - 1 && bounds.right <= innerWidth + 1 ? [] : [button.getAttribute('data-atrium-route')];
    })), 'Descrição dentro de cada botão a ' + width + ' px').toEqual([]);
  }
});

test('@webkit-rotas a sugestão fica fora do Modo Estudo e leva à introdução sem iniciar questões', async ({page}) => {
  await page.goto('/jogar/');
  await chooseInitialMode(page, 'study');
  await settled(page);
  await expect(page.locator(invite)).toHaveCount(0);
  await selectMode(page, 'journey');
  await page.locator(invite).getByRole('button', { name: 'Fazer o Ritual de iniciação' }).click();
  await expect(page.locator('#ritualStart')).toBeVisible();
  await expect(page.locator('#ritualOpts')).toHaveCount(0);
  await page.locator('#ritualSair').click();
  await expect(page.locator('#atriumMain [data-action=startNewFromWelcome]')).toBeFocused();
  await expect(page.locator(invite)).toHaveCount(0);
});

test('@webkit-rotas o convite pertence à conta e não volta em outro login nem para contas antigas', async ({page}) => {
  await page.goto('/jogar/?modo=jogo');
  await expect(page.locator(invite)).toBeVisible();
  await page.evaluate(() => (window as any).changeUser('old'));
  await expect(page.locator(invite)).toHaveCount(0);
  await page.evaluate(() => (window as any).changeUser('second'));
  await expect(page.locator(invite)).toBeVisible();
  await page.evaluate(() => (window as any).changeUser('first'));
  await expect(page.locator(invite)).toHaveCount(0);
});

test('@webkit-rotas não convida quem já concluiu o Ritual nem interrompe o atalho do Julgamento', async ({page}) => {
  await page.goto('/jogar/?mode=rapidquiz');
  await expect(page.locator('#rapidShortcut')).toBeVisible();
  await settled(page);
  await expect(page.locator(invite)).toHaveCount(0);
  await page.evaluate(() => localStorage.setItem('nefroquest-ritual-done', String(Date.now())));
  await page.reload();
  await expect(page.locator('#atriumMain')).toBeVisible();
  await expect(page.locator('#rapidShortcut')).toBeHidden();
  await settled(page);
  expect(await page.evaluate(() => localStorage.getItem('nq-ritual-offered:first'))).toBeNull();
  await expect(page.locator(invite)).toHaveCount(0);
  await expect(page.locator('#welcomeRitualBtn')).toBeVisible();
});
