import { expect, test, type Page } from '@playwright/test';
import { chooseInitialMode } from '../helpers/select-mode';

test.use({ serviceWorkers: 'block', storageState: { cookies: [], origins: [] }, contextOptions: { reducedMotion: 'no-preference' } });

async function openPortal(page: Page, baseURL: string, query = '') {
  const site = new URL(baseURL);
  expect(['localhost', '127.0.0.1']).toContain(site.hostname);
  await page.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin !== site.origin || request.method() !== 'GET' ||
        url.pathname.includes('/assets/vendor/supabase-') || ['media', 'image', 'font'].includes(request.resourceType())) {
      return route.abort();
    }
    return route.continue();
  });
  await page.context().routeWebSocket('**/*', socket => socket.close());
  await page.addInitScript(guest => {
    const w = window as any;
    localStorage.setItem('nefroquest-sound', 'off');
    localStorage.setItem('nefroquest-music', 'off');
    if (guest) localStorage.setItem('nq_guest_mode', '1');
    w.NQ_DURABLE_PROGRESS = true;
    w.NQ_OWNER_CLOUD_GUARD_VERIFIED = true;
    const user = {id: '00000000-0000-4000-8000-000000003430', email: 'teste@example.test',
      user_metadata: {nickname: 'Teste'}, app_metadata: {}};
    const session = new Promise(resolve => {
      w.resolveStartup = (signedIn: boolean) => resolve({data: {session: signedIn ? {user} : null}, error: null});
    });
    const cloud = new Promise(resolve => {
      // O acervo local está vazio. Uma publicação descoberta na nuvem antiga exige conciliação.
      w.resolveCloud = () => resolve({data: {game_progress: {unlockedArticles: [7]}, game_progress_version: 1}, error: null});
    });
    w.supabase = { createClient: () => ({
      auth: {
        getSession: () => session,
        onAuthStateChange: () => ({data: {subscription: {unsubscribe() {}}}}),
      },
      from() {
        let progress = false;
        const chain: any = {
          select(columns: string) { progress = columns.includes('game_progress'); return chain; },
          eq: () => chain,
          single: async () => {
            if (!progress) return {data:{is_premium:false}, error:null};
            w.cloudReads = (w.cloudReads || 0) + 1;
            return cloud;
          },
          maybeSingle: async () => ({data:null,error:null}),
        };
        return chain;
      },
    }) };
  }, Boolean(query));
  await page.goto('/jogar/' + query, {waitUntil:'domcontentloaded'});
  await expect(page.locator('#nqModePicker')).toHaveCount(1);
  await expect(page.locator('#nqModePicker')).toBeHidden();
}

for (const query of ['?auth=login', '#error_code=otp_expired']) {
  test('@webkit-rotas uma sessão de visitante restaurada não cobre o login solicitado por ' + query, async ({page, baseURL}) => {
    await openPortal(page, baseURL!, query);
    await page.evaluate(() => (window as any).resolveStartup(false));
    await expect(page.locator('#authModal')).toHaveClass(/show/);
    await expect(page.locator('#nqModePicker')).toBeHidden();
    if (query.includes('expired')) {
      await expect(page.locator('#authMsg')).toContainText('expirou');
      // A mensagem de erro tem prioridade sobre o campo de e-mail.
      await expect(page.locator('#authMsg')).toBeFocused();
    } else await expect(page.locator('#authEmail')).toBeFocused();
    expect(await page.evaluate(() => localStorage.getItem('nq-experience-v1'))).toBeNull();
    await page.keyboard.press('Escape');
    await expect(page.locator('#authModal')).toBeHidden();
    await chooseInitialMode(page, 'journey');
  });
}

test('@webkit-rotas o conflito tardio da nuvem interrompe a escolha de modo e devolve a escolha ao sair', async ({page, baseURL}) => {
  await openPortal(page, baseURL!);
  await page.evaluate(() => (window as any).resolveStartup(true));
  await expect(page.locator('#nqModePicker')).toBeVisible();
  await page.evaluate(() => (window as any).resolveCloud());
  const conflict = page.locator('#cloudProgressConflict');
  await expect(conflict).toBeVisible();
  await expect(page.locator('#nqModePicker')).toBeHidden();
  await expect(conflict.locator('#cloudConflictTitle')).toBeFocused();
  expect(await page.evaluate(() => localStorage.getItem('nq-experience-v1'))).toBeNull();
  await page.keyboard.press('Escape');
  await expect(conflict).toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', {persisted:false})));
  await chooseInitialMode(page, 'study');
  expect(await page.evaluate(() => (window as any).cloudReads)).toBe(1);
  await expect(conflict).toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', {persisted:true})));
  await expect.poll(() => page.evaluate(() => (window as any).cloudReads)).toBe(2);
  await expect(conflict).toBeVisible();
});

test('@webkit-rotas a preferência de outra aba só é aceita no Portal sem decisão local', async ({page, context, baseURL}) => {
  await openPortal(page, baseURL!);
  const other = await context.newPage();
  try {
    await other.route('**/*', route => new URL(route.request().url()).origin === new URL(baseURL!).origin
      && route.request().resourceType() === 'document'
      ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Outra aba</title>' })
      : route.abort());
    await other.goto('/jogar/');
    await other.evaluate(() => localStorage.setItem('nq-experience-v1', 'study'));
    await expect(page.locator('html')).toHaveAttribute('data-experience', 'study');
    await page.evaluate(() => (window as any).resolveStartup(true));
    await expect(page.locator('#directStudy')).toBeVisible();
    await expect(page.locator('#nqModePicker')).toBeHidden();
    await page.evaluate(() => ((window as any).modeChanged = new Promise<void>(resolve => {
      window.addEventListener('storage', e => { if (e.key === 'nq-experience-v1') resolve(); });
    }), true));
    await other.evaluate(() => localStorage.setItem('nq-experience-v1','journey'));
    await page.evaluate(() => (window as any).modeChanged);
    await expect(page.locator('#directStudy')).toBeVisible();
  } finally { await other.close(); }
});

test('@webkit-rotas não repete a escolha feita em outra aba durante o aviso de pagamento', async ({ page, baseURL }) => {
  await openPortal(page, baseURL!, '?payment=failed');
  await page.evaluate(() => (window as any).resolveStartup(true));
  const close = page.locator('[data-payment-close]');
  await expect(close).toBeVisible();
  // A preferência já foi gravada, mas o evento de storage pode chegar depois do clique.
  await page.evaluate(() => localStorage.setItem('nq-experience-v1', 'study'));
  await close.click();
  await expect(page.locator('#directStudy')).toBeVisible();
  await expect(page.locator('#nqModePicker')).toBeHidden();
});

test('@webkit-rotas a escolha de modo aguarda o fechamento do retorno de pagamento', async ({ page, baseURL }) => {
  await openPortal(page, baseURL!, '?payment=failed');
  await page.evaluate(() => (window as any).resolveStartup(true));
  await expect(page.locator('#welcomeScreen')).toBeVisible();
  await expect(page.locator('[data-payment-close]')).toBeVisible();
  await expect(page.locator('#nqModePicker')).toBeHidden();
  await page.locator('[data-payment-close]').click();
  await chooseInitialMode(page, 'study');
  await expect(page.locator('#directStudy')).toBeVisible();
});
