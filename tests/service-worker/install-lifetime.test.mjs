import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import vm from 'node:vm';

const read = path => readFileSync(new URL('../../' + path.replace(/^\//, ''), import.meta.url));
const source = read('sw.js').toString();
const origin = 'https://nq.test';

function worker({ failure, waitForWrite, httpCache, badNetwork } = {}) {
  const handlers = new Map(), stores = new Map(), network = [];
  let skipped = 0;
  const key = request => new URL(typeof request === 'string' ? request : request.url, origin).pathname;
  const open = async cacheName => {
    if (!stores.has(cacheName)) stores.set(cacheName, new Map());
    const entries = stores.get(cacheName);
    return {
      match: async request => entries.get(key(request))?.clone(),
      put: async (request, response) => {
        const name = key(request);
        if (failure?.(cacheName, name)) throw new DOMException('Quota exceeded', 'QuotaExceededError');
        await waitForWrite?.(cacheName, name);
        entries.set(name, response.clone());
      },
      delete: async request => entries.delete(key(request)),
      keys: async () => [],
    };
  };
  const sandbox = {
    self: { addEventListener: (type, handler) => handlers.set(type, handler), skipWaiting() { skipped++; } },
    caches: { open, keys: async () => [...stores.keys()], has: async name => stores.has(name) },
    fetch: async (request, options) => {
      const path = key(request);
      if (options?.cache === 'only-if-cached') {
        return httpCache ? httpCache(request, options) : new Response('', {status: 504});
      }
      network.push(path);
      if (badNetwork === path) return new Response('wrong release');
      return new Response(path === '/offline.html' || /\/(?:answer-presentation|question-revisions|topics|question-revision-(?:manifest|history))\.js$/.test(path) ? read(path) : 'generic fixture');
    },
    console, URL, Request, Response, Headers, Uint8Array, AbortSignal, crypto: webcrypto, location: {origin},
  };
  vm.runInNewContext(source, sandbox, { filename: 'sw.js' });
  const lifecycle = (type, details) => {
    let completion;
    handlers.get(type)({ ...details, waitUntil: promise => { completion = promise; } });
    return completion;
  };
  return { stores, network, open, lifecycle, skipped: () => skipped, sandbox };
}

test('initial offline bundle reuses only verified versioned scripts, without requesting the HTML from HTTP cache', async () => {
  const probes = [];
  const w = worker({ httpCache(url, options) {
    probes.push([url, options.mode, options.redirect]);
    return new Response(read(url.split('?')[0]));
  }});
  await w.lifecycle('install');
  const scripts = source.split('const OFFLINE_FILES = [')[1].split('];')[0]
    .match(/\/[^"]+\.js\?[^"]+/g);
  assert.equal(scripts.length, 5);
  assert.deepEqual(probes, scripts.map(url => [url, 'same-origin', 'error']));
  for (const url of scripts) assert.ok(!w.network.includes(url.split('?')[0]), url);
  assert.ok(w.network.includes('/offline.html'));
  assert.ok(w.skipped() > 0);
});

test('missing, unsupported, partial, stale and redirected HTTP copies all fall back to fresh bytes', async () => {
  const paths = [];
  const w = worker({ httpCache(url) {
    const path = url.split('?')[0];
    paths.push(path);
    switch (paths.length) {
      case 1: throw new TypeError('unsupported');
      case 2: return new Response('', {status: 504});
      case 3: return new Response(read(path), {status: 206});
      case 4: return new Response('wrong release');
      default: return Object.defineProperty(new Response(read(path)), 'redirected', {value:true});
    }
  }});
  await w.lifecycle('install');
  assert.equal(paths.length, 5);
  for (const path of paths) assert.equal(w.network.filter(url => url === path).length, 1, path);
  assert.ok(w.skipped() > 0);
});

test('wrong bytes in both HTTP cache and network never activate the worker', async () => {
  const w = worker({ httpCache: () => new Response('wrong copy'), badNetwork: '/data/question-revision-history.js' });
  await assert.rejects(w.lifecycle('install'), /Nenhum pacote/);
  assert.equal(w.skipped(), 0);
  assert.ok(w.network.includes('/data/question-revision-history.js'));
});

test('install only reuses complete matching media from the previous application cache', async () => {
  const w = worker();
  const files = [...source.split('const STATIC_ASSETS = [')[1].split('];')[0]
    .matchAll(/'(\/assets\/[^']+\.(?:mp3|webp|png|jpg|woff2))'/g)].map(m => m[1]);
  assert.ok(files.length > 70);
  const previous = await w.open('nefroquest-v10.00');
  const other = await w.open('another-app');
  const [stale, truncated, foreign, missing, ...unchanged] = files;
  await previous.put(stale, new Response('old version'));
  await previous.put(truncated, new Response(read(truncated), {status:206}));
  await other.put(foreign, new Response(read(foreign)));
  for (const path of unchanged) await previous.put(path, new Response(read(path)));
  await w.lifecycle('install');
  const name = source.match(/const CACHE = '([^']+)'/)[1];
  const current = await w.open(name);
  for (const path of unchanged) {
    assert.ok(!w.network.includes(path), path);
    assert.ok(read(path).equals(Buffer.from(await (await current.match(path)).arrayBuffer())), path);
  }
  for (const path of [stale, truncated, foreign, missing]) assert.ok(w.network.includes(path), path);
  assert.ok(w.network.includes('/confirmar/'));
  assert.ok(await other.match(foreign));
});

test('install persists the complete package before honoring SKIP_WAITING; install awaits generic cache writes too', async () => {
  let unblockMarker;
  const markerGate = new Promise(resolve => { unblockMarker = resolve; });
  let unblockGeneric;
  const genericGate = new Promise(resolve => { unblockGeneric = resolve; });
  let markerStarted, genericStarted;
  const markerReached = new Promise(resolve => { markerStarted = resolve; });
  const genericReached = new Promise(resolve => { genericStarted = resolve; });
  const fixture = worker({ waitForWrite: (name, key) => {
    if (key.endsWith('/ready')) { markerStarted(); return markerGate; }
    if (/^nefroquest-v/.test(name)) { genericStarted(); return genericGate; }
  } });
  const install = fixture.lifecycle('install');
  await markerReached;
  const skip = fixture.lifecycle('message', { data: { type: 'SKIP_WAITING' } });
  let finished = false;
  install.then(() => { finished = true; });
  assert.equal(fixture.skipped(), 0);
  assert(fixture.network.includes('/data/topics.js'));
  for (const cache of fixture.stores.values()) for (const key of cache.keys())
    assert.match(key, /^\/__nq_offline_bundle__\//, 'old worker must not see staged bytes under canonical keys');
  unblockMarker();
  await genericReached;
  assert.equal(finished, false);
  unblockGeneric();
  await Promise.all([install, skip]);
  assert.equal(finished, true);
  assert(fixture.skipped() > 0);
});

for (const blocked of [/\/ready$/, /\/5$/]) {
  test('rejects incomplete initial install, even with SKIP_WAITING: ' + blocked, async () => {
    const fixture = worker({ failure: (name, key) => name.startsWith('nefroquest-offline-bundle-') && blocked.test(key) });
    const install = fixture.lifecycle('install');
    const skip = fixture.lifecycle('message', { data: { type: 'SKIP_WAITING' } });
    await assert.rejects(install, /Nenhum pacote/);
    await skip;
    assert.equal(fixture.skipped(), 0);
    assert.equal([...fixture.stores.values()].some(cache => [...cache.keys()].some(k => k.endsWith('/ready'))), false);
  });
}

test('a release change carries over only verified game HTML with the local scripts and styles present', async () => {
  const { sandbox } = worker();
  const paths = vm.runInNewContext('STATIC_ASSETS', sandbox);
  const url = origin + '/jogar/';
  const html = read('jogar/index.html').toString().replace(/\r\n/g, '\n');
  const page = (body = html, source = url, type = 'text/html') =>
    Object.defineProperty(new Response(body, { headers: { 'content-type': type } }), 'url', { value: source });

  async function swap(previous, fresh, missing, tab = '/offline.html') {
    sandbox.self.clients = {matchAll: async () => [{url: origin + tab}]};
    const requests = [], saved = [];
    sandbox.caches.keys = async () => ['nefroquest-v1.00'];
    sandbox.caches.open = async () => ({ match: async () => previous });
    sandbox.fetch = async (path, options) => {
      requests.push([path, options.credentials, options.redirect, options.referrerPolicy]);
      if (!fresh) throw new Error('offline');
      return fresh;
    };
    await sandbox.preserveGamePage({
      keys: async () => paths.filter(p => p !== missing).map(p => ({ url: origin + p })),
      put: async (path, res) => saved.push([path, res.url, await res.text() === html]),
    });
    return { requests, saved };
  }

  const saved = [['/jogar/', url, true]];
  const requests = [['/jogar/', 'omit', 'error', 'no-referrer']];
  assert.deepEqual(await swap(page()), { requests: [], saved });
  assert.deepEqual(await swap(page('old'), page()), { requests, saved });
  assert.deepEqual(await swap(page(html, url + '?id=example'), page()), { requests, saved });
  assert.deepEqual(await swap(page('old'), page('truncated')), { requests, saved: [] });
  assert.deepEqual(await swap(page('old'), page(html, url, 'text/plain')), { requests, saved: [] });
  assert.deepEqual(await swap(page('old')), { requests, saved: [] });
  assert.deepEqual(await swap(undefined, page()), { requests: [], saved: [] });
  const entry = '/jogar/?mode=study';
  assert.deepEqual(await swap(undefined, page(), null, entry), { requests, saved });
  assert.deepEqual(await swap(undefined, page('old'), null, entry), { requests, saved: [] });
  assert.deepEqual(await swap(undefined, page(), '/style.css', entry), { requests: [], saved: [] });
  for (const missing of ['/js/leaderboard.js', '/style.css']) {
    assert.ok(paths.includes(missing));
    assert.deepEqual(await swap(page(), page(), missing), { requests: [], saved: [] });
  }
});

test('a restarted waiting worker verifies the sealed bundle again before activation', async () => {
  const w = worker();
  await w.lifecycle('install');
  const count = w.skipped();
  const { self } = w.sandbox;
  const waiting = {state: 'installed'};
  self.serviceWorker = waiting;
  self.registration = {waiting};
  vm.runInNewContext('installOfflineReady = undefined', w.sandbox);
  const signal = () => w.lifecycle('message', {data: {type: 'SKIP_WAITING'}});
  await signal();
  assert.equal(w.skipped(), count + 1);
  self.registration.waiting = {state: 'installed'};
  await signal();
  self.registration.waiting = waiting;
  const store = [...w.stores.entries()].find(([k]) => k.startsWith('nefroquest-offline-bundle-'))[1];
  const entry = [...store.keys()].find(k => k.endsWith('/1'));
  assert.ok(entry);
  store.set(entry, new Response('incorrect content'));
  await signal();
  store.delete(entry);
  await signal();
  assert.equal(w.skipped(), count + 1);
});

test('first install stops waiting for optional media without losing verified files', async () => {
  const w = worker();
  const { sandbox } = w;
  const paths = Object.keys(vm.runInNewContext('MEDIA_SHA256', sandbox)).slice(0, 9);
  const current = await w.open(vm.runInNewContext('CACHE', sandbox));
  const controller = new AbortController();
  sandbox.AbortSignal = { timeout(ms) { assert.equal(ms, 12000); return controller.signal; } };
  const calls = [];
  const first = paths.at(-1);
  sandbox.fetch = async (path, {signal}) => {
    calls.push(signal);
    if (path === first) return new Response(read(path));
    return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
  };
  const copy = sandbox.precacheMedia(current, paths.slice(), undefined);
  await new Promise(resolve => setImmediate(resolve));
  const initial = calls.slice();
  controller.abort();
  await copy;
  assert.ok(initial.length >= 6 && initial.every(signal => signal === controller.signal));
  assert.equal(calls.length, initial.length);
  assert.ok(await current.match(first));
  for (const path of paths.slice(0, -1)) assert.equal(await current.match(path), undefined);
});

test('optional network media share an update deadline without discarding verified local copies', async () => {
  const w = worker();
  const { sandbox } = w;
  const paths = Object.keys(vm.runInNewContext('MEDIA_SHA256', sandbox)).slice(0, 8);
  const previous = await w.open('nefroquest-v10.00');
  const current = await w.open(vm.runInNewContext('CACHE', sandbox));
  await previous.put(paths[0], new Response(read(paths[0])));
  const controller = new AbortController();
  const calls = [];
  sandbox.AbortSignal = { timeout(ms) { assert.equal(ms, 12000); return controller.signal; } };
  sandbox.fetch = (path, {signal}) => {
    calls.push([path, signal]);
    return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
  };
  const copy = sandbox.precacheMedia(current, paths.slice(), previous);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls.length, 6);
  assert.ok(calls.every(([,signal]) => signal === controller.signal));
  controller.abort();
  await copy;
  assert.equal(calls.length, 6);
  assert.ok(await current.match(paths[0]), 'local copy after deadline');
  for (const path of paths.slice(1)) assert.equal(await current.match(path), undefined);
});

test('the game follows a pending install from another tab and avoids redundant requests', async () => {
  const html = read('jogar/index.html').toString();
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .find(([, s]) => s.includes("serviceWorker.register('/sw.js'"))[1];
  const window = new EventTarget(), document = new EventTarget(), reg = new EventTarget();
  const messages = [];
  let updates = 0, tick;
  reg.update = async () => { updates++; };
  const create = () => Object.assign(new EventTarget(), {
    state: 'installing', postMessage: ({type}) => messages.push(type)
  });
  reg.installing = create();
  vm.runInNewContext(script, {
    window, document, navigator: {serviceWorker: {register: async () => reg}},
    setInterval(callback) { tick = callback; return 1; },
  });
  window.dispatchEvent(new Event('load'));
  await new Promise(resolve => setImmediate(resolve));
  const installed = () => {
    reg.waiting = reg.installing;
    reg.installing = null;
    reg.waiting.state = 'installed';
    reg.waiting.dispatchEvent(new Event('statechange'));
  };
  tick();
  installed();
  document.visibilityState = 'visible';
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(updates, 0);
  assert.deepEqual(messages, ['SKIP_WAITING', 'SKIP_WAITING']);
  tick();
  assert.equal(updates, 1, 'keep polling for a replacement when waiting persists');
  reg.waiting = null;
  tick();
  assert.equal(updates, 2);
  reg.installing = create();
  reg.dispatchEvent(new Event('updatefound'));
  installed();
  assert.equal(messages.length, 3);
});

test('installation reuses only the exact, readable, versioned JS and CSS from a previous update', async () => {
  const {sandbox, stores, network, lifecycle} = worker();
  const previous = 'nefroquest-v1.00';
  stores.set(previous, new Map());
  const {version, current} = vm.runInNewContext('({version:ASSET_VERSIONS, current:CACHE})', sandbox);
  const js = '/js/atrium.js', css = '/styles/lumen/atrium.css';
  const body = path => read(path).toString().replace(/\r\n/g, '\n');
  function resource(path, options = {}) {
    const headers = {'Content-Type': options.type || (path === css ? 'text/css' : 'application/javascript; charset=utf-8')};
    const url = origin + path + '?v=' + version[path];
    return Object.defineProperties(new Response(options.content ?? body(path), {headers, status: options.status || 200}), {
      url: {value: options.url ?? url}, redirected: {value: !!options.redirected},
    });
  }
  const reject = new Map([
    ['/js/auth.js', {content:'old'}],
    ['/js/changelog.js', {url:origin + '/js/changelog.js?v=0.00'}],
    ['/js/dashboard.js', {type:'text/html'}],
    ['/js/study-mode.js', {redirected:true}],
    ['/js/game.js', {status:206}],
    ['/js/achievements.js', {url:''}],
  ]);
  const open = sandbox.caches.open;
  const fetch = sandbox.fetch;
  const retries = new Map();
  sandbox.fetch = async (url, options) => {
    const response = await fetch(url, options);
    const path = url.split('?')[0];
    if (reject.has(path)) {
      retries.set(path, options);
      if (path === '/js/auth.js') return resource(path, {content:'stale HTTP response'});
      if (path === '/js/game.js') return resource(path, {type:'text/html'});
      return resource(path);
    }
    return response;
  };
  sandbox.caches.open = async name => name === previous ? {
    match: async path => {
      if (path === js || path === css) return resource(path);
      if (path === '/js/owner-authority.js') throw Error('unreadable cache');
      if (reject.has(path)) return resource(path, reject.get(path));
    },
  } : open(name);
  await lifecycle('install');
  for (const path of [js, css]) {
    assert(!network.includes(path), path);
    assert.equal(await stores.get(current).get(path).text(), body(path));
  }
  for (const path of [...reject.keys(), '/js/owner-authority.js']) {
    assert(network.includes(path), path);
  }
  for (const path of reject.keys()) {
    assert.equal(retries.get(path)?.cache, 'no-store', path);
    assert.equal(retries.get(path)?.redirect, 'error', path);
    const stored = stores.get(current).get(path);
    if (['/js/auth.js', '/js/game.js'].includes(path)) assert(!stored, path);
    else assert.equal(await stored.text(), body(path), path);
  }
  assert.equal(vm.runInNewContext('Object.keys(ASSET_SHA256).some(path => offlinePaths.has(path))', sandbox), false);
});
