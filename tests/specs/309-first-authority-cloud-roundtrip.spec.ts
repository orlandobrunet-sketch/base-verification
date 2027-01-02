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
  readGate: Promise<void> | null = null;

  async query(query: Query): Promise<Result> {
    if (query.table !== 'profiles') return { data: [], error: null };
    if (!query.payload) {
      if (query.columns.includes('game_progress')) await this.readGate;
      return { data: query.columns.includes('game_progress') ? copy(this.row) : { is_premium: false }, error: null };
    }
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

type LegacySeed = { save: Record<string, unknown>; articles: number[]; knowledge: number };

async function device(browser: Browser, account: SharedAccount, mobile: boolean, legacySeed: LegacySeed | null = null,
  cloudReadGate: Promise<void> | null = null) {
  // Firefox aceita toque e tela estreita, mas não a emulação isMobile do Chromium.
  const phone = browser.browserType().name() === 'firefox'
    ? { viewport: devices['Pixel 7'].viewport, hasTouch: true }
    : devices['Pixel 7'];
  const context = await browser.newContext({
    ...(mobile ? phone : { viewport: { width: 1280, height: 800 } }),
    baseURL: origin, serviceWorkers: 'block', reducedMotion: 'reduce',
    // Este servidor local usa outra porta, fora da origem do projeto Playwright.
    storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: 'nq-experience-v1', value: 'journey' }] }] },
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
  await context.exposeBinding('__accountQuery', async (_source, query: Query) => {
    if (!query.payload && query.columns.includes('game_progress')) await cloudReadGate;
    return account.query(query);
  });
  await context.addInitScript(({ owner, legacySeed }) => {
    if (location.protocol !== 'http:') return;
    const win = window as any;
    win.NQ_DURABLE_PROGRESS = true;
    win.NQ_OWNER_CLOUD_GUARD_VERIFIED = true;
    if (legacySeed && !sessionStorage.getItem('roundtrip-legacy-seeded')) {
      sessionStorage.setItem('roundtrip-legacy-seeded', '1');
      const raw = JSON.stringify(legacySeed.save);
      localStorage.setItem('nefroquest-save-v7', raw);
      localStorage.setItem('nefroquest-save', raw);
      localStorage.setItem('unlockedArticles', JSON.stringify(legacySeed.articles));
      localStorage.setItem('nefroquest_total_accumulated_knowledge', String(legacySeed.knowledge));
    }
    const user = { id: owner, email: 'roundtrip@example.test', user_metadata: { nickname: 'Teste' }, app_metadata: {} };
    const from = (table: string) => {
      const query: any = { table, columns: '', filters: {} };
      let pending: Promise<any> | undefined;
      // The in-memory backend is a browser binding, so Playwright's network
      // switch alone would still let it receive queries while disconnected.
      const execute = () => pending ||= (navigator.onLine
        ? win.__accountQuery(query)
        : Promise.resolve({ data: null, error: { message: 'Offline' } }));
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
  }, { owner: OWNER, legacySeed });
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

async function waitForScheduledSync(page: Page) {
  // Executa a gravação local (500 + 300 ms) antes de avançar o prazo da nuvem.
  // Um salto único pode reagendar o envio no fim do próprio salto no WebKit.
  await page.clock.runFor(1000);
  await page.clock.fastForward(10500);
}

async function readBeforeAnswer(page: Page, account: SharedAccount) {
  if (await page.evaluate(() => (0, eval)('state.answered'))) await page.locator('#nextBtn').click();
  await page.waitForFunction(() => (0, eval)('!!state.current && !state.answered && !_loadingNextQuestion'));
  const id = await page.evaluate(() => (0, eval)('state.current.id'));
  await waitForScheduledSync(page);
  // A apresentação pode ter sido enviada antes mesmo de a tela ficar visível.
  await expect.poll(() => account.row.game_progress.ownerAuthority.state.save).toMatchObject({
    questionPresentation: { id }, answered: false, questionAnswer: null,
  });
  await page.waitForFunction(() => (0, eval)('_cloudWriteFlight === null'));
}

async function answerThroughUI(page: Page) {
  if (await page.evaluate(() => (0, eval)('state.answered'))) await page.locator('#nextBtn').click();
  await page.waitForFunction(() => (0, eval)('!!state.current && !state.answered && !_loadingNextQuestion'));
  const index = await page.evaluate(() => (0, eval)('state.current.a'));
  await page.locator('#options .option').nth(index).click();
  await page.waitForFunction(() => (0, eval)('state.answered && !_pilotAnswerTransaction'));
}

async function expectFreshThirdDevice(browser: Browser, account: SharedAccount, mobile: boolean, advanced: any, contexts: BrowserContext[]) {
  const revision = account.row.game_progress_version;
  const countWrites = account.writes.length;
  const third = await device(browser, account, mobile);
  contexts.push(third.context);
  await expect(third.page.locator('#welcomeContinueBtn')).toBeVisible();
  await expect(third.page.locator('#cloudProgressConflict')).toHaveCount(0);
  await third.page.clock.fastForward(3000);
  expect(account.row.game_progress_version).toBe(revision);
  expect(account.writes).toHaveLength(countWrites);
  await third.page.locator('#welcomeContinueBtn').click();
  await expect(third.page.locator('#mainApp')).toBeVisible();
  const restored = await envelope(third.page);
  for (const field of ['journeyId', 'saveOwner', 'character', 'correctTotal', 'gold', 'score', 'xp', 'lives', 'currentQuestionId']) {
    expect(restored.save[field], field).toEqual(advanced.save[field]);
  }
  expect(restored.collections).toEqual(advanced.collections);
  expect(restored.receipts).toEqual(advanced.receipts);
  expect(restored.source.authoritySelections).toBeUndefined();
  expect(restored.source.cloudSyncHold).toBeUndefined();
  expect(third.errors).toEqual([]);
  await answerThroughUI(third.page);
  await third.page.clock.fastForward(10500);
  await expect.poll(() => account.row.game_progress.ownerAuthority.state.save.correctTotal).toBe(3);
  expect(account.row.game_progress.ownerAuthority.state.save.journeyId).toBe(advanced.save.journeyId);
}

test('o Átrio sem jornada não pede histórico e uma leitura interrompida pode ser repetida sem duplicação', async ({ browser, isMobile }) => {
  const account = new SharedAccount();
  const { page, context, errors } = await device(browser, account, isMobile);
  try {
    await page.waitForFunction(() => (window as any).NQNormalProgress?.writable && (0, eval)('_cloudReadFlight === null'));
    await page.clock.fastForward(2200);
    await expect.poll(() => !!account.emptyResponse).toBe(true);
    account.emptyResponse!();
    await page.waitForFunction(() => (0, eval)('_cloudWriteFlight === null'));
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => (window as any).NQNormalProgress?.writable && (0, eval)('_cloudReadFlight === null'));
    await page.evaluate(() => (window as any)._loadTopicIndex());
    expect(await page.evaluate(() => (window as any).NQQuestionRevisionHistory)).toBeUndefined();
    const history = '**/data/question-revision-history.js*';
    let requests = 0;
    page.on('request', request => { if (request.url().includes('/data/question-revision-history.js')) requests++; });
    await page.route(history, route => route.abort(), { times: 1 });
    const result = await page.evaluate(async () => {
      const w = window as any;
      const first = await Promise.allSettled([w._loadTopics(), w._loadTopics()]);
      const published = !!w.questionRevisionCatalog;
      await Promise.all([w._loadTopics(), w._loadTopics()]);
      return { first: first.map(r => r.status), published, ready: !!w.questionRevisionCatalog };
    });
    expect(result).toEqual({ first: ['rejected', 'rejected'], published: false, ready: true });
    expect(requests).toBe(2);
    expect((await envelope(page)).save).toBeNull();
    expect(errors).toEqual([]);
  } finally {
    account.emptyResponse?.();
    await context.close();
  }
});

test('uma jornada independente é arquivada e o login continua na conta sem caixa de escolha', async ({browser, isMobile}) => {
  const account = new SharedAccount();
  const contexts: BrowserContext[] = [];
  try {
    const cloud = await device(browser, account, !isMobile);
    contexts.push(cloud.context);
    await expect(cloud.page.locator('#cloudSyncStatus')).toContainText(/Salvo neste aparelho|Salvo na nuvem|Salvando na nuvem/);
    await cloud.page.clock.fastForward(2200);
    await expect.poll(() => !!account.emptyResponse).toBe(true);
    account.emptyResponse!();
    await cloud.page.waitForFunction(() => (0, eval)('_cloudWriteFlight === null'));
    await startNormalCharacter(cloud.page, 'nephros', 'easy');
    await answerThroughUI(cloud.page);
    await waitForScheduledSync(cloud.page);
    await expect.poll(() => account.row.game_progress?.ownerAuthority.state.save?.correctTotal).toBe(1);
    await cloud.page.goto('about:blank');
    const before = copy(account.row);
    const writes = account.writes.length;
    const local = await device(browser, account, isMobile, {
      save: {
        schemaVersion: 7, saveOwner: OWNER, journeyId: 'local-309',
        character: 'nephros', difficulty: 'easy', level: 1, xp: 104, xpToNext: 200,
        correctTotal: 3, score: 265, gold: 143, lives: 4, maxLives: 5,
        gameStarted: true, gameOver: false, answered: false, classBenefits: null,
        currentQuestionId: bank[0].qid, queueIds: bank.map(question => question.qid), idx: 1,
        recentIds: [bank[0].qid], chestsOpened: 0, timestamp: CLOCK - 1000,
      },
      articles: [3], knowledge: 5,
    });
    contexts.push(local.context);
    const {page} = local;
    const dialog = page.locator('#cloudProgressConflict');
    await expect.poll(async () => (await envelope(page)).save?.correctTotal).toBe(1);
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('#legacyTabRecoveryArchives')).toBeVisible();
    const key = 'nefroquest-active-journey-v1:' + OWNER;
    await page.reload({waitUntil:'load'});
    await page.waitForFunction(() => (0, eval)('_cloudReadFlight === null'));
    await expect(dialog).toHaveCount(0);
    const adopted = await envelope(page);
    expect(adopted.save).toEqual(before.game_progress.ownerAuthority.state.save);
    expect(await page.evaluate(k => localStorage.getItem(k), key)).toBeNull();
    expect(adopted.source.authoritySelections).toHaveLength(1);
    expect(JSON.stringify(adopted.source.authoritySelections)).toContain('local-309');
    await page.locator('#legacyTabRecoveryArchives').click();
    await page.locator('.archive-entry').first().click();
    await page.getByRole('button',{name:'Confirmar restauração deste arquivo'}).click();
    await expect(dialog).toBeVisible();
    await dialog.locator('[data-cloud-choice="local"]').click();
    await expect(dialog).toHaveCount(0);
    expect((await envelope(page)).save).toMatchObject({journeyId:'local-309',xp:104,correctTotal:3});
    await page.reload({waitUntil:'load'});
    await page.waitForFunction(() => (0, eval)('_cloudReadFlight === null'));
    await expect(dialog).toHaveCount(0);
    expect((await envelope(page)).save).toMatchObject({journeyId:'local-309',xp:104,correctTotal:3});
    expect(account.writes).toHaveLength(writes);
    expect(account.row.game_progress).toEqual(before.game_progress);
    expect(local.errors).toEqual([]);
  } finally {
    account.emptyResponse?.();
    await Promise.all(contexts.map(context => context.close()));
  }
});

test('restaurar uma jornada após falha do histórico exige nova confirmação e preserva o progresso', async ({ browser, isMobile }) => {
  const account = new SharedAccount();
  const contexts: BrowserContext[] = [];
  let releaseRead = () => {};
  const readGate = new Promise<void>(resolve => { releaseRead = resolve; });
  try {
    const first = await device(browser, account, isMobile);
    contexts.push(first.context);
    await expect(first.page.locator('#cloudSyncStatus')).toContainText(/Salvo neste aparelho|Salvo na nuvem|Salvando na nuvem/);
    await first.page.clock.fastForward(2200);
    await expect.poll(() => !!account.emptyResponse).toBe(true);
    account.emptyResponse!();
    await first.page.waitForFunction(() => (0, eval)('_cloudWriteFlight === null'));
    await startNormalCharacter(first.page, 'nephros', 'easy');
    await answerThroughUI(first.page);
    await waitForScheduledSync(first.page);
    await expect.poll(() => account.row.game_progress?.ownerAuthority.state.save?.correctTotal).toBe(1);
    await first.page.goto('about:blank');
    const before = copy(account.row);

    const second = await device(browser, account, !isMobile, null, readGate);
    contexts.push(second.context);
    const { page } = second;
    await page.waitForFunction(() => (0, eval)('_cloudReadFlight !== null'));
    // O teclado não inicia a preparação antecipada de pointerdown. A leitura
    // da nuvem, por si só, deve validar a pergunta antes de restaurá-la.
    await page.route('**/data/question-revision-history.js*', route => route.abort(), { times: 1 });
    await page.locator('#welcomeScreen [data-action="startNewFromWelcome"]').press('Enter');
    const selected = page.locator('#diffSelectorOverlay [data-diff-key="hard"][role="radio"]');
    const confirm = page.locator('#diffConfirmBtn');
    await selected.click();
    await expect(page.locator('#diffSelectorWarning')).toBeHidden();
    await confirm.click();
    await expect(confirm).toHaveAttribute('aria-busy', 'true');
    releaseRead();
    await expect(confirm).not.toHaveAttribute('aria-busy', 'true');
    await expect(page.locator('#charSelectModal')).toBeHidden();
    expect((await envelope(page)).save).toBeNull();
    expect(account.row).toEqual(before);

    await confirm.click();
    await expect(page.locator('#diffSelectorWarning')).toBeVisible();
    await expect(selected).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('#welcomeScreen')).toHaveAttribute('inert', '');
    await expect(page.locator('#charSelectModal')).toBeHidden();
    expect((await envelope(page)).save).toEqual(before.game_progress.ownerAuthority.state.save);
    await confirm.click();
    await expect(page.locator('#charSelectModal')).toBeVisible();
    expect(await page.evaluate(() => (window as any)._pendingDiff)).toBe('hard');
    expect(account.row).toEqual(before);
    expect([...first.errors, ...second.errors]).toEqual([]);
  } finally {
    releaseRead();
    account.emptyResponse?.();
    await Promise.all(contexts.map(context => context.close()));
  }
});

test('um baú obtido no primeiro aparelho e aberto sem rede no segundo volta consumido uma única vez', async ({ browser, isMobile }) => {
  test.setTimeout(60_000);
  const account = new SharedAccount();
  const contexts: BrowserContext[] = [];
  const cloud = () => account.row.game_progress?.ownerAuthority.state;
  try {
    const first = await device(browser, account, isMobile);
    contexts.push(first.context);
    await first.page.clock.fastForward(2200);
    await expect.poll(() => !!account.emptyResponse).toBe(true);
    account.emptyResponse!();
    await first.page.waitForFunction(() => (0, eval)('_cloudWriteFlight === null'));
    await startNormalCharacter(first.page, 'nephros', 'easy');
    const milestone = first.page.locator('#goldMilestonePopup .nqgold-primary');
    await first.page.addLocatorHandler(milestone, () => milestone.click());
    for (let i = 0; i < 5; i++) {
      await answerThroughUI(first.page);
      await first.page.clock.runFor(1000);
    }
    await first.page.clock.fastForward(10500);
    await expect.poll(() => cloud()?.receipts[0]?.phase).toBe('earned');
    await first.page.waitForFunction(() => (0, eval)('_cloudWriteFlight === null'));
    const pending = cloud();
    expect(pending.receipts).toHaveLength(1);
    expect(pending.save.correctTotal).toBe(5);
    await first.page.goto('about:blank');

    const second = await device(browser, account, !isMobile);
    contexts.push(second.context);
    await second.page.locator('#welcomeContinueBtn').click();
    await expect(second.page.locator('#autoChestPopup')).toBeVisible();
    expect((await envelope(second.page)).receipts).toEqual(pending.receipts);
    await second.context.setOffline(true);
    await second.page.waitForFunction(() => !navigator.onLine);
    await second.page.locator('#autoChestPopup .nqch-trigger').click();
    await expect(second.page.locator('#autoChestPopup')).toHaveCount(0);
    if (await second.page.locator('#ecpKeep').isVisible()) await second.page.locator('#ecpKeep').click();
    await expect.poll(async () => (await envelope(second.page)).receipts[0]?.phase).toBe('consumed');
    const redeemed = await envelope(second.page);
    expect(redeemed.receipts).toMatchObject([{ id: pending.receipts[0].id, phase: 'consumed' }]);
    expect(redeemed.save.score).toBeGreaterThan(pending.save.score);
    await second.page.clock.fastForward(10500);
    await second.page.waitForFunction(() => (0, eval)('_cloudWriteFlight === null'));
    expect(cloud()).toEqual(pending);
    await second.context.setOffline(false);
    await expect.poll(() => cloud()?.receipts).toEqual(redeemed.receipts);
    await second.page.waitForFunction(() => (0, eval)('_cloudWriteFlight === null'));
    expect(cloud().save.score).toBe(redeemed.save.score);

    await first.page.goto('/jogar/', { waitUntil: 'load' });
    await first.page.locator('#welcomeContinueBtn').click();
    await expect(first.page.locator('#mainApp')).toBeVisible();
    await first.page.clock.runFor(2000);
    await expect(first.page.locator('#autoChestPopup, #cloudProgressConflict')).toHaveCount(0);
    const restored = await envelope(first.page);
    expect(restored.receipts).toEqual(redeemed.receipts);
    expect(restored.collections).toEqual(redeemed.collections);
    for (const field of ['journeyId', 'saveOwner', 'correctTotal', 'gold', 'score', 'xp', 'lives', 'equipment', 'chestsOpened', 'currentQuestionId']) {
      expect(restored.save[field], field).toEqual(redeemed.save[field]);
    }
    expect([...first.errors, ...second.errors]).toEqual([]);
  } finally {
    account.emptyResponse?.();
    await Promise.all(contexts.map(context => context.close()));
  }
});

test('a confirmação vazia atrasada preserva o avanço e permite ida e volta entre dois aparelhos', async ({ browser, isMobile }, info) => {
  const account = new SharedAccount();
  const contexts: BrowserContext[] = [];
  try {
    const first = await device(browser, account, isMobile);
    contexts.push(first.context);
    // Em um navegador mais lento o primeiro envio pode ter começado antes
    // desta leitura. A resposta só é liberada pelo teste após o primeiro acerto.
    const syncStatus = first.page.locator('#cloudSyncStatus');
    await expect(syncStatus).toContainText(/Salvo neste aparelho|Salvo na nuvem|Salvando na nuvem/);
    await first.page.clock.fastForward(2200);
    await expect.poll(() => !!account.emptyResponse).toBe(true);
    await expect(syncStatus).toContainText('Salvando na nuvem');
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
    if (isMobile) await readBeforeAnswer(second.page, account);
    const beforeAnswer = copy(account.row);
    await answerThroughUI(second.page);
    await waitForScheduledSync(second.page);
    await expect.poll(() => account.row.game_progress.ownerAuthority.state.save.correctTotal).toBe(2);
    if (isMobile) {
      expect(beforeAnswer.game_progress.ownerAuthority.state.save.correctTotal).toBe(1);
      expect(account.row.game_progress_version).toBe(beforeAnswer.game_progress_version + 1);
      expect(account.row.game_progress.ownerAuthority.base).toBe(fingerprint(beforeAnswer.game_progress.ownerAuthority.state));
    }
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
    await expectFreshThirdDevice(browser, account, !isMobile, advanced, contexts);
    await info.attach('two-device-authority-roundtrip', { contentType: 'application/json',
      body: JSON.stringify({ firstMobile: isMobile, empty, earned, imported, advanced, returned,
        writes: account.writes.map(query => ({ expected: query.filters.game_progress_version,
          saved: query.payload.game_progress_version, correct: query.payload.game_progress.ownerAuthority.state.save?.correctTotal })) }) });
  } finally {
    account.emptyResponse?.();
    await Promise.all(contexts.map(context => context.close()));
  }
});

for (const remoteVersion of [1, 2]) test(`a primeira migração de uma jornada ativa conserva o progresso ao publicar na conta vazia e trocar de aparelho${remoteVersion === 2 ? ' (raiz vazia repetida, revisão 2)' : ''}`, async ({ browser, isMobile }, info) => {
  const account = new SharedAccount();
  const virgin = { format: 'nq-owner-authority-v1', base: null as string | null, state: {
    protocol: 1, owner: OWNER, resetEpoch: 0, save: null,
    collections: { articles: [], knowledge: 0 }, receipts: [], tombstone: { reason: 'empty', epoch: 0 },
  } };
  if (remoteVersion === 2) virgin.base = JSON.stringify(virgin.state);
  account.row = { game_progress: { ownerAuthority: virgin }, game_progress_version: remoteVersion };
  let releaseRead = () => {};
  account.readGate = new Promise<void>(resolve => { releaseRead = resolve; });
  let releaseMobileRead = () => {};
  const mobileReadGate = new Promise<void>(resolve => { releaseMobileRead = resolve; });
  const seed: LegacySeed = {
    save: {
      schemaVersion: 7, saveOwner: OWNER, journeyId: 'migrated-roundtrip-309',
      character: 'nephros', difficulty: 'easy', level: 1, xp: 31, xpToNext: 200,
      correctTotal: 1, score: 100, gold: 10, lives: 5, maxLives: 5,
      gameStarted: true, gameOver: false, answered: false, classBenefits: null,
      currentQuestionId: bank[0].qid, queueIds: bank.map(question => question.qid), idx: 1,
      recentIds: [bank[0].qid], chestsOpened: 0, timestamp: CLOCK - 1000,
    },
    articles: [3], knowledge: 5,
  };
  const contexts: BrowserContext[] = [];
  try {
    let second: Awaited<ReturnType<typeof device>> | undefined;
    if (remoteVersion === 2) {
      second = await device(browser, account, !isMobile, null, mobileReadGate);
      contexts.push(second.context);
      await second.page.waitForFunction(() => (window as any).NQNormalProgress?.writable);
      expect(await second.page.evaluate(() => (window as any).NQNormalProgress.exportCloud().state)).toEqual(virgin.state);
      await expect(second.page.locator('#welcomeContinueBtn')).toBeHidden();
    }
    const first = await device(browser, account, isMobile, seed);
    contexts.push(first.context);
    await first.page.waitForFunction(() => (window as any).NQNormalProgress?.writable);
    const migrated = await envelope(first.page);
    expect(migrated.resetEpoch).toBe(0);
    expect(migrated.source.transitionJournal).toBeUndefined();
    expect(migrated.save).toMatchObject(seed.save);
    expect(migrated.collections).toEqual({ articles: [3], knowledge: 5 });
    releaseRead();
    await first.page.waitForFunction(() => (0, eval)('_cloudReadFlight === null'));
    await expect(first.page.locator('#cloudProgressConflict')).toHaveCount(0);
    const normalized = await envelope(first.page);
    expect(normalized.resetEpoch).toBe(1);
    expect(normalized.tombstone).toEqual({ reason: 'journey', epoch: 1 });
    expect(normalized.save).toEqual(migrated.save);
    expect(await first.page.evaluate(() => {
      const authority = (window as any).NQNormalProgress.authority;
      return JSON.parse(localStorage.getItem(authority.key)!).resetEpoch;
    })).toBe(1);
    await first.page.clock.fastForward(2200);
    await expect.poll(() => account.row.game_progress_version).toBe(remoteVersion + 1);
    const uploaded = account.row.game_progress.ownerAuthority;
    expect(account.writes[0].filters.game_progress_version).toBe(remoteVersion);
    expect(uploaded.base).toBe(fingerprint(virgin.state));
    expect(uploaded.state).toMatchObject({ resetEpoch: 1, tombstone: { reason: 'journey', epoch: 1 } });
    expect(uploaded.state.save).toEqual(migrated.save);
    expect(uploaded.state.collections).toEqual(migrated.collections);
    expect(uploaded.transitionPath[0]).toEqual(virgin.state);
    expect(uploaded.transitionPath[1]).toMatchObject({ resetEpoch: 1, save: migrated.save,
      collections: { articles: [], knowledge: 0 }, receipts: [] });
    expect(uploaded.transitionPath.at(-1)).toEqual(uploaded.state);

    if (remoteVersion === 2 && isMobile) {
      await first.page.waitForFunction(() => (0, eval)('_cloudWriteFlight === null'));
      expect((await envelope(first.page)).source.migratedFirstUpload.version).toBe(remoteVersion + 1);
    } else {
      await first.page.reload({ waitUntil: 'load' });
      await first.page.waitForFunction(() => (window as any).NQNormalProgress?.writable);
    }
    const reloaded = await envelope(first.page);
    expect(reloaded.resetEpoch).toBe(1);
    expect(reloaded.save).toEqual(migrated.save);
    expect(reloaded.collections).toEqual(migrated.collections);
    const earned = await envelope(first.page);
    if (!second) {
      second = await device(browser, account, !isMobile);
      contexts.push(second.context);
    }
    releaseMobileRead();
    await expect(second.page.locator('#welcomeContinueBtn')).toBeVisible();
    await second.page.locator('#welcomeContinueBtn').click();
    await expect(second.page.locator('#mainApp')).toBeVisible();
    expect((await envelope(second.page)).save).toMatchObject({ journeyId: seed.save.journeyId, correctTotal: 1, xp: 31 });
    // Uma pausa para ler pode publicar a apresentação antes da resposta.
    // O primeiro navegador continua no Átrio sem ver essa gravação.
    if (remoteVersion === 2) await readBeforeAnswer(second.page, account);
    const beforeAnswer = copy(account.row);
    await answerThroughUI(second.page);
    await waitForScheduledSync(second.page);
    await expect.poll(() => account.row.game_progress.ownerAuthority.state.save.correctTotal).toBe(2);
    if (remoteVersion === 2) {
      expect(beforeAnswer.game_progress.ownerAuthority.state.save.correctTotal).toBe(1);
      expect(account.row.game_progress_version).toBe(beforeAnswer.game_progress_version + 1);
      expect(account.row.game_progress.ownerAuthority.base).toBe(fingerprint(beforeAnswer.game_progress.ownerAuthority.state));
    }
    const advanced = await envelope(second.page);
    await first.page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
    await expect.poll(async () => (await envelope(first.page)).save.correctTotal).toBe(2);
    await expect(first.page.locator('#cloudProgressConflict')).toHaveCount(0);
    await first.page.locator('#welcomeContinueBtn').click();
    await expect(first.page.locator('#mainApp')).toBeVisible();
    const returned = await envelope(first.page);
    for (const field of ['journeyId', 'saveOwner', 'character', 'correctTotal', 'gold', 'score', 'xp', 'lives', 'currentQuestionId']) {
      expect(returned.save[field], field).toEqual(advanced.save[field]);
    }
    expect(returned.collections).toEqual(advanced.collections);
    expect(returned.collections).toEqual({ articles: [3], knowledge: 5 });
    expect(returned.receipts).toEqual(advanced.receipts);
    await expect(first.page.locator('#score')).toHaveText(String(advanced.save.score));
    await expect(first.page.locator('#gold')).toHaveText(String(advanced.save.gold));
    expect(first.errors).toEqual([]);
    expect(second.errors).toEqual([]);
    await expectFreshThirdDevice(browser, account, !isMobile, advanced, contexts);
    await info.attach('migrated-two-device-roundtrip', { contentType: 'application/json',
      body: JSON.stringify({ firstMobile: isMobile, remoteVersion, seed, migrated, uploaded, earned, advanced, returned }) });
  } finally {
    releaseRead();
    releaseMobileRead();
    await Promise.all(contexts.map(context => context.close()));
  }
});

test('vários avanços seguidos nos dois sentidos mantêm uma jornada sem perguntar', async ({browser,isMobile}) => {
  const account = new SharedAccount();
  const contexts: BrowserContext[] = [];
  try {
    const first = await device(browser, account, isMobile);
    contexts.push(first.context);
    await first.page.clock.fastForward(2200);
    await expect.poll(() => !!account.emptyResponse).toBe(true);
    account.emptyResponse!();
    await first.page.waitForFunction(() => (0,eval)('_cloudWriteFlight === null'));
    await startNormalCharacter(first.page,'nephros','easy');
    await answerThroughUI(first.page);
    await waitForScheduledSync(first.page);
    await expect.poll(() => account.row.game_progress?.ownerAuthority.state.save?.correctTotal).toBe(1);
    const second = await device(browser,account,!isMobile);
    contexts.push(second.context);
    let total = 1;
    for (const [sender,receiver] of [[second,first],[first,second]]) {
      const milestone = sender.page.locator('#goldMilestonePopup .nqgold-primary');
      await sender.page.addLocatorHandler(milestone, () => milestone.click());
      const start = account.row.game_progress_version;
      if (sender === second) await sender.page.locator('#welcomeContinueBtn').click();
      await expect(sender.page.locator('#mainApp')).toBeVisible();
      await sender.page.waitForFunction(() => (0,eval)('!!state.current && !_continueGamePending'));
      for(let i=0;i<2;i++){
        await readBeforeAnswer(sender.page,account);
        await answerThroughUI(sender.page);
        await waitForScheduledSync(sender.page);
        total++;
        await expect.poll(() => account.row.game_progress.ownerAuthority.state.save.correctTotal).toBe(total);
        await sender.page.waitForFunction(() => (0,eval)('_cloudWriteFlight === null'));
      }
      expect(account.row.game_progress_version).toBeGreaterThanOrEqual(start+4);
      if (total < 5) await sender.page.locator('[data-action="goToWelcomeFromGame"]:visible').first().click();
      const snapshot = copy(account.row);
      await receiver.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await expect.poll(async () => (await envelope(receiver.page)).save?.correctTotal).toBe(total);
      if (receiver === first) {
        await expect(receiver.page.locator('#mainApp')).toBeVisible();
        await receiver.page.waitForFunction(() => (0,eval)('state.correctTotal === 3 && !!state.current && !_continueGamePending'));
        expect(await receiver.page.evaluate(() => (0,eval)('state.current.id'))).toBe(snapshot.game_progress.ownerAuthority.state.save.currentQuestionId);
      }
      const after = await envelope(receiver.page);
      expect(after.save).toEqual(snapshot.game_progress.ownerAuthority.state.save);
      expect(after.receipts).toEqual(snapshot.game_progress.ownerAuthority.state.receipts);
      expect(after.source.authoritySelections || []).toHaveLength(0);
      await expect(receiver.page.locator('#cloudProgressConflict')).toHaveCount(0);
      expect(account.row).toEqual(snapshot);
      expect(receiver.errors).toEqual([]);
    }
  } finally {
    account.emptyResponse?.();
    await Promise.allSettled(contexts.map(c => c.close()));
  }
});
