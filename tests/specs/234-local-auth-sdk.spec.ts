import { test, expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { routeTechnicalQuestionBank } from '../helpers/technical-question-bank';

const sdkPath = '/assets/vendor/supabase-js-2.106.2/supabase.js';
const sdkIntegrity = 'sha384-m/8UHFJHeU6nrCKP2hBnAseuvAKUmLF+8e5bWos5CJL023vuxX7kiVL5t8yjsJhV';

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

// Use the actual pinned SDK, including event order and the wire format. Only
// the network is simulated. Never forward a credential or send an email.
for (const immediate of [true, false]) {
  test('cadastro pelo SDK local ' + (immediate ? 'com entrada imediata' : 'com confirmação e reenvio'), async ({ page, context, baseURL }) => {
    const origin = new URL(baseURL!).origin;
    const user = {
      id: '00000000-0000-4000-8000-000000000234', email: 'teste@example.invalid',
      aud: 'authenticated', user_metadata: { nickname: 'Teste' }, app_metadata: {},
    };
    await page.addInitScript(() => {
      const w = window as any;
      w.turnstile = { getResponse: () => 'fixture', reset: () => w.nqTurnstileReady() };
    });
    const calls: string[] = [];
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.route('**/*', route => {
      const req = route.request(), url = new URL(req.url());
      if (url.origin === origin && req.method() === 'GET') return route.continue();
      if (req.method() !== 'POST' || !['/auth/v1/signup', '/auth/v1/resend'].includes(url.pathname)) return route.abort();
      const data = req.postDataJSON();
      expect(data.gotrue_meta_security.captcha_token).toBe('fixture');
      calls.push([url.pathname, url.searchParams.get('redirect_to'), data.email, data.type].join('|'));
      const result = url.pathname.endsWith('resend') ? {} : immediate
        ? { user, token_type: 'bearer', access_token: 'local-test', refresh_token: 'local-refresh', expires_in: 3600 }
        : user;
      return route.fulfill({ json: result, headers: { 'access-control-allow-origin': origin } });
    });
    await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
    await page.locator('[data-portal-route="email"]').click();
    await page.locator('#tabCadastrar').click();
    await page.locator('#authDisplayName').fill('Teste');
    await page.locator('#authEmailReg').fill(user.email);
    await page.locator('#authPasswordReg').fill('fixture-password');
    await page.locator('#authPasswordConfirm').fill('fixture-password');
    await page.locator('#authRegBtn').click();
    if (immediate) {
      await expect(page.locator('#welcomeScreen')).toBeVisible();
      await expect(page.locator('#authModal')).not.toHaveClass(/show/);
      await expect(page.locator('#authResendBtn')).toBeHidden();
    } else {
      await expect(page.locator('#authMsg')).toContainText('link de confirmação');
      await page.locator('#authResendBtn').click();
      await expect(page.locator('#authMsg')).toContainText('novo link');
      await expect(page.locator('#welcomeScreen')).toBeHidden();
    }
    expect(calls).toEqual([
      '/auth/v1/signup|' + origin + '|' + user.email + '|',
      ...(immediate ? [] : ['/auth/v1/resend|' + origin + '|' + user.email + '|signup']),
    ]);
    expect(errors).toEqual([]);
  });
}

test('o SDK oficial local inicializa e libera o visitante com o CDN externo bloqueado', async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const writes: string[] = [];
  const vendorRequests: string[] = [];
  const cdnSDKRequests: string[] = [];
  await context.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname === sdkPath) vendorRequests.push(url.pathname);
    if (url.hostname === 'cdn.jsdelivr.net' && url.pathname.includes('supabase')) cdnSDKRequests.push(url.href);
    if (!['GET', 'HEAD'].includes(request.method())) {
      writes.push(request.method() + ' ' + url.pathname);
      return route.abort();
    }
    if (['image', 'media', 'font'].includes(request.resourceType())) return route.abort();
    return url.origin === origin ? route.continue() : route.abort();
  });
  await context.routeWebSocket('**/*', socket => socket.close());
  await routeTechnicalQuestionBank(page, [{
    qid: 'local-sdk-technical', q: 'Marcador técnico de navegação',
    opts: ['Um', 'Dois', 'Três', 'Quatro'], ans: 0, exp: 'Fixture sem conteúdo clínico.',
  }]);
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('script[src*="assets/vendor/supabase-js-2.106.2/supabase.js"]')).toHaveCount(1);
  await expect(page.locator('script[src*="assets/vendor/supabase-js-2.106.2/supabase.js"]')).toHaveAttribute('integrity', sdkIntegrity);
  const bytes = readFileSync(resolve(__dirname, '../../assets/vendor/supabase-js-2.106.2/supabase.js'));
  expect('sha384-' + createHash('sha384').update(bytes).digest('base64')).toBe(sdkIntegrity);
  expect(await page.evaluate(async () => {
    const client = (0, eval)('_supaClient');
    const session = await client.auth.getSession();
    return { realSDKAvailable: typeof (window as any).supabase?.createClient === 'function',
      clientInitialized: !!client, session: session.data.session, error: session.error };
  })).toEqual({ realSDKAvailable: true, clientInitialized: true, session: null, error: null });
  await page.locator('[data-portal-route="guest"]').click();
  await expect(page.locator('#welcomeScreen')).toBeVisible();
  await expect(page.locator('#landingScreen')).toBeHidden();
  expect(vendorRequests).toEqual([sdkPath]);
  expect(cdnSDKRequests).toEqual([]);
  expect(writes).toEqual([]);
});
