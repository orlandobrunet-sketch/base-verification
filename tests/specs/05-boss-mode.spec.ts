import { bossPresentation } from '../helpers/cinema';
import { test, expect } from '@playwright/test';
import { injectBossState } from '../helpers/game';

test.use({ serviceWorkers: 'block' });

test.describe('Boss mode (Fase Final)', () => {
  test.beforeEach(async ({ page, context, baseURL }) => {
    const origin = new URL(baseURL!).origin;
    expect(['localhost', '127.0.0.1']).toContain(new URL(origin).hostname);
    await context.route('**/*', route => route.request().method() === 'GET'
      && new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await context.routeWebSocket('**/*', socket => socket.close());
    // Prepare o save antes de abrir o app. A entrada de visitante e o banco
    // publicado continuam reais, sem um segundo carregamento do jogo.
    await page.goto('/version.json');
    await injectBossState(page, { asGuest: true, navigateToApp: true });
  });

  test('painel do boss exibe HP e imagem sem controle manual dos efeitos', async ({ page }) => {
    const view = await bossPresentation(page);
    await expect(view.hp).toBeVisible({ timeout: 5_000 });
    await expect(view.image).toBeVisible({ timeout: 5_000 });
    await expect(page.locator('#nqArenaPause')).toHaveCount(0);
    if (view.cinematic) await expect(page.locator('#bossHpContainer')).toBeHidden();
  });

  test('contador de questão final é exibido', async ({ page }) => {
    const view = await bossPresentation(page);
    const counter = view.stage;
    await expect(counter).toBeVisible({ timeout: 5_000 });
    await expect(counter).toHaveText(view.stageText(0));
  });

  test('botão de ataque tem texto correto', async ({ page }) => {
    // Responde para revelar o botão
    await page.locator('#options .option').first().click();
    const nextBtn = page.locator('#nextBtn:not(.hidden)');
    await expect(nextBtn).toBeVisible({ timeout: 5_000 });
    const text = await nextBtn.textContent();
    expect(text).toMatch(/Próxima pergunta|GOLPE FINAL/i);
  });

  test('botão NOVO JOGO aparece ao lado do botão de ataque', async ({ page }) => {
    await page.locator('#options .option').first().click();
    await expect(page.locator('#nextBtn:not(.hidden)')).toBeVisible({ timeout: 5_000 });
    await expect(page.locator('#newBtn')).toBeVisible({ timeout: 3_000 });
  });

  test('alternativas têm marcador A B C D no boss mode', async ({ page }) => {
    const keys = page.locator('#options .option .opt-key');
    await expect(keys.nth(0)).toHaveText('A');
    await expect(keys.nth(1)).toHaveText('B');
  });

  test('classe arqui-nefromante-final está no body no boss mode', async ({ page }) => {
    // Aguarda updateBossUI() aplicar a classe
    await expect(page.locator('body.arqui-nefromante-final')).toBeAttached({ timeout: 5_000 });
  });

  test('elementos exclusivos da Câmara de Conduta não vazam para o confronto final', async ({ page }) => {
    for (const selector of [
      '.nql-portrait-light', '.nql-question-meta', '.nql-feedback-kicker',
      '.nql-hero-archetype', '.nql-choice-instruction',
    ]) {
      await expect(page.locator(selector)).toBeAttached();
      await expect(page.locator(selector)).toBeHidden();
    }
    await expect(page.locator('.nql-stat-label').first()).toBeAttached();
    for (const label of await page.locator('.nql-stat-label').all()) {
      await expect(label).toBeHidden();
    }
  });

  test('evidências continuam acessíveis ao retomar diretamente no boss', async ({ page }) => {
    const cards = page.locator('#refs .ref-cards');
    await expect(cards).toBeVisible({ timeout: 5_000 });
    await expect(cards).not.toHaveAttribute('aria-hidden', 'true');
    await expect(cards).not.toHaveAttribute('inert', '');
    expect(await cards.evaluate((element) => (element as HTMLElement).inert)).toBe(false);
  });

  test('HP bar diminui após resposta correta', async ({ page }, testInfo) => {
    // Só a fixture controla a entrada aleatória do apresentador real. Uma
    // questão publicada com resposta original 1 fica correta em A: [1,2,3,0].
    await page.waitForFunction(() => !(0, eval)('_loadingNextQuestion'));
    const fixture = await page.evaluate(() => {
      const w = window as any;
      const source = w.questionBank.find((q: any) => q.a === 1 && q.o.length === 4 &&
        w.NQAnswers.eligibility(q).eligible);
      if (!source || JSON.stringify(w.questionRevisionCatalog.current(source.id, 'main')?.source) !== JSON.stringify(source)) {
        throw new Error('A fixture exige uma questão elegível do catálogo publicado.');
      }
      const api = w.NQAnswers;
      w.NQAnswers = { ...api, present: (q: any, options: any = {}) =>
        api.present(q, q.id === source.id ? { ...options, random: () => 0 } : options) };
      (0, eval)('state').queue = [source];
      (0, eval)('state').idx = 0;
      w.renderQuestion();
      const question = (0, eval)('state.current');
      return { source, order: question._answerPresentation.order,
        originalChoice: w.NQAnswers.originalIndex(question, 0),
        optionId: w.NQAnswers.optionId(question, 0) };
    });
    expect(fixture.order).toEqual([1, 2, 3, 0]);
    expect(fixture.originalChoice).toBe(1);
    const ledger: Record<string, unknown>[] = [];
    const hpFill = (await bossPresentation(page)).fill;
    let validated = false;

    for (let attempt = 0; attempt < 12 && !validated; attempt++) {
      const hpBefore = await hpFill.evaluate(el =>
        parseFloat((el as HTMLElement).style.width || '100'));

      await page.locator('#options .option[data-idx="0"]').click();
      const correctIdx = await page.locator('#options .option.correct').first()
        .getAttribute('data-idx');
      const nextBtn = page.locator('#nextBtn:not(.hidden)');
      await expect(nextBtn).toBeVisible({ timeout: 5_000 });

      if (correctIdx === '0') {
        await expect.poll(() => hpFill.evaluate(el => parseFloat((el as HTMLElement).style.width))).toBeLessThan(hpBefore);
        const hpAfter = await hpFill.evaluate(el =>
          parseFloat((el as HTMLElement).style.width || '100'));
        expect(hpAfter).toBeLessThan(hpBefore);
        ledger.push({ id: fixture.source.id, correctIdx, hpBefore, hpAfter,
          order: fixture.order, originalChoice: fixture.originalChoice, optionId: fixture.optionId });
        validated = true;
      } else {
        await nextBtn.click(); // próxima carta
        await expect(page.locator('#options .option')).toHaveCount(4, { timeout: 5_000 });
      }
    }

    // Observa o autosave nativo; não força o escritor nem seus timers.
    await page.waitForFunction(id => {
      const save = JSON.parse(localStorage.getItem('nefroquest-save-v7') || 'null');
      return save?.answered === true && save?.questionAnswer?.questionId === id;
    }, fixture.source.id);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('nefroquest-save-v7')!));
    expect(saved.questionAnswer).toMatchObject({ questionId: fixture.source.id, choice: 0,
      originalChoice: 1, optionId: fixture.optionId, correct: true });
    expect(saved.questionPresentation._answerPresentation.sourceQuestion).toEqual(fixture.source);
    expect(saved.questionPresentation._answerPresentation.order).toEqual(fixture.order);
    expect(saved.questionRevisionBinding).toBeTruthy();
    expect(saved.correctTotal).toBe(91);
    expect(saved.wrongAnswerSnapshots).toEqual([]);
    expect(ledger).toHaveLength(1);
    await testInfo.attach('boss-hp-sequence', { body: JSON.stringify(ledger, null, 2), contentType: 'application/json' });
    expect(validated, 'não acertou a alternativa 0 em 12 cartas').toBe(true);
  });
});
