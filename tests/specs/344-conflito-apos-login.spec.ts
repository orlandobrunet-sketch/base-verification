import { expect, test } from '@playwright/test';
import { chooseInitialMode, muteFirstVisit } from '../helpers/select-mode';
import { startNormalCharacter, answerTechnical } from '../helpers/pilot';
import { routeTechnicalQuestionBank } from '../helpers/technical-question-bank';

const owner = '00000000-0000-4000-8000-000000000344';
const email = 'conflito@example.invalid';
const guestKey = 'nefroquest-owner-authority-v1:null';
const preference = 'nefroquest-active-journey-v1:' + owner;
const bank = Array.from({ length: 120 }, (_, i) => ({
  t: 'Teste de sincronização', qid: 'sync-344-' + i, q: 'Marcador técnico ' + i,
  cat: 'geral', opts: ['A', 'B', 'C', 'D'], ans: i % 4, exp: 'Teste técnico.',
  diff: ['easy', 'medium', 'hard'][i % 3], refs: [],
}));

test.use({ serviceWorkers: 'block', storageState: { cookies: [], origins: [] }, contextOptions: { reducedMotion: 'reduce' } });

test('@webkit-rotas visitante → login → manter 104 XP → recarregar → rever e usar 63 XP sem somar as jornadas', async ({ page, context, baseURL }) => {
  const { hostname, origin } = new URL(baseURL!);
  test.skip(!['localhost', '127.0.0.1'].includes(hostname), 'Teste de conta somente em servidor local.');
  await muteFirstVisit(context);
  await page.addInitScript(() => {
    const w = window as any;
    w.NQ_DURABLE_PROGRESS = true;
    w.NQ_OWNER_CLOUD_GUARD_VERIFIED = true;
    w.turnstile = { getResponse: () => 'fixture', reset: () => w.nqTurnstileReady() };
    localStorage.setItem('pwa-dismissed', '1');
  });
  let remote: any;
  let reads = 0;
  const writes: unknown[] = [];
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route('**/*', route => {
    const req = route.request(), url = new URL(req.url()), method = req.method();
    if (url.origin === origin && method === 'GET') {
      if (['media', 'font'].includes(req.resourceType())) return route.abort();
      return route.continue();
    }
    // O SDK roda de verdade. Tudo o que sair da origem local é simulado ou recusado.
    if (url.origin !== 'https://wviutasgroltjuyxpevc.supabase.co') return route.abort();
    const headers = { 'access-control-allow-origin': origin };
    const user = { id: owner, email, aud: 'authenticated', app_metadata: { provider: 'email' }, user_metadata: { nickname: 'Teste' } };
    if (method === 'POST' && url.pathname === '/auth/v1/token' && req.postDataJSON().email === email) {
      return route.fulfill({ headers, json: { user, token_type: 'bearer', expires_in: 3600,
        access_token: 'local-test', refresh_token: 'local-refresh' } });
    }
    if (method === 'GET' && url.pathname === '/auth/v1/user') return route.fulfill({ headers, json: user });
    if (url.pathname === '/rest/v1/profiles') {
      if (method !== 'GET') {
        const data = req.postDataJSON();
        if (data?.game_progress) writes.push(data.game_progress);
        return route.abort();
      }
      if (url.searchParams.get('select')?.includes('game_progress')) {
        expect(url.searchParams.get('id')).toBe('eq.' + owner);
        reads++;
        return route.fulfill({ headers, json: { game_progress: { ownerAuthority: remote }, game_progress_version: 4 } });
      }
    }
    if (method === 'GET' && url.pathname.startsWith('/rest/v1/')) return route.fulfill({ headers, json: [] });
    return route.abort();
  });
  await routeTechnicalQuestionBank(page, bank);
  await page.goto('/jogar/');
  await page.waitForFunction(() => performance.getEntriesByName('nq:auth-ready', 'mark').length > 0);
  await expect(page.locator('#landingScreen')).toBeVisible();
  await expect(page.locator('#nqModePicker')).toBeHidden();

  // A conta já jogou neste aparelho e saiu. O visitante entra pelos controles normais.
  const local = await page.evaluate(async ({ owner, queueIds }) => {
    const w = window as any;
    const n = w.NQNormalAuthority.create(w._normalAuthorityOptions(owner, () => owner));
    try {
      await n.bootstrap();
      n.startJourney({
        schemaVersion: 7, saveOwner: owner, journeyId: 'aparelho-344', character: 'nephros', difficulty: 'easy',
        level: 1, xp: 104, xpToNext: 200, correctTotal: 3, score: 265, gold: 143, lives: 4, maxLives: 5,
        gameStarted: true, gameOver: false, answered: false, classBenefits: null, timestamp: Date.now(),
        queueIds, idx: 1, recentIds: [queueIds[0]], currentQuestionId: queueIds[0], chestsOpened: 0,
      });
      n.storage.setItem('unlockedArticles', '[52]');
      n.beginTransaction();
      n.stageChest();
      n.commit(n.loadSave());
      const snapshot = n.exportCloud();
      n.retireLegacySources();
      return snapshot;
    } finally { await n.release(); }
  }, { owner, queueIds: bank.map(q => q.qid) });
  remote = {
    ...local, state: {
      ...local.state, receipts: [], collections: { articles: [15], knowledge: 0 },
      save: { ...local.state.save, journeyId: 'nuvem-344', xp: 63, correctTotal: 2, lives: 2, gold: 88, score: 154 },
    },
  };
  await page.locator('[data-portal-route=guest]').click();
  await chooseInitialMode(page, 'journey');
  await startNormalCharacter(page, 'nephros', 'easy');
  await answerTechnical(page, true, true);
  const active = () => page.evaluate(() => (window as any).NQNormalProgress.exportCloud().state);
  await expect.poll(active).toMatchObject({ owner: null, save: { correctTotal: 1 } });
  const visitor = await active();
  expect(reads).toBe(0);

  await page.goto('/jogar/?auth=login');
  await page.locator('#authEmail').fill(email);
  // Sair da partida salva novamente o mesmo progresso com data e revisão novas.
  const beforeLogin = await active();
  expect(beforeLogin.save).toMatchObject({ journeyId: visitor.save.journeyId, xp: visitor.save.xp, correctTotal: 1 });
  await page.locator('#authPassword').fill('senha-gestao-local');
  await page.locator('#authLoginBtn').click();
  const conflict = page.locator('#cloudProgressConflict');
  const checkCopies = async () => {
    await expect(conflict).toBeVisible();
    await expect(page.locator('#nqModePicker')).toBeHidden();
    await expect(page.locator('#authModal')).toBeHidden();
    await expect(conflict.locator('#cloudLocalSave')).toContainText('3 acertos · 104 XP');
    await expect(conflict.locator('#cloudLocalSave')).toContainText('4 vidas · 143 de ouro');
    await expect(conflict.locator('#cloudRemoteSave')).toContainText('2 acertos · 63 XP');
    await expect(conflict.locator('#cloudRemoteSave')).toContainText('2 vidas · 88 de ouro');
  };
  await checkCopies();
  const archivedGuest = () => page.evaluate(key => localStorage.getItem(key), guestKey);
  const guest = await archivedGuest();
  expect(JSON.parse(guest!)).toMatchObject({ ...beforeLogin, source: { retirement: { status: 'retired' } } });
  expect(await active()).toEqual(local.state);
  await conflict.getByRole('button', { name: 'Manter neste aparelho' }).click();
  await expect(conflict).toHaveCount(0);
  const savedChoice = () => page.evaluate(key => localStorage.getItem(key), preference);
  const chosen = await savedChoice();
  expect(chosen).toMatch(/^sha256:[a-f0-9]{64}$/);
  const beforeReload = reads;
  await page.reload();
  const review = page.locator('#cloudSyncStatus').getByRole('button', { name: 'Rever escolha' });
  await expect(review).toBeVisible();
  expect(reads).toBeGreaterThan(beforeReload);
  await expect(conflict).toHaveCount(0);
  await expect(page.locator('#nqModePicker')).toBeHidden();
  expect(await savedChoice()).toBe(chosen);
  expect(await active()).toEqual(local.state);
  expect(await archivedGuest()).toBe(guest);
  await review.click();
  await checkCopies();
  await conflict.locator('[data-cloud-choice=remote]').click();
  await expect(conflict).toHaveCount(0);
  expect(await savedChoice()).toBeNull();
  expect(await active()).toEqual(remote.state);
  const archives = await page.evaluate(() => (window as any).NQNormalProgress.envelope().source.authoritySelections);
  expect(archives).toHaveLength(1);
  expect(archives[0].local).toEqual(local.state);
  expect(archives[0].remote).toEqual(remote.state);
  const beforeReturn = reads;
  await page.reload();
  await expect.poll(() => reads).toBeGreaterThan(beforeReturn);
  await page.waitForFunction(() => (0, eval)('_cloudReadFlight === null'));
  await expect(conflict).toHaveCount(0);
  await expect(page.locator('#welcomeContinueBtn')).toBeVisible();
  expect(await active()).toEqual(remote.state);
  expect(await page.evaluate(() => (window as any).NQNormalProgress.envelope().source.authoritySelections)).toEqual(archives);
  expect(await archivedGuest()).toBe(guest);
  expect(writes).toEqual([]);
  expect(errors).toEqual([]);
});
