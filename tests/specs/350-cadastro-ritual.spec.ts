import { test, expect } from '@playwright/test';
import { chooseInitialMode } from '../helpers/select-mode';

test.use({
  serviceWorkers: 'block', storageState: { cookies: [], origins: [] },
  contextOptions: { reducedMotion: 'reduce' },
});

test('@webkit-rotas cadastro e confirmação em outra aba levam a uma só escolha e um só Ritual', async ({ page, context, baseURL }) => {
  test.setTimeout(60_000);
  const { origin, hostname } = new URL(baseURL!);
  test.skip(!['localhost', '127.0.0.1'].includes(hostname), 'O cadastro usa somente o servidor local.');
  const owner = '00000000-0000-4000-8000-000000000350';
  const now = new Date().toISOString();
  const user = {
    id: owner, email: 'ritual@example.invalid', aud: 'authenticated',
    app_metadata: {}, user_metadata: { nickname: 'Teste Ritual' },
    created_at: new Date(Date.now() - 86400000).toISOString(),
  };
  // O SDK real distribui a sessão. Nenhum dado sai do servidor de teste.
  let registrations = 0;
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route('**/*', route => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin === origin && req.method() === 'GET') return route.continue();
    if (url.origin !== 'https://wviutasgroltjuyxpevc.supabase.co') return route.abort();
    const headers = {
      'access-control-allow-origin': origin,
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'access-control-allow-headers': req.headers()['access-control-request-headers'] || '*',
    };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (url.pathname === '/auth/v1/signup' && req.method() === 'POST') {
      registrations++;
      return route.fulfill({ json: user, headers });
    }
    if (url.pathname === '/auth/v1/user' && req.method() === 'GET') {
      return route.fulfill({ json: { ...user, email_confirmed_at: now, last_sign_in_at: now }, headers });
    }
    if (url.pathname.startsWith('/rest/v1/') && req.method() === 'GET') {
      const profile = { game_progress: null, game_progress_version: 0, is_premium: false };
      return route.fulfill({ json: url.pathname === '/rest/v1/profiles' ? profile : [], headers });
    }
    return route.abort();
  });
  await context.addInitScript(() => {
    if (location.pathname !== '/jogar/') return;
    localStorage.setItem('nefroquest-sound', 'off');
    localStorage.setItem('nefroquest-music', 'off');
    const w = window as any;
    w.NQ_DURABLE_PROGRESS = true;
    w.NQ_OWNER_CLOUD_GUARD_VERIFIED = true;
    w.turnstile = { getResponse: () => 'fixture', reset: () => w.nqTurnstileReady() };
  });
  await page.goto('/jogar/');
  await page.locator('[data-portal-route=email]').click();
  await page.locator('#tabCadastrar').click();
  await page.locator('#authDisplayName').fill(user.user_metadata.nickname);
  await page.locator('#authEmailReg').fill(user.email);
  for (const id of ['authPasswordReg', 'authPasswordConfirm']) {
    await page.locator('#' + id).fill('fixture-password');
  }
  await page.locator('#authRegBtn').click();
  await expect(page.locator('#authConfirmationTitle')).toBeVisible();
  await expect(page.locator('#authPasswordReg')).toHaveValue('');
  await expect(page.locator('#nqModePicker')).toBeHidden();
  await expect(page.locator('#welcomeRitualInvite')).toHaveCount(0);
  expect(registrations).toBe(1);

  // Mesmo retorno de confirmação da spec 333, agora com a aba do cadastro aberta.
  const confirmed = await context.newPage();
  await confirmed.goto('/#access_token=local-test&refresh_token=local-refresh&expires_in=3600&token_type=bearer&type=signup');
  await expect(page.locator('#authModal')).toBeHidden();
  await expect(page.locator('#nqModePicker')).toBeVisible();
  await expect.poll(() => confirmed.evaluate(() => (window as any).NQNormalProgress?.writable)).toBe(true);
  expect(await page.evaluate(() => (window as any).NQNormalProgress?.writable)).toBeFalsy();
  await chooseInitialMode(confirmed, 'journey');
  await expect(page.locator('#nqModePicker')).toBeHidden();
  const invite = confirmed.locator('#welcomeRitualInvite');
  await expect(invite).toBeVisible();
  await expect(confirmed.locator('.nq-toast').filter({ hasText: 'outras abas' })).toHaveCount(0);
  await expect(page.locator('#welcomeRitualInvite')).toHaveCount(0);
  await page.close();
  await invite.getByRole('button', { name: 'Fazer o Ritual de iniciação' }).click();
  await confirmed.locator('#ritualStart').click();
  for (let i = 1; i <= 8; i++) {
    await expect(confirmed.locator('#ritualQuestao')).toHaveText('Questão ' + i + ' de 8');
    await confirmed.locator('#ritualOpts button').first().click();
    await confirmed.locator('#ritualNext').click();
  }
  await expect(confirmed.locator('#ritualTitulo')).toHaveText('Ritual concluído');
  await expect(confirmed.locator('.nq-ritual-recomendacao')).toHaveText(/^(Fácil|Médio|Difícil|Hardcore)$/);
  await confirmed.locator('#ritualSair').click();
  await confirmed.reload();
  await expect(confirmed.locator('#welcomeRitualBtn')).toBeVisible();
  await expect(invite).toHaveCount(0);
  expect(await confirmed.evaluate(() => {
    const progress = (window as any).nqProgressStorage?.() || localStorage;
    return !!progress.getItem('nefroquest-ritual-done') && !!progress.getItem('nefroquest-recommended-difficulty');
  })).toBe(true);
  await confirmed.close();
});
