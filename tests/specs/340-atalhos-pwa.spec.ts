import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { muteFirstVisit, selectMode } from '../helpers/select-mode';

test.use({ serviceWorkers: 'block', storageState: {cookies: [], origins: []}, contextOptions: { reducedMotion: 'reduce' } });
test.beforeEach(async ({ context, page, baseURL }) => {
  await muteFirstVisit(context);
  const site = new URL(baseURL!);
  expect(['localhost', '127.0.0.1']).toContain(site.hostname);
  await context.route('**/*', route => route.request().method() === 'GET' &&
    new URL(route.request().url()).origin === site.origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await page.clock.install();
});

const guest = '[data-portal-route=guest]';
const unexpected = '.study-mode-popup, #rapidQuizPage, #nqModePicker[open]';

test('Portal, Modo Estudo e Átrio têm um único conteúdo principal nomeado e acessível por teclado', async ({ page }) => {
  async function checkMain(id: string, name: string) {
    const main = page.getByRole('main');
    await expect(main).toHaveCount(1);
    await expect(main).toHaveAttribute('id', id);
    await expect(main).toHaveAccessibleName(name);
    const skip = page.getByRole('link', { name: /^Ir para (o acesso|o estudo|sua jornada)$/ });
    await expect(skip).toHaveAttribute('href', '/jogar/#' + id);
    await skip.focus();
    await page.keyboard.press('Enter');
    await expect(main).toBeFocused();
    const report = await new AxeBuilder({ page }).withRules([
      'landmark-main-is-top-level', 'landmark-no-duplicate-main', 'landmark-unique', 'skip-link', 'region',
    ]).analyze();
    expect(report.violations).toEqual([]);
  }

  await page.goto('/jogar/?modo=estudo');
  await checkMain('portalMain', 'Estude no seu ritmo.');
  await expect(page.locator('#portalHeroes')).toBeHidden();
  await expect(page.locator('#nqExperienceDescription')).toContainText('sem o jogo');
  await page.locator(guest).click();
  await checkMain('directStudy', 'Modo Estudo');
  await expect(page.locator(unexpected)).toHaveCount(0);
  await selectMode(page, 'journey');
  await checkMain('atriumMain', 'Seu domínio deixa rastros.');
});

test('o primeiro acesso pelo atalho Estudo chega à mesa sem seletor atrás do Portal', async ({ page }) => {
  await page.addInitScript(() => { Reflect.deleteProperty(URLSearchParams.prototype, 'size'); });
  await page.goto('/jogar/?mode=study&origem=atalho#portalMain');
  await page.evaluate(() => (window as any)._loadTopics());
  await page.clock.fastForward(15000);
  await expect(page.locator(unexpected)).toHaveCount(0);
  await expect(page.locator('#landingScreen [data-current-mode], #landingScreen [data-choose-mode]')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('data-experience', 'study');
  await expect(page).toHaveURL(/\/jogar\/\?origem=atalho#portalMain$/);
  await page.locator(guest).click();
  await expect(page.locator('#directStudy')).toBeVisible();
  await expect(page.locator(unexpected)).toHaveCount(0);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-experience', 'study');
  await expect(page.locator('#directStudy')).toBeVisible();
  await expect(page.locator(unexpected)).toHaveCount(0);
});

// Só a página local simula a ida e a volta. Nenhum provedor recebe chamadas.
async function prepareGoogle(page: Page) {
  await page.route('**/assets/vendor/supabase-js-*/supabase.js*', route => route.abort());
  await page.addInitScript(() => {
    (window as any).supabase = {createClient() {
      const user = {id: 'fixture', user_metadata: {nickname: 'Atalho'}, app_metadata: {provider:'google'}};
      const session = location.search.includes('code=simulado') || location.hash.includes('access_token=simulado') ? {user} : null;
      return { auth: {
        onAuthStateChange(callback: (event: string, data: unknown) => Promise<void>) {
          (window as any).sendAuthEvent = (event: string, id = user.id) =>
            callback(event, event === 'SIGNED_OUT' ? null : {user: {...user, id}});
        },
        getSession: async () => {
          if (location.search.includes('espera=1')) {
            await new Promise<void>(resolve => { (window as any).resolveSession = resolve; });
          }
          return {data: {session}};
        },
        signInWithOAuth: async () => ({error: null}),
      }};
    }};
  });
  await page.goto('/jogar/?mode=rapidquiz');
  await page.locator('[data-portal-route=google]').click();
  await expect(page.locator('#portalRouteStatus')).toContainText('Abrindo acesso');
  expect(await page.evaluate(() => sessionStorage.getItem('nq-rapid-google'))).toMatch(/^\d+$/);
}

test('o Google preserva o convite uma vez na mesma aba sem iniciar o relógio', async ({page}) => {
  await prepareGoogle(page);
  await page.goto('/?code=simulado&origem=atalho#portalMain');
  await page.waitForURL('**/jogar/**');
  await expect(page.locator('#atriumMain')).toBeVisible();
  const invite = page.locator('#rapidShortcut');
  await expect(invite).toBeVisible();
  await expect(invite.locator('[data-action]')).toBeEnabled();
  await expect(page.locator('[data-showcase-go][aria-label="Julgamento Rápido"]')).toBeHidden();
  await page.clock.fastForward(15000);
  await expect(page.locator(unexpected)).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#atriumMain')).toBeVisible();
  await expect(invite).toBeHidden();
});

test('abrir um link do Modo Estudo antes do retorno do Google descarta o convite', async ({page}) => {
  await prepareGoogle(page);
  await page.goto('/jogar/?modo=estudo');
  await expect(page.locator('html')).toHaveAttribute('data-experience', 'study');
  expect(await page.evaluate(() => sessionStorage.getItem('nq-rapid-google'))).toBeNull();
  await page.goto('/jogar/?code=simulado');
  await expect(page.locator('#directStudy')).toBeVisible();
  await expect(page.locator('#rapidShortcut')).toBeHidden();
  await expect(page.locator(unexpected)).toHaveCount(0);
});

test('o retorno do Google por fragmento preserva o convite com o relógio parado', async ({page}) => {
  await prepareGoogle(page);
  await page.goto('/#access_token=simulado');
  await page.waitForURL('**/jogar/**');
  await expect(page.locator('#rapidShortcut')).toBeVisible();
  await expect(page.locator(unexpected)).toHaveCount(0);
  await page.getByRole('button', { name: 'Agora não', exact: true }).click();
  await expect(page.locator('#rapidShortcut')).toBeHidden();
  expect(await page.evaluate(() => sessionStorage.getItem('nq-rapid-google'))).toBeNull();
});

for (const flow of ['?code=simulado&type=recovery', '#access_token=simulado&type=signup',
  '#access_token=simulado&type=magiclink', '?code=simulado&payment=failed']) {
  test('o convite do Google respeita o retorno de ' + flow.split('=').pop(), async ({page}) => {
    await prepareGoogle(page);
    await page.goto('/' + flow);
    await page.waitForURL('**/jogar/**');
    await expect(page.locator('html')).not.toHaveClass(/nq-auth-pending/);
    await expect(page.locator('#rapidShortcut')).toBeHidden();
    await expect(page.locator(unexpected)).toHaveCount(0);
    expect(await page.evaluate(() => sessionStorage.getItem('nq-rapid-google'))).toBeNull();
  });
}

test('recarregar o portal sem retorno OAuth cancela a intenção do Google', async ({page}) => {
  await prepareGoogle(page);
  await page.reload();
  await expect(page.locator(guest)).toBeVisible();
  await expect(page.locator('#rapidShortcut')).toBeHidden();
  await page.goto('/jogar/?code=simulado');
  await expect(page.locator('#atriumMain')).toBeVisible();
  await expect(page.locator('#rapidShortcut')).toBeHidden();
});

test('um retorno do Google sem sessão não reaproveita o convite ao entrar como visitante', async ({page}) => {
  await prepareGoogle(page);
  await page.goto('/jogar/?code=invalido');
  await page.locator(guest).click();
  await expect(page.locator('#atriumMain')).toBeVisible();
  await expect(page.locator('#rapidShortcut')).toBeHidden();
  await expect(page.locator(unexpected)).toHaveCount(0);
});

test('o relógio do Julgamento só começa após entrar e escolher iniciar @webkit-rotas', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('nq-experience-v1', 'study'));
  await page.goto('/?mode=rapidquiz&origem=instalado#portalMain');
  await page.waitForURL('**/jogar/**');
  await page.clock.fastForward(15000);
  await expect(page.locator(unexpected)).toHaveCount(0);
  await expect(page.locator('#landingScreen [data-current-mode], #landingScreen [data-choose-mode]')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('data-experience', 'journey');
  await expect(page.locator('#nqExperienceDescription')).toContainText('Julgamento Rápido');
  await expect(page).toHaveURL(/\/jogar\/\?origem=instalado#portalMain$/);
  await page.locator(guest).click();
  const start = page.getByRole('button', {name: 'Iniciar Julgamento Rápido'});
  await expect(start).toBeInViewport();
  await page.clock.fastForward(15000);
  await expect(page.locator(unexpected)).toHaveCount(0);
  await start.click();
  await expect(page.locator('#mgQuestao')).toHaveText('Afirmação 1 de 10');
  await expect(page.locator('#mgTrue')).toBeEnabled();
  await page.locator('#mgSair').click();
  await expect(page.locator('#rapidQuizPage')).toHaveCount(0);
  await expect(start).toBeFocused();
});

test('dispensar ou trocar de modo na mesa cancela o convite e a recarga não o repete', async ({ page }) => {
  await page.goto('/jogar/?mode=rapidquiz');
  await page.locator(guest).click();
  const skip = page.getByRole('button', { name: 'Agora não', exact: true });
  const rapidDot = page.locator('[data-showcase-go][aria-label="Julgamento Rápido"]');
  await expect(rapidDot).toHaveCount(1);
  await expect(rapidDot).toBeHidden();
  await skip.click();
  await expect(skip).toBeHidden();
  await expect(rapidDot).toBeVisible();
  await expect(page.locator('#atriumMain')).toBeFocused();
  await page.reload();
  await expect(page.locator('#atriumMain')).toBeVisible();
  await expect(page.locator('#rapidShortcut')).toBeHidden();
  await page.goto('/jogar/?mode=rapidquiz');
  await expect(skip).toBeVisible();
  await selectMode(page, 'study');
  await expect(page.locator('#directStudy')).toBeVisible();
  await selectMode(page, 'journey');
  await expect(page.locator('#atriumMain')).toBeVisible();
  await expect(skip).toBeHidden();
  await expect(rapidDot).toBeVisible();
  await page.clock.fastForward(15000);
  await expect(page.locator(unexpected)).toHaveCount(0);
});

test('o modo explícito de um link legado prevalece sobre o convite antes e depois da entrada', async ({ page }) => {
  await page.goto('/jogar/?mode=rapidquiz');
  await expect(page.locator('#nqExperienceDescription')).toContainText('Julgamento Rápido');
  await page.goto('/jogar/?modo=estudo');
  await page.locator(guest).click();
  await expect(page.locator('#directStudy')).toBeVisible();
  await expect(page.locator('#rapidShortcut')).toBeHidden();
  await expect(page.locator(unexpected)).toHaveCount(0);
  await page.goto('/jogar/?mode=rapidquiz&modo=estudo');
  await expect(page.locator('#directStudy')).toBeVisible();
  await expect(page.locator('#rapidShortcut')).toBeHidden();
  await expect(page.locator(unexpected)).toHaveCount(0);
});

test('sem as afirmações o convite avisa da falha e permite seguir no Átrio', async ({page}) => {
  await page.route('**/data/rapid-quiz.js*', route => route.abort());
  await page.goto('/jogar/?mode=rapidquiz');
  await page.locator(guest).click();
  await expect(page.locator('#rapidTiming')).toContainText('O desafio não carregou');
  await expect(page.getByRole('button', {name:'Iniciar Julgamento Rápido'})).toBeDisabled();
  await page.getByRole('button', {name:'Agora não', exact:true}).click();
  await expect(page.locator('#atriumMain')).toBeVisible();
  await expect(page.locator(unexpected)).toHaveCount(0);
});

test('login, recuperação e retorno do pagamento prevalecem sobre o atalho', async ({page}) => {
  for (const flow of ['&auth=login#portalMain', '#error_code=otp_expired', '&payment=failed#portalMain']) {
    await page.goto('/jogar/?origem=teste&mode=study' + flow);
    if (flow.includes('payment')) {
      await expect(page.getByRole('dialog', { name:'Retorno do pagamento' })).toContainText('O checkout foi encerrado.');
    } else {
      await expect(page.locator('#authModal')).toBeVisible();
    }
    await page.clock.fastForward(15000);
    await expect(page.locator('html')).toHaveAttribute('data-experience', 'journey');
    await expect(page.locator(unexpected)).toHaveCount(0);
    expect(new URL(page.url()).search).toBe('?origem=teste');
    expect(new URL(page.url()).hash).toBe(flow.includes('otp_expired') ? '' : '#portalMain');
  }
});

for (const event of ['PASSWORD_RECOVERY', 'SIGNED_OUT']) {
  for (const order of ['antes', 'depois']) {
    test(event + ' ' + order + ' da sessão inicial cancela o convite e mantém a rota de conta', async ({ page }) => {
      await prepareGoogle(page);
      await page.goto('/jogar/?code=simulado&espera=1');
      await page.waitForFunction(() => typeof (window as any).resolveSession === 'function');
      const invite = page.locator('#rapidShortcut');
      const load = () => page.evaluate(() => (window as any).resolveSession());
      if (order === 'depois') {
        await load();
        await expect(invite).toBeVisible();
      }
      await page.evaluate(event => (window as any).sendAuthEvent(event), event);
      if (order === 'antes') await load();
      await page.clock.fastForward(15000);
      await expect(page.locator(event === 'SIGNED_OUT' ? '#landingScreen' : '#updatePasswordModal')).toBeVisible();
      await expect(invite).toHaveJSProperty('hidden', true);
      await expect(page.locator('#nqExperienceDescription')).not.toContainText('Julgamento');
      await expect(page.locator(unexpected)).toHaveCount(0);
      expect(await page.evaluate(() => sessionStorage.getItem('nq-rapid-google'))).toBeNull();
    });
  }
}

test('renovar a mesma conta mantém o convite e mudar de conta o encerra', async ({page}) => {
  await prepareGoogle(page);
  await page.goto('/jogar/?code=simulado');
  const invite = page.locator('#rapidShortcut');
  await expect(invite).toBeVisible();
  await page.evaluate(() => (window as any).sendAuthEvent('TOKEN_REFRESHED'));
  await expect(invite).toBeVisible();
  await page.evaluate(() => (window as any).sendAuthEvent('SIGNED_IN', 'outro-leitor'));
  await expect(page.locator('#atriumMain')).toBeVisible();
  await expect(invite).toHaveJSProperty('hidden', true);
  await expect(page.locator('#nqExperienceDescription')).not.toContainText('Julgamento');
  await expect(page.locator(unexpected)).toHaveCount(0);
});

test('uma saída durante a renovação da mesma conta encerra o convite @webkit-rotas', async ({page}) => {
  await prepareGoogle(page);
  await page.goto('/jogar/?code=simulado');
  const invite = page.locator('#rapidShortcut');
  await expect(invite).toBeVisible();
  await page.evaluate(async () => {
    const app = window as any;
    app.NQ_DURABLE_PROGRESS = true;
    let release!: (ok: boolean) => void;
    const pending = new Promise<boolean>(resolve => { release = resolve; });
    app._prepareProgressOwnerAsync = (id: string | null) => id ? pending : Promise.resolve(true);
    const refresh = app.sendAuthEvent('TOKEN_REFRESHED');
    await app.sendAuthEvent('SIGNED_OUT');
    release(true);
    await refresh;
  });
  await expect(page.locator('#landingScreen')).toBeVisible();
  await expect(invite).toHaveJSProperty('hidden', true);
  await expect(page.locator('#nqExperienceDescription')).not.toContainText('Julgamento');
  await expect(page.locator(unexpected)).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).authUser)).toBeNull();
});
