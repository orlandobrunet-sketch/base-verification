import { expect, type BrowserContext, type Page } from '@playwright/test';

export async function muteFirstVisit(context: BrowserContext) {
  await context.addInitScript(() => {
    if (location.pathname !== '/jogar/') return;
    try {
      localStorage.setItem('nefroquest-sound', 'off');
      localStorage.setItem('nefroquest-music', 'off');
    } catch { /* Alguns cenários simulam armazenamento indisponível. */ }
  });
}

export async function chooseInitialMode(page: Page, mode: 'study' | 'journey') {
  const dialog = page.getByRole('dialog', { name: 'Como você quer estudar?' });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('button[data-mode-option]')).toHaveCount(2);
  await expect(dialog.locator('[data-mode-option][aria-pressed]')).toHaveCount(0);
  const name = mode === 'study' ? 'Modo Estudo' : 'Modo Jogo';
  await dialog.getByRole('button', { name, exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator(mode === 'study' ? '#directStudy' : '#atriumMain')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-experience', mode);
  expect(await page.evaluate(() => localStorage.getItem('nq-experience-v1'))).toBe(mode);
}

export async function selectMode(page: Page, mode: 'study' | 'journey') {
  const name = mode === 'study' ? 'Modo Estudo' : 'Modo Jogo';
  const trigger = page.getByRole('button', { name: 'Ir para o ' + name, exact: true });
  await expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Como você quer estudar?' });
  await expect(dialog).toBeVisible();
  const option = dialog.getByRole('button', { name, exact: true });
  await expect(option).toHaveAttribute('aria-pressed', 'false');
  await option.click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('html')).toHaveAttribute('data-experience', mode);
}
