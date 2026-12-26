import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';

const root = path.resolve(__dirname, '../..');
const read = (file: string) => readFileSync(path.join(root, file));
const digest = (body: Buffer) => createHash('sha256').update(body).digest('hex');
const worker = read('sw.js').toString();
const bundlePrefix = '/__nq_offline_bundle__/';
const stagePrefix = 'nefroquest-offline-bundle-';
const pathOf = (url: string) => url.split('?')[0];
type Bundle = { files: Map<string, Buffer>, sw: string, id: string };
const baseFiles = ['/offline.html', ...Array.from(read('offline.html').toString().matchAll(/<script\b[^>]*src="([^"]+)"/g), m => m[1])];

function bundle(change?: 'bank' | 'history' | 'manifest' | 'quota'): Bundle {
  const originals = new Map(baseFiles.map(url => [url, read(pathOf(url))]));
  const pin = change === 'bank' ? '/data/topics.js'
    : change === 'history' ? '/data/question-revision-history.js'
    : '/data/question-revision-manifest.js';
  const files = new Map(originals);
  if (change) {
    const from = baseFiles.find(url => pathOf(url) === pin)!;
    const to = pin + '?release=98.93';
    const html = Buffer.from(originals.get('/offline.html')!.toString().replace(from, to));
    const altered = Buffer.concat([originals.get(from)!, Buffer.from('\n;window.__nqFixtureChanged = true;\n')]);
    files.clear();
    originals.forEach((bytes, url) => files.set(url === from ? to : url,
      url === from ? altered : url === '/offline.html' ? html : bytes));
  }
  const rows = Array.from(files, ([url, bytes]) => [url, digest(bytes)]);
  let sw = worker.replace(/const OFFLINE_FILES = \[[\s\S]*?\n\];/, 'const OFFLINE_FILES = ' + JSON.stringify(rows) + ';')
    .replace(/const STATIC_ASSETS = \[[\s\S]*?\n\];/, 'const STATIC_ASSETS = [];');
  if (change) sw = sw.replace(/const CACHE = 'nefroquest-v[\d.]+';/, "const CACHE = 'nefroquest-v98.93';");
  if (change === 'quota') sw = sw.replace("await cache.put(offlineKey(id, 'ready'),", `
    if (id === currentOfflineId && (await fetch('/fixture-quota', { cache: 'no-store' })).status === 503)
      throw new DOMException('Test quota', 'QuotaExceededError');
    await cache.put(offlineKey(id, 'ready'),`);
  return { files, sw, id: rows[0][1] };
}

function migrationFromPublicWorker(): Bundle & { cacheName: string } {
  const revisions = {
    '17.39': '7f3034155205ee2eaf03c0e1f1d68418c3185472',
    '17.34': 'e786d185e7296a101f08599092548a65251fbd66',
    '17.37': 'b55e0e8eb2dcc89474172254e8fea6152b041f24',
  } as const;
  const requested = process.env.NQ_EXACT_LEGACY;
  const release = requested === '1' ? '17.37' : requested;
  if (!release || !Object.hasOwn(revisions, release)) throw new Error('Versão antiga sem fixture: ' + release);
  const ref = revisions[release as keyof typeof revisions];
  const fromGit = (file: string) => execFileSync('git', ['show', ref + ':' + file.replace(/^\//, '')], { cwd: root, maxBuffer: 12 * 1024 * 1024 });
  const html = fromGit('/offline.html');
  const urls = ['/offline.html', ...Array.from(html.toString().matchAll(/<script\b[^>]*src="([^"]+)"/g), m => m[1])];
  const files = new Map(urls.map(url => [url, fromGit(pathOf(url))]));
  const sw = fromGit('/sw.js').toString().replace(/const STATIC_ASSETS = \[[\s\S]*?\n\];/, 'const STATIC_ASSETS = ' + JSON.stringify(urls.map(pathOf)) + ';');
  return { files, sw, id: digest(html), cacheName: 'nefroquest-v' + release };
}

async function withSite(initial: Bundle, run: (site: {
  url: string,
  requests: string[],
  publish: (next: Bundle, fail: string, stale?: Buffer) => void,
  fix: () => void,
}) => Promise<void>, cleanUrls = false, cacheScripts: boolean | 'history-miss' = false) {
  let current = initial;
  let fault = '';
  let staleBytes: Buffer | undefined;
  const requests: string[] = [];
  const server = createServer((request, response) => {
    const url = request.url!;
    requests.push(url);
    if (url === '/version.json') return response.writeHead(200, { 'Content-Type': 'application/json' }).end(read('version.json'));
    if (url === '/sw.js') return response.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' }).end(current.sw);
    if (url === fault && !staleBytes) return response.writeHead(503, { 'Cache-Control': 'no-store' }).end();
    if (url === '/fixture-quota') return response.writeHead(200).end();
    if (cleanUrls && url === '/offline.html') return response.writeHead(301, { Location: '/offline', 'Cache-Control': 'no-store' }).end();
    if (cacheScripts && url === '/start') {
      const scripts = [...initial.files.keys()].slice(1).map(src => '<script defer src="' + src + '"></script>');
      return response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(scripts.join(''));
    }
    if (cacheScripts && url !== '/offline.html' && current.files.has(url)) {
      // As on the public host, compress before the browser decides whether to cache a script.
      // The integrity check is still calculated over the complete, decoded file.
      const body = current.files.get(url)!;
      const miss = cacheScripts === 'history-miss' && pathOf(url) === '/data/question-revision-history.js';
      const gzip = !miss && /\bgzip\b/.test(request.headers['accept-encoding'] || '');
      return response.writeHead(200, {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Cache-Control': miss ? 'no-store' : 'max-age=600',
        'Vary': 'Accept-Encoding',
        ...(gzip ? { 'Content-Encoding': 'gzip' } : {}),
      }).end(gzip ? gzipSync(body) : body);
    }
    const file = cleanUrls && url === '/offline' ? '/offline.html' : url;
    const bytes = url === fault ? staleBytes : current.files.get(file);
    if (bytes) return response.writeHead(200, { 'Content-Type': file === '/offline.html' ? 'text/html; charset=utf-8' : 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' }).end(bytes);
    return response.writeHead(404).end();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const { port } = server.address() as { port: number };
    await run({ url: `http://127.0.0.1:${port}/offline.html`, requests,
      publish(next, fail, stale) { current = next; fault = fail; staleBytes = stale; },
      fix() { fault = ''; staleBytes = undefined; } });
  } finally {
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
  }
}

const controller = (page: Page) => page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
const choices = (page: Page) => page.locator('.nq-off-btn');
const save = (page: Page) => page.evaluate(() => localStorage.getItem('nefroquest-offline-study-state'));
const stats = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('nefroquest-detailed-stats') || '{}'));
const ready = (page: Page, id: string) => page.evaluate(async ({ name, key }) => Boolean(await caches.match(key, { cacheName: name })),
  { name: stagePrefix + id, key: bundlePrefix + id + '/ready' });

test.use({ launchOptions: {
  executablePath: process.env.NQ_CHROMIUM_PATH || undefined,
  args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
} });
test.describe.configure({ timeout: 45_000 });

test('the first offline install does not transfer the same verified scripts twice', async ({ page, context }) => {
  const initial = bundle();
  await withSite(initial, async site => {
    await page.goto(new URL('/start', site.url).href);
    const scripts = [...initial.files.keys()].slice(1);
    const counts = () => scripts.map(src => site.requests.filter(url => url === src).length);
    expect(counts()).toEqual(scripts.map(() => 1));
    await page.evaluate(async () => { await navigator.serviceWorker.register('/sw.js'); });
    await controller(page);
    expect(await ready(page, initial.id)).toBe(true);
    expect(counts()).toEqual(scripts.map(() => 1));
    await context.setOffline(true);
    await page.goto(site.url);
    await expect(choices(page)).toHaveCount(4);
  }, false, true);
});

test('a missing history cache entry refetches only the history before going offline', async ({ page, context }) => {
  const initial = bundle();
  await withSite(initial, async site => {
    const scripts = [...initial.files.keys()].slice(1);
    const history = scripts.find(url => pathOf(url) === '/data/question-revision-history.js');
    expect(history).toBeDefined();
    const counts = () => scripts.map(src => site.requests.filter(url => url === src).length);
    await page.goto(new URL('/start', site.url).href);
    expect(counts()).toEqual(scripts.map(() => 1));
    await page.evaluate(async () => { await navigator.serviceWorker.register('/sw.js'); });
    await controller(page);
    expect(await ready(page, initial.id)).toBe(true);
    expect(counts()).toEqual(scripts.map(src => src === history ? 2 : 1));
    await context.setOffline(true);
    await page.goto(site.url);
    await expect(choices(page)).toHaveCount(4);
  }, false, 'history-miss');
});

test('a direct visitor can answer offline and reconnect without duplicating credit', async ({ page, context }) => {
  const initial = bundle();
  await withSite(initial, async site => {
    await page.goto(site.url);
    await expect(choices(page)).toHaveCount(4);
    await controller(page);
    expect(await ready(page, initial.id)).toBe(true);
    await context.setOffline(true);
    const response = await page.reload();
    expect(response?.fromServiceWorker()).toBe(true);
    await expect(choices(page)).toHaveCount(4);
    expect(await page.locator(`script[src^="${bundlePrefix}${initial.id}/"]`).count()).toBe(5);
    const correct = await page.evaluate(() => (window as any).eval('currentPresentation.a'));
    await choices(page).nth(correct).click();
    await expect(page.getByText('✅ Resposta Correta!')).toBeVisible();
    const answer = await save(page);
    const credit = await stats(page);
    expect(JSON.parse(answer!)).toMatchObject({ index: 0, correctCount: 1, answer: { correct: true } });
    expect(credit).toMatchObject({ totalQuestions: 1, totalCorrect: 1, totalWrong: 0 });
    expect(credit.questionHistory).toHaveLength(1);
    for (const offline of [true, false]) {
      await context.setOffline(offline);
      await page.reload();
      await expect(page.getByText('✅ Resposta Correta!')).toBeVisible();
      expect(await save(page)).toBe(answer);
      expect(await stats(page)).toEqual(credit);
    }
    await page.getByRole('button', { name: 'Próxima Questão' }).click();
    await expect(page.getByRole('heading', { name: 'Questão 2' })).toBeVisible();
    expect(await stats(page)).toEqual(credit);
  });
});

test('clean URL serves the sealed session rather than stale HTML in the generic cache', async ({ page, context }) => {
  const initial = bundle();
  await withSite(initial, async site => {
    await page.goto(site.url);
    await expect(page).toHaveURL(/\/offline$/);
    await controller(page);
    expect(await ready(page, initial.id)).toBe(true);
    expect(site.requests).toContain('/offline.html');
    expect(site.requests.filter(url => url === '/offline').length).toBeGreaterThanOrEqual(2);

    // Cache legado válido como HTTP, mas fora do conjunto verificado.
    await page.evaluate(async () => {
      const version = await (await fetch('/version.json')).json();
      const cache = await caches.open('nefroquest-v' + version.version);
      await cache.put('/offline', new Response('<h1>HTML antigo</h1>', {
        headers: { 'Content-Type': 'text/html' },
      }));
    });
    await page.reload();
    await expect(choices(page)).toHaveCount(4);
    const correct = await page.evaluate(() => (window as any).eval('currentPresentation.a'));
    await choices(page).nth(correct).click();
    await expect(page.getByText('✅ Resposta Correta!')).toBeVisible();
    const answer = await save(page);
    await context.setOffline(true);
    for (const url of ['/offline', '/offline.html']) {
      const res = await page.goto(new URL(url, site.url).href);
      expect(res?.fromServiceWorker()).toBe(true);
      expect(await page.locator(`script[src^="${bundlePrefix}${initial.id}/"]`).count()).toBe(5);
      await expect(page.getByText('✅ Resposta Correta!')).toBeVisible();
      expect(await save(page)).toBe(answer);
      expect((await stats(page)).totalQuestions).toBe(1);
    }
  }, true);
});

for (const scenario of ['bank', 'history', 'quota', 'manifest'] as const) {
  test(`an interrupted ${scenario} update preserves and resumes offline study`, async ({ page, context }) => {
    const legacy = Boolean(process.env.NQ_EXACT_LEGACY);
    const initial = legacy ? migrationFromPublicWorker() : bundle();
    const exactCandidate = legacy && scenario === 'manifest';
    const next = exactCandidate ? bundle() : bundle(scenario);
    const failedPath = scenario === 'bank' ? '/data/topics.js?release=98.93'
      : scenario === 'history' ? '/data/question-revision-history.js?release=98.93'
      : scenario === 'quota' ? '/fixture-quota'
      : [...next.files.keys()].find(url => url.startsWith('/data/question-revision-manifest.js?'))!;
    await withSite(initial, async site => {
      await page.goto(site.url);
      if (legacy) await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
      await controller(page);
      await expect(choices(page)).toHaveCount(4);
      const arbitraryOtherCache = 'another-app-test-cache';
      await page.evaluate(name => caches.open(name), arbitraryOtherCache);
      const correct = await page.evaluate(() => (window as any).eval('currentPresentation.a'));
      await choices(page).nth(correct).click();
      await expect(page.getByText('✅ Resposta Correta!')).toBeVisible();
      const answered = await save(page);
      expect((await stats(page)).totalQuestions).toBe(1);
      const order = await choices(page).allTextContents();

      await page.evaluate(() => navigator.serviceWorker.addEventListener('controllerchange', () => {
        (window as any).__nqReplacedWorker = true;
      }, { once: true }));
      site.publish(next, failedPath, scenario === 'history'
        ? initial.files.get([...initial.files.keys()].find(url => url.startsWith('/data/question-revision-history.js'))!) : undefined);
      await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())?.update(); });
      await page.waitForFunction(() => (window as any).__nqReplacedWorker === true);
      expect(site.requests).toContain(failedPath);
      expect(await ready(page, initial.id)).toBe(true);
      expect(await ready(page, next.id)).toBe(false);
      expect(await page.evaluate(name => caches.has(name), arbitraryOtherCache)).toBe(true);

      await context.setOffline(true);
      const offline = await page.reload();
      expect(offline?.fromServiceWorker()).toBe(true);
      await expect(page.getByText('✅ Resposta Correta!')).toBeVisible();
      expect(await choices(page).allTextContents()).toEqual(order);
      expect(await save(page)).toBe(answered);
      expect((await stats(page)).totalQuestions).toBe(1);
      expect(await page.locator(`script[src^="${bundlePrefix}${initial.id}/"]`).count()).toBe(5);
      expect(await page.evaluate(() => (window as any).__nqFixtureChanged)).toBeUndefined();

      site.fix();
      await context.setOffline(false);
      await expect.poll(async () => {
        await page.reload();
        return ready(page, next.id);
      }, { timeout: 15_000, intervals: [250, 750, 1000] }).toBe(true);
      await context.setOffline(true);
      await page.reload();
      await expect(page.getByText('✅ Resposta Correta!')).toBeVisible();
      expect(await choices(page).allTextContents()).toEqual(order);
      expect(await save(page)).toBe(answered);
      expect(await page.locator(`script[src^="${bundlePrefix}${next.id}/"]`).count()).toBe(5);
      expect(await page.evaluate(() => (window as any).__nqFixtureChanged)).toBe(exactCandidate ? undefined : true);
      await page.getByRole('button', { name: 'Próxima Questão' }).click();
      await expect(page.getByRole('heading', { name: 'Questão 2' })).toBeVisible();
      expect(JSON.parse((await save(page))!).index).toBe(1);
      expect((await stats(page)).totalQuestions).toBe(1);
    });
  });
}

test('a cold browser can answer online despite a rejected readiness write, then prepare on reload', async ({ page, context }) => {
  const initial = bundle('quota');
  await withSite(initial, async site => {
    site.publish(initial, '/fixture-quota');
    await page.goto(site.url);
    await expect(choices(page)).toHaveCount(4);
    await expect.poll(() => site.requests.includes('/fixture-quota')).toBe(true);
    const correct = await page.evaluate(() => (window as any).eval('currentPresentation.a'));
    await choices(page).nth(correct).click();
    await expect(page.getByText('✅ Resposta Correta!')).toBeVisible();
    expect(await ready(page, initial.id)).toBe(false);
    expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull();
    const answered = await save(page);

    site.fix();
    await expect.poll(async () => {
      await page.reload();
      return ready(page, initial.id);
    }, { timeout: 15_000, intervals: [200, 500] }).toBe(true);
    await controller(page);
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByText('✅ Resposta Correta!')).toBeVisible();
    expect(await save(page)).toBe(answered);
    expect((await stats(page)).totalQuestions).toBe(1);
  });
});

test('an old sparse cache does not certify or activate a partial replacement', async ({ page }) => {
  const legacyBundle = process.env.NQ_EXACT_LEGACY ? migrationFromPublicWorker() : null;
  const initial = legacyBundle ?? bundle();
  const next = bundle('bank');
  await withSite(initial, async site => {
    await page.goto(site.url);
    if (legacyBundle) await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
    await controller(page);
    await expect(choices(page)).toHaveCount(4);
    const originalWorker = await page.evaluateHandle(() => navigator.serviceWorker.controller);
    await page.evaluate(async ({ id, legacyCache, prefix, stage }) => {
      const cache = await caches.open(legacyCache ?? stage + id);
      await cache.delete(legacyCache ? '/data/topics.js' : prefix + id + '/5');
    }, { id: initial.id, legacyCache: legacyBundle?.cacheName, prefix: bundlePrefix, stage: stagePrefix });
    const originalSave = await save(page);
    const failed = '/data/topics.js?release=98.93';
    site.publish(next, failed);
    const status = await page.evaluate(async () => {
      const reg = (await navigator.serviceWorker.getRegistration())!;
      const outcome = new Promise(resolve => reg.addEventListener('updatefound', () => {
        const installing = reg.installing!;
        installing.postMessage({ type: 'SKIP_WAITING' });
        installing.addEventListener('statechange', () => {
          if (['redundant', 'activated'].includes(installing.state)) resolve(installing.state);
        });
      }, { once: true }));
      await reg.update();
      return outcome;
    });
    expect(status).toBe('redundant');
    expect(await page.evaluate(worker => navigator.serviceWorker.controller === worker, originalWorker)).toBe(true);
    expect(site.requests).toContain(failed);
    expect(await ready(page, next.id)).toBe(false);
    expect(await save(page)).toBe(originalSave);

    site.fix();
    await page.evaluate(() => navigator.serviceWorker.addEventListener('controllerchange', () => {
      (window as any).__nqReplacedWorker = true;
    }, { once: true }));
    await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())?.update(); });
    await page.waitForFunction(() => (window as any).__nqReplacedWorker === true);
    await page.reload();
    await expect(choices(page)).toHaveCount(4);
    expect(await ready(page, next.id)).toBe(true);
    expect(await save(page)).toBe(originalSave);
  });
});
