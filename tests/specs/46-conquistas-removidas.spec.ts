import { test, expect, type Page } from '@playwright/test';
import { injectGameState } from '../helpers/game';
import { prepareJourneyUI } from '../helpers/journey-ui';

test.use({ serviceWorkers: 'block' });

/**
 * NQ-02: o contador de conquistas não pode divergir do que o modal mostra.
 *
 * O array salvo em `nefroquest-achievements` guarda identificadores
 * conquistados um dia. Três conquistas foram removidas de propósito —
 * 'speed_demon' premiava responder rápido, 'night_scholar' e 'marathon_runner'
 * premiavam virar noite —, mas continuam gravadas no save de quem as ganhou.
 *
 * As LINHAS do modal sempre foram imunes: são geradas a partir da lista atual.
 * O CONTADOR não era — somava o array salvo inteiro e podia exibir "14/12",
 * mais conquistas do que existem. A Central já filtrava; o modal legado não.
 *
 * A INVARIANTE aqui não depende de saber quais identificadores existem hoje: o
 * número do contador tem de ser exatamente o número de linhas marcadas como
 * obtidas. Ela pega os dois erros possíveis de uma vez — contador inflado por
 * conquista inexistente, e filtro apertado demais que zeraria quem tem
 * conquista de verdade.
 */

const CHAVE = 'nefroquest-achievements';
const REMOVIDAS = ['speed_demon', 'night_scholar', 'marathon_runner'];

async function abrirCom(page: Page, conquistas: string[], owner?: string) {
  await prepareJourneyUI(page);
  await injectGameState(page, {}, { navigateToApp: true, authUser: owner ? { id: owner } : undefined });
  await page.waitForLoadState('load');
  await expect(page.locator('#mainApp')).toBeVisible({ timeout: 15000 });
  await page.evaluate(({ chave, lista }) => {
    localStorage.setItem(chave, JSON.stringify(lista));
  }, { chave: CHAVE, lista: conquistas });
}

async function medirModal(page: Page) {
  await page.evaluate(() => (window as any).showAchievementsModal?.());
  await page.locator('.nqach-count strong').first().waitFor({ timeout: 10000 });
  return page.evaluate(() => {
    const texto = document.querySelector('.nqach-count strong')?.textContent || '0 de 0';
    const [obtidas, total] = texto.split(' de ').map((n) => Number(n.trim()));
    return {
      obtidas,
      total,
      linhasObtidas: document.querySelectorAll('.nqach-achievement.unlocked').length,
      linhasTotais: document.querySelectorAll('.nqach-achievement').length,
    };
  });
}

test.describe('Contador de conquistas', () => {
  test('o contador bate com as linhas mostradas, com conquistas removidas no save', async ({ page }) => {
    await abrirCom(page, [...REMOVIDAS]);
    const m = await medirModal(page);

    expect(m.linhasTotais, 'o modal precisa listar conquistas').toBeGreaterThan(0);
    expect(m.total, 'o denominador precisa ser a lista atual').toBe(m.linhasTotais);
    expect(
      m.obtidas,
      `o contador (${m.obtidas}) diverge das linhas obtidas (${m.linhasObtidas}) — conquistas removidas estão sendo somadas`,
    ).toBe(m.linhasObtidas);
  });

  test('um save só com conquistas removidas mostra zero', async ({ page }) => {
    await abrirCom(page, [...REMOVIDAS]);
    const m = await medirModal(page);
    expect(m.obtidas, 'conquistas que não existem mais não podem contar').toBe(0);
  });

  test('o contador nunca passa do total', async ({ page }) => {
    // Save exagerado: as removidas mais identificadores que nunca existiram.
    await abrirCom(page, [...REMOVIDAS, 'inventada_a', 'inventada_b', 'inventada_c', 'inventada_d']);
    const m = await medirModal(page);
    expect(m.obtidas, `contador acima do total: ${m.obtidas}/${m.total}`).toBeLessThanOrEqual(m.total);
    expect(m.obtidas).toBe(m.linhasObtidas);
  });

  test('um save misto conserva a conquista válida e ignora só as removidas', async ({ page }) => {
    await abrirCom(page, [...REMOVIDAS, 'century_club']);
    const m = await medirModal(page);
    expect(m.obtidas).toBe(1);
    expect(m.linhasObtidas).toBe(1);
    await expect(page.locator('.nqach-achievement[data-achievement-id="century_club"]')).toHaveClass(/unlocked/);
  });

  test('o filtro não zera quem tem conquista de verdade', async ({ page }) => {
    // A contrapartida. Deixa o próprio jogo desbloquear o que for legítimo a
    // partir do estado injetado, e só então mede: se o filtro estivesse
    // apertado demais, o contador cairia abaixo das linhas obtidas.
    await prepareJourneyUI(page);
    await injectGameState(page, {}, { navigateToApp: true });
    await page.waitForLoadState('load');
    await expect(page.locator('#mainApp')).toBeVisible({ timeout: 15000 });
    await page.evaluate(() => (window as any).checkAchievements?.());

    const m = await medirModal(page);
    expect(m.obtidas, 'o contador não pode ficar abaixo do que o modal marca como obtido').toBe(m.linhasObtidas);
  });
});

test('troféu da Câmara acompanha o acesso nas duas coleções sem alterar os registros', async ({page}) => {
  await abrirCom(page, ['century_club', 'acid_base_master', 'speed_demon'], 'chamber-fixture');
  const snapshot = () => page.evaluate(key => localStorage.getItem(key), CHAVE);
  const before = await snapshot();
  const access = (allowed: boolean) => page.evaluate(allowed => {
    (window as any).authUser = { id: 'chamber-fixture', app_metadata: { chamber_all_cases: allowed } };
  }, allowed);
  const row = '[data-achievement-id="acid_base_master"]';
  expect(await medirModal(page)).toEqual({obtidas: 1, total: 11, linhasObtidas: 1, linhasTotais: 11});
  await expect(page.locator('.nqach-card')).not.toContainText('Câmara do Equilíbrio');
  await access(true);
  await expect(page.locator('.achievements-popup')).toHaveCount(0);
  expect(await medirModal(page)).toEqual({obtidas: 2, total: 12, linhasObtidas: 2, linhasTotais: 12});
  await expect(page.locator('.nqach-card ' + row)).toHaveClass(/unlocked/);
  await page.evaluate(() => {
    (window as any).closeAchievementsModal();
    return (window as any).openDashboard({ tab: 'achievements' });
  });
  const pane = page.locator('#nqdPane-achievements');
  await expect(pane.locator(row)).toBeVisible();
  await expect(pane.locator('.nqd-achievement-summary')).toHaveAttribute('aria-label', /^2 de 12/);
  await pane.locator('[data-achievement-filter=unlocked]').click();
  await access(false);
  await expect(pane).toBeVisible();
  await expect(pane.locator(row)).toHaveCount(0);
  await expect(pane.locator('[data-trophy-item="achievement-acid_base_master"]')).toHaveCount(0);
  await expect(pane.locator('.nqd-achievement-summary')).toHaveAttribute('aria-label', /^1 de 11/);
  await expect(pane.locator('.nqd-achievement:visible')).toHaveCount(1);
  await access(true);
  await expect(pane.locator(row)).toBeVisible();
  await expect(pane.locator('.nqd-achievement:visible')).toHaveCount(2);
  expect(await snapshot()).toBe(before);
});


for (const surface of ['painel', 'modal'] as const) {
  test('troca direta de conta fecha as conquistas mesmo com permissões iguais no ' + surface, async ({page}) => {
    await abrirCom(page, ['century_club'], 'perfil-1');
    const trocar = (id: string) => page.evaluate(id => {
      (window as any).authUser = { id };
    }, id);
    const panel = surface === 'painel';
    if (panel) await page.evaluate(() => (window as any).openDashboard({ tab: 'achievements' }));
    else await medirModal(page);
    const collection = page.locator(panel ? '#nqdPane-achievements' : '.achievements-popup');
    await expect(collection).toBeVisible();
    await trocar('perfil-1');
    await expect(collection).toBeVisible();
    await trocar('perfil-2');
    await expect(page.locator(panel ? '#nqDashboard' : '.achievements-popup')).toHaveCount(0);
  });
}
