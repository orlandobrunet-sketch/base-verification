// Clique na notificação: com o jogo aberto, foca a aba em vez de abrir outra;
// sem aba, abre o caminho pedido; endereço de outro site nunca é aberto.
// Antes, todo clique chamava clients.openWindow e empilhava abas do jogo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function loadWorker(openTabs, activeTags = [], optedIn = true) {
  const handlers = new Map();
  const calls = { opened: [], focused: [], navigated: [], shown: [] };
  const tabs = openTabs.map(url => ({
    url,
    focus: async function () { calls.focused.push(this.url); return this; },
    navigate: async function (to) { calls.navigated.push(to); this.url = to; return this; },
  }));
  const sandbox = {
    self: {
      addEventListener: (type, handler) => handlers.set(type, handler),
      location: new URL('https://nefroquest.com/sw.js'),
      registration: {
        periodicSync: { getTags: async () => activeTags },
        showNotification: async (_, options) => { calls.shown.push(options.tag); },
      },
    },
    clients: {
      matchAll: async () => tabs,
      openWindow: async url => { calls.opened.push(url); return null; },
    },
    caches: {
      match: async (url, options) => optedIn && options?.cacheName === 'nq-preferences'
        && String(url) === 'https://nefroquest.com/__nq_preferences__/study-reminder' ? new Response('1') : undefined,
      open: async () => ({ put: async () => {} }),
    },
    fetch: async () => ({ ok: true, clone() { return this; } }),
    console, URL, Request,
  };
  vm.runInNewContext(readFileSync(new URL('../../sw.js', import.meta.url), 'utf8'), sandbox);
  return { periodic: async tag => {
    let pending;
    handlers.get('periodicsync')({ tag, waitUntil(p) { pending = p; } });
    await pending;
  }, click: async url => {
    let pending;
    handlers.get('notificationclick')({
      notification: { close() {}, data: { url } },
      waitUntil(p) { pending = p; },
    });
    await pending;
  }, calls };
}

test('um lembrete enfileirado respeita o cancelamento e ignora outras tarefas', async () => {
  const tag = 'nq-study-reminder';
  const tags = ['outra-tarefa', tag];
  const w = loadWorker([], tags);
  await w.periodic('outra-tarefa');
  await w.periodic(tag);
  assert.deepEqual(w.calls.shown, [tag]);
  tags.pop();
  await w.periodic(tag);
  assert.deepEqual(w.calls.shown, [tag]);
});

test('mesmo que o navegador ainda mantenha a tarefa, sem consentimento salvo nada é exibido', async () => {
  const tag = 'nq-study-reminder';
  const w = loadWorker([], [tag], false);
  await w.periodic(tag);
  assert.deepEqual(w.calls.shown, []);
});

test('com o jogo aberto, foca a aba e leva ao destino', async () => {
  const w = loadWorker(['https://nefroquest.com/', 'https://nefroquest.com/jogar/']);
  await w.click('/jogar/?modo=estudo');
  assert.deepEqual(w.calls.focused, ['https://nefroquest.com/jogar/']);
  assert.deepEqual(w.calls.navigated, ['https://nefroquest.com/jogar/?modo=estudo']);
  assert.deepEqual(w.calls.opened, []);
});

test('sem aba do jogo, abre uma janela no destino', async () => {
  const w = loadWorker(['https://nefroquest.com/']);
  await w.click('/jogar/');
  assert.deepEqual(w.calls.opened, ['https://nefroquest.com/jogar/']);
  assert.deepEqual(w.calls.focused, []);
});

test('endereço de outro site cai no jogo', async () => {
  const w = loadWorker([]);
  await w.click('https://golpe.example/login');
  assert.deepEqual(w.calls.opened, ['https://nefroquest.com/jogar/']);
});
