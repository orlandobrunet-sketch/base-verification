import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { selectMode } from '../helpers/select-mode';

test.use({ serviceWorkers: 'block' });
test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  expect(['localhost','127.0.0.1']).toContain(new URL(origin).hostname);
  await context.route('**/*', route => route.request().method() === 'GET' &&
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
});

const title = 'Como você quer estudar?';
test('os atalhos da Home abrem a mesma escolha, sem baixar as ilustrações antes', async ({ page }) => {
  const seen = new Set<string>();
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (/victory-jornada|grimoire-banner-1706/.test(path)) seen.add(path);
  });
  await page.goto('/');
  await expect(page.locator('.hero-sub')).toContainText('jogo');
  expect(seen.size).toBe(0);
  const dialog = page.getByRole('dialog', {name: title});
  const triggers = page.locator('[data-choose-mode]');
  await expect(triggers).toHaveCount(6);
  for (const trigger of await triggers.all()) {
    await trigger.click();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('link')).toHaveCount(2);
    await expect(dialog.getByRole('link', {name:'Modo Jogo'})).toHaveAttribute('href','/jogar/?modo=jogo');
    await expect(dialog.getByRole('link', {name:'Só estudo'})).toHaveAttribute('href','/jogar/?modo=estudo');
    await expect.poll(() => seen.size).toBe(2);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  }
  expect(await page.evaluate(() => localStorage.getItem('nq-experience-v1'))).toBeNull();
  const login = page.locator('.nav-login');
  await expect(login).not.toHaveAttribute('aria-haspopup');
});

test('o diálogo cabe em pé e deitado, aceita teclado e volta sem alterar a preferência @webkit-rotas', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Começar agora', exact:true }).first().click();
  const dialog = page.getByRole('dialog', {name:title});
  await expect(dialog).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const [width,height] of [[320,568],[390,844],[667,375],[844,390],[1366,768]]) {
    await page.setViewportSize({width,height});
    const boxes = await dialog.evaluate(picker => {
      const [a,b] = [...picker.querySelectorAll('a')].map(el => el.getBoundingClientRect());
      return {clipped:picker.scrollWidth > picker.clientWidth + 1 || picker.scrollHeight > picker.clientHeight + 1,
        sideBySide:a.right <= b.left + 1, stacked:a.bottom <= b.top + 1};
    });
    expect(boxes.clipped, width+'x'+height).toBe(false);
    expect(width >= 667 ? boxes.sideBySide : boxes.stacked).toBe(true);
  }
  await page.keyboard.press('ArrowRight');
  await expect(dialog.getByRole('link',{name:'Só estudo'})).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(dialog.getByRole('link',{name:'Modo Jogo'})).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#landingScreen [data-current-mode]')).toHaveText('Modo Jogo');
  await expect(page.locator('.nq-guest-game')).toBeVisible();
  await selectMode(page, 'study');
  await expect(page.locator('.nq-guest-game')).toBeHidden();
  await expect(page.locator('.nq-guest-study')).toBeVisible();
  const current = page.getByRole('button', {name:'Trocar modo'});
  await current.click();
  await expect(dialog.getByRole('button',{name:'Só estudo'})).toHaveAttribute('aria-pressed','true');
  await expect(dialog.getByRole('button',{name:'Modo Jogo'})).toHaveAttribute('aria-pressed','false');
  await dialog.getByRole('button', {name:'Fechar'}).click();
  await expect(current).toBeFocused();
  await expect(page.locator('#landingScreen [data-current-mode]')).toHaveText('Só estudo');
  await page.goBack();
  await expect(page.locator('#hero-title')).toBeVisible();
  await expect(dialog).toBeHidden();
});

test('ampliação e ausência das imagens preservam rótulos e acesso às opções', async ({ page }) => {
  await page.route(/(victory-jornada|grimoire-banner-1706)\.webp$/, route => route.abort());
  await page.setViewportSize({width:320,height:568});
  await page.goto('/');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('[data-cta="hero-primary"]').click();
  const picker = page.locator('#nqModePicker');
  await expect(picker).toHaveCSS('animation-name','none');
  const results = await new AxeBuilder({page}).include('#nqModePicker').analyze();
  expect(results.violations.filter(v => ['critical','serious'].includes(v.impact || ''))).toEqual([]);
  await page.addStyleTag({content:'html { font-size: 200% !important }'});
  for (const choice of await picker.getByRole('link').all()) {
    await choice.focus();
    await expect(choice).toBeInViewport();
    expect(await choice.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  }
  expect(await picker.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await picker.getByRole('link',{name:'Só estudo'}).click();
  await expect(page.locator('#landingScreen [data-current-mode]')).toHaveText('Só estudo');
});

test('o primeiro clique espera o seletor, mesmo com a rede lenta', async ({page}) => {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/experience-picker.js*', async route => {
    await pending;
    await route.continue();
  });
  try {
    await page.goto('/jogar/?modo=jogo', {waitUntil:'commit'});
    await expect(page.locator('html')).toHaveAttribute('data-experience','journey');
    await expect(page.locator('#landingScreen [data-choose-mode]')).toBeDisabled();
  } finally {
    release();
  }
  await selectMode(page, 'study');
  await expect(page.locator('#landingScreen [data-current-mode]')).toHaveText('Só estudo');
});

test('uma falha ao carregar o seletor ainda permite estudar e trocar', async ({page}) => {
  await page.route('**/experience-picker.js*', route => route.abort());
  await page.goto('/jogar/?modo=estudo');
  await expect(page.locator('#landingScreen [data-current-mode]')).toHaveText('Só estudo');
  await page.getByRole('button', {name:'Trocar modo'}).click();
  await expect(page.locator('#landingScreen [data-current-mode]')).toHaveText('Modo Jogo');
  await page.locator('[data-portal-route=guest]').click();
  await page.locator('#atriumMain [data-choose-mode]').click();
  await expect(page.locator('#directStudy')).toBeVisible();
});
