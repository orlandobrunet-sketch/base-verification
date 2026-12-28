import { test, expect, type Locator, type Page } from '@playwright/test';
import { routeTechnicalQuestionBank } from '../helpers/technical-question-bank';

const authors = Array.from({ length: 3 }, (_, index) => ({
  qid: 'mode-focus-' + index, cat: 'geral',
  q: `Questão técnica ${index}. ` + 'Texto longo para conferir leitura e navegação sem perder o contexto. '.repeat(10),
  opts: ['A', 'B', 'C', 'D'].map(label => `${label}: alternativa técnica. ` + 'Detalhe para comparação. '.repeat(5) + 'identificador'.repeat(12)),
  ans: index, exp: 'Explicação técnica para conferir a correção. '.repeat(12),
}));

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

async function prepare(page: Page, offline = false) {
  await page.route('**/*', route => {
    const request = route.request();
    if (['image', 'media', 'font'].includes(request.resourceType())) return route.abort();
    return ['localhost', '127.0.0.1'].includes(new URL(request.url()).hostname) ? route.continue() : route.abort();
  });
  await routeTechnicalQuestionBank(page, authors);
  await page.goto(offline ? '/offline.html' : '/jogar/', { waitUntil: 'domcontentloaded' });
  if (offline) await expect(page.locator('.nq-off-btn')).toHaveCount(4);
  else {
    await page.locator('[data-portal-route="guest"]').click();
    await page.evaluate(async () => { await (window as any)._loadTopics(); await (window as any).startExamMode(); });
  }
}

async function focusedAndRevealed(target: Locator) {
  await expect(target).toBeFocused();
  await expect.poll(() => target.evaluate(element => {
    const rect = element.getBoundingClientRect();
    return rect.top >= -1 && rect.top < innerHeight - 32 && rect.left >= -1 && rect.left < innerWidth;
  })).toBe(true);
}

async function begin(page: Page) {
  await page.getByLabel('Quantidade de questões', { exact: true }).fill('2');
  await page.getByLabel('Tempo total em minutos', { exact: true }).fill('3');
  await page.getByRole('button', { name: 'Começar prova', exact: true }).click();
  await expect(page.locator('#examOpts button')).toHaveCount(4);
}

async function noHorizontalOverflow(page: Page, selector: string) {
  const clipped = await page.locator(selector).evaluate(root => [...root.querySelectorAll('h1,h2,p,button,input,summary,li')]
    .filter(element => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && (rect.left < -1 || rect.right > innerWidth + 1);
    }).map(element => element.tagName + ':' + element.textContent?.slice(0, 25)));
  expect(clipped).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

test('Prova revela o foco da introdução, questão, registro, avanço e resultado', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 560 });
  await prepare(page);
  await focusedAndRevealed(page.locator('#examTitulo'));
  await begin(page);
  await focusedAndRevealed(page.locator('#examQuestaoTitulo'));
  await page.locator('#examOpts button').first().click();
  await focusedAndRevealed(page.locator('#examCorrecao'));
  await page.getByRole('button', { name: 'Próxima questão', exact: true }).click();
  await focusedAndRevealed(page.locator('#examQuestaoTitulo'));
  await page.locator('#examOpts button').last().click();
  await focusedAndRevealed(page.locator('#examCorrecao'));
  await page.getByRole('button', { name: 'Ver resultado', exact: true }).click();
  await focusedAndRevealed(page.locator('#examResultadoTitulo'));
});

test('Prova revela confirmação e cancelamento de saída com texto ampliado', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 560 });
  await prepare(page);
  await page.evaluate(() => { document.documentElement.style.fontSize = '32px'; });
  await noHorizontalOverflow(page, '#examPage');
  await begin(page);
  await noHorizontalOverflow(page, '#examPage');
  await page.getByRole('button', { name: 'Encerrar prova', exact: true }).click();
  await focusedAndRevealed(page.locator('[data-action="_examCancelarSaida"]'));
  await page.getByRole('button', { name: 'Continuar a prova', exact: true }).click();
  await focusedAndRevealed(page.locator('[data-action="_exitExam"]'));
  await page.locator('#examOpts button').first().click();
  await page.getByRole('button', { name: 'Próxima questão', exact: true }).click();
  await page.locator('#examOpts button').first().click();
  await page.getByRole('button', { name: 'Ver resultado', exact: true }).click();
  for (const summary of await page.locator('#examResultado details summary').all()) await summary.click();
  await noHorizontalOverflow(page, '#examPage');
});

test('Offline oferece região principal, revela correção e volta ao título da próxima questão', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 560 });
  await prepare(page, true);
  await expect(page.getByRole('main', { name: 'Estudo Offline', exact: true })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1, name: 'Estudo Offline', exact: true })).toBeVisible();
  await page.locator('.nq-off-btn').first().click();
  await focusedAndRevealed(page.locator('#nqOffFeedbackArea'));
  await page.getByRole('button', { name: 'Próxima Questão', exact: true }).click();
  await focusedAndRevealed(page.locator('#nqOffQuestionTitle'));
  await expect(page.locator('#nqOffQuestionTitle')).toHaveText('Questão 2');
});

test('Offline preserva atalhos modificados e mantém a ativação do controle focado', async ({ page }) => {
  await prepare(page, true);
  for (const shortcut of ['Control+a', 'Alt+a', 'Meta+a']) {
    await page.keyboard.press(shortcut);
    expect(await page.evaluate(() => (0, eval)('isAnswered'))).toBe(false);
  }
  await page.keyboard.press('a');
  expect(await page.evaluate(() => (0, eval)('isAnswered'))).toBe(true);
  await page.evaluate(() => {
    const button = document.createElement('button');
    button.id = 'offlineConsultationControl'; button.textContent = 'Consultar atualização publicada';
    button.onclick = () => { button.dataset.activated = 'true'; };
    document.querySelector('.nq-off-header')!.appendChild(button);
  });
  const control = page.locator('#offlineConsultationControl');
  await control.focus(); await page.keyboard.press('Enter');
  await expect(control).toHaveAttribute('data-activated', 'true');
  expect(await page.evaluate(() => (0, eval)('currentIndex'))).toBe(0);
  await control.evaluate(element => element.removeAttribute('data-activated'));
  await page.keyboard.press('Space');
  await expect(control).toHaveAttribute('data-activated', 'true');
  expect(await page.evaluate(() => (0, eval)('currentIndex'))).toBe(0);
});

test('Offline não avança com Enter mantido após responder', async ({ page }) => {
  await prepare(page, true);
  const question = page.locator('#nqOffQuestionTitle');
  const feedback = page.locator('#nqOffFeedbackArea');
  await page.locator('.nq-off-btn').first().focus();
  await page.keyboard.down('Enter');
  await focusedAndRevealed(feedback);
  await page.keyboard.down('Enter');
  await expect(question).toHaveText('Questão 1');
  await expect(feedback).toBeFocused();
  await page.keyboard.up('Enter');
  await page.keyboard.press('Enter');
  await expect(question).toHaveText('Questão 2');
  await focusedAndRevealed(question);
});

test('Offline restaura uma resposta sem mover o foco para a correção', async ({ page }) => {
  await prepare(page, true);
  await page.locator('.nq-off-btn').first().click();
  const before = await page.evaluate(() => localStorage.getItem('nefroquest-offline-study-state'));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('#nqOffFeedbackArea')).toBeVisible();
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('BODY');
  expect(await page.evaluate(() => localStorage.getItem('nefroquest-offline-study-state'))).toBe(before);
});

test('Offline impede que a aba antiga substitua a resposta salva durante a recuperação', async ({ page, context }) => {
  await prepare(page, true);
  const other = await context.newPage();
  await prepare(other, true);
  await page.evaluate(() => localStorage.setItem('nefroquest-offline-study-state', '{"version":-1}'));
  await Promise.all([page.reload(), other.reload()]);
  const restart = (p: Page) => p.getByRole('button', { name: 'Iniciar nova sessão offline', exact: true });
  await expect(restart(page)).toBeVisible();
  await restart(other).click();
  await other.locator('.nq-off-btn').first().click();
  await expect(other.locator('#nqOffFeedbackArea')).toBeVisible();
  const snapshot = () => other.evaluate(() => [
    'nefroquest-offline-study-state', 'nefroquest-detailed-stats', 'nefroquest-mastered-ids', 'nefroquest-all-answered-qids',
  ].map(key => localStorage.getItem(key)));
  const saved = await snapshot();
  expect(JSON.parse(saved[0]!).answer).toBeTruthy();
  await restart(page).click();
  expect(await snapshot()).toEqual(saved);
  await expect(page.getByRole('alert')).toContainText('outra aba');
  const reload = page.getByRole('button', { name: 'Recarregar' });
  await focusedAndRevealed(reload);
  await reload.click();
  await expect(page.locator('#nqOffFeedbackArea')).toBeVisible();
  expect(await snapshot()).toEqual(saved);
});

for (const reason of ['falha de leitura', 'sessão criada em outra aba']) test(`Offline preserva a resposta na abertura com ${reason}`, async ({ page }) => {
  await prepare(page, true);
  await page.locator('.nq-off-btn').first().click();
  await expect(page.locator('#nqOffFeedbackArea')).toBeVisible();
  const read = () => page.evaluate(() => localStorage.getItem('nefroquest-offline-study-state'));
  const saved = await read();
  expect(JSON.parse(saved!).answer).toBeTruthy();
  await page.addInitScript(reason => {
    const get = Storage.prototype.getItem;
    Storage.prototype.getItem = function(key) {
      if (key === 'nefroquest-offline-study-state') {
        Storage.prototype.getItem = get;
        if (reason === 'falha de leitura') throw new Error('Leitura indisponível');
        // A primeira leitura viu a chave vazia. Antes da próxima, a outra aba já salvou.
        return null;
      }
      return get.call(this, key);
    };
  }, reason);
  await page.reload();
  await expect(page.locator('#nqOffQuestionTitle, #nqOffCard [role="alert"]')).toBeVisible();
  expect(await read()).toBe(saved);
  await expect(page.getByRole('alert')).toContainText(reason === 'falha de leitura' ? 'ler o estudo' : 'outra aba');
  await expect(page.getByRole('button', { name: 'Recarregar' })).toBeVisible();
  await expect(page.locator('.nq-off-btn')).toHaveCount(0);
});

test('Offline mantém texto longo e controles acessíveis em320px com fonte200%', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 560 });
  await prepare(page, true);
  await page.evaluate(() => { document.documentElement.style.fontSize = '32px'; });
  await noHorizontalOverflow(page, '.nq-off-container');
  await page.locator('.nq-off-btn').first().click();
  await noHorizontalOverflow(page, '.nq-off-container');
  await focusedAndRevealed(page.locator('#nqOffFeedbackArea'));
  await page.getByRole('button', { name: 'Próxima Questão', exact: true }).click();
  await focusedAndRevealed(page.locator('#nqOffQuestionTitle'));
});

for (const enlarged of [false, true]) test(`Offline recupera o foco após iniciar nova sessão explícita${enlarged ? ' com texto200%' : ''} e conserva a sessão ao recarregar`, async ({ page }, info) => {
  await page.setViewportSize(enlarged ? { width: 320, height: 560 }
    : info.project.name === 'mobile' ? { width: 390, height: 844 } : { width: 1280, height: 800 });
  await prepare(page, true);
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('BODY');
  const invalidSession = JSON.stringify({ version: 1, questionIds: ['missing-technical-question'], index: 0, correctCount: 0 });
  const normalRecords = {
    'nefroquest-detailed-stats': JSON.stringify({ questionsAnsweredAllTime: 7, sentinel: 'preservado' }),
    'nefroquest-mastered-ids': JSON.stringify(['preserved-technical-id']),
    'nefroquest-all-answered-qids': JSON.stringify(['preserved-technical-id']),
  };
  await page.evaluate(({ invalidSession, normalRecords }) => {
    localStorage.setItem('nefroquest-offline-study-state', invalidSession);
    for (const [key, value] of Object.entries(normalRecords)) localStorage.setItem(key, value);
  }, { invalidSession, normalRecords });
  await page.reload({ waitUntil: 'domcontentloaded' });
  const recovery = page.getByRole('button', { name: 'Iniciar nova sessão offline', exact: true });
  await expect(recovery).toBeVisible();
  if (enlarged) await page.evaluate(() => { document.documentElement.style.fontSize = '32px'; });
  expect(await page.evaluate(() => localStorage.getItem('nefroquest-offline-study-state'))).toBe(invalidSession);
  await recovery.press('Enter');
  const heading = page.locator('#nqOffQuestionTitle');
  await expect(heading).toHaveText('Questão 1');
  await focusedAndRevealed(heading);
  await expect(page.locator('.nq-off-btn')).toHaveCount(4);
  const saved = await page.evaluate(() => localStorage.getItem('nefroquest-offline-study-state'));
  const session = JSON.parse(saved!);
  expect(new Set(session.questionIds)).toEqual(new Set(authors.map(author => author.qid)));
  expect(session.index).toBe(0);
  expect(session.correctCount).toBe(0);
  expect(session.answer).toBeNull();
  expect(await page.evaluate(() => {
    const run = (0, eval), saved = JSON.parse(localStorage.getItem('nefroquest-offline-study-state')!);
    return run('getOfflineRevisionCatalog()').inspect(saved.question, { profile: 'offline', binding: saved.revisionBinding }).status;
  })).toBe('known');
  const question = await page.locator('.nq-off-question').textContent();
  const options = await page.locator('.nq-off-btn').allTextContents();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.nq-off-btn')).toHaveCount(4);
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('BODY');
  expect(await page.evaluate(() => localStorage.getItem('nefroquest-offline-study-state'))).toBe(saved);
  await expect(page.locator('.nq-off-question')).toHaveText(question!);
  expect(await page.locator('.nq-off-btn').allTextContents()).toEqual(options);
  expect(await page.evaluate(keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), Object.keys(normalRecords))).toEqual(normalRecords);
});

test('Offline revela a falha de conferência ao recuperar com manifesto indisponível e preserva os dados salvos', async ({ page }, info) => {
  await page.setViewportSize(info.project.name === 'mobile' ? { width: 320, height: 560 } : { width: 1280, height: 800 });
  await prepare(page, true);
  const saved = await page.evaluate(() => localStorage.getItem('nefroquest-offline-study-state'));
  const stats = JSON.stringify({ questionsAnsweredAllTime: 7, sentinel: 'offline-unavailable' });
  await page.evaluate(stats => localStorage.setItem('nefroquest-detailed-stats', stats), stats);
  await page.route('**/data/question-revision-manifest.js*', route => route.abort());
  await page.reload({ waitUntil: 'domcontentloaded' });
  const recovery = page.getByRole('button', { name: 'Iniciar nova sessão offline', exact: true });
  await expect(recovery).toBeVisible();
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('BODY');
  if (info.project.name === 'mobile') await page.evaluate(() => { document.documentElement.style.fontSize = '32px'; });
  await recovery.press('Enter');
  const failure = page.getByRole('alert').filter({ hasText: 'Não foi possível conferir as alternativas desta questão.' });
  await expect(failure).toBeVisible();
  await focusedAndRevealed(failure);
  await expect(page.locator('#nqOffQuestionTitle')).toHaveCount(0);
  await expect(page.locator('.nq-off-btn')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('nefroquest-offline-study-state'))).toBe(saved);
  expect(await page.evaluate(() => localStorage.getItem('nefroquest-detailed-stats'))).toBe(stats);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(recovery).toBeVisible();
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('BODY');
  expect(await page.evaluate(() => localStorage.getItem('nefroquest-offline-study-state'))).toBe(saved);
  expect(await page.evaluate(() => localStorage.getItem('nefroquest-detailed-stats'))).toBe(stats);
});
