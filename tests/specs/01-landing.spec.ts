import { test, expect } from '@playwright/test';

test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => route.request().method() === 'GET'
    && new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
});

test.describe('Imagens da Home', { tag: '@webkit-rotas' }, () => {
  test.use({ serviceWorkers: 'block' });
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('Sobre o projeto identifica o autor e oferece o site ao abrir o rodapé', async ({page}) => {
    await page.goto('/');
    const footer = page.locator('footer.footer');
    const toggle = footer.locator('summary', {hasText:'Sobre o projeto'});
    const site = footer.getByRole('link', {name:'drorlandobrunet.com.br', exact:true});
    const href = 'https://drorlandobrunet.com.br/';
    const metadata = await page.locator('script[type="application/ld+json"]').first().textContent();
    const {creator} = JSON.parse(metadata!);
    expect(creator).toMatchObject({name:'Orlando Brunet Filho', jobTitle:'Médico nefrologista', url:href});
    await expect(footer.locator('a[href="' + href + '"]')).toBeHidden();
    await page.evaluate(() => window.scrollTo({top:document.body.scrollHeight, behavior:'instant'}));
    await toggle.press('Enter');
    await expect(footer.getByText(creator.name, {exact:true})).toBeVisible();
    await expect(footer).toContainText('Médico nefrologista · CRM-PR 43652');
    await expect(footer).toContainText('Nefrologia · RQE 34658');
    await expect(footer).toContainText('Clínica Médica · RQE 33894');
    await expect(site).toHaveAttribute('href', href);
    await expect(site).toBeInViewport({ratio:.95});
    await toggle.click();
    await expect(footer.getByText(creator.name, {exact:true})).toBeHidden();
  });

  test('Explorar amplia a cena, aceita teclado e volta à Home sem perder a etapa', async ({ page }) => {
    await page.goto('/');
    const link = page.getByRole('link', { name: 'Explorar o néfron' });
    const modal = page.getByRole('dialog', { name: 'Explorar o néfron' });
    await link.click();
    await expect(modal).toBeVisible();
    await expect(page).toHaveURL(/#experiencia$/);
    await expect(modal.getByRole('heading', { name: 'Glomérulo' })).toBeVisible();
    await modal.getByRole('button', {name: /Avançar para/}).click();
    await expect(modal.getByRole('heading', { name: 'Túbulo proximal' })).toBeVisible();
    await modal.getByRole('tab', { name: 'Proximal' }).press('ArrowRight');
    await expect(modal.getByRole('heading', { name: 'Alça de Henle' })).toBeVisible();
    await modal.getByRole('tab', { name: 'Coletor' }).click();
    await expect(modal.getByRole('heading', {name: 'Ducto coletor'})).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();
    await expect(page).not.toHaveURL(/#experiencia$/);
    await expect(link).toBeFocused();
    await expect(page.getByRole('tab', {name:'Conquista'})).toHaveAttribute('aria-selected', 'true');
    await link.click();
    await page.goBack();
    await expect(modal).toBeHidden();
    await page.goForward();
    await expect(modal).toBeVisible();
    await modal.getByRole('button', {name: 'Voltar à Home'}).click();
    await expect(modal).toBeHidden();
    await expect(page).not.toHaveURL(/#experiencia$/);
    await expect(page.locator('.hero-lab')).toHaveCount(1);
  });

  test('o endereço do néfron abre a vista ampliada e permite voltar sem sair do site', async ({page}) => {
    await page.goto('/#experiencia');
    const modal = page.getByRole('dialog', {name: 'Explorar o néfron'});
    await expect(modal).toBeVisible();
    await modal.getByRole('button', {name:'Voltar à Home'}).click();
    await expect(page).not.toHaveURL(/#experiencia$/);
    await expect(page.locator('.hero-shell > #experiencia')).toBeVisible();
    await expect(page.locator('#nav a[href="#classes"]')).toHaveText('Modo Jogo');
    await expect(page.getByRole('link', { name: 'Começar agora', exact:true })).toHaveCount(3);
    const copy = page.locator('#metodo .section-copy > p').first();
    await expect(copy.locator('br')).toHaveCount(1);
    expect(await copy.innerText()).toContain('estudo.\nA experiência de jogo acompanha o progresso.');
  });

  test('a abertura só baixa a arte visível e uma entrega atrasada não substitui a cena escolhida', async ({ page }) => {
    const requests: string[] = [];
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const scene = page.locator('#experiencia');
    const art = scene.locator('.film.on');
    let release!: () => void;
    const delayed = new Promise<void>(done => { release = done; });
    await page.route('**/landing/assets/nefron-*.webp', async route => {
      const url = new URL(route.request().url());
      const name = url.pathname.split('nefron-')[1];
      requests.push(name);
      if (name === 'proximal.webp') await delayed;
      await route.fallback();
    });
    const slow = scene.locator('.film[data-film="1"] image');
    try {
      await page.goto('/');
      await scene.scrollIntoViewIfNeeded();
      await expect(art.locator('image')).toHaveAttribute('href', /glomerulo\.webp$/);
      expect(requests).toEqual(['glomerulo.webp']);
      await scene.getByRole('tab', { name: 'Interpreta' }).click();
      await expect.poll(() => requests).toContain('proximal.webp');
      await expect(scene.getByRole('tabpanel')).toContainText('Túbulo proximal');
      await expect(art).toHaveAttribute('data-film', '0');
      await scene.getByRole('tab', { name: 'Retém' }).click();
      await expect(art).toHaveAttribute('data-film', '2');
    } finally {
      release();
    }
    await expect(slow).not.toHaveAttribute('data-src', /.+/);
    await expect(slow).toHaveAttribute('href', /proximal\.webp$/);
    await expect(art).toHaveAttribute('data-film', '2');
    await scene.getByRole('tab', { name: 'Interpreta' }).click();
    await expect(art).toHaveAttribute('data-film', '1');
    expect(requests).toEqual(['glomerulo.webp', 'proximal.webp', 'alca.webp']);
    expect(errors).toEqual([]);
  });

  test('uma imagem indisponível mantém o fundo e permite tentar de novo sem travar o texto', async ({ page }) => {
    let attempts = 0;
    await page.route('**/landing/assets/nefron-coletor.webp', route =>
      ++attempts === 1 ? route.abort() : route.fallback()
    );
    const scene = page.locator('#experiencia');
    await page.goto('/');
    const select = (name: string) => scene.getByRole('tab', { name }).click();
    await select('Conquista');
    await expect.poll(() => attempts).toBe(1);
    await expect(scene.getByRole('tabpanel')).toContainText('Ducto coletor');
    await expect(scene.locator('.film[data-film="3"] image')).not.toHaveAttribute('href', /.+/);
    await expect(scene.locator('.film.on')).toHaveAttribute('data-film', '0');
    await select('Filtra');
    await select('Conquista');
    await expect(scene.locator('.film.on')).toHaveAttribute('data-film', '3');
    expect(attempts).toBe(2);
  });
});

test('carrega sem erros de execução na abertura', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('#experiencia .film.on')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test.describe('Landing comercial', () => {
  test.beforeEach(async ({ page }) => { await page.goto('/'); });

  test('exibe a proposta principal e conduz ao jogo', async ({ page }) => {
    await page.waitForLoadState('domcontentloaded');
    await expect(page.locator('#hero-title')).toBeVisible({ timeout: 8_000 });
    const start = page.getByRole('link', { name: 'Começar agora', exact: true });
    await expect(start).toHaveCount(3);
    for (const link of await start.all()) await expect(link).toHaveAttribute('href', '/jogar/');
    await expect(page.locator('[data-cta="hero-study"]')).toHaveAttribute('href', '/jogar/');
    await expect(page.locator('[data-cta="finale"]')).toHaveAttribute('href', '/jogar/');
    await expect(page.locator('#welcomeScreen')).toHaveCount(0);
  });

  test('usa a arte nítida do Nefromante sem reamostragem por escala', async ({ page }) => {
    const artwork = page.locator('.boss-backdrop');
    await artwork.scrollIntoViewIfNeeded();
    await expect(artwork).toHaveAttribute('src', '/landing/assets/nefromancer-cajado-renal.jpg');
    await expect.poll(() => artwork.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThanOrEqual(1600);

    const presentation = await artwork.evaluate((image) => {
      const style = getComputedStyle(image);
      return {
        opacity: style.opacity,
        transform: style.transform,
        objectFit: style.objectFit,
      };
    });
    expect(presentation.opacity).toBe('1');
    expect(presentation.transform).toBe('none');
    expect(presentation.objectFit).toBe('cover');
  });

  test('integra as quatro cenas à página e preserva a paleta de leitura', async ({ page }) => {
    const stylesheets = await page.locator('link[rel="stylesheet"]').evaluateAll((links) =>
      links.map((link) => new URL((link as HTMLLinkElement).href).pathname + new URL((link as HTMLLinkElement).href).search)
    );
    expect(stylesheets.some(s => s.startsWith('/landing/styles.css')),
      'a folha da landing precisa estar linkada (versão é irrelevante aqui)').toBe(true);

    const palette = await page.evaluate(() => {
      const root = getComputedStyle(document.documentElement);
      return {
        clinical: root.getPropertyValue('--clinical').trim(),
        readable: root.getPropertyValue('--readable').trim(),
        proof: getComputedStyle(document.querySelector('.proof-ledger')!).backgroundImage,
        mask: getComputedStyle(document.querySelector('.scenery')!, '::after').backgroundImage,
        frames: [...document.querySelectorAll('.film image')].map(image => image.getAttribute('href') || image.getAttribute('data-src')),
      };
    });
    expect(palette.clinical).toBe('#69bde7');
    expect(palette.readable).toBe('#8c9cb6');
    expect(palette.proof).toContain('linear-gradient');
    expect(palette.mask).toContain('linear-gradient');
    expect(palette.frames).toEqual(['glomerulo', 'proximal', 'alca', 'coletor'].map(name =>
      '/landing/assets/nefron-' + name + '.webp'));
    const scene = page.getByRole('region', { name: 'Mergulho no néfron' });
    await expect(scene.locator('.film.on .spark').first()).toBeVisible();
    await expect(scene.getByRole('tab')).toHaveCount(4);
    await expect(scene.getByRole('tabpanel')).toHaveCount(1);
    await expect(scene.locator('.crest-name')).toHaveText('Runa da decisão');
    await expect(scene.locator('.shard.lit')).toHaveCount(1);
    const images = await scene.locator('image').evaluateAll(nodes => Promise.all(nodes.map(async el => {
      const image = new Image();
      image.src = (el.getAttribute('href') || el.getAttribute('data-src'))!;
      await image.decode();
      return image.naturalWidth;
    })));
    expect(images.every(width => width >= 1200)).toBe(true);
  });

  test('o mergulho avança pelo relógio, pausa fora da tela e volta ao glomérulo', { tag: '@webkit-rotas' }, async ({ page }) => {
    const scene = page.locator('#experiencia');
    await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
    await scene.scrollIntoViewIfNeeded();
    const state = () => scene.locator('[aria-selected=true] .bar').evaluate(el => el.getAnimations()[0]?.playState);
    await expect.poll(state).toBe('running');
    await page.locator('#metodo').scrollIntoViewIfNeeded();
    await expect.poll(state).toBe('paused');
    await scene.scrollIntoViewIfNeeded();
    for (const [i, name] of ['Túbulo proximal', 'Alça de Henle', 'Ducto coletor', 'Glomérulo'].entries()) {
      await expect.poll(state).toBe('running');
      await scene.locator('[aria-selected=true] .bar').evaluate(el => el.getAnimations()[0].finish());
      // Read all three indicators in one frame. WebKit under load can otherwise
      // advance naturally in between three independent browser round trips.
      await expect.poll(() => scene.evaluate((el, name) => ({
        panel: el.querySelector('[role=tabpanel]:not([aria-hidden=true])')?.textContent?.includes(name),
        film: el.querySelector('.film.on')?.getAttribute('data-film'),
        shards: el.querySelectorAll('.shard.lit').length
      }), name)).toEqual({panel: true, film: String((i + 1) % 4), shards: 1 + (i + 1) % 4});
    }
  });

  test('toque, setas e movimento reduzido preservam o controle de cada etapa', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const scene = page.locator('#experiencia');
    await scene.getByRole('tab', { name: 'Interpreta' }).click();
    await expect(scene.getByRole('tabpanel')).toContainText('Túbulo proximal');
    await scene.getByRole('tab', { name: 'Interpreta' }).press('ArrowRight');
    await expect(scene.getByRole('tab', { name: 'Retém' })).toBeFocused();
    await page.keyboard.press('End');
    await expect(scene.locator('.crest-name')).toHaveText('Brasão de maestria');
    expect(await scene.locator('.bar').evaluateAll(nodes => nodes.flatMap(el => el.getAnimations()).length)).toBe(0);
    await scene.getByRole('button', { name: 'Recomeçar no glomérulo' }).click();
    await expect(scene.getByRole('tabpanel')).toContainText('Glomérulo');
  });

  test('alinha o início do atlas ao conteúdo e preserva o respiro do portal', async ({ page }) => {
    for (const viewport of [
      { width: 1440, height: 900, minGap: 12, maxGap: 24 },
      { width: 1024, height: 900, minGap: 32, maxGap: 48 },
      { width: 760, height: 900, minGap: 18, maxGap: 34 },
      { width: 390, height: 844, minGap: 14, maxGap: 28 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto('/');
      await page.addStyleTag({
        content: '.hero-lab { transform: none !important; transition: none !important; }',
      });

      const geometry = await page.evaluate(() => {
        const nav = document.querySelector('#nav')!.getBoundingClientRect();
        const copy = document.querySelector('.hero-copy')!.getBoundingClientRect();
        const lab = document.querySelector('.hero-lab')!.getBoundingClientRect();
        return {
          itemDelta: Math.abs(copy.top - lab.top),
          gap: Math.min(copy.top, lab.top) - nav.bottom,
        };
      });

      if (viewport.width > 1080) {
        expect(geometry.itemDelta, `${viewport.width}px desalinhou texto e atlas`).toBeLessThanOrEqual(1);
      }
      expect(geometry.gap, `${viewport.width}px sem respiro mínimo`).toBeGreaterThanOrEqual(viewport.minGap);
      expect(geometry.gap, `${viewport.width}px deixou espaço morto`).toBeLessThanOrEqual(viewport.maxGap);
    }
  });

  test('alinha a chamada à borda dos números no desktop e mantém a margem original no celular', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const width of [2560, 1920, 1710, 1580, 1366, 1280, 1081, 1024, 390]) {
      await page.setViewportSize({ width, height: 800 });
      const layout = await page.evaluate(() => {
        const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
        const shell = box('.hero-shell');
        const copy = box('.hero-copy');
        const lab = box('.hero-lab');
        return {
          inset: copy.left - shell.left,
          ledgerOffset: copy.left - box('.proof-ledger').left,
          aligned: ['.eyebrow', '.hero-title', '.hero-sub', '.hero-actions', '.hero-trust']
            .every(selector => Math.abs(box('.hero-copy ' + selector).left - copy.left) < 1),
          gap: lab.left - copy.right,
          right: shell.right - lab.right,
        };
      });
      expect(layout.aligned).toBe(true);
      if (width >= 901) expect(Math.abs(layout.ledgerOffset)).toBeLessThan(1);
      if (width >= 1081) {
        expect(layout.gap).toBeGreaterThan(30);
        expect(Math.abs(layout.right)).toBeLessThan(1);
      } else {
        expect(layout.inset).toBe(0);
      }
    }
  });

  test('mantém a régua do atlas visível em desktop com pouca altura útil', async ({ page }) => {
    await page.setViewportSize({ width: 1536, height: 764 });
    await page.goto('/');
    await page.addStyleTag({
      content: '.hero-lab { transform: none !important; transition: none !important; }',
    });

    const geometry = await page.evaluate(() => {
      const nav = document.querySelector('#nav')!.getBoundingClientRect();
      const lab = document.querySelector('.hero-lab')!.getBoundingClientRect();
      const controls = document.querySelector('.flow-node-controls')!.getBoundingClientRect();
      return {
        topGap: lab.top - nav.bottom,
        labHeight: lab.height,
        controlsBottom: controls.bottom,
        viewportHeight: window.innerHeight,
      };
    });

    expect(geometry.topGap).toBeGreaterThanOrEqual(8);
    expect(geometry.topGap).toBeLessThanOrEqual(16);
    expect(geometry.labHeight).toBeLessThanOrEqual(650);
    expect(geometry.controlsBottom).toBeLessThanOrEqual(geometry.viewportHeight - 8);
  });

  test('preserva a ordem da narrativa e as três formas dos personagens canônicos', async ({ page }) => {
    const sequence = await page.locator('#metodo, #oraculo, #como-funciona, #classes, #confronto')
      .evaluateAll(sections => sections.map(section => ({
        id: section.id,
        top: section.getBoundingClientRect().top + window.scrollY,
      })));
    expect(sequence.map(section => section.id)).toEqual(['metodo', 'oraculo', 'como-funciona', 'classes', 'confronto']);
    for (let i = 1; i < sequence.length; i++) {
      expect(sequence[i].top, `a seção ${sequence[i].id} deve vir após a anterior`)
        .toBeGreaterThan(sequence[i - 1].top);
    }

    await expect(page.getByRole('group', { name: 'Sistema de evolução dos personagens' })).toHaveCount(1);
    const experience = page.locator('#classes .game-experience-card');
    await expect(experience).toHaveCount(4);
    await expect(experience.locator('h3')).toHaveText([
      'XP e evolução', 'Capítulos da aventura', 'Equipamentos e escolhas', 'Conquistas e marcos',
    ]);

    const characters = [
      { name: 'Dr. Glomerulus', title: 'Lâmina dos Glomérulos', folder: 'guerreiro_glomerular' },
      { name: 'Dra. Aquaria', title: 'Mestra das Águas', folder: 'maga_metabolica' },
      { name: 'Dr. Nephros', title: 'Guardião dos Néfrons', folder: 'clerigo_renal' },
    ];
    const profiles = page.locator('#classes .class-profile');
    await expect(profiles).toHaveCount(characters.length);
    for (const [index, character] of characters.entries()) {
      const profile = profiles.nth(index);
      await profile.scrollIntoViewIfNeeded();
      await expect(profile.getByRole('heading', { name: character.name, exact: true })).toBeVisible();
      await expect(profile.locator('.class-path')).toHaveText(character.title);
      await expect(profile.locator('.evolution-stage')).toHaveCount(3);
      await expect(profile.locator('figcaption b')).toHaveText(['01', '05', '10']);
      const portraits = profile.locator('.evolution-stage img');
      for (const [stage, level] of ['01', '05', '10'].entries()) {
        await expect(portraits.nth(stage))
          .toHaveAttribute('src', `/assets/classes-cinema/${character.folder}/nivel_${level}.webp`);
        await expect(portraits.nth(stage)).toHaveAttribute('alt', new RegExp(character.name.replace('.', '\\.')));
      }
      await expect.poll(() => portraits.evaluateAll(images =>
        images.map(image => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0)
      )).toEqual([true, true, true]);
    }
  });

  test('permite consultar fontes e traduções sem confundir resultados com limites', async ({ page }) => {
    const evidence = page.locator('#evidencias-aprendizagem');
    const summary = evidence.locator(':scope > summary');
    const limits = evidence.locator('.learning-evidence-limits');
    const limitsSummary = limits.locator(':scope > summary');
    await expect(evidence).not.toHaveAttribute('open');
    await expect(evidence.locator('.learning-evidence-note')).not.toBeVisible();
    await summary.focus();
    await summary.press('Enter');
    await expect(evidence).toHaveAttribute('open', '');
    await expect(evidence.locator('.learning-evidence-note')).toBeVisible();
    await expect(evidence.locator('.learning-evidence-note')).toContainText('traduções nossas');
    await expect(evidence.locator('.learning-evidence-lead')).toContainText('responda, entenda o raciocínio');
    await expect(evidence.locator('.learning-evidence-method-note'))
      .toContainText('sem constituir validação específica do NefroQuest');
    await expect(evidence.locator('.learning-evidence-columns h3'))
      .toHaveText(['Método de estudo', 'Elementos de jogo']);
    await expect(evidence.locator('blockquote')).toHaveCount(4);
    await expect(limits).not.toHaveAttribute('open');
    await expect(limitsSummary).toHaveText('Fontes e nota metodológica');
    await expect(limits.locator('.learning-evidence-sources')).not.toBeVisible();
    await limitsSummary.focus();
    await limitsSummary.press('Space');
    await expect(limits).toHaveAttribute('open', '');
    await expect(limits.locator('.learning-evidence-sources')).toBeVisible();
    await expect(limits).toContainText('O estudo de Do não foi randomizado');
    await expect(limits).toContainText('sem demonstrar resultados em pacientes reais');
    await expect(limits.locator('blockquote')).toHaveCount(0);

    const quotations = evidence.locator('blockquote');
    for (const quote of await quotations.all()) {
      await expect(quote).toHaveText(/^“[^“”]+”$/);
      const citation = quote.locator('xpath=..').locator('.learning-evidence-cite');
      await expect(citation).toContainText('Tradução nossa');
      await expect(citation.locator('a')).toHaveCount(1);
    }
    const sources = limits.locator('.learning-evidence-sources a');
    const expectedSources = [
      'https://doi.org/10.1126/science.1199327',
      'https://doi.org/10.1111/j.1365-2923.2009.03518.x',
      'https://doi.org/10.1007/s10459-020-10000-3',
      'https://doi.org/10.1186/s12909-023-04951-5',
      'https://www.bmj.com/content/359/bmj.j5416',
      'https://www.jmir.org/2019/3/e12994',
      'https://doi.org/10.1002/bjs.8819',
    ];
    await expect(sources).toHaveCount(expectedSources.length);
    for (const [index, href] of expectedSources.entries()) {
      await expect(sources.nth(index)).toHaveAttribute('href', href);
      await expect(sources.nth(index)).toHaveAttribute('target', '_blank');
      await expect(sources.nth(index)).toHaveAttribute('rel', /\bnoopener\b/);
      await expect(sources.nth(index)).toHaveAttribute('rel', /\bnoreferrer\b/);
    }

    await limitsSummary.focus();
    await limitsSummary.press('Enter');
    await expect(limits).not.toHaveAttribute('open');
    await summary.focus();
    await summary.press('Space');
    await expect(evidence).not.toHaveAttribute('open');
    await expect(summary).toBeFocused();
    await expect(evidence.locator('.learning-evidence-note')).not.toBeVisible();
  });

  test('oferece entrada direta para quem já possui conta', async ({ page }) => {
    const login = page.getByRole('link', { name: 'Entrar em uma conta existente' });
    await expect(login).toBeVisible();
    await expect(login).toHaveAttribute('href', '/jogar/?auth=login');

    await page.setViewportSize({ width: 320, height: 700 });
    const actions = await page.locator('.nav-actions').boundingBox();
    expect(actions).not.toBeNull();
    expect(actions!.x).toBeGreaterThanOrEqual(0);
    expect(actions!.x + actions!.width).toBeLessThanOrEqual(320);
  });

  test('deep link abre o login existente e consome o parâmetro', async ({ page }) => {
    await page.goto('/jogar/?auth=login');
    await expect(page.locator('#authModal')).toHaveClass(/show/, { timeout: 8_000 });
    await expect(page.locator('#tabEntrar')).toHaveClass(/active/);
    await expect(page.locator('#authFormEntrar')).toBeVisible();
    await expect(page).toHaveURL(/\/jogar\/$/);
  });

  test('preserva a intenção de login durante atualização de cache', async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('nq-version-test-seeded')) return;
      sessionStorage.setItem('nq-version-test-seeded', '1');
      localStorage.setItem('nq-sw-version', '13.03');
    });
    await page.goto('/jogar/?auth=login');
    await expect(page.locator('#authModal')).toHaveClass(/show/, { timeout: 15_000 });
    await expect(page.locator('#tabEntrar')).toHaveClass(/active/);
    await expect(page).toHaveURL(/\/jogar\/$/);
  });

  test('título NefroQuest está presente na página', async ({ page }) => {
    await expect(page).toHaveTitle(/NefroQuest/i);
  });

  test('encaminha contexto antigo para a entrada do jogo', async ({ page }) => {
    await page.goto('/?app=1');
    await expect(page).toHaveURL(/\/jogar\/\?app=1$/);
    await page.waitForFunction(() => typeof (window as any).escapeHtml === 'function');
  });

  test('Oráculo começa próximo ao menu, sem área morta', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
    await page.locator('a[href="#oraculo"]').first().click();

    const nav = await page.locator('#nav').boundingBox();
    const label = await page.locator('#oraculo .section-label').boundingBox();
    expect(nav).not.toBeNull();
    expect(label).not.toBeNull();

    const gap = label!.y - (nav!.y + nav!.height);
    expect(gap).toBeGreaterThanOrEqual(10);
    expect(gap).toBeLessThanOrEqual(24);
  });

  test('card do índice mantém separação entre metadado e título', async ({ page }) => {
    const card = page.locator('.guideline-cover--more');
    await card.scrollIntoViewIfNeeded();
    // A capa se move com a estante. Compare as duas bordas no mesmo quadro.
    await expect(card).toBeVisible();
    const gaps = await card.evaluate(async el => {
      const meta = el.querySelector('.guideline-cover__meta')!;
      const title = el.querySelector('strong')!;
      const values: number[] = [];
      for (let i = 0; i < 12; i++) {
        values.push(title.getBoundingClientRect().top - meta.getBoundingClientRect().bottom);
        await new Promise(requestAnimationFrame);
      }
      return values;
    });
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(10);
  });

  test('manifest.json carrega corretamente', async ({ page }) => {
    const res = await page.request.get('/manifest.json');
    expect(res.status()).toBe(200);
    const json = await res.json();
    expect(json.name || json.short_name).toBeTruthy();
  });

  test('version.json está acessível', async ({ page }) => {
    const res = await page.request.get('/version.json');
    expect(res.status()).toBe(200);
    const json = await res.json();
    expect(json.version).toBeTruthy();
  });
});
