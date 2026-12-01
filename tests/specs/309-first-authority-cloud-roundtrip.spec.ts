import { test, expect, devices, type Browser, type BrowserContext, type Page } from '@playwright/test';
import type { Server } from 'node:http';
import { startNormalCharacter } from '../helpers/pilot';
import { routeTechnicalQuestionBank } from '../helpers/technical-question-bank';

const { createLocalServer } = require('../helpers/local-static-server.cjs');
const { fingerprint } = require('../../js/cloud-authority.js');
const OWNER = '00000000-0000-4000-8000-000000003090';
const CLOCK = Date.UTC(2026, 11, 1, 12);
const bank = Array.from({ length: 120 }, (_, index) => ({
  qid: `cloud-roundtrip-${index}`, t: 'Sincronização técnica', cat: 'geral',
  q: `Marcador técnico ${index}`, opts: ['Um', 'Dois', 'Três', 'Quatro'],
  ans: index % 4, exp: 'Marcador exclusivamente técnico.',
  diff: ['easy', 'medium', 'hard'][index % 3], refs: [],
}));
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value));
type Query = { table: string; columns: string; payload?: any; filters: Record<string, unknown> };
type Result = { data: any; error: any };

class SharedAccount {
  row = { game_progress: null as any, game_progress_version: 0 };
  writes: Query[] = [];
  emptyResponse: (() => void) | null = null;

  async query(query: Query): Promise<Result> {
    if (query.table !== 'profiles') return { data: [], error: null };
    if (!query.payload) return {
      data: query.columns.includes('game_progress') ? copy(this.row) : { is_premium: false }, error: null,
    };
    if (!Object.hasOwn(query.payload, 'game_progress')) return { data: null, error: null };
    this.writes.push(copy(query));
    if (query.filters.id !== OWNER) return { data: null, error: { code: '42501' } };
    if (query.filters.game_progress_version !== this.row.game_progress_version ||
        query.payload.game_progress_version !== this.row.game_progress_version + 1) {
      return { data: null, error: { code: 'PT409' } };
    }
    const previous = this.row.game_progress?.ownerAuthority;
    const next = query.payload.game_progress.ownerAuthority;
    if (!next || next.state.owner !== OWNER ||
        (previous && next.base !== fingerprint(previous.state))) {
      return { data: null, error: { code: 'PT409' } };
    }
    this.row = copy(query.payload);
    const response = { data: { game_progress_version: this.row.game_progress_version }, error: null };
    if (this.row.game_progress_version === 1) {
      expect(next.state).toMatchObject({ save: null, resetEpoch: 0, tombstone: { reason: 'empty', epoch: 0 } });
      // The server has committed the empty account. Only its response is late.
      return new Promise(resolve => { this.emptyResponse = () => resolve(response); });
    }
    return response;
  }
}

let server: Server;
let origin: string;
test.beforeAll(async () => {
  server = createLocalServer();
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Local audit server has no port');
  origin = `http://127.0.0.1:${address.port}`;
});
test.afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
});

async function device(browser: Browser, account: SharedAccount, mobile: boolean) {
  const context = await browser.newContext({
    ...(mobile ? devices['Pixel 7'] : { viewport: { width: 1280, height: 800 } }),
    baseURL: origin, serviceWorkers: 'block', reducedMotion: 'reduce',
  });
  const errors: string[] = [];
  context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    if (url.pathname.includes('/assets/vendor/supabase-')) return route.abort();
    if (url.origin !== origin || request.method() !== 'GET') return route.abort();
    if (['font', 'media'].includes(request.resourceType())) return route.abort();
    if (request.resourceType() === 'image') return route.fulfill({ contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"/>' });
    return route.continue();
  });
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.exposeBinding('__accountQuery', (_source, query: Query) => account.query(query));
  await context.addInitScript(owner => {
    if (location.protocol !== 'http:') return;
    const win = window as any;
    win.NQ_DURABLE_PROGRESS = true;
    win.NQ_OWNER_CLOUD_GUARD_VERIFIED = true;
    const user = { id: owner, email: 'roundtrip@example.test', user_metadata: { nickname: 'Teste' }, app_metadata: {} };
    const from = (table: string) => {
      const query: any = { table, columns: '', filters: {} };
      let pending: Promise<any> | undefined;
      const execute = () => pending ||= win.__accountQuery(query);
      const chain: any = {
        select(columns: string) { query.columns = columns; return chain; },
        eq(key: string, value: unknown) { query.filters[key] = value; return chain; },
        update(payload: any) { query.payload = payload; return chain; },
        upsert() { return chain; }, insert() { return chain; }, order() { return chain; }, limit() { return chain; },
        single: execute, maybeSingle: execute,
        then(resolve: any, reject: any) { return execute().then(resolve, reject); },
      };
      return chain;
    };
    localStorage.setItem('pwa-dismissed', '1');
    win.supabase = { createClient: () => ({
      from, rpc: async () => ({ data: null, error: null }),
      auth: {
        getSession: async () => ({ data: { session: { user } }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      },
    }) };
  }, OWNER);
  const page = await context.newPage();
  await routeTechnicalQuestionBank(page, bank);
  await page.clock.install({ time: CLOCK });
  await page.goto('/jogar/', { waitUntil: 'load' });
  await expect(page.locator('#welcomeScreen')).toBeVisible();
  return { context, page, errors };
}

async function envelope(page: Page) {
  return page.evaluate(() => (window as any).NQNormalProgress.envelope());
}

async function answerThroughUI(page: Page) {
  if (await page.evaluate(() => (0, eval)('state.answered'))) await page.locator('#nextBtn').click();
  await page.waitForFunction(() => (0, eval)('!!state.current && !state.answered && !_loadingNextQuestion'));
  const index = await page.evaluate(() => (0, eval)('state.current.a'));
  await page.locator('#options .option').nth(index).click();
  await page.waitForFunction(() => (0, eval)('state.answered && !_pilotAnswerTransaction'));
}

test('a confirmação vazia atrasada preserva o avanço e permite ida e volta entre dois aparelhos', async ({ browser, isMobile }, info) => {
  const account = new SharedAccount();
  const contexts: BrowserContext[] = [];
  try {
    const first = await device(browser, account, isMobile);
    contexts.push(first.context);
    await expect(first.page.locator('#cloudSyncStatus')).toContainText(/Salvo neste aparelho|Salvo na nuvem/);
    await first.page.clock.fastForward(2200);
    await expect.poll(() => !!account.emptyResponse).toBe(true);
    const empty = copy(account.row);
    await startNormalCharacter(first.page, 'nephros', 'easy');
    await answerThroughUI(first.page);
    const earned = await envelope(first.page);
    expect(earned.save.correctTotal).toBe(1);
    expect(earned.save.saveOwner).toBe(OWNER);
    account.emptyResponse!();
    await first.page.waitForFunction(() => (0, eval)('_cloudWriteFlight === null'));
    await first.page.clock.fastForward(10500);
    await expect.poll(() => account.row.game_progress?.ownerAuthority.state.save?.correctTotal).toBe(1);
    await expect(first.page.locator('#cloudProgressConflict')).toHaveCount(0);
    const preserved = (await envelope(first.page)).save;
    expect(preserved).toEqual({ ...earned.save, timestamp: expect.any(Number), saveRevision: expect.any(String) });
    expect(account.row.game_progress.ownerAuthority.base).toBe(fingerprint(empty.game_progress.ownerAuthority.state));
    expect(account.writes[1].filters.game_progress_version).toBe(1);
    expect(account.row.game_progress.ownerAuthority.transitionPath[0]).toEqual(empty.game_progress.ownerAuthority.state);
    expect(account.row.game_progress.ownerAuthority.transitionPath.at(-1).save).toEqual(preserved);

    const second = await device(browser, account, !isMobile);
    contexts.push(second.context);
    await expect(second.page.locator('#welcomeContinueBtn')).toBeVisible();
    await second.page.locator('#welcomeContinueBtn').click();
    await expect(second.page.locator('#mainApp')).toBeVisible();
    const imported = await envelope(second.page);
    expect(imported.save.journeyId).toBe(earned.save.journeyId);
    expect(imported.save.correctTotal).toBe(1);
    expect(imported.collections).toEqual(earned.collections);
    await answerThroughUI(second.page);
    await second.page.clock.fastForward(10500);
    await expect.poll(() => account.row.game_progress.ownerAuthority.state.save.correctTotal).toBe(2);
    const advanced = await envelope(second.page);
    await first.page.locator('[data-action="goToWelcomeFromGame"]:visible').first().click();
    await first.page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
    await expect.poll(async () => (await envelope(first.page)).save.correctTotal).toBe(2);
    await expect(first.page.locator('#cloudProgressConflict')).toHaveCount(0);
    await first.page.locator('#welcomeContinueBtn').click();
    await expect(first.page.locator('#mainApp')).toBeVisible();
    const returned = await envelope(first.page);
    for (const field of ['journeyId', 'saveOwner', 'character', 'correctTotal', 'gold', 'score', 'xp', 'lives', 'currentQuestionId']) {
      expect(returned.save[field], field).toEqual(advanced.save[field]);
    }
    await expect(first.page.locator('#score')).toHaveText(String(advanced.save.score));
    await expect(first.page.locator('#gold')).toHaveText(String(advanced.save.gold));
    expect(returned.collections).toEqual(advanced.collections);
    expect(first.errors).toEqual([]);
    expect(second.errors).toEqual([]);
    await info.attach('two-device-authority-roundtrip', { contentType: 'application/json',
      body: JSON.stringify({ firstMobile: isMobile, empty, earned, imported, advanced, returned,
        writes: account.writes.map(query => ({ expected: query.filters.game_progress_version,
          saved: query.payload.game_progress_version, correct: query.payload.game_progress.ownerAuthority.state.save?.correctTotal })) }) });
  } finally {
    account.emptyResponse?.();
    await Promise.all(contexts.map(context => context.close()));
  }
});
