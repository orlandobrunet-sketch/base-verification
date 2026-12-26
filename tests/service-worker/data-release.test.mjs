import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash, webcrypto} from 'node:crypto';
import vm from 'node:vm';

const root = new URL('../../', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8');
const previous = read('tests/service-worker/fixtures/sw-17.27.js').replace(/\r\n/g, '\n');
const origin = 'https://nefroquest.com';
const releaseDataNames = ['topics', 'refs', 'articles', 'question-revision-manifest',
  'question-revision-history', 'question-source-positions', 'rapid-quiz'];
class BrowserRequest extends Request {
  constructor(value, options) { super(typeof value === 'string' ? new URL(value, origin) : value, options); }
}
function worker(source, {offline = false} = {}) {
  const handlers = new Map(), responses = new Map(), network = [];
  const key = request => new URL(typeof request === 'string' ? request : request.url, origin).href;
  const cache = {match: async request => responses.get(key(request))?.clone(),
    put: async (request, response) => {responses.set(key(request), response.clone());},
    delete: async request => responses.delete(key(request)), keys: async () => [...responses.keys()].map(x => new BrowserRequest(x))};
  vm.runInNewContext(source, {self: {addEventListener: (name, fn) => handlers.set(name, fn), skipWaiting() {}, clients: {claim: async () => {}}},
    location: {origin}, URL, Request: BrowserRequest, console, Response, Headers, Uint8Array, AbortSignal, crypto: webcrypto,
    caches: {match: cache.match, open: async () => cache, has: async () => false, keys: async () => [], delete: async () => {}},
    fetch: async request => {network.push(key(request)); if (offline) throw Error('Offline'); const path = new URL(key(request)).pathname;
      if (source.includes('const OFFLINE_FILES') && /^(\/offline\.html|\/js\/(?:answer-presentation|question-revisions)\.js|\/data\/(?:topics|question-revision-(?:manifest|history))\.js)$/.test(path)
        && !key(request).endsWith('release=999.0')) return new Response(read(path.slice(1)));
      return new Response('current ' + key(request));}});
  return {network, seed: (pathname, value) => responses.set(key(pathname), new Response(value)),
    async request(url, mode) {
      const request = new BrowserRequest(url);
      if (mode) Object.defineProperty(request, 'mode', {value: mode});
      let result;
      handlers.get('fetch')({request, respondWith: promise => {result = promise;}});
      return (await result)?.text();
    },
    async install() {let result; handlers.get('install')({waitUntil: promise => {result = promise;}}); await result;},
    async activate() {let result; handlers.get('activate')({waitUntil: promise => {result = promise;}}); await result;}};
}
test('a primeira confirmação sem rede não é encaminhada ao Estudo Offline', async () => {
  const source = read('sw.js');
  const prefetch = worker(source);
  await prefetch.install();
  assert.ok(prefetch.network.includes(origin + '/confirmar/'));
  const offline = worker(source, {offline: true});
  assert.match(await offline.request('/confirmar/', 'navigate'), /Sem conexão/);
  offline.seed('/confirmar/', 'página de confirmação');
  assert.equal(await offline.request('/confirmar/', 'navigate'), 'página de confirmação');
});
function scriptURLs(html) {return [...html.matchAll(/<script\b[^>]*src="([^"]+)"/g)].map(m => m[1]);}
test('Home nova não mistura estilos e animação antigos na primeira visita sob um worker anterior', async () => {
  const html = read('index.html');
  const urls = [...html.matchAll(/(?:href|src)="(\/landing\/(?:styles\.css|script\.js)\?[^"]+)"/g)].map(m => m[1]);
  assert.equal(urls.length, 2);
  for (const source of [previous, read('sw.js')]) {
    const sw = worker(source);
    for (const url of urls) {
      const asset = new URL(url, origin);
      sw.seed(asset.pathname, 'anterior');
      assert.equal(await sw.request(url), 'current ' + asset.href);
      assert.equal(await sw.request(url), 'current ' + asset.href);
    }
    assert.equal(sw.network.length, 2);
  }
});
async function nativeLazyURLs() {
  const library = vm.createContext({});
  vm.runInContext(read('js/library-catalog.js'), library);
  const scripts = [], context = vm.createContext({Promise, Error, window: {NQLibraryCatalog: library.NQLibraryCatalog},
    document: {querySelector: () => ({getAttribute: () => scriptURLs(read('jogar/index.html')).find(url => url.includes('js/library-catalog.js'))}),
      createElement: () => ({remove() {}}), head: {appendChild(script) {scripts.push(script.src);
      if (script.src.includes('question-revision-history.js')) context.window.NQQuestionRevisionHistory = [];
      if (script.src.includes('refs.js')) context.refsDB = {};
      if (script.src.includes('articles.js')) context.nefroArticles = [];
      script.onload();}}},
    buildDeck: () => [], syncMasteredToDetailedStats() {}, _requiresQuestionRevisionCatalog: () => false,
    questionBank: null, HISTORY_SIZE: 30});
  const utils = read('js/utils.js');
  vm.runInContext(utils.slice(utils.indexOf('let _promessaGrimorio = null;'), utils.indexOf('window.carregarDadosGrimorio = carregarDadosGrimorio;')) + '\nglobalThis.carregarDadosGrimorio = carregarDadosGrimorio;', context);
  const game = read('js/game.js');
  vm.runInContext(game.slice(game.indexOf('let _topicsPromise = null;'), game.indexOf('window._loadTopics = _loadTopics;')), context);
  context._requiresQuestionRevisionCatalog = () => true;
  await Promise.all([context._loadQuestionHistory(), context._loadQuestionHistory()]);
  assert.equal(scripts.filter(url => url.includes('question-revision-history.js')).length, 1);
  context._requiresQuestionRevisionCatalog = () => false;
  await context._loadTopics();
  // The question path needs refs only; library/idle later loads the articles.
  // Exercise both native paths so the article release URL remains covered.
  await context.carregarDadosGrimorio();
  return scripts;
}

async function nativeDataURLs() {
  const scripts = [...scriptURLs(read('jogar/index.html')), ...scriptURLs(read('offline.html')), ...await nativeLazyURLs()]
    .map(url => new URL(url, origin));
  return releaseDataNames.map(name => {
    const pathname = '/data/' + name + '.js';
    const versions = new Set(scripts.filter(url => url.pathname === pathname).map(url => url.href));
    assert.equal(versions.size, 1, 'Missing or inconsistent data consumer URL: ' + pathname);
    const url = new URL([...versions][0]);
    const parameter = name === 'rapid-quiz' ? 'rev' : 'release';
    assert.match(url.searchParams.get(parameter) || '', /^\d+\.\d+$/, pathname);
    return url;
  });
}

test('new data requests bypass the exact published 17.27 worker before its replacement activates', async () => {
  assert.equal(createHash('sha256').update(previous).digest('hex'), 'f39cbbfdc5fc6500f055959c3bd844320a99cacdf24bb77fdc44021a7354f38c');
  for (const url of await nativeDataURLs()) {
    const old = worker(previous);
    if (previous.includes("'" + url.pathname + "'")) old.seed(url.pathname, 'old 17.27');
    assert.match(await old.request(url.href), /^current /, 'Old worker served stale bytes for ' + url.href);
    assert.equal(old.network.length, 1, url.href);
  }
});

test('the current worker reads versioned data from canonical precache while offline', async () => {
  const current = worker(read('sw.js'), {offline: true});
  for (const url of await nativeDataURLs()) {
    current.seed(url.pathname, 'approved ' + url.pathname);
    assert.equal(await current.request(url.href), 'approved ' + url.pathname);
  }
  assert.deepEqual(current.network, []);
});

test('a newer data release bypasses this workers canonical cache', async () => {
  const current = worker(read('sw.js'));
  current.seed('/data/topics.js', 'old canonical topics');
  assert.match(await current.request('/data/topics.js?release=999.0'), /^current /);
  assert.equal(current.network.length, 1);
});

test('activation canonicalizes release data entries for unversioned offline consumers', async () => {
  const current = worker(read('sw.js'), {offline: true});
  const topics = (await nativeDataURLs()).find(url => url.pathname === '/data/topics.js');
  current.seed(topics.href, 'saved approved topics');
  await current.activate();
  assert.equal(await current.request('/data/topics.js'), 'saved approved topics');
  assert.deepEqual(current.network, []);
});

test('precache asks for the same release URLs as data consumers', async () => {
  const current = worker(read('sw.js'));
  await current.install();
  for (const url of await nativeDataURLs()) {
    assert(current.network.includes(url.href), url.href);
  }
});

test('o Julgamento Rápido ignora a cópia da 18.44 antes de o novo worker assumir', async () => {
  const published = read('tests/service-worker/fixtures/sw-18.44.js').replace(/\r\n/g, '\n');
  assert.equal(createHash('sha256').update(published).digest('hex'), 'f94310fbc1b686423f84b6dfb748ec8830e18801939940778002abfb8c6e02ef');
  const path = '/data/rapid-quiz.js';
  const [url] = scriptURLs(read('jogar/index.html')).map(src => new URL(src, origin))
    .filter(asset => asset.pathname === path);
  const old = worker(published);
  old.seed(path, 'rapid 18.44');
  // Um parâmetro já conhecido é descartado pelo worker publicado.
  assert.equal(await old.request(path + '?release=18.51'), 'rapid 18.44');
  assert.equal(await old.request(url.href), 'current ' + url.href);
  assert.deepEqual(old.network, [url.href]);
  const current = worker(read('sw.js'));
  await current.install();
  await current.activate();
  current.network.length = 0;
  assert.equal(await current.request(url.href), 'current ' + url.href);
  assert.equal(await current.request(path), 'current ' + url.href);
  assert.deepEqual(current.network, []);
  assert.equal(await current.request(path + '?rev=999.0'), 'current ' + origin + path + '?rev=999.0');
  assert.deepEqual(current.network, [origin + path + '?rev=999.0']);
});
