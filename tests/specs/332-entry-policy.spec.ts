import { chooseInitialMode } from '../helpers/select-mode';
import { test, expect } from '@playwright/test';
import { routeTechnicalQuestionBank } from '../helpers/technical-question-bank';
import { characterIntro, desktopCinemaEligible } from '../helpers/cinema';
const { entryPolicy } = require('../helpers/entry-policy.cjs');

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

// The preview origin and all third parties are fulfilled in-process. No accounts,
// analytics events or crash reports leave the test. CSP is enforced, not bypassed.
for (const path of ['/', '/jogar/']) {
  test('política candidata e telemetria isolada em ' + path, async ({ page, context, baseURL, request }) => {
    const game = path === '/jogar/';
    const preview = 'https://nq-preview.invalid';
    const local = new URL(baseURL!);
    expect(['127.0.0.1', 'localhost']).toContain(local.hostname);
    const version = (await (await request.get(new URL('/version.json', local).href)).json()).version;
    const errors: string[] = [];
    const tagRequests: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.route('**/*', async route => {
      const req = route.request(), url = new URL(req.url());
      if (req.method() !== 'GET') return route.abort();
      const script = (body: string) => route.fulfill({ body, contentType: 'application/javascript',
        headers: { 'access-control-allow-origin': '*' } });
      if (url.hostname === 'js-de.sentry-cdn.com') return script(`
        window.Sentry = { onLoad: cb => cb(), init: config => window.__monitor = config,
          captureException: (error, extra) => window.__captured = [error.message, extra] };`);
      if (url.hostname === 'www.googletagmanager.com') {
        tagRequests.push(url.pathname);
        return script('window.__gaLoaded = true;');
      }
      if (url.hostname === 'challenges.cloudflare.com') return script('window.nqTurnstileReady();');
      if (url.hostname === 'fonts.googleapis.com') return route.fulfill({ contentType: 'text/css', body: '/* mock */' });
      if (url.origin !== preview || ['image','media','font'].includes(req.resourceType())) return route.abort();
      const target = new URL(local);
      target.pathname = url.pathname;
      target.search = url.search;
      const response = await route.fetch({ url: target.href, maxRedirects: 0 });
      if (req.resourceType() !== 'document') return route.fulfill({ response });
      const html = await response.text();
      expect(html).not.toMatch(/<[^>]+\son(?:load|error|click)\s*=/i);
      return route.fulfill({ response, headers: { ...response.headers(),
        'content-security-policy': entryPolicy(html, game) } });
    });
    await page.addInitScript(() => {
      const w = window as any;
      w.__violations = [];
      document.addEventListener('securitypolicyviolation', e => w.__violations.push([e.effectiveDirective, e.blockedURI]));
      localStorage.setItem('pwa-dismissed', '1');
    });
    if (game) await routeTechnicalQuestionBank(page, Array.from({length: 10}, (_,i) => ({
      qid: 'policy-' + i, cat: 'geral', q: 'Marcador técnico ' + i, opts: ['A', 'B', 'C', 'D'],
      ans: 0, exp: 'Teste técnico.', diff: 'easy', refs: [],
    })));
    const response = await page.goto(preview + path, { waitUntil: 'load' });
    expect(response!.headers()['content-security-policy']).toContain("script-src-attr 'none'");
    expect(await page.evaluate(() => {
      const w = window as any;
      return [w.__monitor?.release, w.__monitor?.environment, w.__gaLoaded,
        w.dataLayer?.filter((e:any) => e[0] === 'config').length];
    })).toEqual(['nefroquest@' + version, 'development', undefined, 1]);
    const config = await page.evaluate(() => (window as any).dataLayer.find((e:any) => e[0] === 'config')[2]);
    expect(config.app_version).toBe(version);
    expect(config.page_location).toBe(preview + path);
    if (game) {
      await expect(page.locator('#nqDeferredFonts')).toHaveAttribute('media','all');
      await page.locator('[data-portal-route="guest"]').click();
      await chooseInitialMode(page, 'journey');
      await page.locator('#welcomeScreen [data-action="startNewFromWelcome"]').click();
      await page.locator('#diffSelectorOverlay .difficulty-card[data-diff-key="easy"]').click();
      await page.locator('#diffConfirmBtn').click();
      await page.locator('#charSelectModal [data-action="selectCharacter"][data-arg="nephros"]').click();
      await (await characterIntro(page)).start.click();
      if (await desktopCinemaEligible(page)) {
        await expect(page.locator('#nqEntryCinema[open]')).toBeVisible();
        await page.keyboard.press('Escape');
      }
      await page.locator('#options .option').first().click();
      await expect.poll(() => page.evaluate(() => (window as any).dataLayer
        .filter((e:any) => e[0] === 'event' && ['game_started', 'question_answered'].includes(e[1]))
        .map((e:any) => e[1]))).toEqual(['game_started','question_answered']);
      expect(await page.evaluate(() => {
        const w = window as any;
        const marker = 'exemplo@invalid.test';
        const sample = w.__monitor.beforeSend({user:{ip_address:'192.0.2.1',email:marker},
          breadcrumbs:[{message:marker}],request:{url:location.href+'?code='+marker}});
        w._reportError(new Error(marker), {action:'adminAddWhitelist',email:marker});
        w._track('error_cloud_load', {msg:marker,src:marker,status:503});
        w._track('error_reflection', {reason:'confusion'});
        for (let i = 0; i < 2; i++) {
          const node = document.createElement('script');
          node.type = 'application/json';
          node.src = '/arquivo.js?code=' + marker;
          document.head.appendChild(node);
          node.dispatchEvent(new Event('error'));
          node.remove();
        }
        const find = (name:string) => w.dataLayer.filter((e:any) => e[1] === name).map((e:any) => e[2]);
        return [w.__captured[0], Object.keys(sample.user),
          JSON.stringify([sample, w.__captured, w.dataLayer]).includes(marker),
          find('error_cloud_load'), find('error_reflection'), find('asset_load_failed'),
          performance.getEntriesByName('nq:first-options').length];
      })).toEqual(['NQ: adminAddWhitelist', [], false, [{status:503}], [{reason:'confusion'}], [{kind:'script'}], 1]);
    } else {
      await expect(page.locator('h1').first()).toBeVisible();
    }
    expect(tagRequests).toEqual([]);
    expect(errors).toEqual([]);
    expect(await page.evaluate(() => (window as any).__violations)).toEqual([]);
  });
}

// Use a fresh browser context. Fulfill the document from disk and deny all
// third parties, including the actual Google tag and Analytics endpoints.
for (const path of ['/', '/jogar/']) {
  test('a tag de produção só é pedida nas origens oficiais em ' + path, async ({ page, context }) => {
    const { readFileSync } = require('node:fs');
    const { resolve } = require('node:path');
    const html = readFileSync(resolve(__dirname, '../..' + path + 'index.html'), 'utf8');
    const requests: string[] = [];
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.route('**/*', route => {
      const req = route.request(), url = new URL(req.url());
      if (req.isNavigationRequest() && req.resourceType() === 'document' && req.frame() === page.mainFrame())
        return route.fulfill({ body: html, contentType: 'text/html',
          headers: { 'content-security-policy': entryPolicy(html, path === '/jogar/') } });
      if (url.hostname === 'www.googletagmanager.com') {
        requests.push(url.pathname + url.search);
        return route.fulfill({ body: 'window.__gaLoaded = true;', contentType: 'application/javascript' });
      }
      return route.abort();
    });
    for (const origin of ['https://nefroquest.com', 'https://www.nefroquest.com',
      'https://nefroquest.com.invalid', 'https://nefroquest.com:9000', 'http://localhost:3000']) {
      requests.length = 0;
      await page.goto(origin + path + '?campanha=sentinela#teste', { waitUntil: 'load' });
      const official = ['https://nefroquest.com', 'https://www.nefroquest.com'].includes(origin);
      expect(requests, origin).toEqual(official ? ['/gtag/js?id=G-0TS171XV3K'] : []);
      expect(await page.evaluate(() => {
        const w = window as any;
        return [!!w.__gaLoaded, w.dataLayer.filter((e:any) => e[0] === 'config')
          .map((e:any) => [e[1], e[2].page_location])];
      })).toEqual([official, [['G-0TS171XV3K', origin + path]]]);
    }
  });
}
