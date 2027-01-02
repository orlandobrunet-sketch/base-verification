import { test, expect, type Page } from '@playwright/test';
import { injectGameState } from '../helpers/game';

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });
test.beforeEach(async ({ page }) => {
  await page.route('**/*', route => new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort());
  await page.goto('/jogar/');
});

test('pergunta → Grimório → mesma pergunta, com foco e rascunho preservados', async ({ page }) => {
  await injectGameState(page, {}, { asGuest: true });
  await expect(page.locator('#question')).not.toHaveText('');
  const question = await page.locator('#question').innerText();
  const snapshot = () => page.evaluate(() => {
    const s = (0, eval)('state');
    return JSON.stringify({ idx: s.idx, lives: s.lives, score: s.score, correctTotal: s.correctTotal });
  });
  const before = await snapshot();
  const opener = page.locator('[data-action="openBibliotecaModal"]:visible').first();
  await opener.click();
  await expect(page.locator('#nqdPane-library')).toBeVisible();
  await expect(page.locator('#bibliotecaModal')).toBeHidden();
  await expect(page.locator('.nqd-brand-close')).toHaveAccessibleName('Voltar à questão');
  await expect(page.locator('.nqd-back')).toHaveText('Voltar à questão');
  await page.locator('.bib-suggest-toggle').click();
  await page.locator('#bibSuggestReason').fill('Rascunho local de teste');
  await page.keyboard.press('Escape');
  await expect(page.locator('#bibSuggestFields')).toBeHidden();
  await expect(page.locator('.bib-suggest-toggle')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#nqDashboard')).toHaveCount(0);
  await expect(opener).toBeFocused();
  await expect(page.locator('#question')).toHaveText(question);
  expect(await snapshot()).toBe(before);
  await opener.click();
  await expect(page.locator('#nqdPane-library')).toBeVisible();
  await expect(page.locator('#bibSuggestReason')).toHaveValue('Rascunho local de teste');
  await expect(page.locator('#bibSuggestForm')).toHaveCount(1);
});

test('visitante mantém bloqueios; visão administrativa não grava descobertas', async ({ page }) => {
  await page.locator('[data-portal-route="guest"]').click();
  await page.locator('[data-atrium-route="library"]').click();
  await expect(page.locator('#nqdPane-library')).toBeVisible();
  await expect(page.locator('[data-library-item]')).toHaveCount(0);
  const before = await page.evaluate(() => [localStorage.getItem('unlockedArticles'), localStorage.getItem('nq-unlocked-refs')]);
  await page.keyboard.press('Escape');
  await page.evaluate(() => { (window as any).isAdminUser = () => true; void (window as any).openBibliotecaModal(); });
  await expect(page.locator('#nqdPane-library')).toBeVisible();
  await expect(page.locator('.nqd-library-summary')).toHaveText('Obras com conteúdo descoberto: 0/778');
  await expect(page.locator('[data-library-work]:visible')).toHaveCount(778);
  await expect(page.locator('[data-library-item]')).toHaveCount(778);
  await expect(page.locator('[data-library-item]:visible')).toHaveCount(778);
  await expect(page.locator('#nqDashLibraryFilter option[value="guideline"]')).toHaveCount(0);
  // 149 obras na origem. As duas edições do capítulo da ADA ocupam uma única linha.
  await expect(page.locator('[data-library-item] [data-library-guideline="true"]')).toHaveCount(148);
  expect(await page.evaluate(() => [localStorage.getItem('unlockedArticles'), localStorage.getItem('nq-unlocked-refs')])).toEqual(before);
});

test('retorno fica desobstruído com texto a 200% em 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.locator('[data-portal-route="guest"]').click();
  await page.locator('[data-atrium-route="library"]').click();
  await expect(page.locator('#nqdPane-library')).toBeVisible();
  await page.evaluate(() => { document.documentElement.style.fontSize = '32px'; });
  const back = page.locator('.nqd-brand-close');
  await expect(back).toHaveAccessibleName('Voltar ao Átrio');
  const unobstructed = await back.evaluate(el => {
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  });
  expect(unobstructed).toBe(true);
  await back.click();
  await expect(page.locator('#nqDashboard')).toHaveCount(0);
  await expect(page.locator('#atriumMain')).toBeVisible();
});


test('retoma busca, filtro, resumo e leitura sem transferir contexto para outra conta', async ({ page }) => {
  await page.locator('[data-portal-route="guest"]').click();
  // Mantém o catálogo real e os mesmos desbloqueios ao trocar de identidade.
  // A prévia administrativa de todas as obras já é exercitada acima.
  await page.evaluate(() => {
    localStorage.setItem('nq-unlocked-refs', JSON.stringify([
      'kdigo_ckd', 'kdigo_ckd_2024', 'kdigo_ckd_mbd_2009', 'kdigo_bp_ckd_2021', 'kdigo_lipids_ckd_2013',
    ]));
  });
  const opener = page.locator('[data-atrium-route="library"]');
  await opener.click();
  await expect(page.locator('#nqDashboard')).toHaveAttribute('data-dashboard-state', 'ready');
  await page.locator('[data-library-filter-toggle]').click();
  await page.locator('#nqDashLibrarySearch').fill('kdigo');
  await page.locator('#nqDashLibraryFilter').selectOption('theme:DRC');
  await page.locator('#nqDashLibrarySort').selectOption('oldest');
  const first = page.locator('[data-library-item]:visible').first();
  await expect(page.locator('[data-library-item]:visible').nth(1)).toBeVisible();
  const key = await first.locator('[data-library-key]').getAttribute('data-library-key');
  await first.locator('[data-action="_dashToggleArticle"]').click();
  await expect(page.locator('.bib-resumo-modal [role="dialog"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.bib-resumo-modal')).toHaveCount(0);
  await expect(first.locator('[data-action="_dashToggleArticle"]')).toBeFocused();
  const scroll = await page.locator('.nqd-main').evaluate(el => { el.scrollTop = 240; return el.scrollTop; });
  expect(scroll).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await opener.click();
  await expect(page.locator('#nqDashboard')).toHaveAttribute('data-dashboard-state', 'ready');
  await expect(page.getByRole('tab', { name: 'Todos' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#nqDashLibrarySearch')).toHaveValue('kdigo');
  await expect(page.locator('#nqDashLibraryFilter')).toHaveValue('theme:DRC');
  await expect(page.locator('#nqDashLibrarySort')).toHaveValue('oldest');
  await expect(page.locator('[data-library-item]:visible').first().locator('[data-library-key]')).toHaveAttribute('data-library-key', key!);
  await expect(page.locator('[data-library-item]:visible').first().locator('[data-action="_dashToggleArticle"]')).toHaveAttribute('aria-haspopup', 'dialog');
  await expect(page.locator('.bib-resumo-modal')).toHaveCount(0);
  await expect.poll(() => page.locator('.nqd-main').evaluate(el => el.scrollTop)).toBe(scroll);
  await page.keyboard.press('Escape');
  await page.evaluate(() => { (window as any).authUser = { id: 'outra-conta-local' }; });
  await opener.click();
  await expect(page.locator('#nqDashboard')).toHaveAttribute('data-dashboard-state', 'ready');
  await expect(page.locator('#nqDashLibrarySearch')).toHaveValue('');
  await expect(page.locator('#nqDashLibraryFilter')).toHaveValue('all');
  await expect(page.locator('#nqDashLibrarySort')).toHaveValue('recent');
  await expect(page.locator('[data-library-item].is-expanded')).toHaveCount(0);
  await expect(page.locator('.bib-resumo-modal')).toHaveCount(0);
  await expect.poll(() => page.locator('.nqd-main').evaluate(el => el.scrollTop)).toBe(0);
});


test('lista compacta mantém um estudo por linha e abre a leitura em popup', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('[data-portal-route="guest"]').click();
  await page.evaluate(() => { (window as any).isAdminUser = () => true; });
  await page.locator('[data-atrium-route="library"]').click();
  await expect(page.locator('#nqDashboard')).toHaveAttribute('data-dashboard-state', 'ready');
  const cards = page.locator('[data-library-item]:visible');
  await expect(cards.first()).toBeVisible();
  const boxes = await cards.evaluateAll(elements => elements.slice(0, 3).map(el => {
    const r = el.getBoundingClientRect(); return { x:r.x, y:r.y, width:r.width, height:r.height };
  }));
  expect(boxes).toHaveLength(3);
  for (const [i, box] of boxes.entries()) {
    expect(box.height).toBeLessThan(240);
    expect(box.width).toBeGreaterThan(900);
    if (i) expect(box.y).toBeGreaterThanOrEqual(boxes[i-1].y + boxes[i-1].height - 1);
  }
  await cards.first().getByRole('button', {name:'Ler resumo',exact:true}).click();
  await expect(page.locator('.bib-resumo-modal [role="dialog"]')).toBeVisible();
  expect((await cards.first().boundingBox())!.height).toBeCloseTo(boxes[0].height, 1);
  await page.keyboard.press('Escape');
  await expect(page.locator('.bib-resumo-modal')).toHaveCount(0);
  await expect(cards.first().getByRole('button', {name:'Ler resumo',exact:true})).toBeFocused();
});

test('ações do estudo exibem link e copiam o título sem abrir o resumo', async ({ page }) => {
  await page.locator('[data-portal-route="guest"]').click();
  await page.evaluate(async () => {
    // O catálogo completo agora tem links diretos. A busca continua necessária
    // quando a ficha vem sem um endereço HTTPS utilizável.
    await (window as any).carregarDadosGrimorio();
    const refs = (0, eval)('refsDB');
    refs.teste_sem_https = { label: 'Fonte de teste sem HTTPS', url: 'http://example.invalid/', ano: 2020 };
    (window as any).isAdminUser = () => true;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: async (text: string) => { (window as any).__copiedTitle = text; }
    }});
  });
  await page.locator('[data-atrium-route="library"]').click();
  await expect(page.locator('#nqDashboard')).toHaveAttribute('data-dashboard-state', 'ready');
  const query = page.locator('#nqDashLibrarySearch');
  await query.fill('Fonte de teste sem HTTPS');
  const card = page.locator('[data-library-item]:visible').filter({ has: page.getByRole('link', { name: 'Buscar artigo' }) }).first();
  const copy = card.locator('[data-action="_dashCopyTitle"]');
  await expect(copy).toHaveAccessibleName('Copiar título');
  const title = await copy.getAttribute('data-copy-title');
  expect(title).toBe('Fonte de teste sem HTTPS');
  const search = card.getByRole('link', { name: 'Buscar artigo' });
  await expect(search).toHaveAttribute('href', `https://scholar.google.com/scholar?q=${encodeURIComponent(title!)}`);
  await expect(search).toHaveAttribute('target', '_blank');
  await expect(search).toHaveAttribute('rel', 'noopener noreferrer');
  await copy.click();
  await expect(copy).toHaveText('Copiado');
  expect(await page.evaluate(() => (window as any).__copiedTitle)).toBe(title);
  await expect(page.locator('.bib-resumo-modal')).toHaveCount(0);
  await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw new Error('permission denied'); }; });
  await copy.click();
  await expect(copy).toHaveText('Tentar copiar');
  await query.fill(flowOriginal);
  const real = page.locator('[data-library-item]:visible').filter({ has: page.locator('[data-library-read-key="flow_study"]') });
  const direct = real.getByRole('link', { name: 'Abrir artigo' });
  await expect(direct).toBeVisible();
  const sourceUrl = await direct.getAttribute('href');
  expect(sourceUrl).toBe(await page.evaluate(() => (0, eval)('refsDB.flow_study.url')));
  expect(sourceUrl).toMatch(/^https:\/\//);
});

const flowOriginal = 'Effects of Semaglutide on Chronic Kidney Disease in Patients with Type 2 Diabetes';

async function openCopyFixture(page: Page, blocked = false) {
  await page.locator('[data-portal-route="guest"]').click();
  await page.evaluate(blocked => {
    if (blocked) (window as any).isAdminUser = () => true;
    else localStorage.setItem('nq-unlocked-refs', '["flow_study"]');
    const writes: string[] = [];
    let finish: ((success: boolean) => void) | undefined;
    (window as any).__libraryClipboard = {
      writes,
      async settle(success: boolean) {
        if (!finish) throw new Error('Sem cópia pendente');
        const complete = finish;
        finish = undefined;
        complete(success);
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      },
    };
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText(title: string) {
        writes.push(title);
        return new Promise<void>((resolve, reject) => {
          finish = success => success ? resolve() : reject(new Error('clipboard denied'));
        });
      },
    } });
  }, blocked);
  const opener = page.locator('[data-atrium-route="library"]');
  await opener.click();
  await page.locator('#nqDashLibrarySearch').fill(flowOriginal);
  if (blocked) {
    await page.locator('[data-library-filter-toggle]').click();
    await page.locator('#nqDashLibraryDiscovery').selectOption('locked');
  }
  const summary = page.locator('[data-library-read-key="flow_study"]');
  const card = page.locator('[data-library-entry]').filter({ has: summary });
  if (blocked) await expect(summary).toBeDisabled();
  const copy = card.locator('[data-action="_dashCopyTitle"]');
  await expect(copy).toBeVisible();
  return {
    copy,
    opener,
    article: card.getByRole('link', { name: /Abrir artigo/ }),
    status: page.locator('[data-library-copy-status]'),
    writes: () => page.evaluate<string[]>(() => (window as any).__libraryClipboard.writes),
    settle: (success: boolean) => page.evaluate(success => (window as any).__libraryClipboard.settle(success), success),
  };
}

test('cópia do título mantém foco, anuncia falha e permite tentar novamente em ficha bloqueada', async ({ page }) => {
  const { copy, article, status, writes, settle } = await openCopyFixture(page, true);
  await page.clock.install();
  await copy.focus();
  await page.keyboard.press('Enter');
  await expect.poll(writes).toEqual([flowOriginal]);
  await expect(copy).toBeFocused();
  await expect(copy).toHaveAttribute('aria-disabled', 'true');
  await expect(copy).toHaveAttribute('aria-busy', 'true');
  await expect(status).toHaveAttribute('role', 'status');
  await expect(status).toHaveText('Copiando título.');
  await page.keyboard.press('Enter');
  expect(await writes()).toEqual([flowOriginal]);

  await settle(false);
  await expect(copy).toBeFocused();
  await expect(copy).toBeEnabled();
  await expect(copy).toHaveText('Tentar copiar');
  await expect(status).toHaveText('Não foi possível copiar o título. Tente novamente.');
  await expect(page.locator('.nq-toast.error')).toHaveText('Não foi possível copiar o título. Tente novamente.');

  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(article).toBeFocused();
  await settle(true);
  await expect(copy).toHaveText('Copiado');
  await expect(status).toHaveText('Título copiado.');
  await expect(article).toBeFocused();

  await copy.focus();
  await page.keyboard.press('Enter');
  await page.clock.fastForward(2600);
  await expect(copy).toHaveText('Copiando…');
  await settle(true);
  await expect(copy).toHaveText('Copiado');
  expect(await writes()).toEqual([flowOriginal, flowOriginal, flowOriginal]);
});

test('cópia tardia limpa a espera quando a busca oculta a ficha', async ({ page }) => {
  const { copy, status, writes, settle } = await openCopyFixture(page);
  await copy.focus();
  await page.keyboard.press('Enter');
  await expect.poll(writes).toEqual([flowOriginal]);
  await expect(status).toHaveText('Copiando título.');

  const search = page.locator('#nqDashLibrarySearch');
  await search.fill('ficha inexistente no teste de cópia');
  await expect(copy).toBeHidden();
  await settle(true);
  await expect(status).toHaveText('');
  await expect(page.locator('.nq-toast', { hasText: 'Título copiado.' })).toHaveCount(0);
  await expect(search).toBeFocused();
  await search.fill(flowOriginal);
  await expect(copy).toBeVisible();
  await expect(copy).toBeEnabled();
});

for (const leave of ['fecha o Grimório', 'muda a sessão']) {
  test(`cópia tardia não publica confirmação depois que o usuário ${leave}`, async ({ page }) => {
    const { copy, opener, writes, settle } = await openCopyFixture(page);
    await copy.focus();
    await page.keyboard.press('Enter');
    await expect.poll(writes).toEqual([flowOriginal]);
    if (leave === 'fecha o Grimório') {
      await page.locator('#nqDashboard .nqd-brand-close').click();
      await expect(page.locator('#nqDashboard')).toHaveCount(0);
      await expect(opener).toBeFocused();
    } else {
      await page.evaluate(() => {
        const app = window as any;
        const previous = app.NQPilot.captureBinding();
        app.authUser = { id: 'library-copy-fixture' };
        if (app.NQPilot.matchesBinding(previous)) throw new Error('Sessão de teste não mudou');
      });
    }
    await settle(true);
    await expect(page.locator('.nq-toast', { hasText: 'Título copiado.' })).toHaveCount(0);
  });
}
