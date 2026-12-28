import { test, expect } from '@playwright/test';
import { chooseInitialMode } from '../helpers/select-mode';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve } from 'node:path';

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' }, storageState: { cookies: [], origins: [] } });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (location.pathname === '/jogar/') {
      localStorage.setItem('nefroquest-music', 'off');
      localStorage.setItem('nefroquest-sound', 'off');
    }
  });
});

const supabase = 'https://wviutasgroltjuyxpevc.supabase.co';
const token = 'ab'.repeat(28);
const user = {
  id: '00000000-0000-4000-8000-000000000333', email: 'link@example.invalid',
  aud: 'authenticated', user_metadata: { nickname: 'Teste' }, app_metadata: {},
};

for (const { template, action, type, expired } of [
  { template: 'confirmation', action: 'cadastro', type: 'signup', expired: false },
  { template: 'reset', action: 'senha', type: 'recovery', expired: false },
  { template: 'confirmation', action: 'cadastro', type: 'signup', expired: true },
  { template: 'reset', action: 'senha', type: 'recovery', expired: true },
]) {
  test('link de ' + action + (expired ? ' expirado volta ao Portal' : ' só é consumido após confirmação'), async ({ page, context, baseURL, browserName }) => {
    const { origin, hostname } = new URL(baseURL!);
    test.skip(!['localhost', '127.0.0.1'].includes(hostname), 'O retorno precisa ser local.');
    const html = readFileSync(resolve(__dirname, '../../email-template-' + template + '.html'), 'utf8');
    const href = html.match(/href="([^"]*\{\{\s*\.TokenHash\s*\}\}[^"]*)"/)?.[1];
    expect(href).toBe('https://nefroquest.com/confirmar/#' + action + '={{ .TokenHash }}');
    const link = new URL(href!.replace('{{ .TokenHash }}', token));

    // Reproduz o retorno de /verify para a raiz local. O SDK do Portal é o real.
    const fragment = expired
      ? 'error=access_denied&error_code=otp_expired&error_description=expired'
      : 'access_token=local-test&refresh_token=local-refresh&expires_in=3600&token_type=bearer&type=' + type;
    // WebKit não permite um 302 sintético em route.fulfill. O servidor de
    // loopback devolve o redirecionamento HTTP real com o fragmento de teste.
    let redirected = 0;
    let localVerify = '';
    if (browserName === 'webkit') {
      const server = createServer((req, res) => {
        if (req.method !== 'GET' || req.url !== '/verify') return res.writeHead(404).end();
        redirected++;
        res.writeHead(302, { location: origin + '/#' + fragment, 'cache-control': 'no-store' }).end();
      });
      await new Promise<void>((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', resolve);
      });
      // Em WebKit o contexto pode encerrar junto com o worker. Não segure
      // a saída do processo caso o evento da página deixe de ser entregue.
      server.unref();
      const close = () => {
        if (!server.listening) return;
        server.close();
        server.closeAllConnections();
      };
      page.once('close', close);
      context.once('close', close);
      const address = server.address();
      if (!address || typeof address === 'string') throw new Error('Servidor de teste indisponível');
      localVerify = 'http://127.0.0.1:' + address.port + '/verify';
    }
    const verifications: URL[] = [];
    let reads = 0;
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.route('**/*', route => {
      const req = route.request(), url = new URL(req.url());
      if (req.method() !== 'GET') return route.abort();
      if (url.origin === origin || url.href === localVerify) return route.continue();
      if (url.origin !== supabase) return route.abort();
      if (url.pathname === '/auth/v1/verify' && req.isNavigationRequest()) {
        verifications.push(url);
        const destination = origin + '/#' + fragment;
        if (localVerify) {
          return route.fulfill({ contentType: 'text/html',
            body: '<meta name="referrer" content="no-referrer"><meta http-equiv="refresh" content="0;url=' + localVerify + '">' });
        }
        return route.fulfill({ status: 302, headers: { location: destination } });
      }
      const headers = { 'access-control-allow-origin': origin };
      if (url.pathname === '/auth/v1/user') {
        reads++;
        return route.fulfill({ json: user, headers });
      }
      if (url.pathname.startsWith('/rest/v1/')) return route.fulfill({ json: [], headers });
      return route.abort();
    });

    await page.goto(link.pathname + link.hash);
    const button = page.locator('#continue');
    await expect(button).toBeVisible();
    await expect(page).toHaveURL(origin + '/confirmar/');
    expect(verifications).toHaveLength(0);
    expect(reads).toBe(0);
    expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
    await context.setOffline(true);
    await button.click();
    await expect(page.getByRole('status')).toContainText('sem conexão');
    expect(verifications).toHaveLength(0);
    await context.setOffline(false);
    await page.waitForFunction(() => navigator.onLine);

    await button.click();
    // Alguns navegadores mantêm o delimitador "#" vazio ao limpar o fragmento.
    await expect(page).toHaveURL(url => url.origin === origin && url.pathname === '/jogar/'
      && !url.search && !url.hash, { timeout: 12_000 });
    expect(verifications).toHaveLength(1);
    if (localVerify) expect(redirected).toBe(1);
    expect([...verifications[0].searchParams.entries()].sort()).toEqual([
      ['redirect_to', 'https://nefroquest.com'], ['token', token], ['type', type],
    ]);
    if (expired) {
      await expect(page.locator('#authMsg')).toContainText('expirou');
      await expect(page.locator('#welcomeScreen')).toBeHidden();
      await expect(page.locator('#nqModePicker')).toBeHidden();
      expect(reads).toBe(0);
    } else {
      await expect(page.locator(type === 'recovery' ? '#updatePasswordModal' : '#welcomeScreen')).toBeVisible();
      if (type === 'signup') await chooseInitialMode(page, 'journey');
      else await expect(page.locator('#nqModePicker')).toBeHidden();
      expect(reads).toBeGreaterThan(0);
    }
  });
}

test('a confirmação exibe o ícone sem buscar imagens na rede', async ({ page, context, baseURL }) => {
  const { origin, hostname } = new URL(baseURL!);
  test.skip(!['localhost', '127.0.0.1'].includes(hostname), 'A simulação usa apenas o servidor local.');
  const resources: string[] = [];
  await context.route('**/*', route => {
    const req = route.request();
    if (req.isNavigationRequest() && req.url() === origin + '/confirmar/') return route.continue();
    resources.push(req.resourceType());
    return route.abort();
  });
  await page.addInitScript(() => {
    const violations: string[] = [];
    (window as any).__confirmationViolations = violations;
    document.addEventListener('securitypolicyviolation', event => violations.push(event.effectiveDirective));
  });
  await page.goto('/confirmar/');
  const violations = () => page.evaluate(() => (window as any).__confirmationViolations);
  expect(await violations()).toEqual([]);
  const icon = await page.evaluate(async () => {
    const link = document.querySelector<HTMLLinkElement>('link[rel~="icon"]');
    if (!link || new URL(link.href).protocol !== 'data:') return false;
    const image = new Image();
    image.src = link.href;
    await image.decode();
    return image.naturalWidth > 0 && image.naturalHeight > 0;
  });
  expect(icon).toBe(true);
  expect(await violations()).toEqual([]);
  // A política deve continuar bloqueando inclusive imagens do próprio site.
  await page.evaluate(() => { new Image().src = '/favicon.ico'; });
  await expect.poll(violations).toEqual(['img-src']);
  expect(resources).toEqual([]);
});

test('link incompleto ou ambíguo não inicia a verificação', async ({ page, context, baseURL }) => {
  const { origin, hostname } = new URL(baseURL!);
  test.skip(!['localhost', '127.0.0.1'].includes(hostname), 'A simulação usa apenas o servidor local.');
  const outbound: string[] = [];
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === origin) return route.continue();
    outbound.push(url.origin);
    return route.abort();
  });
  // Abrir outra mensagem na mesma aba pode mudar só o fragmento, sem recarregar o HTML.
  await page.goto('/confirmar/#cadastro=' + token);
  await expect(page.locator('#continue')).toHaveText('Confirmar cadastro');
  await page.goto('/confirmar/#senha=' + token);
  await expect(page.locator('#continue')).toHaveText('Escolher nova senha');
  for (const fragment of ['#cadastro=incompleto', '#outro=' + token, '#senha=' + token + '&cadastro=' + token, '']) {
    await page.goto('/confirmar/' + fragment);
    await expect(page).toHaveURL(origin + '/confirmar/');
    await expect(page.locator('#continue')).toBeHidden();
    await expect(page.getByRole('link', { name: 'Ir para o Portal' })).toHaveAttribute('href', '/jogar/?auth=login');
  }
  expect(outbound).toEqual([]);
});
