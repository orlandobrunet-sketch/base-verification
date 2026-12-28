import { expect, test, type Page } from '@playwright/test';
import { muteFirstVisit } from '../helpers/select-mode';

test.use({ serviceWorkers: 'block', storageState: { cookies: [], origins: [] }, contextOptions: { reducedMotion: 'reduce' } });

const owner = '00000000-0000-4000-8000-000000000345';
const snapshot = (page: Page) => page.evaluate(id => [
  'nefroquest-owner-authority-v1:' + encodeURIComponent(JSON.stringify(id)),
  'nefroquest-study-state', 'nefroquest-detailed-stats',
].map(key => localStorage.getItem(key)), owner);

test('@webkit-rotas uma aba visitante sem SDK não recebe o histórico de quem entrou depois em outra aba', async ({ context, page, baseURL }) => {
  const { hostname, origin } = new URL(baseURL!);
  test.skip(!['localhost', '127.0.0.1'].includes(hostname), 'Teste de sessão exclusivamente local.');
  await muteFirstVisit(context);
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route('**/*', route => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin !== origin || req.method() !== 'GET' || url.pathname.includes('/assets/vendor/supabase-') ||
        ['image', 'font', 'media'].includes(req.resourceType())) return route.abort();
    return route.continue();
  });
  await context.addInitScript(() => {
    const w = window as any;
    w.NQ_DURABLE_PROGRESS = true;
    w.NQ_OWNER_CLOUD_GUARD_VERIFIED = true;
  });
  // O SDK não carregou apenas nesta aba. Ela nunca receberá SIGNED_IN.
  await page.goto('/jogar/?modo=estudo');
  expect(await page.evaluate(() => typeof (window as any).supabase)).toBe('undefined');
  await page.locator('[data-portal-route=guest]').click();
  await expect(page.locator('#directStudy')).toBeVisible();
  await expect(page.locator('#studyDeskResume')).toBeHidden();

  const account = await context.newPage();
  await account.addInitScript(id => {
    const user = { id, email: 'teste@example.invalid', user_metadata: { nickname: 'Teste' }, app_metadata: {} };
    (window as any).supabase = { createClient: () => ({
      auth: {
        getSession: async () => ({ data: { session: { user } }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      },
      from() {
        const chain: any = {
          select: () => chain, eq: () => chain, maybeSingle: async () => ({ data: null, error: null }),
          single: async () => ({ data: null, error: { message: 'offline' } }),
        };
        return chain;
      },
    }) };
  }, owner);
  await account.goto('/jogar/?modo=estudo');
  await expect.poll(() => account.evaluate(() => (window as any).NQNormalProgress?.envelope().owner)).toBe(owner);
  // Uma conta nova que só estuda tem registro durável, mas ainda não tem um save de jogo.
  expect(await account.evaluate(() => localStorage.getItem('nefroquest-save-v7'))).toBeNull();
  await account.locator('#directStudy [data-action=openDirectedStudy]').click();
  await account.locator('#nqdPane-mapa [data-action="_dashTrainCategories"]').first().click();
  await account.locator('#studyModePage .study-option-btn').first().click();
  await expect(account.locator('#studyFeedback')).toBeVisible();
  await account.getByRole('button', { name: 'Pausar e voltar' }).click();
  await account.getByRole('button', { name: 'Voltar ao estudo' }).first().click();
  await expect(account.locator('#studyDeskResume')).toContainText('Você respondeu 1');
  const saved = await snapshot(account);
  expect(saved.every(Boolean)).toBe(true);

  await page.bringToFront();
  await expect(page.locator('#studyDeskResume')).toBeHidden();
  await expect(page.locator('#directStudy')).toBeHidden();
  await expect(page.locator('#landingScreen')).toBeVisible();
  await page.locator('[data-portal-route=guest]').click();
  await expect(page.locator('#landingScreen')).toBeVisible();
  expect(await snapshot(account)).toEqual(saved);
});
