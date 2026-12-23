import { test, expect, type Page } from '@playwright/test';
import { injectGameState } from '../helpers/game';

// Os atalhos 1–4 / A–D e Enter servem a questão da jornada. Com um diálogo
// modal aberto por cima, a questão está escondida: a tecla não pode respondê-la
// nem avançar. O foco inicial da Conta cai num bloco de leitura (não num
// botão), e um clique no texto de qualquer diálogo leva o foco para fora dos
// controles — nos dois casos a tecla chegava à questão de trás.
test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

async function preparar(page: Page) {
  await page.route('**/*', r => new URL(r.request().url()).hostname === 'localhost' ? r.continue() : r.abort());
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  // Ouro zerado: um acerto não cruza o marco de 100 e não abre o aviso
  // "Como usar seu ouro" (outro diálogo modal) por cima da questão.
  // A sessão inicial pode chegar após a questão. Entrar como visitante impede que o Portal volte sobre os atalhos.
  await injectGameState(page, { gold: 0 }, { asGuest: true });
  await expect(page.locator('#landingScreen')).toBeHidden();
}
const estado = (page: Page) => page.evaluate(() => (0, eval)('({answered: state.answered, idx: state.idx, lives: state.lives})'));

test('com a Conta aberta, 1 e B não respondem a questão de trás', async ({ page }) => {
  await preparar(page);
  const antes = await estado(page);
  await page.evaluate(() => (window as any).openAccountModal());
  const dialogo = page.getByRole('dialog', { name: 'Minha Conta' });
  await expect(dialogo).toBeVisible();
  for (const tecla of ['1', 'b', 'Enter']) await page.keyboard.press(tecla);
  expect(await estado(page)).toEqual(antes);
  await expect(page.locator('#options .option.correct, #options .option.wrong')).toHaveCount(0);
});

test('clicar no texto de um diálogo e digitar 2 não responde a questão', async ({ page }) => {
  await preparar(page);
  const antes = await estado(page);
  await page.evaluate(() => (window as any).openPlanModal());
  const titulo = page.locator('#planTitle');
  await expect(titulo).toBeVisible();
  await titulo.click();
  await page.keyboard.press('2');
  expect(await estado(page)).toEqual(antes);
});

test('depois de responder, Enter com diálogo aberto não avança a questão', async ({ page }) => {
  await preparar(page);
  await page.locator('#options .option').first().click();
  await expect.poll(() => page.evaluate(() => (0, eval)('state.answered'))).toBe(true);
  await page.waitForTimeout(800); // passa a trava de repique do Enter
  const antes = await estado(page);
  await page.evaluate(() => (window as any).openAccountModal());
  await expect(page.getByRole('dialog', { name: 'Minha Conta' })).toBeVisible();
  await page.keyboard.press('Enter');
  await page.keyboard.press(' ');
  expect(await estado(page)).toEqual(antes);
});

test('sem diálogo, os atalhos continuam respondendo e avançando', async ({ page }) => {
  await preparar(page);
  await page.locator('#question').click();
  await page.keyboard.press('1');
  await expect.poll(() => page.evaluate(() => (0, eval)('state.answered'))).toBe(true);
  const idx = await page.evaluate(() => (0, eval)('state.idx'));
  await page.waitForTimeout(800);
  await page.locator('#question').click();
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => (0, eval)('state.answered'))).toBe(false);
  expect(await page.evaluate(() => (0, eval)('state.idx'))).not.toBe(idx);
});

test('fechada a Conta, o atalho volta a responder', async ({ page }) => {
  await preparar(page);
  await page.evaluate(() => (window as any).openAccountModal());
  const dialogo = page.getByRole('dialog', { name: 'Minha Conta' });
  await expect(dialogo).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialogo).toHaveCount(0);
  await page.locator('#question').click();
  await page.keyboard.press('a');
  await expect.poll(() => page.evaluate(() => (0, eval)('state.answered'))).toBe(true);
});
