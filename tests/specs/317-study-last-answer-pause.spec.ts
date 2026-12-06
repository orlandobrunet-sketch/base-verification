import { test, expect, type Page } from '@playwright/test';

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

const stats = (page: Page) => page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('nefroquest-detailed-stats') || '{}');
  return s.totalQuestions || 0;
});

async function answerAll(page: Page, start: string) {
  await page.route('**/*', r => ['localhost', '127.0.0.1'].includes(new URL(r.request().url()).hostname) ? r.continue() : r.abort());
  await page.goto('/jogar/');
  await page.locator('[data-portal-route="guest"]').click();
  await page.evaluate(async start => {
    await (window as any).startFreeStudyMode();
    (0, eval)(start);
  }, start);
  await page.locator('#studyOptions button').first().click();
  await page.getByRole('button', { name: 'Próxima Questão' }).click();
  await page.locator('#studyOptions button').first().click();
  await expect(page.getByRole('button', { name: 'Ver Resultados' })).toBeVisible();
}

for (const [label, start] of [
  ['Estudo Livre', '_requestStudyStart({questions: studyModeQuestions.slice(0, 2), title: "Livre", completedRaw: _studySavedRaw});'],
  ['revisão agendada', '_requestStudyStart({questions: studyModeQuestions.slice(2, 4), title: "Revisão agendada", completedRaw: _studySavedRaw});'],
  ['Ponto Fraco', '_requestStudyStart({questions: studyModeQuestions.slice(4, 6), title: "Ponto fraco: DRC", axes: ["drc"], completedRaw: _studySavedRaw});'],
] as const) {
  test(`${label}: pausar na última correção permite voltar à explicação e abrir o resultado sem crédito duplo`, async ({ page }) => {
    await answerAll(page, start);
    const feedback = await page.locator('#studyFeedback').innerText();
    const credited = await stats(page);
    await page.getByRole('button', { name: 'Pausar e voltar' }).click();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('nefroquest-study-state') || 'null'));
    expect(saved).not.toBeNull();
    expect(saved.index).toBe(1);

    await page.evaluate(() => (window as any).openDashboard());
    await expect(page.getByText('Ver o resultado do estudo')).toBeVisible();
    await expect(page.getByText(/questão restante/)).toHaveCount(0);
    await page.getByRole('button', { name: 'Abrir correção e resultado' }).click();

    await expect(page.locator('#studyFeedback')).toBeVisible();
    expect(await page.locator('#studyFeedback').innerText()).toBe(feedback);
    expect(await stats(page)).toBe(credited);
    await page.getByRole('button', { name: 'Ver Resultados' }).click();
    await expect(page.getByRole('heading', { name: 'Estudo concluído' })).toBeVisible();
    expect(await stats(page)).toBe(credited);
  });
}
