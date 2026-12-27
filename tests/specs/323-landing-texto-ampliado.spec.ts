import { test, expect } from '@playwright/test';

// Na landing, html e body têm overflow-x: hidden. Medir o scrollWidth do html
// (como faz o spec 145) não enxerga o excesso: com texto a 200% em 320 px,
// colunas cresciam até a palavra mais longa e o conteúdo ficava cortado fora da
// tela — a segunda coluna de números, o FAQ, o Oráculo e o fechamento.
test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

// A suíte geral usa localhost e o WebKit usa 127.0.0.1 em outra porta.
test.beforeEach(async ({ context, baseURL }) => {
  const url = new URL(baseURL!);
  expect(['localhost', '127.0.0.1']).toContain(url.hostname);
  await context.route('**/*', route => route.request().method() === 'GET'
    && new URL(route.request().url()).origin === url.origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
});

for (const largura of [320, 375]) {
  test(`landing com texto a 200% em ${largura} px não corta conteúdo`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 740 });
    await page.goto('/', { waitUntil: 'load' });
    await page.evaluate(async () => {
      document.documentElement.style.fontSize = '200%';
      await document.fonts.ready;
      document.querySelectorAll('.reveal-up,.reveal').forEach(e => e.classList.add('in'));
    });
    await page.waitForTimeout(300);
    const cortados = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      // O arquivo de diretrizes é um carrossel com rolagem própria (cartões e
      // legenda rolam juntos); o atlas do herói é decorativo e posicionado.
      const fora = (el: Element) => el.closest('svg, .guideline-flow, .hero-atlas, [aria-hidden="true"]');
      return [...document.querySelectorAll('body *')].filter(el => {
        if (fora(el)) return false;
        const s = getComputedStyle(el);
        if (s.display === 'none' || s.visibility === 'hidden' || s.position === 'fixed') return false;
        const r = el.getBoundingClientRect();
        const temTexto = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent!.trim());
        return temTexto && r.width > 0 && (r.right > vw + 1 || r.left < -1);
      }).map(el => `${el.tagName}.${el.className} "${(el.textContent || '').trim().slice(0, 30)}"`);
    });
    expect(cortados).toEqual([]);
    expect(await page.evaluate(() => document.body.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    // A quebra de palavra longa não alcança o cabeçalho: "Entrar" segue inteiro.
    const linhasEntrar = await page.locator('.nav-login').evaluate(el => { const r = document.createRange(); r.selectNodeContents(el); return new Set([...r.getClientRects()].map(c => Math.round(c.top))).size; });
    expect(linhasEntrar).toBe(1);
    // Os quatro números do painel continuam legíveis dentro da tela.
    for (const item of await page.locator('.proof-item').all()) {
      const caixa = (await item.boundingBox())!;
      expect(caixa.x).toBeGreaterThanOrEqual(0);
      expect(caixa.x + caixa.width).toBeLessThanOrEqual(largura + 1);
    }
  });
}

// Cada largura testa o redimensionamento e as oito trocas com o mesmo limite de tempo.
for (const width of [320, 375, 390, 1280]) {
  test(`as quatro runas cabem em ${width} px sem partir palavras nem deslocar a faixa entre cenas`, async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    const scene = page.locator('#experiencia');
    const tabs = scene.getByRole('tab');
    await expect(tabs).toHaveCount(4);
    await page.setViewportSize({ width, height: 740 });
    for (const scale of [100, 200]) {
      await page.evaluate(size => document.documentElement.style.fontSize = size+'%', scale);
      const heights = [];
      const runas = new Set<string>();
      for (const tab of await tabs.all()) {
        await tab.click();
        await expect(tab).toHaveAttribute('aria-selected', 'true');
        const result = await scene.evaluate(root => {
          const box = root.querySelector('.crest-group')!.getBoundingClientRect();
          const icon = root.querySelector('.sigil')!.getBoundingClientRect();
          const text = root.querySelector('.crest-name')!.firstChild!;
          const words = [...text.textContent!.matchAll(/\S+/g)];
          const whole = words.every(word => {
            const range = document.createRange();
            range.setStart(text, word.index!);
            range.setEnd(text, word.index! + word[0].length);
            const r = range.getBoundingClientRect();
            return range.getClientRects().length === 1 && r.left >= box.left && r.right <= icon.left;
          });
          return {whole: words.length > 0 && whole, nome: text.textContent!.trim(), top: box.top - root.getBoundingClientRect().top};
        });
        expect(result.whole, width+'px a '+scale+'%').toBe(true);
        heights.push(result.top);
        runas.add(result.nome);
      }
      expect(runas.size).toBe(4);
      expect(Math.max(...heights)-Math.min(...heights)).toBeLessThanOrEqual(1);
    }
  });
}

test('no tamanho normal, o painel de números segue em duas colunas no celular', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/', { waitUntil: 'load' });
  const itens = page.locator('.proof-item');
  const [a, b] = [(await itens.nth(0).boundingBox())!, (await itens.nth(1).boundingBox())!];
  expect(b.y).toBe(a.y);
  expect(b.x).toBeGreaterThan(a.x);
});

test('o número de questões e o sinal de mais permanecem na mesma linha', async ({ page }) => {
  await page.goto('/', { waitUntil: 'load' });
  const numero = page.locator('.proof-item').first().locator('[data-count]');
  await expect(numero).toHaveText('1.000+');
  for (const width of [320, 375, 390, 640, 900, 1024]) {
    await page.setViewportSize({ width, height: 780 });
    for (const tamanho of [100, 125, 150, 200]) {
      await page.evaluate(async percentual => {
        document.documentElement.style.fontSize = percentual + '%';
        await document.fonts.ready;
      }, tamanho);
      // No WebKit a coluna e a unidade cqi podem atualizar em quadros diferentes.
      await expect.poll(() => numero.evaluate(el => {
        const texto = document.createRange();
        texto.selectNodeContents(el);
        const linhas = [...texto.getClientRects()];
        const coluna = el.parentElement!.getBoundingClientRect();
        const tela = document.documentElement.clientWidth;
        if (linhas.length === 1 && linhas[0].width > 0 && linhas[0].left >= 0 &&
          linhas[0].left >= coluna.left - 1 && linhas[0].right <= Math.min(tela, coluna.right) + 1) return null;
        return {
          tela, coluna: [coluna.left, coluna.right],
          texto: linhas.map(l => [l.left, l.right, l.top, l.bottom]),
          fonte: getComputedStyle(el).font, conteudo: el.textContent,
        };
      }), { message: width + 'px a ' + tamanho + '%', timeout: 2000 }).toBeNull();
    }
  }
});

test('o menu, o inventário e a jornada continuam dentro da tela a 200%', async ({ page }) => {
  await page.goto('/', { waitUntil: 'load' });
  await page.evaluate(async () => {
    document.documentElement.style.fontSize = '200%';
    await document.fonts.ready;
  });
  for (const width of [641, 901, 1024, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => page.evaluate(() => {
      const tela = document.documentElement.clientWidth;
      const nav = document.querySelector('#nav')!.getBoundingClientRect();
      const botoes = [...document.querySelectorAll('#nav a')].filter(a => a.getClientRects().length);
      const fora = [...botoes, ...document.querySelectorAll('.proof-item, .route-step, .route-verb')]
        .filter(el => {
          const r = el.getBoundingClientRect();
          return r.left < -1 || r.right > tela + 1 || el.scrollWidth > el.clientWidth + 1;
        }).map(el => el.className || el.textContent?.trim());
      return {
        links: botoes.length,
        fora,
        topoLivre: document.querySelector('.hero-copy')!.getBoundingClientRect().top >= nav.bottom - 1,
      };
    }), { message: width + 'px a 200%' }).toEqual({ links: width > 900 ? 8 : 3, fora: [], topoLivre: true });
  }
});
