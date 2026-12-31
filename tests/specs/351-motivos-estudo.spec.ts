import { test, expect, type Page } from '@playwright/test';
import { muteFirstVisit, chooseInitialMode } from '../helpers/select-mode';

test.use({ serviceWorkers: 'block', storageState: {cookies: [], origins: []} });
test.beforeEach(async ({context, page, baseURL}) => {
  await muteFirstVisit(context);
  const site = new URL(baseURL!);
  expect(['localhost', '127.0.0.1']).toContain(site.hostname);
  await context.route('**/*', route => new URL(route.request().url()).origin === site.origin
    && route.request().method() === 'GET' ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await page.locator('[data-portal-route=guest]').click();
  await chooseInitialMode(page, 'study');
  await page.locator('#directStudy .nq-study-primary').click();
  await page.locator('#nqdPane-mapa [data-action="_dashTrainCategories"]').first().click();
  await expect(page.locator('.study-option-btn').first()).toBeVisible();
});

async function answer(page:Page, correct=false) {
  const choice = await page.evaluate(correct => {
    const p = (0,eval)('_studyPresentations[studyModeIndex]');
    const index = correct ? p.a : (p.a + 1) % p.o.length;
    return {index, original: (window as any).NQAnswers.originalIndex(p,index)};
  },correct);
  await page.locator('.study-option-btn').nth(choice.index).click();
  await expect(page.locator('#studyFeedback')).toBeVisible();
  return choice.original;
}

async function skills(page:Page) {
  await page.locator('#studyModePage [data-action="exitStudyMode"]').first().click();
  await page.locator('.nqd-directed .nqd-back').click();
  await page.locator('#directStudy .nq-atlas-link').click();
  return page.locator('.nqd-error-patterns');
}

test('Estudo direcionado registra o motivo real uma vez e atualiza Competências',async({page})=>{
  const original = await answer(page);
  await page.getByText('Refletir sobre o erro',{exact:true}).click({timeout:5000});
  const chip = page.locator('#studyFeedback [data-reason="misread"]');
  await chip.click();
  await expect(page.locator('#studyFeedback .err-reflect-lesson')).toContainText('Erro de leitura');
  const data = await page.evaluate(()=>JSON.parse(localStorage.getItem('nefroquest-error-reasons') || '{}'));
  expect(data.counts).toEqual({misread:1});
  expect(data.log).toHaveLength(1);
  expect(data.log[0].idx).toBe(original);
  const panel=await skills(page);
  await expect(panel.locator('.nqd-error-total')).toHaveText('1');
  await expect(panel).toContainText('Erro de leitura');
  await expect(panel.locator('.nqd-error-share')).toHaveText('100%');
});

test('o erro conta mesmo sem reflexão e o acerto não oferece motivos',async({page})=>{
  await answer(page,true);
  await expect(page.locator('#studyFeedback .err-reflect')).toHaveCount(0);
  await page.locator('[data-action=nextStudyQuestion]').click();
  await expect(page.locator('.study-option-btn').first()).toBeEnabled();
  await answer(page);
  const panel=await skills(page);
  await expect(panel).toContainText('1 resposta incorreta');
  await expect(panel.locator('.nqd-error-areas')).toContainText('1 erro em 2 respostas');
  await expect(panel.locator('.nqd-error-total')).toHaveCount(0);
  expect(await page.evaluate(()=>localStorage.getItem('nefroquest-error-reasons'))).toBeNull();
});

test('histórico sem log soma contagens numéricas e duplo acionamento não repete o motivo',async({page})=>{
  await page.evaluate(()=>localStorage.setItem('nefroquest-error-reasons','{"counts":{"knowledge":"2","guess":1}}'));
  await answer(page);
  await page.locator('.nq-study-reflection summary').click();
  const chip = page.locator('#studyFeedback [data-reason="knowledge"]');
  await chip.evaluate(button => { (button as HTMLElement).click(); (button as HTMLElement).click(); });
  await expect(page.locator('#studyFeedback .err-reflect-lesson')).toBeFocused();
  const panel = await skills(page);
  await expect(panel.locator('.nqd-error-total')).toHaveText('4');
  await expect(panel.locator('.nqd-error-count strong')).toHaveText(['3','1']);
});

test('não substitui o registro ilegível e permite tentar novamente',async({page})=>{
  await answer(page);
  await page.evaluate(()=>localStorage.setItem('nefroquest-error-reasons','{'));
  await page.locator('.nq-study-reflection summary').click();
  const chip = page.locator('#studyFeedback [data-reason="guess"]');
  await chip.click();
  await expect(page.locator('#studyFeedback [role=alert]')).toContainText('Não foi possível salvar');
  expect(await page.evaluate(()=>localStorage.getItem('nefroquest-error-reasons'))).toBe('{');
  await page.evaluate(()=>localStorage.removeItem('nefroquest-error-reasons'));
  await chip.click();
  await expect(page.locator('#studyFeedback .err-reflect-lesson')).toBeVisible();
});

test('uma sessão substituída em outra aba não recebe o motivo da anterior',async({page})=>{
  await answer(page);
  await page.locator('.nq-study-reflection summary').click();
  await page.evaluate(()=>localStorage.removeItem('nefroquest-study-state'));
  await page.locator('#studyFeedback [data-reason="guess"]').click();
  await expect(page.locator('#studyFeedback .err-reflect-lesson')).toHaveCount(0);
  expect(await page.evaluate(()=>localStorage.getItem('nefroquest-error-reasons'))).toBeNull();
});
