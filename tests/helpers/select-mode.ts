import { expect, type Page } from '@playwright/test';

export async function selectMode(page: Page, mode: 'study' | 'journey') {
  await page.getByRole('button', { name: 'Trocar modo', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Como você quer estudar?' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: mode === 'study' ? 'Só estudo' : 'Modo Jogo', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('html')).toHaveAttribute('data-experience', mode);
}
