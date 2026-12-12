import { test, expect, type Page } from '@playwright/test';

/**
 * A sugestão de artigo nunca chegou a ninguém.
 *
 * O formulário mandava `{ subject, message }`. A função `send-contact` exige
 * `{ name, email, message }`, os três não vazios, com o e-mail validado por
 * regex — e devolve 400 quando falta qualquer um. Como o formulário não tinha
 * campo de identidade, TODA sugestão voltava 400.
 *
 * E a tela dizia "Erro ao enviar. Tente novamente." — que promete um sucesso
 * que nunca viria. Tentar de novo dava o mesmo 400, para sempre.
 *
 * Estes testes leem o corpo que sai na rede, não o que a tela diz.
 */

test.use({ serviceWorkers: 'block' });

async function abrirFormulario(page: Page) {
  await page.route('**/*', (r) => new URL(r.request().url()).hostname === 'localhost' ? r.continue() : r.abort());
  await page.goto('/jogar/');
  await page.locator('[data-portal-route="guest"]').click();
  await page.evaluate(() => (window as any).carregarDadosGrimorio?.());
  await page.evaluate(() => (window as any).openBibliotecaModal());
  // O formulário nasce dentro de um painel recolhido; esperar visibilidade
  // sem abri-lo trava. Abre pelo caminho do usuário.
  await page.locator('.bib-suggest-toggle').click();
  await expect(page.locator('#bibSuggestName')).toBeVisible();
}

/** Intercepta a chamada e devolve o corpo enviado, sem deixá-la sair. */
async function capturarEnvio(page: Page, aguardarResposta?: Promise<void>) {
  const enviados: any[] = [];
  await page.route('**/functions/v1/send-contact', async (rota) => {
    try { enviados.push(JSON.parse(rota.request().postData() || '{}')); } catch { enviados.push(null); }
    if (aguardarResposta) await aguardarResposta;
    await rota.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
  });
  return enviados;
}

const preencher = (page: Page, campos: Record<string, string>) =>
  page.evaluate((c) => {
    for (const [id, valor] of Object.entries(c)) {
      const el = document.getElementById(id) as HTMLInputElement | null;
      if (el) el.value = valor;
    }
  }, campos);

test.describe('Sugestão de artigo', () => {
  test('o corpo enviado satisfaz o contrato de send-contact', async ({ page }) => {
    await abrirFormulario(page);
    const enviados = await capturarEnvio(page);
    await preencher(page, {
      bibSuggestUrl: '10.1056/NEJMoa2024816',
      bibSuggestReason: 'Ensaio central sobre SGLT2 em DRC.',
      bibSuggestName: 'Ana Ribeiro',
      bibSuggestEmail: 'ana@exemplo.com',
    });
    await page.locator('.bib-submit-btn').click();
    await expect.poll(() => enviados.length).toBe(1);

    const corpo = enviados[0];
    // O que a função exige, exatamente.
    for (const campo of ['name', 'email', 'message']) {
      expect(String(corpo?.[campo] ?? '').trim().length, `campo obrigatório "${campo}" vazio`).toBeGreaterThan(0);
    }
    expect(corpo.email, 'e-mail precisa passar na regex da função').toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
    // O conteúdo da sugestão não pode se perder na mudança de formato.
    expect(corpo.message).toContain('10.1056/NEJMoa2024816');
    expect(corpo.message).toContain('SGLT2');

    await expect(page.locator('#bibSuggestMsg')).toHaveText('Sugestão enviada! Obrigado pela contribuição.');
    await expect(page.locator('.bib-submit-btn')).toBeEnabled();
    for (const campo of ['bibSuggestUrl', 'bibSuggestReason', 'bibSuggestName', 'bibSuggestEmail']) {
      await expect(page.locator(`#${campo}`)).toHaveValue('');
    }
  });

  test('o sucesso tardio preserva o rascunho editado durante o envio', async ({ page }) => {
    await abrirFormulario(page);
    let liberarResposta!: () => void;
    const aguardarResposta = new Promise<void>(resolve => { liberarResposta = resolve; });
    const enviados = await capturarEnvio(page, aguardarResposta);
    await preencher(page, {
      bibSuggestUrl: '  10.1056/NEJMoa2024816  ',
      bibSuggestReason: '  Ensaio central sobre SGLT2 em DRC.  ',
      bibSuggestName: 'Ana Ribeiro',
      bibSuggestEmail: 'ana@exemplo.com',
    });

    const enviar = page.locator('.bib-submit-btn');
    try {
      await enviar.click();
      await expect.poll(() => enviados.length).toBe(1);
      await expect(enviar).toBeDisabled();
      expect(enviados[0]).toEqual({
        name: 'Ana Ribeiro',
        email: 'ana@exemplo.com',
        message: '[Sugestão de artigo]\n\nURL/DOI: 10.1056/NEJMoa2024816\n\nJustificativa: Ensaio central sobre SGLT2 em DRC.',
      });
      // Espaços recém-digitados também fazem parte do próximo rascunho.
      await page.locator('#bibSuggestName').fill('Ana Ribeiro ');
      await page.locator('#bibSuggestReason').fill('  Ensaio central sobre SGLT2 em DRC.   ');
    } finally {
      liberarResposta();
    }

    await expect(page.locator('#bibSuggestMsg')).toHaveText('Sugestão enviada! Obrigado pela contribuição.');
    await expect(enviar).toBeEnabled();
    await expect(enviar).toHaveText('Enviar sugestão');
    await expect(page.locator('#bibSuggestUrl')).toHaveValue('  10.1056/NEJMoa2024816  ');
    await expect(page.locator('#bibSuggestReason')).toHaveValue('  Ensaio central sobre SGLT2 em DRC.   ');
    await expect(page.locator('#bibSuggestName')).toHaveValue('Ana Ribeiro ');
    await expect(page.locator('#bibSuggestEmail')).toHaveValue('ana@exemplo.com');
  });

  for (const etapa of ['sessão', 'envio']) test(`prazo total de 30 s protege o rascunho mesmo com ${etapa} pendente`, async ({ page }) => {
    await abrirFormulario(page);
    const envios = await capturarEnvio(page);
    await preencher(page, { bibSuggestUrl: 'Artigo', bibSuggestName: 'Ana', bibSuggestEmail: 'ana@example.test' });
    await page.evaluate(() => {
      const w = window as any;
      const sessao = new Promise(resolve => { w.__liberar = () => resolve({ data: { session: null } }); });
      w.__cliente = { auth: { getSession: () => sessao } };
      (0, eval)('_supaClient = window.__cliente');
      const original = window.fetch;
      window.fetch = (url, init) => {
        if (!String(url).endsWith('/functions/v1/send-contact') || w.__tentarNovamente) return original(url, init);
        w.__signal = init?.signal;
        return new Promise(resolve => { w.__liberar = () => resolve(new Response('{}')); });
      };
    });
    await page.clock.install();
    const botao = page.locator('.bib-submit-btn');
    await botao.click();
    await page.clock.fastForward(20000);
    await expect(botao).toBeDisabled();
    if (etapa === 'envio') {
      await page.evaluate(() => (window as any).__liberar());
      await expect.poll(() => page.evaluate(() => !!(window as any).__signal)).toBe(true);
    }
    await page.clock.fastForward(11000);
    await expect(botao).toBeEnabled();
    await expect(botao).not.toHaveAttribute('aria-busy', 'true');
    await page.evaluate(() => (window as any).__liberar());
    expect(await page.evaluate(() => (window as any).__signal?.aborted ?? null)).toBe(etapa === 'envio' ? true : null);
    await expect(page.locator('#bibSuggestMsg')).toContainText('Não foi possível confirmar o envio');
    await expect(page.locator('#bibSuggestUrl')).toHaveValue('Artigo');
    expect(envios).toHaveLength(0);
    await page.evaluate(() => { (window as any).__tentarNovamente = true; });
    await botao.click();
    await expect(page.locator('#bibSuggestMsg')).toContainText('Sugestão enviada');
    expect(envios).toHaveLength(1);
  });

  test('sem e-mail válido, nem sai da tela — e o motivo é dito', async ({ page }) => {
    await abrirFormulario(page);
    const enviados = await capturarEnvio(page);
    await preencher(page, {
      bibSuggestUrl: 'https://exemplo.org/artigo',
      bibSuggestName: 'Ana Ribeiro',
      bibSuggestEmail: 'ana-arroba-exemplo',
    });
    await page.locator('.bib-submit-btn').click();
    await expect(page.locator('#bibSuggestMsg')).toContainText(/e-mail válido/i);
    // O ponto: não gastar uma viagem que voltaria 400.
    expect(enviados, 'não deve chamar a função com corpo que ela recusa').toHaveLength(0);
  });

  test('os quatro campos têm rótulo, não só placeholder', async ({ page }) => {
    await abrirFormulario(page);
    const semRotulo = await page.evaluate(() =>
      ['bibSuggestUrl', 'bibSuggestReason', 'bibSuggestName', 'bibSuggestEmail'].filter((id) => {
        const campo = document.getElementById(id);
        if (!campo) return true;
        const rotulo = document.querySelector(`label[for="${id}"]`);
        return !(rotulo && (rotulo.textContent || '').trim().length > 0) && !campo.getAttribute('aria-label');
      }));
    expect(semRotulo, `campos sem rótulo: ${semRotulo.join(', ')}`).toEqual([]);
  });
});
