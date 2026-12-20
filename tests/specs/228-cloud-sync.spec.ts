import { test, expect, type Browser, type BrowserContext, type Page, devices } from '@playwright/test';
import { routeTechnicalQuestionBank } from '../helpers/technical-question-bank';

const OWNER = '00000000-0000-4000-8000-000000002280';
const SAVE_KEY = 'nefroquest-save-v7';
const CLOCK = Date.parse('2026-11-11T12:00:00Z');
const bank = Array.from({ length: 12 }, (_, index) => ({
  qid: 'sync-tech-' + index, t: 'Sincronização técnica', q: 'Marcador técnico ' + index,
  opts: ['Um', 'Dois', 'Três', 'Quatro'], ans: index % 4, exp: 'Marcador de teste.',
}));

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

type Progress = Record<string, any>;
type Query = {
  table: string;
  operation: 'read' | 'update';
  columns: string;
  filters: Record<string, unknown>;
  payload?: Record<string, any>;
};
type Result = { data: any; error: any };

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value));

function journey(values: Record<string, unknown> = {}) {
  return {
    schemaVersion: 7, saveOwner: OWNER, saveRevision: 'sync-initial',
    character: 'nephros', level: 1, xp: 40, xpToNext: 200,
    correctTotal: 2, score: 100, gold: 10, lives: 3, maxLives: 3,
    difficulty: 'hard', gameStarted: true, gameOver: false,
    idx: 0, queueIds: [], recentIds: [], chestsOpened: 0,
    timestamp: CLOCK - 1000, ...values,
  };
}

function progress(save: ReturnType<typeof journey> | null): Progress {
  return {
    save, stats: { questionsAnsweredAllTime: save?.correctTotal || 0 },
    achievements: [], mastered: [], unlockedArticles: [], unlockedRefs: [],
    detailedStats: {}, acidBaseProgress: {}, srData: {}, updatedAt: new Date(CLOCK).toISOString(),
  };
}

class SharedProfile {
  row: { game_progress: Progress | null; game_progress_version: number };
  writes: Query[] = [];
  failNextWrite = false;
  simultaneousWrites: Array<{ query: Query; resolve: (result: Result) => void }> | null = null;

  constructor(initial: Progress | null) {
    this.row = { game_progress: copy(initial), game_progress_version: 0 };
  }

  handle = async (query: Query): Promise<Result> => {
    if (query.table !== 'profiles') return { data: null, error: null };
    if (query.operation === 'read') {
      return { data: query.columns.includes('game_progress') ? copy(this.row) : { is_premium: false }, error: null };
    }
    if (!Object.prototype.hasOwnProperty.call(query.payload || {}, 'game_progress')) {
      return { data: null, error: null };
    }
    this.writes.push(copy(query));
    if (this.failNextWrite) {
      this.failNextWrite = false;
      return { data: null, error: { code: 'NETWORK', message: 'Falha de conexão simulada' } };
    }
    if (this.simultaneousWrites) {
      return new Promise(resolve => {
        this.simultaneousWrites!.push({ query, resolve });
        if (this.simultaneousWrites!.length === 2) {
          const pending = this.simultaneousWrites!;
          this.simultaneousWrites = null;
          for (const entry of pending) entry.resolve(this.apply(entry.query));
        }
      });
    }
    return this.apply(query);
  };

  private apply(query: Query): Result {
    if (query.filters.id !== OWNER) return { data: null, error: { code: '42501', message: 'Conta incorreta' } };
    const expected = query.filters.game_progress_version;
    if (expected !== undefined && expected !== this.row.game_progress_version) return { data: null, error: null };
    if (expected !== undefined && query.payload?.game_progress_version !== Number(expected) + 1) {
      return { data: null, error: { code: '40001', message: 'Revisão inválida' } };
    }
    // Before the fix, an unguarded PATCH was accepted by the real endpoint.
    // Keeping that behavior here makes the stale-overwrite regression fail.
    this.row.game_progress = copy(query.payload!.game_progress);
    this.row.game_progress_version++;
    return { data: copy(this.row), error: null };
  }
}

type Device = { context: BrowserContext; page: Page };

async function openDevice(browser: Browser, baseURL: string, backend: SharedProfile, mobile: boolean,
  local: ReturnType<typeof journey> | null, hydrate = true): Promise<Device> {
  const context = await browser.newContext({
    ...(mobile ? devices['Pixel 7'] : { viewport: { width: 1280, height: 800 } }),
    baseURL, serviceWorkers: 'block', reducedMotion: 'reduce',
  });
  await context.route('**/*', route => {
    const request = route.request();
    if (new URL(request.url()).pathname === '/assets/vendor/supabase-js-2.106.2/supabase.js') return route.abort();
    if (['image', 'media', 'font'].includes(request.resourceType())) return route.abort();
    return new URL(request.url()).origin === new URL(baseURL).origin && request.method() === 'GET'
      ? route.continue() : route.abort();
  });
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.exposeBinding('__sharedProfileQuery', (_source, query: Query) => backend.handle(query));
  await context.addInitScript(() => {
    const win = window as any;
    function from(table: string) {
      const query = { table, operation: 'read', columns: '', filters: {}, payload: undefined } as any;
      let pending: Promise<any> | null = null;
      const execute = () => pending ||= win.__sharedProfileQuery(query);
      const chain: any = {
        select(columns: string) { query.columns = columns; return chain; },
        update(payload: any) { query.operation = 'update'; query.payload = payload; return chain; },
        eq(key: string, value: unknown) { query.filters[key] = value; return chain; },
        single: execute, maybeSingle: execute,
        then(resolve: any, reject: any) { return execute().then(resolve, reject); },
      };
      return chain;
    }
    win.supabase = { createClient: () => ({
      auth: {
        getSession: async () => ({ data: { session: null }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      },
      from,
    }) };
  });
  const page = await context.newPage();
  await routeTechnicalQuestionBank(page, bank);
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof (window as any)._loadProgressFromCloud === 'function');
  await page.clock.install({ time: CLOCK });
  await page.clock.pauseAt(CLOCK + 1000);
  await page.evaluate(({ owner, local, key }) => {
    (window as any).authUser = { id: owner, email: 'sync@example.test', user_metadata: { nickname: 'Teste' }, app_metadata: {} };
    if (local) {
      localStorage.setItem(key, JSON.stringify(local));
      localStorage.setItem('nefroquest-save', JSON.stringify(local));
    }
    (window as any).updateWelcomeUserBadge();
  }, { owner: OWNER, local, key: SAVE_KEY });
  if (hydrate) await load(page);
  return { context, page };
}

test('arquivos do Átrio abrem em modo de consulta e preservam o progresso ao sair', async ({page}) => {
  // A sessão deste cenário é sintética. Um INITIAL_SESSION tardio do SDK
  // real sem usuário descartaria o dono do arquivo no meio da consulta.
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/supabase.js')) return route.abort();
    return ['localhost','127.0.0.1'].includes(url.hostname) ? route.continue() : route.abort();
  });
  await routeTechnicalQuestionBank(page, bank);
  await page.goto('/jogar/', {waitUntil:'domcontentloaded'});
  await page.evaluate(save => localStorage.setItem('nefroquest-save', JSON.stringify(save)),
    journey({ schemaVersion: 6, saveOwner: null, xp: 60, score: 878, lives: 5, maxLives: 5, difficulty: 'easy', timestamp: Date.now() }));
  await page.reload({waitUntil:'domcontentloaded'});
  await page.evaluate(() => (window as any).playAsGuest());
  await expect(page.locator('#welcomeScreen')).toBeVisible();
  const archive = journey({xp:31,correctTotal:1});
  await page.evaluate(({archive,owner}) => {
    const w = window as any;
    w.authUser = {id:owner, user_metadata:{}, app_metadata:{}};
    const source = {authoritySelections:[{local:{save:archive,receipts:[]}, localAuxiliaryRaw:{}}]};
    const load = () => ({source});
    w.NQNormalProgress = {writable:true, envelope:load, authority:{load, fingerprint:()=>'', auxiliaryFingerprint:()=>''},
      exportCloud:()=>({state:{owner,save:archive}})};
    w.NQ_OWNER_CLOUD_GUARD_VERIFIED = true;
    (0,eval)('_renderLegacyTabRecovery()');
  },{archive,owner:OWNER});
  const open = page.getByRole('button',{name:'Jornadas arquivadas',exact:true});
  const before = await page.evaluate(() => localStorage.getItem('nefroquest-save'));
  await expect(open).toBeVisible();
  expect(await page.locator('#legacyTabRecovery').evaluate(el => el.clientHeight)).toBeLessThan(60);
  await open.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog',{name:'Jornadas arquivadas'});
  const entry = dialog.getByRole('button',{name:/Dr. Nephros/});
  await expect(entry).toContainText('1 acerto');
  await expect(entry).toContainText('Sem baús pendentes');
  await expect(entry).toHaveAttribute('aria-expanded','false');
  await entry.click();
  await expect(entry).toHaveAttribute('aria-expanded','true');
  await expect(dialog.getByRole('button',{name:/Confirmar restauração/})).toBeVisible();
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await entry.click();
  await expect(dialog.locator('[data-archive-preview]')).toBeEmpty();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(open).toBeFocused();
  expect(await page.evaluate(() => localStorage.getItem('nefroquest-save'))).toBe(before);
});

async function load(page: Page) {
  await page.evaluate(async () => { await (0, eval)('_loadProgressFromCloud()'); });
}

async function sync(page: Page) {
  await page.evaluate(async () => { await (0, eval)('_syncProgressToCloud()'); });
}

async function replaceLocal(page: Page, save: ReturnType<typeof journey>) {
  await page.evaluate(({ save, key }) => {
    localStorage.setItem(key, JSON.stringify(save));
    localStorage.setItem('nefroquest-save', JSON.stringify(save));
    (window as any).refreshWelcomeSave();
  }, { save, key: SAVE_KEY });
}

async function saved(page: Page) {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key) || 'null'), SAVE_KEY);
}

async function withDevices(browser: Browser, baseURL: string, mobile: boolean,
  run: (a: Page, b: Page, backend: SharedProfile) => Promise<void>, emptySecond = false) {
  const initial = journey();
  const backend = new SharedProfile(progress(initial));
  const contexts: BrowserContext[] = [];
  try {
    const a = await openDevice(browser, baseURL, backend, mobile, initial);
    contexts.push(a.context);
    const b = await openDevice(browser, baseURL, backend, mobile, emptySecond ? null : initial, !emptySecond);
    contexts.push(b.context);
    await run(a.page, b.page, backend);
  } finally {
    await Promise.all(contexts.map(context => context.close()));
  }
}

test('um aparelho parado não sobrescreve o avanço já salvo pelo outro', async ({ browser, baseURL, isMobile }) => {
  await withDevices(browser, baseURL!, isMobile, async (a, b, backend) => {
    const newer = journey({ saveRevision: 'advance-a', timestamp: CLOCK + 2000, xp: 177, correctTotal: 5, score: 1477, gold: 77 });
    await replaceLocal(a, newer);
    await sync(a);
    expect(backend.row.game_progress?.save).toMatchObject({ xp: 177, correctTotal: 5, score: 1477, gold: 77 });
    await sync(b);
    expect(backend.row.game_progress?.save).toMatchObject({ xp: 177, correctTotal: 5, score: 1477, gold: 77 });
  });
});

test('um aparelho sem jornada local não apaga a jornada da conta', async ({ browser, baseURL, isMobile }) => {
  await withDevices(browser, baseURL!, isMobile, async (_a, b, backend) => {
    const before = copy(backend.row.game_progress);
    await sync(b);
    expect(backend.row.game_progress?.save).toMatchObject({
      character: before!.save.character, xp: before!.save.xp,
      correctTotal: before!.save.correctTotal, gold: before!.save.gold,
      score: before!.save.score, lives: before!.save.lives,
    });
    expect(backend.writes.some(write => write.payload?.game_progress?.save === null)).toBe(false);
  }, true);
});

test('uma revisão remota sem save aposenta a cópia local inalterada sem ressuscitá-la', async ({ browser, baseURL, isMobile }) => {
  await withDevices(browser, baseURL!, isMobile, async (a, _b, backend) => {
    backend.row = { game_progress: {}, game_progress_version: 1 };
    await load(a);
    expect(await saved(a)).toMatchObject({ save: null });
    await expect(a.getByRole('button', { name: /Retomar jornada/ })).toBeHidden();
    await sync(a);
    expect(backend.writes.some(write => write.payload?.game_progress?.save?.character)).toBe(false);
    expect(backend.row.game_progress?.save?.character).toBeUndefined();
  });
});

test('saves remotos malformados mantêm a jornada local e suspendem o envio', async ({ browser, baseURL, isMobile }) => {
  await withDevices(browser, baseURL!, isMobile, async (a, _b, backend) => {
    const original = await saved(a);
    for (const remote of ['inválido', [], { xp: 177 }, journey({ character: 'inexistente' })]) {
      backend.row = { game_progress: { save: remote }, game_progress_version: 1 };
      await load(a);
      await sync(a);
      expect(await saved(a)).toEqual(original);
      expect(backend.writes).toHaveLength(0);
      await expect(a.locator('#cloudSyncStatus')).toContainText(/pendente|falh|conexão|não foi possível|tentar/i);
    }
  });
});

test('um save local sem checkpoint pede escolha quando a nuvem já foi esvaziada', async ({ browser, baseURL, isMobile }) => {
  await withDevices(browser, baseURL!, isMobile, async (a, _b, backend) => {
    await a.evaluate(owner => localStorage.removeItem('nefroquest-cloud:' + owner), OWNER);
    backend.row = { game_progress: {}, game_progress_version: 1 };
    await load(a);
    const dialog = a.getByRole('dialog', { name: 'Sincronização da jornada' });
    await expect(dialog).toBeVisible();
    expect(await saved(a)).toMatchObject({ xp: 40, correctTotal: 2 });
    expect(backend.writes).toHaveLength(0);
    await expect(dialog.locator('[data-cloud-summary="remote"]')).toHaveText('Sem jornada em andamento');
    await dialog.getByRole('button', { name: 'Usar jornada da nuvem', exact: true }).click();
    await expect(dialog).toBeHidden();
    expect(await saved(a)).toMatchObject({ save: null });
    await sync(a);
    expect(backend.writes.some(write => write.payload?.game_progress?.save?.character)).toBe(false);
  });
});

test('voltar ao app aberto atualiza o cartão com o avanço do outro aparelho', async ({ browser, baseURL, isMobile }) => {
  await withDevices(browser, baseURL!, isMobile, async (a, b) => {
    for (const [event, xp, correctTotal, label] of [
      ['pageshow', 177, 5, '100/200 XP'],
      ['visibilitychange', 199, 7, '140/200 XP'],
    ] as const) {
      await replaceLocal(a, journey({ saveRevision: event, timestamp: CLOCK + xp * 1000, xp, correctTotal }));
      await sync(a);
      await b.evaluate(event => {
        if (event === 'pageshow') window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
        else {
          Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
          document.dispatchEvent(new Event('visibilitychange'));
        }
      }, event);
      await b.clock.runFor(250);
      await expect(b.locator('#wsSavedXpText')).toHaveText(label);
      expect(await saved(b)).toMatchObject({ xp, correctTotal });
    }
  });
});

test('gravações concorrentes preservam cada jornada até resolver o conflito', async ({ browser, baseURL, isMobile }) => {
  await withDevices(browser, baseURL!, isMobile, async (a, b, backend) => {
    const first = journey({ saveRevision: 'concurrent-a', timestamp: CLOCK + 2000, xp: 177, correctTotal: 5, gold: 77 });
    const second = journey({ saveRevision: 'concurrent-b', timestamp: CLOCK + 3000, xp: 160, correctTotal: 6, gold: 99 });
    await replaceLocal(a, first);
    await replaceLocal(b, second);
    backend.simultaneousWrites = [];
    await Promise.all([sync(a), sync(b)]);
    expect(backend.row.game_progress_version).toBe(1);
    const winner = backend.row.game_progress!.save;
    expect([first.xp, second.xp]).toContain(winner.xp);
    const losingPage = winner.xp === first.xp ? b : a;
    await losingPage.bringToFront();
    const loser = winner.xp === first.xp ? second : first;
    expect(await saved(losingPage)).toMatchObject({ xp: loser.xp, gold: loser.gold, correctTotal: loser.correctTotal });
    const dialog = losingPage.getByRole('dialog', { name: 'Sincronização da jornada' });
    await expect(dialog).toBeVisible();
    await losingPage.setViewportSize(isMobile ? { width: 375, height: 420 } : { width: 580, height: 500 });
    await expect(dialog.locator('[data-cloud-summary="local"]')).toContainText(`${loser.correctTotal} acertos`);
    await expect(dialog.locator('[data-cloud-summary="remote"]')).toContainText(`${winner.correctTotal} acertos`);
    const layout = await dialog.evaluate(overlay => {
      const card = overlay.querySelector<HTMLElement>('.cloud-conflict-card')!;
      const bounds = card.getBoundingClientRect();
      return {
        opaqueCard: getComputedStyle(card).backgroundColor.startsWith('rgb('),
        dimmedBackdrop: getComputedStyle(overlay).backgroundColor !== 'rgba(0, 0, 0, 0)',
        coversBackground: document.elementFromPoint(1, 1) === overlay,
        fits: bounds.left > 0 && bounds.right < innerWidth && bounds.top > 0 && bounds.bottom < innerHeight,
        noHorizontalScroll: card.scrollWidth <= card.clientWidth,
      };
    });
    expect(layout).toEqual({ opaqueCard: true, dimmedBackdrop: true, coversBackground: true, fits: true, noHorizontalScroll: true });
    const chooseLocal = dialog.getByRole('button', { name: 'Usar jornada deste aparelho', exact: true });
    const chooseRemote = dialog.getByRole('button', { name: 'Usar jornada da nuvem', exact: true });
    await expect(chooseLocal).toBeVisible();
    if (isMobile) {
      await losingPage.setViewportSize({ width: 375, height: 270 });
      const card = dialog.locator('.cloud-conflict-card');
      expect(await card.evaluate(panel => panel.scrollHeight > panel.clientHeight)).toBe(true);
    }
    await expect(dialog.getByRole('heading', {name:'Sincronização da jornada'})).toBeFocused();
    await losingPage.keyboard.press('Tab');
    await expect(chooseLocal).toBeFocused();
    await expect(chooseLocal).toBeInViewport();
    await losingPage.keyboard.press('Tab');
    await expect(chooseRemote).toBeFocused();
    await chooseRemote.click();
    await expect(dialog).toBeHidden();
    const resume = losingPage.getByRole('button', { name: /Retomar jornada/ });
    await expect(resume).toBeVisible();
    await expect(resume).toBeFocused();
    expect(await saved(losingPage)).toMatchObject({ xp: winner.xp, gold: winner.gold, correctTotal: winner.correctTotal });
    expect(backend.row.game_progress!.save).toEqual(winner);
  });
});

for (const change of ['stop', 'owner'] as const) {
  test(`o conflito fecha ao ${change === 'stop' ? 'encerrar a jornada' : 'trocar de conta'} sem enviar o snapshot antigo`, async ({ browser, baseURL, isMobile }) => {
    await withDevices(browser, baseURL!, isMobile, async (a, b, backend) => {
      const first = journey({ saveRevision: 'lifecycle-a', timestamp: CLOCK + 2000, xp: 177, correctTotal: 5, gold: 77 });
      const second = journey({ saveRevision: 'lifecycle-b', timestamp: CLOCK + 3000, xp: 160, correctTotal: 6, gold: 99 });
      await replaceLocal(a, first);
      await replaceLocal(b, second);
      backend.simultaneousWrites = [];
      await Promise.all([sync(a), sync(b)]);
      const losingPage = backend.row.game_progress!.save.xp === first.xp ? b : a;
      const dialog = losingPage.getByRole('dialog', { name: 'Sincronização da jornada' });
      await expect(dialog).toBeVisible();
      const before = copy(backend.row);
      const attempts = backend.writes.length;
      await losingPage.evaluate(change => {
        if (change === 'stop') (window as any)._stopLocalJourney();
        else (window as any).authUser = {
          id: '00000000-0000-4000-8000-000000002281',
          email: 'other-sync@example.test', user_metadata: { nickname: 'Outra conta' }, app_metadata: {},
        };
      }, change);
      await expect(dialog).toHaveCount(0);
      await losingPage.clock.fastForward(12000);
      expect(backend.row).toEqual(before);
      expect(backend.writes).toHaveLength(attempts);
    });
  });
}

test('falha de envio conserva o save local e uma retentativa confirma o avanço', async ({ browser, baseURL, isMobile }) => {
  await withDevices(browser, baseURL!, isMobile, async (a, _b, backend) => {
    const next = journey({ saveRevision: 'retry-a', timestamp: CLOCK + 2000, xp: 177, correctTotal: 5 });
    await replaceLocal(a, next);
    backend.failNextWrite = true;
    await sync(a);
    expect(backend.row.game_progress?.save).toMatchObject({ xp: 40, correctTotal: 2 });
    expect(await saved(a)).toMatchObject({ xp: 177, correctTotal: 5 });
    const status = a.locator('#cloudSyncStatus');
    await expect(status).toBeVisible();
    await expect(status).toContainText(/pendente|falh|conexão|não foi possível|tentar/i);
    await sync(a);
    expect(backend.row.game_progress?.save).toMatchObject({ xp: 177, correctTotal: 5 });
    await expect(status).toContainText(/salvo|sincronizad/i);
    await expect(status).not.toContainText(/pendente|falh|não foi possível/i);
  });
});

test('escolher a jornada local permite repetir o envio após falha sem perder a alternativa remota', async ({ browser, baseURL, isMobile }) => {
  await withDevices(browser, baseURL!, isMobile, async (a, b, backend) => {
    const remote = journey({ saveRevision: 'remote-choice', timestamp: CLOCK + 2000, xp: 177, correctTotal: 5, gold: 77 });
    const local = journey({ saveRevision: 'local-choice', timestamp: CLOCK + 3000, xp: 160, correctTotal: 1, gold: 99 });
    await replaceLocal(a, remote);
    await sync(a);
    await replaceLocal(b, local);
    await sync(b);
    const dialog = b.getByRole('dialog', { name: 'Sincronização da jornada' });
    await expect(dialog).toBeVisible();
    const title = dialog.getByRole('heading', { name: 'Sincronização da jornada' });
    await expect(title).toBeFocused();
    await expect(title).toHaveCSS('outline-style', 'none');
    const chooseLocal = dialog.getByRole('button', { name: 'Usar jornada deste aparelho', exact: true });
    const chooseRemote = dialog.getByRole('button', { name: 'Usar jornada da nuvem', exact: true });
    await expect(chooseLocal).toHaveAccessibleDescription(/1 acerto · 160 XP.*3 vidas · 99 de ouro/);
    await expect(chooseRemote).toHaveAccessibleDescription(/5 acertos · 177 XP.*3 vidas · 77 de ouro/);
    await b.keyboard.press('Shift+Tab');
    await expect(chooseRemote).toBeFocused();
    await expect(chooseRemote).not.toHaveCSS('outline-style', 'none');
    await b.keyboard.press('Tab');
    await expect(chooseLocal).toBeFocused();
    await expect(chooseLocal).not.toHaveCSS('outline-style', 'none');
    backend.failNextWrite = true;
    await chooseLocal.click();
    await expect(dialog.getByRole('status')).toContainText(/não foi possível|tente novamente/i);
    await expect(chooseLocal).toBeEnabled();
    expect(backend.row.game_progress?.save).toMatchObject({ xp: remote.xp, gold: remote.gold, correctTotal: remote.correctTotal });
    expect(await saved(b)).toMatchObject({ xp: local.xp, gold: local.gold, correctTotal: local.correctTotal });
    await chooseLocal.click();
    await expect(dialog).toBeHidden();
    expect(backend.row.game_progress_version).toBe(2);
    expect(backend.row.game_progress?.save).toMatchObject({ xp: local.xp, gold: local.gold, correctTotal: local.correctTotal });
  });
});

for (const [first, second] of [['load','load'], ['load','sync'], ['sync','load'], ['sync','sync']] as const) {
  test(`falha compartilhada na mesma aba é tratada uma vez (${first} e ${second})`, async ({ browser, baseURL, isMobile }) => {
    const initial = journey();
    const backend = new SharedProfile(progress(initial));
    const {page, context} = await openDevice(browser, baseURL!, backend, isMobile, initial);
    try {
      const next = journey({saveRevision:'shared-retry', timestamp:CLOCK + 2000, xp:173, correctTotal:5});
      await replaceLocal(page, next);
      const failWrite = first === 'sync' && second === 'sync';
      const handle = backend.handle;
      let reads = 0;
      backend.failNextWrite = failWrite;
      backend.handle = async query => {
        if (query.operation === 'read' && query.columns.includes('game_progress')) {
          reads++;
          if (!failWrite && reads === 1) return {data:null, error:{code:'NETWORK'}};
        }
        return handle(query);
      };
      const result = await page.evaluate(async modes => {
        const w = window as any;
        const start = w.dataLayer.length;
        const calls = modes.map(mode => mode === 'sync' ? w._syncProgressToCloud() : w._loadProgressFromCloud());
        const settled = await Promise.allSettled(calls);
        const errors = w.dataLayer.slice(start).filter((e:any) => e[0] === 'event' &&
          ['error_cloud_load','error_cloud_sync'].includes(e[1])).map((e:any) => e[1]);
        return {settled, errors};
      }, [first, second]);
      expect(result).toEqual({
        settled: [{status:'fulfilled', value:false}, {status:'fulfilled', value:false}],
        errors: [failWrite ? 'error_cloud_sync' : 'error_cloud_load'],
      });
      expect(reads).toBe(1);
      expect(backend.writes).toHaveLength(failWrite ? 1 : 0);
      expect(backend.row.game_progress_version).toBe(0);
      expect(backend.row.game_progress?.save).toEqual(initial);
      expect(await saved(page)).toEqual(next);
      await expect(page.locator('#cloudSyncStatus')).toContainText('pendente');
      await sync(page);
      expect(backend.row.game_progress?.save).toEqual(next);
      expect(backend.row.game_progress_version).toBe(1);
      expect(backend.writes).toHaveLength(failWrite ? 2 : 1);
      await expect(page.locator('#cloudSyncStatus')).toHaveText('Salvo na nuvem');
    } finally { await context.close(); }
  });
}

// A failed local read must never become an upload of empty progress.
test('acesso ao progresso indisponível interrompe a sincronização antes da rede', async ({browser, baseURL, isMobile}) => {
  const initial = journey();
  const backend = new SharedProfile(progress(initial));
  const { page, context } = await openDevice(browser, baseURL!, backend, isMobile, initial);
  try {
    let queries = 0;
    const handle = backend.handle;
    backend.handle = async query => { queries++; return handle(query); };
    const result = await page.evaluate(async key => {
      const w = window as any;
      const get = Storage.prototype.getItem;
      const outcomes: unknown[] = [];
      try {
        Storage.prototype.getItem = function(k: string) {
          if (k === key) throw new DOMException('simulated', 'SecurityError');
          return get.call(this, k);
        };
        const [attempt] = await Promise.allSettled([w._syncProgressToCloud()]);
        outcomes.push(attempt.status === 'fulfilled' ? attempt.value : 'rejected');
      } finally { Storage.prototype.getItem = get; }
      const previous = w.NQNormalProgress;
      const durable = w.NQ_DURABLE_PROGRESS;
      try {
        w.NQ_DURABLE_PROGRESS = true;
        w.NQNormalProgress = {writable: false, release: async () => { throw new Error('simulated'); }};
        const [attempt] = await Promise.allSettled([w._loadProgressFromCloud()]);
        outcomes.push(attempt.status === 'fulfilled' ? attempt.value : 'rejected');
      } finally {
        w.NQNormalProgress = previous;
        w.NQ_DURABLE_PROGRESS = durable;
      }
      return outcomes;
    }, SAVE_KEY);
    expect(result).toEqual([undefined, false]);
    expect(queries).toBe(0);
    expect(await saved(page)).toEqual(initial);
    expect(backend.row.game_progress?.save).toEqual(initial);
    await load(page);
    expect(queries).toBe(1);
  } finally { await context.close(); }
});

test('falha de leitura durante a resposta da nuvem preserva a jornada mais recente do aparelho', async ({browser, baseURL, isMobile}) => {
  const initial = journey();
  const backend = new SharedProfile(progress(initial));
  const { page, context } = await openDevice(browser, baseURL!, backend, isMobile, initial);
  try {
    const next = journey({saveRevision:'indisponivel', timestamp:CLOCK + 2000, xp:173, correctTotal:5});
    await replaceLocal(page, next);
    const result = await page.evaluate(async key => {
      const w = window as any;
      const get = Storage.prototype.getItem;
      try {
        // The initial guard ran with working storage. Fail only after the request started.
        const reading = w._loadProgressFromCloud();
        Storage.prototype.getItem = function(k: string) {
          if (k === key) throw new DOMException('simulated', 'SecurityError');
          return get.call(this, k);
        };
        return await reading;
      } finally { Storage.prototype.getItem = get; }
    }, SAVE_KEY);
    expect(await saved(page)).toEqual(next);
    expect(result).toBe(false);
    expect(backend.row.game_progress?.save).toEqual(initial);
    expect(backend.writes).toHaveLength(0);
    await sync(page);
    expect(backend.row.game_progress?.save).toEqual(next);
    expect(backend.writes).toHaveLength(1);
  } finally { await context.close(); }
});
