import { test, expect } from '@playwright/test';

test.beforeEach(({}, info) => {
  test.skip(info.project.name !== 'chromium', 'Arquivos estáticos são os mesmos em todas as viewports.');
});

const PAGINAS = [
  '/', '/jogar/', '/contato/', '/privacy-policy.html', '/404.html',
  '/offline.html', '/clear-cache.html', '/landing/index.html',
  '/design-system/lumen-foundation/',
];

test('as páginas usam o monograma NQ da campanha', async ({ request }) => {
  for (const caminho of PAGINAS) {
    const resposta = await request.get(caminho);
    expect(resposta.ok(), caminho).toBe(true);
    const head = (await resposta.text()).split('</head>')[0];
    expect(head, caminho).toContain('href="/landing/assets/nq.ico"');
    for (const size of [16, 32, 192]) {
      expect(head, caminho).toContain('sizes="' + size + 'x' + size + '" href="/landing/assets/nq-' + size + '.png"');
    }
    expect(head, caminho).not.toMatch(/assets\/(?:images\/(?:favicon-|apple-touch-icon|splash-)|favicon[.-])/);
  }
});

test('manifest preserva rotas e declara apenas dimensões reais de NQ', async ({ request }) => {
  const manifest = await (await request.get('/manifest.json')).json();
  expect(manifest.id).toBe('/');
  expect(manifest.start_url).toBe('/jogar/');
  expect(manifest.scope).toBe('/');
  expect(manifest.display).toBe('standalone');
  expect(manifest.shortcuts.map((s: any) => s.url)).toEqual(['/jogar/?mode=study', '/jogar/?mode=rapidquiz']);
  expect(manifest.icons).toEqual([
    { src: '/landing/assets/nq-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/landing/assets/nq-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
  ]);
  for (const atalho of manifest.shortcuts) {
    expect(atalho.icons).toEqual([{ src: '/landing/assets/nq-192.png', sizes: '192x192', type: 'image/png' }]);
  }
});

test('o ICO contém os dois PNG da campanha e a confirmação usa o mesmo ícone sem rede', async ({ request }) => {
  const resposta = await request.get('/favicon.ico');
  expect(resposta.headers()['content-type']).toMatch(/image\/(?:x-icon|vnd\.microsoft\.icon)/i);
  const ico = await resposta.body();
  expect(ico.readUInt16LE(0)).toBe(0);
  expect(ico.readUInt16LE(2)).toBe(1);
  expect(ico.readUInt16LE(4)).toBe(2);
  expect((await (await request.get('/landing/assets/nq.ico')).body()).equals(ico)).toBe(true);
  const sw = await (await request.get('/sw.js')).text();
  expect(sw).toContain("'/landing/assets/nq.ico'");
  for (const [i, size] of [32, 16, 192, 512].entries()) {
    const path = '/landing/assets/nq-' + size + '.png';
    const res = await request.get(path);
    expect(res.headers()['content-type']).toMatch(/image\/png/i);
    expect(sw).toContain("'" + path + "'");
    const png = await res.body();
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([size, size]);
    if (size === 192) expect((await (await request.get('/favicon.png')).body()).equals(png)).toBe(true);
    if (size === 32) expect(await (await request.get('/confirmar/')).text()).toContain('data:image/png;base64,' + png.toString('base64'));
    if (size > 32) continue;
    const entry = 6 + i * 16, offset = ico.readUInt32LE(entry + 12);
    expect([ico[entry], ico[entry+1], ico.readUInt32LE(entry+8)]).toEqual([size, size, png.length]);
    expect(ico.subarray(offset, offset + png.length).equals(png)).toBe(true);
  }
});
