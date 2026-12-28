import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

test('cinematic movies keep native full and partial HTTP responses', async () => {
  const handlers = new Map();
  const sandbox = {
    self: { addEventListener: (type, handler) => handlers.set(type, handler) },
    location: { origin: 'https://nefroquest.com' },
    caches: { match: async () => undefined, open: async () => ({ put: async () => {} }) },
    fetch: async () => ({ ok: true, clone() { return this; } }),
    console, URL, Request,
  };
  vm.runInNewContext(readFileSync(new URL('../../sw.js', import.meta.url), 'utf8'), sandbox);
  for (const headers of [{}, { Range: 'bytes=0-1023' }]) {
    let intercepted = false;
    handlers.get('fetch')({
      request: new Request('https://nefroquest.com/assets/cinema/v1/nephros.mp4', { headers }),
      respondWith() { intercepted = true; },
    });
    assert.equal(intercepted, false, 'the browser must handle movie streaming and seeking');
  }
  let response;
  handlers.get('fetch')({
    request: new Request('https://nefroquest.com/js/game.js'),
    respondWith(promise) { response = promise; },
  });
  assert.ok(response, 'ordinary game assets must retain their offline cache handler');
  assert.equal((await response).ok, true);
});

test('on-demand images stream natively while offline assets keep their cache', async () => {
  const origin = 'https://nq.test';
  const handlers = new Map();
  const sandbox = {
    self: { addEventListener: (name, handler) => handlers.set(name, handler) },
    location: {origin}, console, URL, Request, Response,
    caches: {match: async () => new Response('offline')},
  };
  vm.runInNewContext(readFileSync(new URL('../../sw.js', import.meta.url), 'utf8'), sandbox);
  function response(path) {
    let result;
    handlers.get('fetch')({
      request: new Request(origin + path),
      respondWith(promise) { result = promise; },
    });
    return result;
  }
  for (const ext of ['webp', 'png', 'jpg', 'jpeg']) {
    assert.equal(response('/assets/images/slow.' + ext + '?v=1'), undefined);
  }
  for (const path of ['/assets/scenes/ritual-initiation.webp', '/assets/sounds/boss.mp3',
      '/assets/images/google-sans-medium.woff2', '/js/game.js', '/landing/assets/test.webp']) {
    assert.equal(await (await response(path)).text(), 'offline', path);
  }
});
