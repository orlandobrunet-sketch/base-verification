import { characterIntro, confirmCharacterStart } from '../helpers/cinema';
import { chooseInitialMode } from '../helpers/select-mode';
import { test, expect, type Page } from '@playwright/test';

// This journey deliberately uses a null-session SDK double, including after reload.
test.use({ serviceWorkers: 'block' });

/**
 * A jornada principal, ponta a ponta, como o NQ-03 pede:
 *
 *   Portal → Átrio → Dificuldade → Classe → Questão → Feedback → Central → Retomada
 *
 * Até aqui a suíte cobria cada tela isoladamente, quase sempre entrando por
 * `injectGameState`, que pula o começo. Ninguém percorria o caminho inteiro do
 * jeito que uma pessoa percorre — e é justamente na emenda entre telas que
 * mora o defeito que nenhum teste de tela isolada vê.
 */

const PASSOS = {
  portal: '#portalMain',
  atrio: '#atriumMain',
  classe: '#charSelectModal',
  jogo: '#mainApp',
} as const;

// O percurso de visitante usa a autenticação real do app com uma sessão nula
// simulada. A suíte não depende do CDN do SDK nem consulta serviços externos.
test.beforeEach(async ({ page }) => {
  await page.route('**/*', route => {
    if (new URL(route.request().url()).pathname === '/assets/vendor/supabase-js-2.106.2/supabase.js') return route.abort();
    const host = new URL(route.request().url()).hostname;
    return ['localhost', '127.0.0.1'].includes(host) ? route.continue() : route.abort();
  });
  await page.addInitScript(() => {
    const ready = () => document.readyState === 'loading'
      ? new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, { once: true }))
      : Promise.resolve();
    const response = () => Promise.resolve({ data: null, error: null });
    const chain: any = {
      then: (yes: any, no: any) => response().then(yes, no),
      select: () => chain, eq: () => chain, order: () => chain, limit: () => chain,
      maybeSingle: response, single: response,
    };
    (window as any).supabase = {
      createClient: () => ({
        auth: {
          onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
          getSession: async () => { await ready(); return { data: { session: null }, error: null }; },
        },
        from: () => chain,
      }),
    };
  });
});

/* Só contam erros do NOSSO código.
 *
 * Filtrar por texto não servia: o Turnstile do Cloudflare emite uma detecção
 * de devtools que chega ao console como erro e não traz a palavra "Turnstile"
 * em lugar nenhum da mensagem — só na URL de origem. A origem diz o que o
 * texto esconde, então o corte é por URL.
 *
 * `pageerror` entra sempre: exceção não capturada é nossa por definição. */
function coletarErros(page: Page) {
  const erros: string[] = [];
  const nosso = (url: string) => !url || url.includes('localhost') || url.includes('127.0.0.1');
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    // This fixture supplies its SDK double before load and deliberately aborts
    // only this official local script. Other local resource failures still fail.
    const url = m.location().url || '';
    if (m.text() === 'Failed to load resource: net::ERR_FAILED' && url &&
        new URL(url, page.url()).pathname === '/assets/vendor/supabase-js-2.106.2/supabase.js') return;
    if (!nosso(m.location().url || '')) return;
    erros.push(m.text());
  });
  page.on('pageerror', (erro) => erros.push(`pageerror: ${erro.message}`));
  return erros;
}

/* "Alguma das que casam está visível", não "a primeira está visível": o link
 * da marca existe em três lugares (portal, átrio, rodapé) e só um deles está
 * na tela por vez. Perguntar pela primeira dava falso negativo. */
const visivel = async (page: Page, sel: string) =>
  (await page.locator(sel).evaluateAll((els) =>
    els.some((el) => {
      const r = (el as HTMLElement).getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el as HTMLElement).visibility !== 'hidden';
    }),
  ).catch(() => false));

/** Percorre a jornada inteira, parando em cada emenda. */
async function percorrer(
  page: Page,
  aoChegar?: (etapa: string) => Promise<void>,
  portalAberto = false,
) {
  if (!portalAberto) await page.goto('/jogar/', { waitUntil: 'load' });
  await expect(page.locator(PASSOS.portal)).toBeVisible({ timeout: 20000 });
  await aoChegar?.('portal');

  await page.locator('[data-portal-route="guest"]').click();
  if (portalAberto) await chooseInitialMode(page, 'journey');
  await expect(page.locator(PASSOS.atrio)).toBeVisible({ timeout: 20000 });
  await aoChegar?.('atrio');

  await page.locator('[data-action="startNewFromWelcome"]').first().click();
  await expect(page.locator('#diffConfirmBtn')).toBeVisible({ timeout: 20000 });
  await aoChegar?.('dificuldade');

  await page.locator('[data-action="_selectDiffCard"]').first().click();
  await expect(page.locator('#diffConfirmBtn')).toBeEnabled();
  await page.locator('#diffConfirmBtn').click();
  await expect(page.locator(PASSOS.classe)).toBeVisible({ timeout: 20000 });
  await aoChegar?.('classe');

  await page.locator('.nqc-card[data-char="nephros"]').click();
  await expect((await characterIntro(page)).overlay).toBeVisible({ timeout: 20000 });
  await expect(page.locator(PASSOS.jogo)).toBeHidden();

  /* A narrativa apresenta a escolha provisória antes de confirmar o início.
   * Ela É parte da jornada — não um estorvo do teste —, e por isso
   * aparece aqui como etapa, com o mesmo clique que a pessoa daria. */
  const abertura = (await characterIntro(page)).start;
  await expect(abertura).toBeVisible({ timeout: 20000 });
  await aoChegar?.('abertura');
  await confirmCharacterStart(page);

  await expect(page.locator(PASSOS.jogo)).toBeVisible({ timeout: 20000 });
  await page.waitForFunction(() => (0, eval)('state.gameStarted && !!state.current && !_loadingNextQuestion'),
    null, { timeout: 25000 });
  await expect(page.locator('#question')).not.toHaveText('', { timeout: 25000 });
  await aoChegar?.('jogo');
}

test.describe('Primeiro acesso pela Home', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('Home responde à dúvida do visitante e o CTA leva à primeira questão', async ({ page, baseURL }) => {
    test.setTimeout(180000);
    const portalDoTeste = new URL('/jogar/', baseURL).href;
    await page.goto('/');
    const ajuda = page.locator('#duvidas details').filter({
      hasText: 'Posso testar sem criar uma conta?',
    });
    const pergunta = ajuda.locator('summary');
    await pergunta.focus();
    await page.keyboard.press('Enter');
    await expect(ajuda).toHaveAttribute('open', '');
    await expect(ajuda.getByText(/O modo visitante permite experimentar/)).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(ajuda).not.toHaveAttribute('open', '');
    await expect(pergunta).toBeFocused();

    const comecar = page.getByRole('link', { name: 'Começar agora', exact: true }).first();
    await expect(comecar).toHaveAttribute('href', '/jogar/');
    await comecar.click();
    await expect(page).toHaveURL(portalDoTeste);
    await expect(page.locator('#nqModePicker')).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem('nq-experience-v1'))).toBeNull();
    await percorrer(page, undefined, true);
    await expect(page.locator('#options .option')).toHaveCount(4);
  });
});

test.describe('A jornada completa, do portal à retomada', () => {
  for (const [nome, largura] of [['desktop', 1280], ['celular', 390]] as const) {
    test(`chega ao jogo pelo caminho do usuário — ${nome}`, async ({ page }) => {
      test.setTimeout(180000);
      await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 800 });
      const erros = coletarErros(page);
      const vistos: string[] = [];
      await percorrer(page, async (etapa) => { vistos.push(etapa); });

      expect(vistos, 'alguma emenda da jornada não foi alcançada').toEqual([
        'portal', 'atrio', 'dificuldade', 'classe', 'abertura', 'jogo',
      ]);
      expect(erros, `erro de console durante a jornada: ${erros.join(' | ')}`).toEqual([]);
    });
  }

  test('cada etapa oferece caminho de volta', async ({ page }) => {
    test.setTimeout(180000);
    // "Sem caminho de volta" é a reclamação mais cara de UI: a pessoa fica
    // presa e recarrega, perdendo o contexto.
    const semVolta: string[] = [];
    await percorrer(page, async (etapa) => {
      if (etapa === 'portal') return;
      if (etapa === 'abertura') {
        if (!await (await characterIntro(page)).cancel.isVisible()) semVolta.push(etapa);
        return;
      } // o portal É o começo
      /* Seletores medidos na tela, não deduzidos da marcação: a primeira
       * versão deste teste acusou "atrio, dificuldade, jogo" sem saída, e as
       * três tinham. O defeito era meu. */
      const saidas: Record<string, string> = {
        atrio: 'a[aria-label*="voltar à página inicial"]',
        dificuldade: '[data-action="_closeDifficultySelector"]',
        classe: '[data-action="closeCharSelectModal"]',
        jogo: '[data-action="goToWelcomeFromGame"]',
      };
      const saida = saidas[etapa];
      if (!saida) return;
      if (!(await visivel(page, saida))) semVolta.push(etapa);
    });
    expect(semVolta, `etapas sem saída visível: ${semVolta.join(', ')}`).toEqual([]);
  });

  test('responder leva ao feedback e o Painel devolve o foco à jornada', async ({ page }) => {
    test.setTimeout(180000);
    await percorrer(page);

    const questao = await page.locator('#question').textContent();
    await page.locator('#options .option').first().click();
    const feedback = page.locator('#feedback, .feedback');
    await expect(feedback).toBeVisible({ timeout: 15000 });

    const painel = page.locator('.dock-btn[data-action="openDashboard"]:visible, .mdock-btn[data-action="openDashboard"]:visible');
    // Um toque nem sempre dá foco por padrão. Define a origem também para teclado.
    await painel.focus();
    await painel.click();
    await expect(page.locator('#nqDashboard[data-dashboard-state="ready"]')).toBeVisible({ timeout: 25000 });
    await page.locator('#nqDashboard').getByRole('button', { name: 'Voltar à questão', exact: true }).first().click();
    await expect(page.locator('#nqDashboard')).toHaveCount(0);
    await expect(page.locator(PASSOS.jogo)).toBeVisible();
    await expect(page.locator('#question')).toHaveText(questao ?? '');
    await expect(feedback).toBeVisible();
    await expect(painel).toBeFocused();
  });

  test('recarregar no meio devolve ao Átrio com a jornada retomável', async ({ page }) => {
    test.setTimeout(180000);
    /* Medido antes de afirmar: recarregar NÃO devolve direto ao jogo, e isso
     * é desenho, não defeito. A pessoa cai no Átrio com "Retomar jornada"
     * como primeira ação. O contrato que importa é outro:
     *
     *   1. não voltar ao Portal — ninguém deve reentrar do zero;
     *   2. existir a porta de volta ao jogo;
     *   3. o progresso atravessar o reload.
     *
     * A primeira versão deste teste exigia `#mainApp` e reprovava um produto
     * que estava certo. */
    await percorrer(page);
    await page.locator('#options .option').first().click();
    await page.waitForTimeout(1200);
    const antes = await page.evaluate(() => (0, eval)('state.correctTotal'));
    expect(Number.isInteger(antes)).toBe(true);
    const salvo = await page.evaluate(() => JSON.parse(localStorage.getItem('nefroquest-save-v7') || 'null'));
    expect(salvo.schemaVersion).toBe(9);
    expect(salvo.answered).toBe(true);
    expect(salvo.correctTotal).toBe(antes);
    expect(salvo.classBenefits.windowAnswers).toBe(1);

    await page.reload({ waitUntil: 'load' });
    await expect(page.locator(PASSOS.atrio)).toBeVisible({ timeout: 25000 });
    await expect(page.locator(PASSOS.portal), 'recarregar mandou reentrar pelo portal').toBeHidden();

    const retomar = page.getByRole('button', { name: /retomar jornada/i }).first();
    await expect(retomar, 'sem porta de volta depois do reload').toBeVisible();
    await retomar.click();

    await expect(page.locator(PASSOS.jogo)).toBeVisible({ timeout: 25000 });
    const depois = await page.evaluate(() => (0, eval)('state.correctTotal'));
    expect(depois, 'o progresso não sobreviveu ao reload').toBe(antes);
    const retomado = await page.evaluate(() => JSON.parse((0, eval)(
      'JSON.stringify({answered:state.answered,currentQuestionId:state.current.id,classBenefits:state.classBenefits,characterLastAnswer:state.characterLastAnswer})')));
    expect(retomado.answered).toBe(true);
    expect(retomado.currentQuestionId).toBe(salvo.currentQuestionId);
    expect(retomado.classBenefits).toEqual(salvo.classBenefits);
    expect(retomado.characterLastAnswer).toEqual(salvo.characterLastAnswer);
  });
});

/**
 * O NQ-03 pede teclado e movimento reduzido na jornada, não só em telas soltas.
 *
 * Estes dois cenários não repetem a jornada inteira: verificam a propriedade
 * que a jornada precisa ter para ser percorrível sem mouse e sem animação.
 */
test.describe('A jornada sem mouse e sem animação', () => {
  for (const caso of ['visitante', 'email', 'oculto', 'privacidade'] as const) test(
    `Portal com autenticação atrasada respeita a intenção de ${caso}`, async ({ page }) => {
    await page.addInitScript(() => {
      const setItem = Storage.prototype.setItem;
      (window as any).__guestEntries = 0;
      Storage.prototype.setItem = function (key: string, value: string) {
        if (this === localStorage && key === 'nq_guest_mode' && value === '1') (window as any).__guestEntries++;
        return setItem.call(this, key, value);
      };
    });
    let liberarAuth!: () => void;
    const bloqueio = new Promise<void>(resolve => { liberarAuth = resolve; });
    await page.route('**/js/auth.js?*', async route => {
      await bloqueio;
      await route.continue();
    });
    const privacidade = page.getByRole('region', { name: 'Política de privacidade' });
    try {
      await page.goto('/jogar/', { waitUntil: 'commit' });
      const visitante = page.locator('[data-portal-route="guest"]');
      await expect(visitante).toBeEnabled();
      await visitante.click();
      if (caso === 'visitante') await visitante.press('Enter');
      if (caso === 'email') await page.locator('[data-portal-route="email"]').click();
      if (caso === 'oculto') {
        const portal = page.locator('#landingScreen');
        await portal.evaluate(el => el.classList.add('hidden'));
        await expect(visitante).toBeHidden();
        await portal.evaluate(el => el.classList.remove('hidden'));
        await expect(visitante).toBeVisible();
      }
      if (caso === 'privacidade') {
        await page.waitForFunction(() => typeof (window as any).showPrivacyPolicy === 'function');
        await page.locator('#landingScreen .nql-portal__footer [data-action="showPrivacyPolicy"]').click();
        await expect(privacidade).toBeFocused();
      }
      expect(await page.evaluate(() => typeof (window as any).playAsGuest)).toBe('undefined');
    } finally {
      liberarAuth();
    }
    await page.waitForLoadState('domcontentloaded');
    if (caso === 'visitante') {
      await expect(page.locator(PASSOS.atrio)).toBeVisible();
      await expect(page.locator(PASSOS.portal)).toBeHidden();
    } else {
      await expect(page.locator(PASSOS.atrio)).toBeHidden();
      if (caso === 'email') await expect(page.locator('#authEmail')).toBeFocused();
      if (caso === 'privacidade') await expect(privacidade).toBeFocused();
    }
    expect(await page.evaluate(() => (window as any).__guestEntries)).toBe(caso === 'visitante' ? 1 : 0);
  });

  test('dá para sair do Portal só com o teclado', async ({ page }) => {
    test.setTimeout(180000);
    await page.goto('/jogar/', { waitUntil: 'load' });
    await expect(page.locator(PASSOS.portal)).toBeVisible({ timeout: 20000 });

    // Tabula até a entrada de visitante e aciona com Enter. Se a rota não for
    // alcançável por teclado, não há como entrar sem mouse.
    let achou = false;
    for (let i = 0; i < 25 && !achou; i++) {
      await page.keyboard.press('Tab');
      achou = await page.evaluate(() =>
        document.activeElement?.getAttribute('data-portal-route') === 'guest');
    }
    expect(achou, 'a entrada de visitante não é alcançável por Tab').toBe(true);

    await page.keyboard.press('Enter');
    await expect(page.locator(PASSOS.atrio)).toBeVisible({ timeout: 20000 });
  });

  test('a jornada completa acontece com movimento reduzido', async ({ page }) => {
    test.setTimeout(180000);
    // A contrapartida de animar transições: quem pede menos movimento não pode
    // ficar preso numa tela que só avança quando a animação termina.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const erros = coletarErros(page);
    const vistos: string[] = [];
    await percorrer(page, async (etapa) => { vistos.push(etapa); });

    expect(vistos).toEqual(['portal', 'atrio', 'dificuldade', 'classe', 'abertura', 'jogo']);
    expect(erros, `erro de console com movimento reduzido: ${erros.join(' | ')}`).toEqual([]);
  });
});
