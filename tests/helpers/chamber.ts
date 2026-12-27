import { expect, type Page } from '@playwright/test';

/** Conta simulada local com a permissão da Câmara, sem sessão de rede. */
export const chamberAccount = { id: 'chamber-fixture', app_metadata: { chamber_all_cases: true } };

export async function grantChamberFixture(page: Page) {
  await page.evaluate(user => { (window as any).authUser = user; }, chamberAccount);
}

/** O perfil é local e a conta de teste só é aplicada depois da entrada. */
export async function enterGuestChamber(page: Page, completed?: string[]) {
  await page.locator('[data-portal-route="guest"]').click();
  await grantChamberFixture(page);
  if (completed) {
    await page.evaluate(ids => localStorage.setItem('nq-acidbase-progress', JSON.stringify({ completed: ids })), completed);
  }
  await page.locator('[data-atrium-route="modes"]').click();
  await page.locator('[data-mode-route="balance"]:visible').click();
  const cinema = page.locator('#nqEntryCinema[open]');
  if (await cinema.count()) await page.keyboard.press('Escape');
  await expect(cinema).toHaveCount(0);
  await expect(page.locator('#landingScreen')).toBeHidden();
  await expect(page.locator('#acidBaseOverlay')).toBeVisible();
}

/** Follow the visible native CTA or desktop patient pages; never bypass unlocks. */
export async function openChamberCase(page:Page,id:string){
 const next=page.locator(`[data-ab-next="${id}"]:visible`);if(await next.count()){await next.click();return;}
 const target=page.locator(`[data-ab-case="${id}"]`);
 const tab=page.getByRole('tab',{name:/^Casos clínicos \(\d+\)$/});
 if(await tab.isVisible()){await tab.click();const paging=page.getByRole('navigation',{name:'Página',exact:true});
  for(let i=0;i<5&&!await target.isVisible();i++){const back=paging.getByRole('button',{name:'Anterior',exact:true});if(await back.isEnabled())await back.click();else break;}
  for(let i=0;i<5&&!await target.isVisible();i++){const forward=paging.getByRole('button',{name:'Próxima',exact:true});if(await forward.isEnabled())await forward.click();else break;}
 }
 await expect(target).toBeVisible();await target.click();
}

/** Decide every hypothesis through the visible controls, regardless of shuffle. */
export async function answerCouncil(page: Page, included: string[] = []) {
  const deck = page.locator('.ab-council');
  await expect(deck).toBeVisible();
  const total = await deck.locator('[data-ab-hypothesis]').count();
  expect(total).toBeGreaterThan(0);
  const seen = new Set<string>();
  for (let step = 0; step < total; step++) {
    const id = await deck.locator('[data-ab-card-id]').getAttribute('data-ab-card-id');
    if (!id || seen.has(id)) throw new Error('Hipótese ausente ou repetida');
    seen.add(id);
    await deck.locator(included.includes(id) ? '[data-ab-include]' : '[data-ab-exclude]').click();
  }
  for (const id of included) expect(seen.has(id)).toBe(true);
  await deck.locator('[data-ab-cards-submit]').click();
}
