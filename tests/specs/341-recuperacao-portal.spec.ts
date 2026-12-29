import { test, expect, type Page } from '@playwright/test';

const A = '00000000-0000-4000-8000-000000003411';
const B = '00000000-0000-4000-8000-000000003412';
const key = (id: string | null) => 'nefroquest-owner-authority-v1:' + encodeURIComponent(JSON.stringify(id));
test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

async function portal(page: Page, initial?: string) {
  await page.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    if (!['localhost', '127.0.0.1'].includes(url.hostname) || request.method() !== 'GET' ||
        url.pathname.includes('/assets/vendor/supabase-') || ['image', 'media', 'font'].includes(request.resourceType())) return route.abort();
    return route.continue();
  });
  await page.addInitScript(initial => {
    const w = window as any;
    if (initial && !sessionStorage.getItem('fixture-started')) {
      sessionStorage.setItem('fixture-session', initial);
      sessionStorage.setItem('fixture-started','1');
    }
    w.NQ_DURABLE_PROGRESS = true;
    w.NQ_OWNER_CLOUD_GUARD_VERIFIED = true;
    const session = (id: string | null) => id ? { user: { id, email: 'fixture@example.test', user_metadata: {nickname: 'Teste'}, app_metadata: {} } } : null;
    let callback: any;
    w.__signIn = (id: string, confirmed?: string) => {
      sessionStorage.setItem('fixture-session', id);
      const next = session(id);
      if (confirmed && next) Object.assign(next.user, { email_confirmed_at: confirmed, last_sign_in_at: new Date().toISOString() });
      return callback('SIGNED_IN', next);
    };
    w.supabase = { createClient: () => ({
      auth: {
        getSession: async () => ({ data: { session: session(sessionStorage.getItem('fixture-session')) }, error: null }),
        signOut: async () => { sessionStorage.removeItem('fixture-session'); return {error:null}; },
        onAuthStateChange: (cb: any) => { callback = cb; },
      },
      from() {
        const chain: any = { select: () => chain, eq: () => chain, maybeSingle: async () => ({data:null,error:null}),
          single: async () => ({data:null,error:{message:'offline'}}) };
        return chain;
      },
    }) };
  }, initial);
  await page.goto('/jogar/?modo=estudo');
  await ready(page);
}

async function ready(page: Page) {
  await page.waitForFunction(() => performance.getEntriesByName('nq:auth-ready', 'mark').length > 0);
}

async function closeOwnerTab(owner: Page, other: Page) {
  await owner.close();
  // O fechamento da página no Playwright pode preceder a liberação real da
  // trava pelo navegador. Só agora termina a condição de "outra aba aberta".
  await expect.poll(() => other.evaluate(async () => (await navigator.locks.query()).held
    ?.some(lock => lock.name === 'nefroquest-legacy-source-session-v1'))).toBe(false);
}

async function snapshot(page: Page) {
  return page.evaluate(keys => keys.map(k => localStorage.getItem(k)), [
    key(null), key(A), key(B), 'nefroquest-save-v7', 'nefroquest-save', 'nefroquest-study-state', 'nefroquest-detailed-stats',
  ]);
}

async function fromGuest(page: Page) {
  await portal(page);
  await page.evaluate(async () => {
    const w = window as any;
    w.playAsGuest();
    if (!await w._ensureNormalAuthority()) throw Error('Sem jornada de visitante');
    w.NQNormalProgress.storage.setItem('unlockedArticles', '[7]');
  });
  await page.evaluate(id => (window as any).__signIn(id), A);
  await expect.poll(() => page.evaluate(() => (window as any).NQNormalProgress?.envelope().owner)).toBe(A);
  await page.evaluate(() => {
    (window as any).NQNormalProgress.storage.setItem('unlockedArticles', '[52]');
    localStorage.setItem('nefroquest-study-state', JSON.stringify({fixture: 'estudo A'}));
    localStorage.setItem('nefroquest-detailed-stats', JSON.stringify({questionsAnsweredAllTime: 27}));
  });
  const saved = await snapshot(page);
  expect(JSON.parse(saved[0]!).source.retirement.status).toBe('retired');
  expect(JSON.parse(saved[1]!).collections.articles).toEqual([52]);
  return saved;
}

test('@webkit-rotas login após estudo visitante retoma a conta sem reabrir o arquivo do visitante', async ({ page }) => {
  await fromGuest(page);
  await page.evaluate(id => {
    const n = (window as any).NQNormalProgress;
    n.startJourney({
      schemaVersion: 7, saveOwner: id, journeyId: 'jornada-341', character: 'nephros', difficulty: 'easy',
      level: 1, xp: 104, xpToNext: 200, correctTotal: 3, score: 265, gold: 143, lives: 4, maxLives: 5,
      gameStarted: true, gameOver: false, answered: false, classBenefits: null, timestamp: Date.now(),
    });
    n.beginTransaction();
    n.stageChest();
    n.commit(n.loadSave());
  }, A);
  const saved = await snapshot(page);
  expect(JSON.parse(saved[1]!).receipts).toEqual([{id:'jornada-341:chest:1', journeyId:'jornada-341', phase:'earned'}]);
  await page.goto('/jogar/?modo=estudo');
  await ready(page);
  expect(await page.locator('.nq-toast').allTextContents()).not.toContainEqual(expect.stringContaining('recuperar a jornada'));
  expect(await page.evaluate(() => (window as any).authUser?.id)).toBe(A);
  await expect(page.locator('#landingScreen')).toBeHidden();
  await expect(page.locator('#directStudy')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as any).NQNormalProgress?.envelope().owner)).toBe(A);
  await page.evaluate(id => (window as any).__signIn(id), A);
  expect(await snapshot(page)).toEqual(saved);
});

test('@webkit-rotas outra aba da mesma conta entra sem assumir a jornada até a primeira liberar', async ({ page, context }) => {
  const saved = await fromGuest(page);
  const other = await context.newPage();
  await portal(other, A);
  await expect(other.locator('#landingScreen')).toBeHidden();
  await expect(other.locator('#directStudy')).toBeVisible();
  await expect(other.locator('.nq-toast')).toContainText('outras abas');
  // Após o link, o SDK pode anunciar a mesma sessão de novo enquanto a
  // primeira aba detém a única trava de escrita.
  await other.evaluate(id => (window as any).__signIn(id), A);
  await expect(other.locator('#directStudy')).toBeVisible();
  expect(await other.evaluate(() => (window as any).authUser?.id)).toBe(A);
  expect(await other.evaluate(() => (window as any).NQNormalProgress?.writable)).toBeFalsy();
  expect(await snapshot(other)).toEqual(saved);
  await closeOwnerTab(page, other);
  await other.goto('/jogar/?modo=jogo');
  await ready(other);
  await expect.poll(() => other.evaluate(() => (window as any).NQNormalProgress?.envelope().owner)).toBe(A);
  await expect(other.locator('#welcomeScreen')).toBeVisible();
  expect(await snapshot(other)).toEqual(saved);
});

test('@webkit-rotas o arquivo do visitante não autoriza a conta B a assumir as fontes de A em uso', async ({ page, context }) => {
  const saved = await fromGuest(page);
  const other = await context.newPage();
  await portal(other, B);
  await expect(other.locator('#landingScreen')).toBeVisible();
  expect(await other.evaluate(() => (window as any).authUser)).toBeFalsy();
  await other.locator('#landingScreen [data-action="playAsGuest"]:visible').first().click();
  await expect(other.locator('#landingScreen')).toBeVisible();
  await expect(other.locator('#directStudy')).toBeHidden();
  expect(await other.evaluate(() => localStorage.getItem('nq_guest_mode'))).toBeNull();
  expect(await snapshot(other)).toEqual(saved);
  await closeOwnerTab(page, other);
  await other.reload();
  await ready(other);
  await expect.poll(() => other.evaluate(() => (window as any).NQNormalProgress?.envelope().owner)).toBe(B);
  const [guest, first, second, , , study, stats] = await snapshot(other);
  expect(guest).toBe(saved[0]);
  expect(JSON.parse(first!).collections.articles).toEqual([52]);
  expect(JSON.parse(second!).collections.articles).toEqual([]);
  expect(study).toBeNull();
  expect(stats).toBeNull();
});

test('@webkit-rotas após Sair o visitante recupera a posse antes de estudar e mantém a sessão na recarga', async ({page}) => {
  await fromGuest(page);
  await page.evaluate(() => (window as any).authLogout());
  await expect(page.locator('#landingScreen')).toBeVisible();
  await page.locator('#landingScreen [data-action="playAsGuest"]:visible').first().click();
  await expect(page.locator('#directStudy')).toBeVisible();
  await page.evaluate(() => {
    localStorage.setItem('nefroquest-study-state', JSON.stringify({fixture:'estudo visitante'}));
    localStorage.setItem('nefroquest-detailed-stats', JSON.stringify({questionsAnsweredAllTime: 4}));
  });
  const saved = await snapshot(page);
  await page.goto('/jogar/?modo=estudo');
  await ready(page);
  await expect(page.locator('#directStudy')).toBeVisible();
  expect(await snapshot(page)).toEqual(saved);
  expect(JSON.parse(saved[3]!).saveOwner).toBeNull();
  expect(JSON.parse(saved[0]!).collections.articles).toEqual([7]);
  expect(JSON.parse(saved[1]!).collections.articles).toEqual([52]);
});

for (const previousGuest of [true,false]) {
  test('@webkit-rotas a ausência de sessão preserva o histórico da conta sem revelar ao visitante · ' +
    (previousGuest ? 'com visitante anterior' : 'conta nova'), async ({page}) => {
    if (previousGuest) await fromGuest(page);
    else {
      await portal(page, A);
      await expect.poll(() => page.evaluate(() => (window as any).NQNormalProgress?.envelope().owner)).toBe(A);
      await page.evaluate(() => {
        localStorage.setItem('nefroquest-detailed-stats', JSON.stringify({questionsAnsweredAllTime: 27}));
        localStorage.setItem('nefroquest-study-state', JSON.stringify({fixture:'estudo A'}));
      });
    }
    const saved = await snapshot(page);
    await page.evaluate(() => {
      sessionStorage.removeItem('fixture-session');
      localStorage.setItem('nq_guest_mode','1');
    });
    await page.goto('/jogar/?modo=estudo');
    await ready(page);
    await expect(page.locator('#landingScreen')).toBeVisible();
    await page.locator('#landingScreen [data-action="playAsGuest"]:visible').first().click();
    await expect(page.locator('#landingScreen')).toBeVisible();
    await expect(page.locator('#directStudy')).toBeHidden();
    expect(await snapshot(page)).toEqual(saved);
    await page.evaluate(id => (window as any).__signIn(id), A);
    await expect.poll(() => page.evaluate(() => (window as any).NQNormalProgress?.envelope().owner)).toBe(A);
    await expect(page.locator('#directStudy')).toBeVisible();
    expect(await snapshot(page)).toEqual(saved);
  });
}

test('@webkit-rotas um marcador de conta sem prova de transferência não autoriza apagar a sessão', async ({ page }) => {
  await fromGuest(page);
  await page.evaluate(id => {
    localStorage.setItem('nefroquest-save-v7', JSON.stringify({schemaVersion:7,saveOwner:id,save:null,resetReason:'empty'}));
  }, B);
  const saved = await snapshot(page);
  await page.reload();
  await ready(page);
  await expect(page.locator('#landingScreen')).toBeVisible();
  expect(await page.evaluate(() => (window as any).authUser)).toBeFalsy();
  expect(await snapshot(page)).toEqual(saved);
});

test('@webkit-rotas uma conta que ainda não iniciou a jornada não deixa estatísticas para a próxima', async ({page,context}) => {
  await portal(page, A);
  await expect.poll(() => page.evaluate(() => (window as any).NQNormalProgress?.envelope().owner)).toBe(A);
  await page.evaluate(() => {
    (window as any).NQNormalProgress.storage.setItem('unlockedArticles', '[61]');
    localStorage.setItem('nefroquest-detailed-stats', JSON.stringify({questionsAnsweredAllTime: 27}));
  });
  const saved = await snapshot(page);
  expect(saved[3]).toBeNull();
  const other = await context.newPage();
  await portal(other, B);
  await expect(other.locator('#landingScreen')).toBeVisible();
  expect(await snapshot(other)).toEqual(saved);
  await closeOwnerTab(page, other);
  await other.reload();
  await ready(other);
  await expect.poll(() => other.evaluate(() => (window as any).NQNormalProgress?.envelope().owner)).toBe(B);
  const [,first,second,,,,stats] = await snapshot(other);
  expect(JSON.parse(first!).collections.articles).toEqual([61]);
  expect(JSON.parse(second!).collections.articles).toEqual([]);
  expect(stats).toBeNull();
});

test('@webkit-rotas sem SDK o visitante usa o estudo local e não herda uma conta protegida', async ({page}) => {
  await portal(page);
  await page.addInitScript(() => {
    Object.defineProperty(window, 'supabase', { configurable:false, get:()=>undefined, set:()=>{} });
  });
  await page.goto('/jogar/?modo=estudo');
  await ready(page);
  const guest=page.locator('#landingScreen [data-action="playAsGuest"]:visible').first();
  await guest.click();
  await expect(page.locator('#directStudy')).toBeVisible();
  await page.evaluate(id => {
    localStorage.setItem('nefroquest-save-v7', JSON.stringify({schemaVersion:7,saveOwner:id,save:null,resetReason:'empty'}));
    localStorage.setItem('nefroquest-detailed-stats', JSON.stringify({questionsAnsweredAllTime: 27}));
  }, A);
  const before=await snapshot(page);
  await page.goto('/jogar/?modo=estudo');
  await ready(page);
  await guest.click();
  await expect(page.locator('#landingScreen')).toBeVisible();
  await expect(page.locator('#directStudy')).toBeHidden();
  expect(await snapshot(page)).toEqual(before);
});

test('@webkit-rotas a confirmação de outra conta não herda os números do Átrio nem o Ritual', async ({ page }) => {
  await portal(page, A);
  await expect.poll(() => page.evaluate(() => (window as any).NQNormalProgress?.envelope().owner)).toBe(A);
  await page.evaluate(id => {
    (window as any).NQNormalProgress.startJourney({
      schemaVersion: 7, saveOwner: id, journeyId: 'anterior-341', character: 'nephros', difficulty: 'easy',
      level: 1, xp: 104, xpToNext: 200, correctTotal: 3, score: 265, gold: 143, lives: 4, maxLives: 5,
      gameStarted: true, gameOver: false, answered: false, classBenefits: null, timestamp: Date.now(),
    });
    localStorage.setItem('nefroquest-stats', JSON.stringify({ gamesPlayed: 46, bestScore: 13753, bestLevel: 5 }));
    localStorage.setItem('nefroquest-ritual-done', '1');
    localStorage.setItem('nefroquest-recommended-difficulty', 'hard');
    localStorage.setItem('nq-ritual-offered:' + id, '1');
  }, A);
  await page.goto('/jogar/?modo=jogo');
  await ready(page);
  const stats = page.locator('#welcomeStats .ws-val');
  await expect(stats).toHaveText(['13753', '46', '5']);
  await expect(page.locator('#welcomeScreen')).toHaveAttribute('data-journey-state', 'saved');
  const original = JSON.parse((await snapshot(page))[1]!);
  // A janela que fez o cadastro pode receber o login com senha minutos depois da confirmação.
  await page.evaluate(id => (window as any).__signIn(id, new Date(Date.now() - 15 * 60_000).toISOString()), B);
  await expect.poll(() => page.evaluate(() => (window as any).authUser?.id)).toBe(B);
  await expect(page.locator('#atriumMain')).toBeVisible();
  expect(await page.evaluate(() => ['nefroquest-stats', 'nefroquest-ritual-done',
    'nefroquest-recommended-difficulty'].map(k => localStorage.getItem(k)))).toEqual([null, null, null]);
  await expect(stats).toHaveText(['0', '0', '0']);
  // A saída muda a revisão e aposenta a sessão. A jornada continua vinculada a A.
  const [, previous, current] = await snapshot(page);
  expect(JSON.parse(previous!)).toMatchObject({ owner: A, save: original.save, receipts: original.receipts });
  expect(JSON.parse(current!)).toMatchObject({ owner: B, save: null });
  await expect(page.locator('#welcomeRitualInvite')).toBeVisible();
  await page.reload();
  await ready(page);
  await expect(stats).toHaveText(['0', '0', '0']);
});
