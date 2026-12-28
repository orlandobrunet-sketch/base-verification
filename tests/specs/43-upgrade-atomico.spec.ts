import { test as base, expect, type Page } from '@playwright/test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createLocalServer } from '../helpers/local-static-server.cjs';

/**
 * NQ-01, terceiro eixo: uma release nunca mistura HTML novo com JS/CSS antigo.
 *
 * O DEFEITO: o Service Worker grava assets sob uma chave SEM a query string —
 * `/js/game.js?v=14.79` e `?v=14.84` viram a mesma entrada. E a busca de asset
 * é cache-first: havendo entrada, ela é devolvida sem que ninguém confira a
 * versão pedida. Depois de uma release, o HTML chega fresco pela rede e pede
 * `?v=nova`; o SW antigo, ainda no controle, entrega o conteúdo velho.
 *
 * O que salva hoje é o `activate` apagar caches de nome diferente — mas isso
 * acontece DEPOIS de a página já ter carregado com a mistura.
 *
 * O servidor de cada cenário simula a publicação ao mudar três respostas em
 * memória. Nenhum arquivo do jogo muda durante a execução.
 */

const RAIZ = path.resolve(__dirname, '..', '..');
const ALVO = 'js/changelog.js';   // asset pequeno e periférico
const HTML = 'jogar/index.html';
const SW = 'sw.js';

const MARCA_NOVA = 'window.__NQ_MARCA_DE_RELEASE__ = "v-nova";';

const lerArquivo = (relativo: string) => fs.readFileSync(path.join(RAIZ, relativo), 'utf8');

const test = base.extend<{ releaseServer: {
  url: string;
  rede: (ativa: boolean) => void;
  publicar: (versaoNova: string) => void;
  pedidos: string[];
  imagemPendente: Promise<void>;
  liberarImagem: () => void;
} }>({
  releaseServer: async ({}, use) => {
    // A produção usa LF, inclusive no digest do documento.
    const substituicoes = new Map<string, string>([[HTML, lerArquivo(HTML).replace(/\r\n/g, '\n')]]);
    const estaticos = lerArquivo(SW).split('const STATIC_ASSETS = [')[1].split('];')[0];
    for (const [, path] of estaticos.matchAll(/'\/((?!assets\/)[^']+\.(?:js|css))'/g)) {
      substituicoes.set(path, lerArquivo(path).replace(/\r\n/g, '\n'));
    }
    const pedidos: string[] = [];
    let online = true;
    const origem = createLocalServer(substituicoes);
    let iniciou!: () => void, liberarImagem!: () => void;
    const imagemPendente = new Promise<void>(resolve => { iniciou = resolve; });
    const aguardar = new Promise<void>(resolve => { liberarImagem = resolve; });
    const servidor = createServer(async (req, res) => {
      pedidos.push(req.url || '');
      if (!online) { res.destroy(); return; }
      if (req.url !== '/assets/images/teste-lento.webp') {
        origem.emit('request', req, res);
        return;
      }
      const arte = fs.readFileSync(path.join(RAIZ, 'assets/images/oraculo-nefrons.webp'));
      res.writeHead(200, { 'Content-Type': 'image/webp', 'Content-Length': arte.length });
      res.write(arte.subarray(0, 16));
      iniciou();
      await aguardar;
      res.end(arte.subarray(16));
    });
    const ouvindo = once(servidor, 'listening');
    servidor.listen(0, '127.0.0.1');
    await ouvindo;
    try {
      const endereco = servidor.address();
      if (!endereco || typeof endereco === 'string') throw new Error('Servidor local indisponível');
      await use({
        url: `http://127.0.0.1:${endereco.port}/jogar/`,
        pedidos, imagemPendente, liberarImagem,
        rede(ativa) { online = ativa; },
        publicar(versaoNova) {
          pedidos.length = 0;
          substituicoes.set(ALVO, `${MARCA_NOVA}\n${lerArquivo(ALVO)}`);
          substituicoes.set(HTML, lerArquivo(HTML).replace(/(js\/changelog\.js\?v=)[0-9.]+/, `$1${versaoNova}`));
          const script = createHash('sha256').update(substituicoes.get(ALVO)!).digest('hex');
          const digest = createHash('sha256').update(substituicoes.get(HTML)!).digest('hex');
          substituicoes.set(SW, lerArquivo(SW)
            .replace(/('\/js\/changelog\.js': ')[0-9a-f]{64}/, `$1${script}`)
            .replace(/const GAME_HTML_SHA256 = '[0-9a-f]+';/, `const GAME_HTML_SHA256 = '${digest}';`)
            .replace(/const CACHE = 'nefroquest-v[0-9.]+';/, `const CACHE = 'nefroquest-v${versaoNova}';`)
            .replace(/('\/js\/changelog\.js': ')[0-9.]+/, `$1${versaoNova}`));
        },
      });
    } finally {
      liberarImagem();
      const encerrado = once(servidor, 'close');
      servidor.close();
      servidor.closeAllConnections();
      await encerrado;
    }
  },
});

test.use({
  launchOptions: {
    // O cenário depende somente do servidor local. Fontes e Turnstile externos
    // não devem consumir rede durante a instalação ou as recargas.
    args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
  },
});

function nomeCacheDaRelease() {
  const { version } = JSON.parse(lerArquivo('version.json'));
  return `nefroquest-v${version}`;
}

async function esperarServiceWorkerControlando(page: Page) {
  // A Promise de um predicado async pode encerrar a espera antes do resultado.
  // O controlador ativo confirma que esta aba já pode navegar pelo worker.
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
}

test.describe('Upgrade de release não mistura versões', () => {
  // A instalação grava o precache completo antes de liberar as duas recargas.
  // Dê margem à contenção de disco e CPU sem mudar as condições verificadas.
  test.describe.configure({ timeout: 40_000 });

  test('depois de uma release, o asset servido é o novo — não o do cache anterior', async ({ page, releaseServer }) => {
    // ── vN: primeira visita, o SW instala e precacheia ──────────────────────
    await page.goto(releaseServer.url, { waitUntil: 'load' });
    await esperarServiceWorkerControlando(page);

    const antes = await page.evaluate(() => (window as any).__NQ_MARCA_DE_RELEASE__ ?? null);
    expect(antes, 'a marca não pode existir antes da release').toBeNull();
    const assetAnterior = await page.evaluate(async (cacheName) => {
      return (await caches.match('/js/changelog.js', { cacheName }))?.text();
    }, nomeCacheDaRelease());
    expect(assetAnterior, 'a release anterior precisa ter o script em cache').toBeTruthy();

    // ── publica vN+1 enquanto a aba está aberta ─────────────────────────────
    releaseServer.publicar('99.99');

    // ── vN+1: a pessoa recarrega ────────────────────────────────────────────
    await page.reload({ waitUntil: 'load' });

    const depois = await page.evaluate(() => (window as any).__NQ_MARCA_DE_RELEASE__ ?? null);
    expect(
      depois,
      'o HTML novo pediu ?v=99.99 e recebeu o conteúdo antigo do cache — HTML novo com JS velho',
    ).toBe('v-nova');
  });

  test('ao trocar de versão, a primeira volta sem rede já usa o HTML novo', async ({ page, context, releaseServer }) => {
    await page.goto(releaseServer.url, { waitUntil: 'load' });
    await esperarServiceWorkerControlando(page);
    await page.evaluate(() => localStorage.setItem('nq-swap-sentinel', 'preservado'));

    // A aba antiga continua baixando arte opcional. O worker deve trocar antes
    // do último byte, sem cancelar a resposta nem recarregar essa aba.
    const outra = await context.newPage();
    // No Firefox, o visualizador de JSON não é uma página do aplicativo.
    // Use um documento HTML da mesma origem, sem iniciar outra sessão.
    await outra.goto(new URL('/privacy-policy.html', releaseServer.url).href);
    await esperarServiceWorkerControlando(outra);
    await outra.evaluate(() => {
      (window as any).__anterior = navigator.serviceWorker.controller;
      const img = new Image();
      img.src = '/assets/images/teste-lento.webp';
      (window as any).__imagem = img.decode().then(() => img.naturalWidth, () => 0);
    });
    await releaseServer.imagemPendente;
    releaseServer.publicar('99.99');
    const resposta = await page.reload({ waitUntil: 'load' });
    expect(resposta?.fromServiceWorker()).toBe(true);
    const hash = createHash('sha256').update(await resposta!.body()).digest('hex');
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      await registration.update();
    });
    await expect.poll(() => page.evaluate(async () => {
      const r = await navigator.serviceWorker.getRegistration();
      if (!r || r.active !== navigator.serviceWorker.controller || r.active?.state !== 'activated'
        || r.installing || r.waiting) return [];
      return (await caches.keys()).filter(k => k.startsWith('nefroquest-v'));
    }), { timeout: 20_000 }).toEqual(['nefroquest-v99.99']);

    await expect.poll(() => outra.evaluate(async () => {
      const atual = navigator.serviceWorker.controller;
      const registro = await navigator.serviceWorker.getRegistration();
      return atual?.state === 'activated' && atual !== (window as any).__anterior && atual === registro?.active;
    })).toBe(true);
    expect(releaseServer.pedidos).toContain('/js/changelog.js?v=99.99');
    for (const path of ['/js/atrium.js?', '/styles/lumen/atrium.css?']) {
      expect(releaseServer.pedidos.filter(url => url.startsWith(path))).toEqual([]);
    }
    expect(await outra.evaluate(() => localStorage.getItem('nq-swap-sentinel'))).toBe('preservado');
    releaseServer.liberarImagem();
    expect(await outra.evaluate(() => (window as any).__imagem)).toBeGreaterThan(0);

    await context.setOffline(true);
    try {
      const offline = await page.reload({ waitUntil: 'load' });
      expect(offline?.fromServiceWorker()).toBe(true);
      expect(createHash('sha256').update(await offline!.body()).digest('hex')).toBe(hash);
      expect(await page.evaluate(() => (window as any).__NQ_MARCA_DE_RELEASE__)).toBe('v-nova');
      expect(await page.evaluate(() => localStorage.getItem('nq-swap-sentinel'))).toBe('preservado');
    } finally {
      await context.setOffline(false);
    }
  });

  test('atalhos na primeira volta sem rede mantêm a sessão e só iniciam o relógio ao tocar', async ({ page, releaseServer }) => {
    await page.goto(releaseServer.url + '?mode=study');
    await page.locator('[data-portal-route=guest]').click();
    await esperarServiceWorkerControlando(page);
    await page.locator('#directStudy [data-action=openDirectedStudy]').click();
    await page.locator('#nqdPane-mapa [data-action="_dashTrainCategories"]').first().click();
    await page.locator('#studyModePage .study-option-btn').first().click();
    await expect(page.locator('#studyFeedback')).toBeVisible();
    await page.locator('#studyModePage [data-action="exitStudyMode"]:visible').first().click();
    await page.locator('.nqd-directed .nqd-back').click();
    const saved = () => page.evaluate(() => ['nefroquest-study-state', 'nefroquest-detailed-stats',
      'nefroquest-offline-study-state'].map(key => localStorage.getItem(key)));
    const before = await saved();
    expect(before[0]).toBeTruthy();
    expect(before[1]).toBeTruthy();
    expect(before[2]).toBeNull();
    releaseServer.rede(false);
    const entry = await page.goto(releaseServer.url + '?mode=rapidquiz');
    expect(entry?.fromServiceWorker()).toBe(true);
    await expect(page.getByRole('button', {name: 'Iniciar Julgamento Rápido'})).toBeVisible();
    await expect(page.locator('#rapidQuizPage, .nq-off-btn')).toHaveCount(0);
    expect(await saved()).toEqual(before);
    await page.goto(releaseServer.url + '?mode=study');
    await expect(page.locator('#studyDeskResume')).toContainText('Você respondeu 1 de');
    await page.locator('#studyDeskResume').click();
    await expect(page.locator('#studyProgress')).toHaveText('2');
    expect(await saved()).toEqual(before);
  });

  test('retornos de conta não ficam no cache e a falta do HTML não inicia outro estudo', async ({ page, releaseServer }) => {
    const url = releaseServer.url;
    const home = new URL('/', url).href;
    await page.goto(url);
    await esperarServiceWorkerControlando(page);
    await page.goto(home);
    await page.goto(url + '?code=simulado');
    await page.goto(home + '?payment=cancelled');
    const source = () => page.evaluate(async ([root, game]) => {
      const result = [];
      for (const route of [root, game]) result.push((await caches.match(route))?.url);
      return result;
    }, [home, url]);
    expect(await source()).toEqual([home, url]);
    releaseServer.rede(false);
    for (const route of [home + '?code=simulado', url + '?token_hash=simulado', url + '?payment=cancelled']) {
      const response = await page.goto(route);
      expect(response?.status()).toBe(503);
      expect(response?.headers()['cache-control']).toBe('no-store');
      await expect(page.locator('main')).toContainText('Sem conexão');
      expect(await page.content()).not.toContain('simulado');
    }
    await page.evaluate(async name => (await caches.open(name)).delete('/jogar/'), nomeCacheDaRelease());
    for (const mode of ['study', 'rapidquiz']) {
      const response = await page.goto(url + '?mode=' + mode);
      expect(response?.status()).toBe(503);
      await expect(page.getByRole('heading', {name:'Sem conexão'})).toBeVisible();
      expect(await page.evaluate(() => localStorage.getItem('nefroquest-offline-study-state'))).toBeNull();
    }
    releaseServer.rede(true);
    await page.getByRole('button', {name:'Tentar novamente'}).click();
    await expect(page.locator('#nqExperienceDescription')).toContainText('Julgamento Rápido');
    await expect.poll(source).toEqual([home, url]);
    releaseServer.rede(false);
    const again = await page.goto(url + '?mode=study');
    expect(again?.ok()).toBe(true);
    await expect(page.locator('#nqExperienceDescription')).toContainText('sem o jogo');
    expect(await page.evaluate(() => localStorage.getItem('nefroquest-offline-study-state'))).toBeNull();
  });

  test('offline, a página abre com o conjunto precacheado', async ({ page, context, releaseServer }) => {
    // Também cubra a visita controlada seguinte e a recarga depois dela.
    await page.goto(releaseServer.url, { waitUntil: 'load' });
    await esperarServiceWorkerControlando(page);
    const online = await page.reload({ waitUntil: 'load' });
    expect(online?.ok(), 'a segunda carga precisa funcionar com rede').toBe(true);
    expect(online?.fromServiceWorker(), 'a segunda carga precisa passar pelo worker').toBe(true);

    const temHtmlEmCache = await page.evaluate(async (cacheName) => {
      return !!(await caches.match('/jogar/', { cacheName }));
    }, nomeCacheDaRelease());
    expect(temHtmlEmCache, 'a segunda carga precisa deixar o HTML no cache da release').toBe(true);

    await context.setOffline(true);
    try {
      const offline = await page.reload({ waitUntil: 'domcontentloaded' });
      expect(offline?.ok(), 'a navegação offline precisa devolver uma nova resposta').toBe(true);
      expect(offline?.fromServiceWorker(), 'o worker precisa servir a navegação offline').toBe(true);
      await expect(page).not.toHaveTitle(/offline/i);
      await expect(page.locator('#mainApp, #welcomeScreen, #landingScreen').first()).toBeAttached();
    } finally {
      await context.setOffline(false);
    }
  });
});
