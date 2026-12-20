import { test, expect } from '@playwright/test';

// Detect even attempts. A DNS block alone can hide a regression in the HTML.
test.use({ serviceWorkers: 'block' });
test('a Home e o jogo locais não tentam carregar o Analytics', async ({ page, context }) => {
  const attempts: string[] = [];
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (/(^|\.)(google-analytics|googletagmanager)\.com$|^analytics\.google\.com$/.test(url.hostname))
      attempts.push(url.hostname);
    if (!['localhost','127.0.0.1','[::1]'].includes(url.hostname)) return route.abort();
    return route.continue();
  });
  for (const path of ['/', '/jogar/']) {
    await page.goto(path, { waitUntil: 'load' });
    expect(await page.evaluate(() => {
      const w = window as any;
      w.gtag('event', 'teste_sem_ga');
      return w.dataLayer.some((item: any) => item[1] === 'teste_sem_ga');
    })).toBe(true);
    expect(attempts, path).toEqual([]);
  }
});

/* A 15.37 trocou o ID do gtag pelo ID do fluxo da propriedade (G-903Y6240FZ)
 * e a coleta parou: para esse ID o Google responde 404 no gtag.js — ele é só o
 * destino interno da tag G-0TS171XV3K. A tag carregada precisa ser a do Google. */
test('as páginas carregam a tag do Google, não o ID do fluxo', async ({ request }) => {
  for (const caminho of ['/', '/jogar/']) {
    const html = await (await request.get(caminho)).text();
    const ids = [...html.matchAll(/gtag\/js\?id=(G-[A-Z0-9]+)|gtag\('config', '(G-[A-Z0-9]+)'/g)].map(m => m[1] || m[2]);
    expect(ids.length, caminho).toBeGreaterThan(0);
    expect(new Set(ids), caminho).toEqual(new Set(['G-0TS171XV3K']));
  }
});
