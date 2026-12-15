import { test, expect, type Page } from '@playwright/test';

// Inscrição em notificações. Antes: nenhuma tela chamava a inscrição, um
// visitante gravava inscrição sem dono (legível por qualquer um) e um aparelho
// inscrito com a chave VAPID anterior continuava com ela para sempre.
// O push é simulado no navegador; nada vai a serviço de push nem ao Supabase.

const OLD_KEY = 'BEShig3Nuyd6QFD3pFk4H01-yy17a9gDc3XCpVFRphmVI9HxXlTZRxypO8icYfqjV0-BUQoFbLVrxpn1c4pZItQ';

test.beforeEach(async ({page, baseURL}) => {
  const origin = new URL(baseURL!).origin;
  await page.context().routeWebSocket('**/*', socket => socket.close());
  await page.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    return url.origin === origin && request.method() === 'GET'
      ? route.continue() : route.abort();
  });
});

async function preparar(page: Page, existente: 'nenhuma' | 'antiga' | 'atual') {
  await page.addInitScript(({ existente, OLD_KEY }) => {
    const bytes = (b64: string) => {
      const s = atob((b64 + '='.repeat((4 - b64.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
      return Uint8Array.from(s, c => c.charCodeAt(0));
    };
    const log: any = { subscribe: [], unsubscribe: [], upsert: [], delete: [], register: [], unregister: [], permissions: 0 };
    (window as any).__push = log;
    const makeSub = (endpoint: string, key: Uint8Array) => ({
      endpoint,
      options: { applicationServerKey: key.buffer },
      getKey: (name: string) => new Uint8Array(name === 'auth' ? 16 : 65).fill(name === 'auth' ? 7 : 4).buffer,
      unsubscribe: async () => { log.unsubscribe.push(endpoint); current = null; return true; },
    });
    let current: any = null;
    const pushManager = {
      getSubscription: async () => current,
      subscribe: async (opts: any) => {
        log.subscribe.push(Array.from(new Uint8Array(opts.applicationServerKey)));
        current = makeSub('https://push.teste/nova', new Uint8Array(opts.applicationServerKey));
        return current;
      },
    };
    const reg = { pushManager, periodicSync: {
      register: async (tag: string) => { log.register.push(tag); },
      unregister: async (tag: string) => { log.unregister.push(tag); },
    }, showNotification: async () => {}, addEventListener() {} };
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { ready: Promise.resolve(reg), register: async () => reg, getRegistration: async () => reg,
        getRegistrations: async () => [reg], addEventListener() {}, removeEventListener() {}, controller: null },
    });
    class FakeNotification { static permission = 'granted'; static async requestPermission() { log.permissions++; return 'granted'; } }
    (window as any).Notification = FakeNotification;
    (window as any).PushManager ??= class {};
    (window as any).__marcarExistente = () => {
      const chave = existente === 'antiga' ? bytes(OLD_KEY) : bytes((window as any)._VAPID_PUBLIC_KEY);
      if (existente !== 'nenhuma') current = makeSub('https://push.teste/' + existente, chave);
    };
    (window as any).__bytes = bytes;
  }, { existente, OLD_KEY });
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof (window as any).subscribePush === 'function' && typeof (window as any).toggleStudyReminders === 'function');
  await page.evaluate(async () => {
    (window as any).__marcarExistente();
    const log = (window as any).__push;
    const g = (0, eval);
    // A restauração inicial da sessão não deve encerrar a conta simulada depois de entrar.
    await g('_supaClient')?.auth.getSession();
    (window as any).__supaFake = {
      from: () => ({
        upsert: async (row: any, opts: any) => { log.upsert.push({ row, opts }); return { error: null }; },
        delete: () => ({ eq: async (col: string, val: string) => { log.delete.push([col, val]); return { error: null }; } }),
      }),
    };
    g('_supaClient = window.__supaFake;');
  });
}

const entrar = (page: Page) => page.evaluate(() => { (window as any).authUser = { id: 'conta-teste', email: 'teste@example.invalid' }; });

test.use({ serviceWorkers: 'block' });

test('sem conta, não inscreve nem grava nada', async ({ page }) => {
  await preparar(page, 'nenhuma');
  await page.evaluate(() => (0, eval)('authUser = null;'));
  expect(await page.evaluate(() => (window as any).subscribePush())).toBe(false);
  const log = await page.evaluate(() => (window as any).__push);
  expect(log.subscribe).toEqual([]);
  expect(log.upsert).toEqual([]);
});

test('com conta, grava a inscrição presa ao dono com a chave atual', async ({ page }) => {
  await preparar(page, 'nenhuma');
  await entrar(page);
  expect(await page.evaluate(() => (window as any).subscribePush())).toBe(true);
  const { log, atual } = await page.evaluate(() => ({ log: (window as any).__push, atual: Array.from((window as any).__bytes((window as any)._VAPID_PUBLIC_KEY)) }));
  expect(log.subscribe).toEqual([atual]);
  expect(log.upsert).toHaveLength(1);
  expect(log.upsert[0].row).toMatchObject({ user_id: 'conta-teste', endpoint: 'https://push.teste/nova' });
  expect(atob(log.upsert[0].row.p256dh)).toHaveLength(65);
  expect(atob(log.upsert[0].row.auth_key)).toHaveLength(16);
  expect(log.upsert[0].opts).toEqual({ onConflict: 'endpoint' });
});

test('inscrição feita com a chave anterior é trocada pela atual', async ({ page }) => {
  await preparar(page, 'antiga');
  await entrar(page);
  expect(await page.evaluate(() => (window as any)._VAPID_PUBLIC_KEY)).not.toBe(OLD_KEY);
  expect(await page.evaluate(() => (window as any).subscribePush())).toBe(true);
  const log = await page.evaluate(() => (window as any).__push);
  expect(log.delete).toEqual([['endpoint', 'https://push.teste/antiga']]);
  expect(log.unsubscribe).toEqual(['https://push.teste/antiga']);
  expect(log.subscribe).toHaveLength(1);
  expect(log.upsert.map((u: any) => u.row.endpoint)).toEqual(['https://push.teste/nova']);
});

test('inscrição já com a chave atual só é renovada', async ({ page }) => {
  await preparar(page, 'atual');
  await entrar(page);
  expect(await page.evaluate(() => (window as any).subscribePush())).toBe(true);
  const log = await page.evaluate(() => (window as any).__push);
  expect(log.unsubscribe).toEqual([]);
  expect(log.subscribe).toEqual([]);
  expect(log.upsert.map((u: any) => u.row.endpoint)).toEqual(['https://push.teste/atual']);
});

test('Lembretes liga e desliga a inscrição nos avisos', async ({ page }) => {
  await preparar(page, 'nenhuma');
  await entrar(page);
  await page.evaluate(() => localStorage.removeItem('nq_notif_enabled'));
  await page.evaluate(() => (window as any).toggleStudyReminders());
  await expect.poll(() => page.evaluate(() => (window as any).__push.upsert.length)).toBe(1);
  expect(await page.evaluate(() => localStorage.getItem('nq_notif_enabled'))).toBe('1');
  expect(await page.evaluate(() => localStorage.getItem('nq-push-subscribed'))).toBe('1');

  await page.evaluate(() => (window as any).toggleStudyReminders());
  await expect.poll(() => page.evaluate(() => (window as any).__push.unsubscribe.length)).toBe(1);
  const log = await page.evaluate(() => (window as any).__push);
  expect(log.delete).toEqual([['endpoint', 'https://push.teste/nova']]);
  expect(await page.evaluate(() => localStorage.getItem('nq_notif_enabled'))).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('nq-push-subscribed'))).toBeNull();
});

test('permissão do navegador sozinha não agenda lembretes, nem após recarregar', async ({page}) => {
  await preparar(page, 'nenhuma');
  await page.waitForLoadState('load');
  const button = page.locator('.profile-popup [data-action="toggleStudyReminders"]').first();
  expect(await page.evaluate(() => (window as any).__push.register)).toEqual([]);
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await page.evaluate(() => (window as any).toggleStudyReminders());
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect.poll(() => page.evaluate(() => (window as any).__push.register)).toEqual(['nq-study-reminder']);
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await page.evaluate(() => {
    (window as any).__push.unregister.length = 0;
    (window as any)._checkStudyReminder();
    return (window as any).toggleStudyReminders();
  });
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#studyReminderBanner')).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).__push.unregister)).toEqual(['nq-study-reminder']);
  await page.reload();
  await expect.poll(() => page.evaluate(() => (window as any).__push.unregister)).toContain('nq-study-reminder');
  expect(await page.evaluate(() => (window as any).__push.register)).toEqual([]);
});

test('sem rede, desligar cancela no aparelho e uma inscrição órfã não é renovada', async ({page}) => {
  await preparar(page, 'atual');
  await entrar(page);
  await page.evaluate(async () => {
    const w = window as any;
    localStorage.setItem('nq_notif_enabled', '1');
    localStorage.setItem('nq-push-subscribed', '1');
    w.__supaFake.from = () => ({ delete: () => ({ eq: async () => { throw Error('offline'); } }) });
    await w.toggleStudyReminders();
  });
  await expect.poll(() => page.evaluate(() => (window as any).__push.unsubscribe)).toEqual(['https://push.teste/atual']);
  expect(await page.evaluate(() => localStorage.getItem('nq-push-subscribed'))).toBeNull();
  await page.evaluate(async () => {
    localStorage.setItem('nq-push-subscribed', '1');
    await (window as any)._initPushOnLoad();
  });
  expect(await page.evaluate(() => localStorage.getItem('nq-push-subscribed'))).toBeNull();
});

test('a resposta tardia do servidor não religa os avisos após desligar', async ({page}) => {
  await preparar(page, 'nenhuma');
  await entrar(page);
  await page.evaluate(() => {
    const w = window as any;
    const table = w.__supaFake.from();
    table.upsert = () => new Promise(resolve => { w.__finishPush = () => resolve({ error: null }); });
    w.__supaFake.from = () => table;
    w.__enabling = w.toggleStudyReminders();
  });
  await page.waitForFunction(() => !!(window as any).__finishPush);
  await page.evaluate(async () => {
    const w = window as any;
    const off = w.toggleStudyReminders();
    w.__finishPush();
    await Promise.all([off, w.__enabling]);
  });
  expect(await page.evaluate(() => [localStorage.getItem('nq-push-subscribed'),localStorage.getItem('nq_notif_enabled')])).toEqual([null,null]);
  expect(await page.evaluate(() => (window as any).__push.permissions)).toBeLessThanOrEqual(1);
});

test('falha no aparelho não impede a remoção na conta e permite nova tentativa local', async ({ page }) => {
  await preparar(page, 'atual');
  await entrar(page);
  const result = await page.evaluate(async () => {
    const w = window as any;
    localStorage.setItem('nq_notif_enabled', '1');
    localStorage.setItem('nq-push-subscribed', '1');
    const subscription = (await (await navigator.serviceWorker.ready).pushManager.getSubscription())!;
    const original = subscription.unsubscribe;
    subscription.unsubscribe = async () => { throw Error('unavailable'); };
    await w.toggleStudyReminders();
    const afterFailure = [localStorage.getItem('nq-push-subscribed'),localStorage.getItem('nq-push-remove-pending'),w.__push.delete.length];
    subscription.unsubscribe = original;
    await w._initPushOnLoad();
    return { afterFailure, pending: localStorage.getItem('nq-push-remove-pending'), log:w.__push };
  });
  expect(result.afterFailure).toEqual([null,'1',1]);
  expect(result.pending).toBeNull();
  expect(result.log.unsubscribe).toEqual(['https://push.teste/atual']);
  expect(result.log.upsert).toEqual([]);
});

test('desligar revoga a autorização da tarefa mesmo se o navegador recusar a remoção', async ({page}) => {
  await preparar(page, 'nenhuma');
  await page.waitForLoadState('load');
  const result = await page.evaluate(async () => {
    const w = window as any;
    const reg: any = await navigator.serviceWorker.ready;
    const optedIn = async () => !!(await caches.match('/__nq_preferences__/study-reminder', { cacheName:'nq-preferences' }));
    await w.toggleStudyReminders();
    const active = await optedIn();
    reg.periodicSync.unregister = async () => { throw Error('remoção indisponível'); };
    await w.toggleStudyReminders();
    return [active, await optedIn()];
  });
  expect(result).toEqual([true, false]);
});

test('religar enquanto o aparelho cancela mantém o último pedido', async ({page}) => {
  await preparar(page, 'nenhuma');
  await entrar(page);
  await page.evaluate(async () => {
    const w = window as any;
    const reg: any = await navigator.serviceWorker.ready;
    await w.toggleStudyReminders();
    const sub = await reg.pushManager.getSubscription();
    const remove = sub.unsubscribe;
    sub.unsubscribe = () => new Promise(resolve => {
      w.finishOff = async () => resolve(await remove());
    });
    w.off = w.toggleStudyReminders();
  });
  await page.waitForFunction(() => !!(window as any).finishOff);
  const state = await page.evaluate(async () => {
    const w = window as any;
    const reg: any = await navigator.serviceWorker.ready;
    const on = w.toggleStudyReminders();
    await new Promise(resolve => setTimeout(resolve, 0));
    await w.finishOff();
    await Promise.all([w.off, on]);
    await w._initPushOnLoad();
    return [!!await reg.pushManager.getSubscription(), localStorage.getItem('nq-push-subscribed'), w.__push.subscribe.length];
  });
  expect(state).toEqual([true, '1', 2]);
});

test('a permissão pedida por uma conta não inscreve a conta seguinte', async ({page}) => {
  await preparar(page, 'nenhuma');
  await entrar(page);
  const result = await page.evaluate(async () => {
    const w = window as any;
    w.Notification.permission = 'default';
    w.Notification.requestPermission = async () => {
      w.authUser = { id:'outra-conta' };
      w.Notification.permission = 'granted';
      return 'granted';
    };
    await w.toggleStudyReminders();
    return [localStorage.getItem('nq_notif_enabled'),w.__push.subscribe,w.__push.upsert];
  });
  expect(result).toEqual([null,[],[]]);
});
