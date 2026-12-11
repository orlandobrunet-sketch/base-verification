import { test, expect, type Page } from '@playwright/test';

// Inscrição em notificações. Antes: nenhuma tela chamava a inscrição, um
// visitante gravava inscrição sem dono (legível por qualquer um) e um aparelho
// inscrito com a chave VAPID anterior continuava com ela para sempre.
// O push é simulado no navegador; nada vai a serviço de push nem ao Supabase.

const OLD_KEY = 'BEShig3Nuyd6QFD3pFk4H01-yy17a9gDc3XCpVFRphmVI9HxXlTZRxypO8icYfqjV0-BUQoFbLVrxpn1c4pZItQ';

async function preparar(page: Page, existente: 'nenhuma' | 'antiga' | 'atual') {
  await page.addInitScript(({ existente, OLD_KEY }) => {
    const bytes = (b64: string) => {
      const s = atob((b64 + '='.repeat((4 - b64.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
      return Uint8Array.from(s, c => c.charCodeAt(0));
    };
    const log: any = { subscribe: [], unsubscribe: [], upsert: [], delete: [] };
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
    const reg = { pushManager, periodicSync: { register: async () => {} }, showNotification: async () => {} };
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { ready: Promise.resolve(reg), register: async () => reg, getRegistration: async () => reg,
        getRegistrations: async () => [reg], addEventListener() {}, removeEventListener() {}, controller: null },
    });
    class FakeNotification { static permission = 'granted'; static async requestPermission() { return 'granted'; } }
    (window as any).Notification = FakeNotification;
    (window as any).__marcarExistente = () => {
      const chave = existente === 'antiga' ? bytes(OLD_KEY) : bytes((window as any)._VAPID_PUBLIC_KEY);
      if (existente !== 'nenhuma') current = makeSub('https://push.teste/' + existente, chave);
    };
    (window as any).__bytes = bytes;
  }, { existente, OLD_KEY });
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof (window as any).subscribePush === 'function' && typeof (window as any).toggleStudyReminders === 'function');
  await page.evaluate(() => {
    (window as any).__marcarExistente();
    const log = (window as any).__push;
    const g = (0, eval);
    (window as any).__supaFake = {
      from: () => ({
        upsert: async (row: any, opts: any) => { log.upsert.push({ row, opts }); return { error: null }; },
        delete: () => ({ eq: async (col: string, val: string) => { log.delete.push([col, val]); return { error: null }; } }),
      }),
    };
    g('_supaClient = window.__supaFake;');
  });
}

const entrar = (page: Page) => page.evaluate(() => (0, eval)("authUser = { id: 'conta-teste', email: 'teste@exemplo.dev' };"));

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
