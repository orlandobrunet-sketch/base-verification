import { test, expect, type Page } from '@playwright/test';
import { chooseInitialMode, selectMode } from '../helpers/select-mode';

test.use({
  serviceWorkers: 'block',
  storageState: { cookies: [], origins: [] },
  contextOptions: { reducedMotion: 'no-preference' },
});

const supabase = 'https://wviutasgroltjuyxpevc.supabase.co';
const email = 'modos@example.invalid';
const callback = '/#access_token=local-test&refresh_token=local-refresh&expires_in=3600&token_type=bearer';

// O SDK local administra a sessão e dispara os eventos. Só a API é simulada.
test.beforeEach(async ({ context, page, baseURL }) => {
  const { origin, hostname } = new URL(baseURL!);
  test.skip(!['localhost', '127.0.0.1'].includes(hostname), 'Sessão de teste exclusivamente local.');
  await page.addInitScript(() => {
    localStorage.setItem('nefroquest-sound', 'off');
    localStorage.setItem('nefroquest-music', 'off');
    const w = window as any;
    w.turnstile = { getResponse: () => 'fixture', reset: () => w.nqTurnstileReady() };
  });
  let provider = 'email';
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url()), method = request.method();
    if (url.origin === origin && method === 'GET') return route.continue();
    if (url.origin !== supabase) return route.abort();
    const headers = { 'access-control-allow-origin': origin };
    const user = {
      id: '00000000-0000-4000-8000-000000000342', email, aud: 'authenticated',
      user_metadata: provider === 'google' ? {} : { nickname: 'Teste' }, app_metadata: { provider },
    };
    if (method === 'GET' && url.pathname === '/auth/v1/authorize' && url.searchParams.get('provider') === 'google') {
      provider = 'google';
      return route.fulfill({ contentType: 'text/html',
        body: '<meta http-equiv="refresh" content="0;url=' + origin + callback + '">' });
    }
    if (method === 'GET' && url.pathname === '/auth/v1/user') return route.fulfill({ headers, json: user });
    if (method === 'GET' && url.pathname.startsWith('/rest/v1/')) return route.fulfill({ headers, json: [] });
    if (method !== 'POST' || url.pathname !== '/auth/v1/token') return route.abort();
    const data = request.postDataJSON(), grant = url.searchParams.get('grant_type');
    if (grant === 'password') {
      if (data.email !== email || data.password !== 'senha-correta') {
        return route.fulfill({ headers, status: 400, json: { code: 'invalid_credentials', message: 'Invalid login credentials' } });
      }
    } else if (grant !== 'refresh_token' || data.refresh_token !== 'local-refresh') return route.abort();
    return route.fulfill({ headers, json: {
      user, token_type: 'bearer', expires_in: 3600, refresh_token: 'local-refresh',
      access_token: grant === 'password' ? 'local-test' : 'local-renovado',
    } });
  });
});

async function refreshSession(page: Page) {
  expect(await page.evaluate(async () => {
    const { data, error } = await (0, eval)('_supaClient').auth.refreshSession();
    return !error && data.session?.access_token === 'local-renovado';
  })).toBe(true);
}

async function verifySavedChoice(page: Page) {
  await page.reload();
  await expect(page.locator('#directStudy')).toBeVisible();
  await expect(page.locator('#nqModePicker')).toBeHidden();
  await page.locator('#directStudy [data-action=openDirectedStudy]').click();
  const search = page.locator('#nqDashMapSearch');
  await search.fill('diálise');
  await expect(search).toHaveValue('diálise');
  await refreshSession(page);
  await expect(page.locator('#nqdPane-mapa')).toBeVisible();
  await expect(search).toHaveValue('diálise');
  await expect(page.locator('#nqModePicker')).toBeHidden();
  await expect(page.locator('html')).toHaveAttribute('data-experience', 'study');
}

test('@webkit-rotas Home → Entrar só oferece os modos após o login por e-mail e preserva o estudo na renovação', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Entrar em uma conta existente' }).click();
  await expect(page.locator('#authFormEntrar')).toBeVisible();
  expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(false);
  await page.evaluate(() => {
    (window as any).logins = 0;
    (0, eval)('_supaClient').auth.onAuthStateChange((event: string) => {
      if (event === 'SIGNED_IN') (window as any).logins++;
    });
  });
  await page.locator('#authEmail').fill(email);
  await page.locator('#authPassword').fill('senha-incorreta');
  await page.locator('#authLoginBtn').click();
  await expect(page.locator('#authMsg')).toHaveText('Email ou senha incorretos.');
  await expect(page.locator('#authFormEntrar')).toBeVisible();
  await expect(page.locator('#nqModePicker')).toBeHidden();
  expect(await page.evaluate(() => (window as any).logins)).toBe(0);
  expect(await page.evaluate(() => localStorage.getItem('nq-experience-v1'))).toBeNull();
  await page.locator('#authPassword').fill('senha-correta');
  await page.locator('#authLoginBtn').click();
  await expect(page.locator('#authModal')).toBeHidden();
  await chooseInitialMode(page, 'study');
  expect(await page.evaluate(() => (window as any).logins)).toBe(1);
  await verifySavedChoice(page);
});

test('@webkit-rotas sessão restaurada do Google oferece os modos até a escolha e respeita o Modo Estudo depois', async ({ page }) => {
  await page.goto('/jogar/');
  await page.locator('[data-portal-route=google]').click();
  await expect(page.locator('#nqModePicker')).toBeVisible();
  await expect(page).toHaveURL(/\/jogar\/#?$/);
  await page.reload();
  await chooseInitialMode(page, 'study');
  await verifySavedChoice(page);
});

test('@webkit-rotas a escolha de modo não cobre a recuperação de senha nem na renovação de sessão', async ({ page }) => {
  await page.goto(callback + '&type=recovery');
  const password = page.locator('#newPassword');
  await password.fill('nova-senha-teste');
  await expect(page.locator('#nqModePicker')).toBeHidden();
  await refreshSession(page);
  await expect(page.locator('#updatePasswordModal')).toBeVisible();
  await expect(password).toHaveValue('nova-senha-teste');
  await expect(page.locator('#nqModePicker')).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('nq-experience-v1'))).toBeNull();
  await page.getByRole('button', { name: 'Fechar redefinição de senha' }).click();
  await expect(page.locator('#updatePasswordModal')).toBeHidden();
  await chooseInitialMode(page, 'journey');
});

test('@webkit-rotas conta Google sem apelido só recebe a sugestão do ranking ao trocar para o Modo Jogo', async ({ page }) => {
  await page.clock.install();
  await page.goto('/jogar/');
  await page.locator('[data-portal-route=google]').click();
  await expect(page.locator('#nqModePicker')).toBeVisible();
  const prompt = page.locator('#nicknameModal');
  const noPrompt = async () => {
    await page.clock.fastForward(1200);
    await expect(prompt).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('nq-nickname-asked'))).toBeNull();
  };
  await noPrompt();
  await chooseInitialMode(page, 'study');
  await noPrompt();
  await page.reload();
  await expect(page.locator('#directStudy')).toBeVisible();
  await noPrompt();
  await refreshSession(page);
  await noPrompt();
  await page.evaluate(() => (window as any).openAccountModal());
  await page.locator('#acctNickname').fill('Teste');
  await expect(page.locator('#acctNickname')).toHaveValue('Teste');
  await page.locator('#accountModal [data-action=closeAccountModal]').click();
  await selectMode(page, 'journey');
  await page.clock.fastForward(1200);
  await expect(prompt).toBeVisible();
  await page.locator('#nickSkip').click();
  await selectMode(page, 'study');
  await selectMode(page, 'journey');
  await page.clock.fastForward(1200);
  await expect(prompt).toHaveCount(0);
});
