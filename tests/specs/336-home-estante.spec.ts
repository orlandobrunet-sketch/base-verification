import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block' });
test.beforeEach(async ({ context, page, baseURL }) => {
  const site = new URL(baseURL!);
  expect(['localhost', '127.0.0.1']).toContain(site.hostname);
  await context.route('**/*', route => new URL(route.request().url()).origin === site.origin
    && route.request().method() === 'GET' ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await page.goto('/', { waitUntil: 'load' });
});

test('as edições e as capas seguem do ano mais recente ao mais antigo, inclusive ao filtrar', async ({ page }) => {
  const years = (values: string[]) => values.map(s => Number(s.match(/\d{4}/)?.[0]));
  const covers = years(await page.locator('a[data-guideline-cover] .guideline-cover__meta i').allTextContents());
  expect(covers).toEqual([...covers].sort((a,b) => b-a));
  await page.locator('[data-guideline-index]').first().click();
  const dialog = page.locator('#guideline-index');
  await expect(dialog).not.toContainText('publicações conferidas em');
  const links = dialog.locator('[data-guideline-source]:visible span');
  const editions = years(await links.allTextContents());
  expect(editions.length).toBe(103);
  for (const entry of await links.evaluateAll(spans => spans.map(el => ({
    label:el.textContent, group:el.closest('[data-guideline-group]')?.querySelector('h4')?.textContent
  })))) expect(entry.label).toContain(entry.group);
  expect(editions).toEqual([...editions].sort((a,b) => b-a));
  await dialog.getByRole('searchbox').fill('glomerulopatias');
  const filtered = years(await links.allTextContents());
  expect(filtered.length).toBeGreaterThan(1);
  expect(filtered).toEqual([...filtered].sort((a,b) => b-a));
  await dialog.getByRole('searchbox').fill('KDOQI 2019');
  await expect(links).toHaveCount(1);
  await expect(dialog.locator('h4:visible')).toHaveText('2019');
  for (const [term, title] of [['potassio UKKA', 'Hipercalemia'], ['EAS EFLM', 'Urinálise'],
    ['SBACV dialise', 'Acesso vascular'], ['APSN 2025', 'Doença renal do diabetes'],
    ['EAU mulheres', 'Sintomas do trato urinário inferior em mulheres'],
    ['litio EXTRIP', 'Intoxicação por lítio'], ['IPNA SHUa', 'SHUa'],
    ['COMDORA SBN', 'Síndrome hemolítico-urêmica'], ['SBN encaminhamento', 'transplante renal'],
    ['PCDT adrenal', 'Insuficiência adrenal no SUS'],
    ['PCDT DRC', 'progressão da DRC'], ['PCDT imunossupressao', 'Imunossupressão'],
    ['IPNA SSNS', 'sensível a corticoides'], ['IPNA SRNS', 'resistente a corticoides'],
    ['TTS CMV', 'Citomegalovírus'], ['TTS BK', 'Poliomavírus BK'],
    ['ERKNet displasia', 'Displasia renal'], ['NICE NG107', 'Terapia renal substitutiva'],
    ['ITU cateter NG113', 'associada a cateter'], ['KDIGO gitelman', 'Gitelman']]) {
    await dialog.getByRole('searchbox').fill(term);
    await expect(dialog.locator('[data-guideline-source]:visible')).toHaveCount(1);
    await expect(dialog.locator('[data-guideline-source]:visible')).toContainText(title);
  }
});

test.describe('Estante em tela larga', () => {
  // Comece na largura de leitura. O WebKit ainda pode estar ajustando o
  // encaixe das capas se a tela mudar de tamanho durante o primeiro clique.
  test.use({ viewport: {width: 1380, height: 830}, deviceScaleFactor: 1, hasTouch: false, isMobile: false });

  test('as setas movem a estante e Home retorna à primeira capa', async ({ page }) => {
    const shelf = page.locator('[data-guideline-flow]');
    await expect(shelf).toHaveCSS('transform','none');
    await shelf.scrollIntoViewIfNeeded();
    await expect(shelf).toHaveCSS('transform','none');
    await expect(page.locator('.guideline-step').first()).toBeVisible();
    const label = page.locator('[data-guideline-active]');
    const step = page.getByRole('button',{name:'Próxima capa',exact:true});
    const before = await label.textContent();
    await step.click();
    await expect(label).not.toHaveText(before!);
    await expect.poll(() => shelf.evaluate(e=>e.scrollLeft)).toBeGreaterThan(0);
    // A legenda muda assim que a próxima capa é a mais próxima, antes de
    // terminar a rolagem suave. Espere a posição final e use a tecla real.
    const centered = () => shelf.evaluate(flow => {
      const cover = flow.querySelector<HTMLElement>('[data-guideline-cover].is-center');
      return !!cover && Math.abs(cover.offsetLeft + cover.offsetWidth / 2
        - flow.scrollLeft - flow.clientWidth / 2) <= 1;
    });
    await expect.poll(centered).toBe(true);
    await shelf.locator('[data-guideline-cover].is-center').press('Home');
    await expect(shelf.locator('[data-guideline-cover]').first()).toBeFocused();
    await expect(page.locator('.guideline-step').first()).toHaveAttribute('aria-disabled','true');
    await expect.poll(centered).toBe(true);
    await expect(label).toHaveText('KDIGO Anemia 2026');
  });

  test('uma capa lateral permanece sob o ponteiro até o clique', async ({page}) => {
    const shelf = page.locator('[data-guideline-flow]');
    await shelf.scrollIntoViewIfNeeded();
    await shelf.locator('[data-guideline-cover].is-center').press('Home');
    const label = page.locator('[data-guideline-active]');
    await page.evaluate(() => {
      document.querySelector('[data-guideline-track]')!.addEventListener('click', (e) => {
        e.preventDefault();
        const cover = (e.target as Element).closest('[data-guideline-cover]');
        if (cover) cover.setAttribute('data-activated', 'yes');
      }, {capture: true, once: true});
    });
    await expect(label).toHaveText('KDIGO Anemia 2026');
    const link = page.locator('a[data-guideline-cover]').nth(2);
    await expect(link).toBeInViewport({ratio:.95});
    await expect(link).toHaveCSS('cursor','pointer');
    await expect.poll(() => link.evaluate(el => {
      const r = el.getBoundingClientRect();
      return document.elementFromPoint(r.left + 20, r.top + 72)?.closest('a') === el;
    })).toBe(true);
    const x0 = (await link.boundingBox())!;
    await page.mouse.move(x0.x+20, x0.y+72);
    await page.mouse.down();
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))));
    const x1 = (await link.boundingBox())!;
    await page.mouse.up();
    expect(Math.abs(x1.x-x0.x)).toBeLessThan(1);
    await expect(link).toHaveAttribute('data-activated','yes');
  });

  test('End alcança a última capa e abre o índice completo', async ({page}) => {
    const link = page.locator('a[data-guideline-cover]').nth(2);
    // O foco programático pode iniciar a rolagem vertical da Home no WebKit.
    // Pressione End só quando a capa de partida já estiver visível e focada.
    await link.scrollIntoViewIfNeeded();
    await link.focus();
    await expect(link).toBeFocused();
    await expect(link).toBeInViewport({ratio:.95});
    await page.keyboard.press('End');
    const more = page.locator('.guideline-cover--more');
    await expect(more).toBeFocused();
    await expect(more).toBeInViewport({ratio:.95});
    await more.click();
    await expect(page.locator('#guideline-index')).toBeVisible();
  });

});

test('a legenda de múltipla escolha cabe na faixa larga sem palavra isolada', async ({page}) => {
  await page.setViewportSize({width: 1440,height:840});
  const label = page.locator('.proof-item dd').first();
  const lines = await label.evaluate(async el => {
    await document.fonts.ready;
    const range = document.createRange();
    range.selectNodeContents(el.firstChild!);
    return new Set([...range.getClientRects()].filter(r=>r.width>0).map(r=>Math.round(r.top))).size;
  });
  expect(lines).toBe(1);
});
