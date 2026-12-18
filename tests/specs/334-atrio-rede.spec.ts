import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

for (const scenario of ['sem falha', 'falha transitória', 'falha persistente'] as const) {
  test('Átrio sem cache · ' + scenario, async ({ page, context, baseURL }) => {
    const base = new URL(baseURL!);
    expect(['localhost', '127.0.0.1']).toContain(base.hostname);
    const calls: URL[] = [];
    const other: string[] = [];
    let documents = 0;
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.route('**/*', async route => {
      const req = route.request();
      const url = new URL(req.url());
      if (url.origin !== base.origin || req.method() !== 'GET') return route.abort();
      if (req.resourceType() === 'document') documents++;
      if (url.pathname === '/styles/lumen/atrium.css') {
        calls.push(url);
        if (scenario === 'falha persistente' || (scenario === 'falha transitória' && calls.length === 1))
          return route.fulfill({ status: 503, contentType: 'text/plain', body: 'Indisponível' });
      } else if (req.resourceType() === 'stylesheet') {
        other.push(url.href);
      }
      return route.continue();
    });

    await page.goto('/jogar/', { waitUntil: 'load' });
    const expected = scenario === 'sem falha' ? 1 : 2;
    await expect.poll(() => calls.length).toBe(expected);
    const sheet = page.locator('link[href*="styles/lumen/atrium.css"]');
    await expect(sheet).toHaveCount(1);
    await expect.poll(() => sheet.evaluate((link: HTMLLinkElement) => ({
      applied: !!link.sheet?.cssRules.length,
      before: !!(link.compareDocumentPosition(document.querySelector('link[href*="/portal.css?"]')!) & Node.DOCUMENT_POSITION_PRECEDING),
      after: !!(link.compareDocumentPosition(document.querySelector('link[href*="/game.css?"]')!) & Node.DOCUMENT_POSITION_FOLLOWING),
    }))).toEqual({ applied: scenario !== 'falha persistente', before: true, after: true });
    if (scenario !== 'falha persistente') {
      await page.locator('[data-portal-route="guest"]').click();
      await expect(page.locator('#welcomeScreen')).toBeVisible();
      await expect(page.locator('#welcomeScreen')).toHaveCSS('position', 'fixed');
    } else {
      await page.locator('[data-portal-route="email"]').click();
      await expect(page.locator('#authEmail')).toBeFocused();
    }
    expect(calls).toHaveLength(expected);
    expect(calls[0].searchParams.get('v')).toMatch(/^\d+\.\d+$/);
    if (expected === 2) expect(calls[1].searchParams.get('v')).toBe(calls[0].searchParams.get('v'));
    expect(other.length).toBeGreaterThan(0);
    expect(new Set(other).size).toBe(other.length);
    expect(documents).toBe(1);
  });
}
