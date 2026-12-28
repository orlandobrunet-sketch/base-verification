import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { muteFirstVisit, chooseInitialMode, selectMode } from '../helpers/select-mode';

test.use({ serviceWorkers: 'block', storageState: {cookies: [], origins: []} });
test.beforeEach(async ({ context, baseURL }) => {
  await muteFirstVisit(context);
  const origin = new URL(baseURL!).origin;
  expect(['localhost','127.0.0.1']).toContain(new URL(origin).hostname);
  await context.route('**/*', route => route.request().method() === 'GET' &&
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
});

const title = 'Como você quer estudar?';
const guest = '[data-portal-route=guest]';
test('a Home aponta para o Portal sem antecipar a escolha e a arte do jogo só carrega depois de entrar', async ({ page }) => {
  const seen = new Set<string>();
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (/victory-jornada|grimoire-banner-1706/.test(path)) seen.add(path);
  });
  await page.goto('/');
  await expect(page.locator('.hero-sub')).toContainText(/jogo/i);
  await expect(page.locator('#nqModePicker, [data-choose-mode]')).toHaveCount(0);
  for (const id of ['nav','hero-study','hero-primary','boss','finale']) {
    const link = page.locator('a[data-cta=' + id + ']');
    await expect(link).toHaveAttribute('href', '/jogar/');
    await expect(link).not.toHaveAttribute('aria-haspopup');
  }
  const app = page.getByRole('link', {name:'Aplicativo', exact:true});
  await expect(app).toHaveAttribute('href', '/jogar/');
  const login = page.locator('.nav-login');
  await expect(login).toHaveAttribute('href','/jogar/?auth=login');
  await expect(login).not.toHaveAttribute('aria-haspopup');
  expect(seen.size).toBe(0);
  await app.click();
  await expect(page).toHaveURL(/\/jogar\/$/);
  const dialog = page.getByRole('dialog', {name: title});
  await expect(page.locator(guest)).toBeVisible();
  await expect(dialog).toBeHidden();
  // O Portal já usa o fundo do Modo Estudo, mas não a ilustração do Modo Jogo.
  expect(seen.has('/assets/victory-jornada.webp')).toBe(false);
  await page.locator(guest).click();
  await expect(dialog).toBeVisible();
  await expect(page.locator('#landingScreen')).toBeHidden();
  await expect(dialog.locator('button[data-mode-option]')).toHaveCount(2);
  await expect(dialog.locator('[data-mode-option][aria-pressed]')).toHaveCount(0);
  await expect.poll(() => seen.size).toBe(2);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.locator('#atriumMain')).toBeFocused();
  expect(await page.evaluate(() => localStorage.getItem('nq-experience-v1'))).toBeNull();
  await selectMode(page, 'study');
  await expect(page.locator('#directStudy')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('nq-experience-v1'))).toBe('study');
});

test('Entrar na Home abre o login sem mostrar a escolha de modo', async ({ page }) => {
  await page.goto('/');
  await page.locator('.nav-login').click();
  await expect(page.locator('#authModal')).toBeVisible();
  await expect(page.locator('#tabEntrar')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#nqModePicker')).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('nq-experience-v1'))).toBeNull();
});

for (const mode of ['journey', 'study']) {
  test('uma preferência salva dispensa a escolha ao entrar como visitante em ' + mode, async ({page}) => {
    await page.addInitScript(mode => localStorage.setItem('nq-experience-v1', mode), mode);
    await page.goto('/jogar/');
    await expect(page.locator('#nqModePicker')).toBeHidden();
    await page.locator(guest).click();
    await expect(page.locator(mode === 'study' ? '#directStudy' : '#atriumMain')).toBeVisible();
    await expect(page.locator('#nqModePicker')).toBeHidden();
    await expect(page.locator('html')).toHaveAttribute('data-experience', mode);
  });
}

test('o diálogo cabe em pé e deitado, aceita teclado e volta sem alterar a preferência @webkit-rotas', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-cta=hero-primary]').press('Enter');
  await expect(page).toHaveURL(/\/jogar\/$/);
  await page.locator(guest).press('Enter');
  const dialog = page.getByRole('dialog', {name:title});
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('[data-mode-option][aria-pressed]')).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  for (const [width,height] of [[320,568],[390,844],[667,375],[844,390],[1366,768]]) {
    await page.setViewportSize({width,height});
    const boxes = await dialog.evaluate(picker => {
      const [a,b] = [...picker.querySelectorAll('button[data-mode-option]')].map(el => el.getBoundingClientRect());
      return {clipped:picker.scrollWidth > picker.clientWidth + 1 || picker.scrollHeight > picker.clientHeight + 1,
        sideBySide:a.right <= b.left + 1, stacked:a.bottom <= b.top + 1};
    });
    expect(boxes.clipped, width+'x'+height).toBe(false);
    expect(width >= 667 ? boxes.sideBySide : boxes.stacked).toBe(true);
  }
  const study = dialog.getByRole('button',{name:'Modo Estudo', exact:true});
  const game = dialog.getByRole('button',{name:'Modo Jogo', exact:true});
  await page.keyboard.press('ArrowRight');
  await expect(study).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(game).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(page.locator('#atriumMain')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('nq-experience-v1'))).toBe('journey');
  const change = page.getByRole('button', { name: 'Ir para o Modo Estudo', exact: true });
  await change.click();
  await expect(game).toHaveAttribute('aria-pressed', 'true');
  await expect(study).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('Escape');
  await expect(change).toBeFocused();
  await selectMode(page, 'study');
  await expect(page.locator('#directStudy')).toBeVisible();
  const current = page.getByRole('button', {name:'Ir para o Modo Jogo', exact:true});
  await current.click();
  await expect(study).toHaveAttribute('aria-pressed','true');
  await expect(game).toHaveAttribute('aria-pressed','false');
  await dialog.getByRole('button', {name:'Fechar'}).click();
  await expect(current).toBeFocused();
  expect(await page.evaluate(() => localStorage.getItem('nq-experience-v1'))).toBe('study');
  await page.goBack();
  await expect(page.locator('#hero-title')).toBeVisible();
  await expect(dialog).toBeHidden();
});

test('ampliação e ausência das imagens preservam rótulos e acesso às opções', async ({ page }) => {
  await page.route(/(victory-jornada|grimoire-banner-1706)\.webp$/, route => route.abort());
  await page.setViewportSize({width:320,height:568});
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/jogar/');
  await page.locator(guest).click();
  const picker = page.locator('#nqModePicker[open]');
  await expect(picker).toHaveCSS('animation-name','none');
  const results = await new AxeBuilder({page}).include('#nqModePicker').analyze();
  expect(results.violations.filter(v => ['critical','serious'].includes(v.impact || ''))).toEqual([]);
  await page.addStyleTag({content:'html { font-size: 200% !important }'});
  const choices = picker.locator('button[data-mode-option]');
  await expect(choices).toHaveCount(2);
  for (const choice of await choices.all()) {
    await choice.focus();
    await expect(choice).toBeInViewport();
    expect(await choice.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  }
  expect(await picker.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await chooseInitialMode(page, 'study');
});

test('o primeiro clique espera o seletor, mesmo com a rede lenta', async ({page}) => {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/experience-picker.js*', async route => {
    await pending;
    await route.continue();
  });
  try {
    await page.goto('/jogar/', {waitUntil:'commit'});
    await expect(page.locator('#atriumMain [data-choose-mode]')).toBeDisabled();
    await page.locator(guest).click();
    await expect(page.locator('#portalRouteStatus')).toHaveText('Preparando o acesso…');
    await expect(page.locator('#nqModePicker')).toBeHidden();
  } finally {
    release();
  }
  await chooseInitialMode(page, 'study');
});

test('uma falha ao carregar o seletor ainda permite estudar e trocar', async ({page}) => {
  await page.route('**/experience-picker.js*', route => route.abort());
  await page.goto('/jogar/?modo=estudo');
  await page.locator(guest).click();
  await expect(page.locator('#directStudy')).toBeVisible();
  await expect(page.locator('#nqModePicker')).toHaveCount(0);
  await page.locator('#directStudy').getByRole('button', {name:'Ir para o Modo Jogo', exact:true}).click();
  await expect(page.locator('#atriumMain')).toBeVisible();
  await page.locator('#atriumMain').getByRole('button', {name:'Ir para o Modo Estudo', exact:true}).click();
  await expect(page.locator('#directStudy')).toBeVisible();
});
