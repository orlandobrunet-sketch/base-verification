import { test, expect, type Page } from '@playwright/test';
import { answerCouncil, grantChamberFixture, openChamberCase } from '../helpers/chamber';
import { chamberCatalog } from '../helpers/chamber-catalog';

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

const ids = chamberCatalog.map(c => c.id);
test.setTimeout(120_000);

async function open(page: Page, id: string, previous: string[]) {
  await page.route('**/*', route => route.request().method() === 'GET' && ['localhost', '127.0.0.1'].includes(new URL(route.request().url()).hostname) ? route.continue() : route.abort());
  await page.addInitScript(() => Math.random = () => 0.5);
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await page.locator('[data-portal-route="guest"]').click();
  await page.evaluate(done => localStorage.setItem('nq-acidbase-progress', JSON.stringify({ completed: done })), previous);
  await page.locator('[data-atrium-route="modes"]').click();
  await grantChamberFixture(page);
  await page.locator('[data-mode-route="balance"]:visible').click();
  if (await page.locator('#nqEntryCinema[open]').count()) await page.keyboard.press('Escape');
  await openChamberCase(page, id);
  await page.locator('[data-ab-start-acts]').click();
}

async function finish(page: Page, id: string) {
  const acts = chamberCatalog.find(c => c.id === id).acts;
  for (const act of acts) {
    if (act.kind === 'mc') await page.locator('.ab-option').filter({ hasText: act.options.find((o: any) => o.correct).label }).click();
    else if (act.kind === 'num') { await page.locator('#abNumInput').fill(String(act.target)); await page.locator('[data-ab-num-submit]').click(); }
    else await answerCouncil(page, act.cards.filter((c: any) => c.correct).map((c: any) => c.id));
    await page.locator('.ab-next').click();
  }
  await expect(page.locator('.ab-summary-title')).toBeVisible();
}

const progress = (page: Page) => page.evaluate(() => ({
  completed: JSON.parse(localStorage.getItem('nq-acidbase-progress') || '{}').completed || [],
  achievements: JSON.parse(localStorage.getItem('nefroquest-achievements') || '[]'),
}));

for (const [label, last] of [['em ordem (Mireth)', 'mireth'], ['fora de ordem (Aldric por último)', 'aldric']] as const) {
  test(`20º caso ${label}: 20/20 libera Santuário e Alquimista Renal uma vez`, async ({ page }) => {
    await open(page, last, ids.filter(id => id !== last));
    await finish(page, last);
    const state = await progress(page);
    expect(state.completed).toHaveLength(20);
    expect(state.achievements.filter((a: string) => a === 'acid_base_master')).toHaveLength(1);
    const victory = page.locator('.ab-victory');
    const title = victory.getByRole('heading', { name: 'Alquimista Renal' });
    await expect(title).toBeFocused();
    await expect(title).toBeInViewport();
    await expect(victory).toContainText('Conquista desbloqueada · 20/20 casos');
    await expect(victory.locator('img')).toHaveAttribute('src', 'assets/achievements/alquimia.webp');
    await victory.locator('img').evaluate(el => (el as HTMLImageElement).decode());
    await expect(victory.locator('svg path')).toHaveCount(ids.length);
    await expect(victory.locator('svg')).toHaveCSS('animation-name', 'none');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    const sanctuary = page.getByRole('button', { name: 'Ir ao Santuário', exact: true });
    await expect(sanctuary).toBeInViewport({ ratio: 1 });
    await expect(sanctuary).toHaveClass(/ab-btn-primary/);
    await expect(page.locator('[data-ab-continue-case]')).toHaveCount(0);
    await page.locator('[data-ab-replay]').click();
    await page.locator('[data-ab-start-acts]').click();
    await finish(page, last);
    const again = await progress(page);
    await expect(victory).toHaveCount(0);
    await expect(page.locator('.ab-mastery')).toHaveText('Alquimista Renal · Conquista obtida');
    expect(again.completed.filter((id: string) => id === last)).toHaveLength(1);
    expect(again.achievements.filter((a: string) => a === 'acid_base_master')).toHaveLength(1);
    await page.getByRole('button', { name: 'Ir ao Santuário', exact: true }).click();
    await expect(page.locator('#acidBaseOverlay')).toHaveAttribute('data-ab-tela', 'santuario');
    await page.reload({ waitUntil: 'domcontentloaded' });
    expect(await progress(page)).toEqual(again);
    // O histórico sozinho não reabre a Câmara. A conta precisa recuperar a permissão.
    await page.evaluate(() => (window as any).showAcidBaseMinigame());
    await expect(page.locator('#acidBaseOverlay')).toHaveCount(0);
    await grantChamberFixture(page);
    await page.evaluate(() => (window as any).showAcidBaseMinigame());
    expect(await progress(page)).toEqual(again);
    await expect(page.locator('#acidBaseOverlay')).toContainText('20 de 20 casos concluídos');
  });

  test(`20º caso ${label}: 19/20 não libera a recompensa`, async ({ page }) => {
    const missing = last === 'mireth' ? 'mara' : 'vance';
    await open(page, last, ids.filter(id => id !== last && id !== missing));
    await finish(page, last);
    const state = await progress(page);
    expect(state.completed).toHaveLength(19);
    expect(state.achievements).not.toContain('acid_base_master');
    await expect(page.locator('.ab-victory, .ab-mastery')).toHaveCount(0);
    await expect(page.locator('[data-ab-sanctuary]')).toHaveCount(0);
    await expect(page.locator('[data-ab-back]')).toHaveText('← Voltar à Câmara');
  });
}

test('duas conclusões próximas com envio à nuvem em andamento chegam ambas à nuvem', async ({ page }) => {
  const user = { id: 'owner-chamber', email: 'c@test.invalid', app_metadata: {}, user_metadata: { nickname: 'Teste' } };
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.pathname.includes('/assets/vendor/supabase-js')) return route.abort();
    return ['localhost', '127.0.0.1'].includes(url.hostname) ? route.continue() : route.abort();
  });
  await page.routeWebSocket('**/*', socket => socket.close());
  await page.addInitScript(user => {
    const fixture: any = (window as any).__sdkFixture = { profiles: {}, versions: {}, uploads: [], hold: null as null | Promise<void>, callback: null };
    const client = {
      auth: {
        onAuthStateChange: (cb: any) => { fixture.callback = cb; return { data: { subscription: { unsubscribe() {} } } }; },
        getSession: async () => ({ data: { session: { user } } }),
        signOut: async () => ({ error: null }),
      },
      from: () => {
        const filters: any = {}; let columns = ''; let payload: any = null;
        const finish = async () => {
          const owner = filters.id; const version = fixture.versions[owner] || 0;
          if (payload) {
            if (fixture.hold) await fixture.hold;
            fixture.uploads.push(JSON.parse(JSON.stringify(payload)));
            if (filters.game_progress_version !== undefined && filters.game_progress_version !== version) return { data: null, error: null };
            if (payload.game_progress) { fixture.profiles[owner] = JSON.parse(JSON.stringify(payload.game_progress)); fixture.versions[owner] = payload.game_progress_version; }
            return { data: { game_progress_version: fixture.versions[owner] }, error: null };
          }
          return { data: columns.includes('game_progress') ? { game_progress: fixture.profiles[owner] || null, game_progress_version: version } : { is_premium: false }, error: null };
        };
        const q: any = { select: (v: string) => { columns = v; return q; }, update: (v: any) => { payload = v; return q; },
          eq: (k: string, v: any) => { filters[k] = v; return q; }, single: finish, maybeSingle: finish,
          then: (res: any, rej: any) => finish().then(res, rej) };
        return q;
      },
    };
    (window as any).supabase = { createClient: () => client };
  }, user);
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).authUser && typeof (window as any)._syncProgressToCloud !== 'undefined' || typeof _syncProgressToCloud === 'function');
  await page.waitForTimeout(2500);
  const cloudCompleted = () => page.evaluate(() => (window as any).__sdkFixture.profiles['owner-chamber']?.acidBaseProgress?.completed || []);
  await page.evaluate(async () => {
    const f = (window as any).__sdkFixture; let release!: () => void;
    f.hold = new Promise<void>(r => release = r); f.release = release;
    localStorage.setItem('nq-acidbase-progress', JSON.stringify({ completed: ['aldric'] }));
    f.first = _syncProgressToCloud();
    await new Promise(r => setTimeout(r, 50));
    localStorage.setItem('nq-acidbase-progress', JSON.stringify({ completed: ['aldric', 'mara'] }));
    f.second = _syncProgressToCloud();
    f.hold = null; release();
    await f.first; await f.second;
  });
  await expect.poll(cloudCompleted, { timeout: 20_000 }).toEqual(['aldric', 'mara']);
  // O primeiro envio saiu antes da segunda conclusão: a segunda chegou por um envio posterior.
  const sent = await page.evaluate(() => (window as any).__sdkFixture.uploads.map((u: any) => u.game_progress?.acidBaseProgress?.completed || []));
  expect(sent.some((c: string[]) => c.length === 1 && c[0] === 'aldric')).toBe(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('nq-acidbase-progress') || '{}').completed)).toEqual(expect.arrayContaining(['aldric', 'mara']));
});

test('Grimório explica a fisiologia por trás da fórmula sem contar como conclusão', async ({ page }) => {
  await open(page, 'aldric', []);
  const first = chamberCatalog.find(c => c.id === 'aldric').acts[0];
  await page.locator('.ab-option').filter({ hasText: first.options.find((o: any) => o.correct).label }).click();
  await page.locator('.ab-next').click();
  await page.locator('[data-ab-grimoire]').click();
  const panel = page.locator('#abGrimoirePanel');
  await expect(panel.locator('.ab-grimoire-title')).toHaveText('Fórmula de Winter');
  await expect(panel.locator('.ab-grimoire-physio-title')).toHaveText('Por trás da fórmula');
  await expect(panel.locator('.ab-grimoire-physio')).toContainText('quimiorreceptores');
  expect((await progress(page)).completed).toEqual([]);
});
