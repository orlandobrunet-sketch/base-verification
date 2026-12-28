import { chamberAccount, grantChamberFixture } from '../helpers/chamber';
import {test, expect, type Page} from '@playwright/test';
import {saveBase} from '../helpers/fixtures';

test.use({serviceWorkers:'block'});
test.beforeEach(async ({context,baseURL})=>{
 const origin=new URL(baseURL!).origin;
 await context.route('**/*',r=>new URL(r.request().url()).origin===origin && r.request().method()==='GET' ? r.continue() : r.abort());
 await context.routeWebSocket('**/*',s=>s.close());
});
const keys=['nefroquest-save','nefroquest-save-v7','nefroquest-achievements','nefroquest-badge-history','nefroquest-detailed-stats'];
const snapshot=(page:Page)=>page.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),keys);
async function open(page:Page, mode:'none'|'few'|'all'='few'){
 await page.goto('/jogar/',{waitUntil:'domcontentloaded'});
 await page.evaluate(()=>(window as any)._loadTopics());
 if (mode === 'all') {
   await page.waitForFunction(() => performance.getEntriesByName('nq:auth-ready', 'mark').length > 0);
   await grantChamberFixture(page);
 }
 await page.evaluate(({save,mode})=>{
  localStorage.clear();localStorage.setItem('nefroquest-save',JSON.stringify(save));
  const all=(0,eval)('ACHIEVEMENTS_LIST').map((a:any)=>a.id);
  localStorage.setItem('nefroquest-achievements',JSON.stringify(mode==='all'?all:mode==='few'?['century_club','arqui_nefromante_slayer']:[]));
  localStorage.setItem('nefroquest-badge-history',JSON.stringify(mode==='none'?{}:mode==='all'?Object.fromEntries([1,2,3,4,5].map(id=>[id,{jornada:1}])):{1:{jornada:1},2:{jornada:2}}));
  localStorage.setItem('nefroquest-detailed-stats',JSON.stringify({totalQuestions:99,totalCorrect:0,totalWrong:99,byTopic:{},byCategory:{},questionHistory:[],dailyActivity:{},bestStreak:0}));
  (window as any).isAdminUser=()=>false;document.getElementById('landingScreen')?.classList.add('hidden');
  return (window as any).openDashboard();
 },{save:{...saveBase({correctTotal:mode==='none'?0:mode==='all'?100:47}),saveOwner:mode==='all'?chamberAccount.id:null},mode});
 await expect(page.locator('#nqDashboard')).toHaveAttribute('data-dashboard-state','ready');
 await page.getByRole('tab',{name:'Conquistas',exact:true}).click();
 await page.evaluate(()=>document.fonts.ready);
 return page.locator('#nqdPane-achievements');
}

for(const [mode,count,shelf] of [['none',0,0],['few',2,4],['all',12,17]] as const){
 test(`${mode}: vitrine e contagem seguem aquisições reais sem gravar ou celebrar`,async({page})=>{
  const total = mode === 'all' ? 12 : 11;
  const pane=await open(page,mode),before=await snapshot(page);
  await expect(pane.locator('.nqd-achievement')).toHaveCount(total);
  await expect(pane.locator('.nqd-achievement.is-unlocked')).toHaveCount(count);
  await expect(pane.locator('.nqd-trophy-showcase li')).toHaveCount(shelf);
  await expect(pane.locator('.nqd-achievement-summary')).toHaveAttribute('aria-label',`${count} de ${total} conquistas especiais conquistadas`);
  if(mode==='none')await expect(pane.locator('.nqd-trophy-empty')).toBeVisible();
  const requirements=await page.evaluate(full=>(0,eval)('ACHIEVEMENTS_LIST').filter((a:any)=>full||a.id!=='acid_base_master').map((a:any)=>({id:a.id,description:a.description})),mode==='all');
  for(const item of requirements)await expect(pane.locator(`[data-achievement-id="${item.id}"] .nqd-achievement-copy`)).toHaveText(item.description);
  await pane.getByRole('button',{name:'Conquistadas',exact:true}).click();await expect(pane.locator('.nqd-achievement:visible')).toHaveCount(count);
  await pane.getByRole('button',{name:'A conquistar',exact:true}).click();await expect(pane.locator('.nqd-achievement:visible')).toHaveCount(total-count);
  await pane.getByRole('button',{name:'Todas',exact:true}).click();await expect(pane.locator('.nqd-achievement:visible')).toHaveCount(total);
  await page.getByRole('tab',{name:'Visão geral',exact:true}).click();await page.getByRole('tab',{name:'Conquistas',exact:true}).click();
  expect(await snapshot(page)).toEqual(before);await expect(page.locator('#nqAchievementCelebrations')).toHaveCount(0);
 });
}

test('categoria, lupa e teclado preservam requisito, bloqueio e foco',async({page})=>{
 const pane=await open(page),before=await snapshot(page);
 await pane.locator('#nqdAchievementCategory').selectOption('Prática clínica');
 await expect(pane.locator('.nqd-achievement:visible')).toHaveCount(5);
 expect(await pane.locator('.nqd-achievement:visible').evaluateAll(cards=>cards.every(c=>(c as HTMLElement).dataset.achievementCategory==='Prática clínica'))).toBe(true);
 const card=pane.locator('.nqd-achievement:visible').first(),art=card.locator('button');
 const title=await card.locator('h3').innerText(),requirement=await card.locator('.nqd-achievement-copy').innerText();
 await art.focus();await page.keyboard.press('Enter');
 const dialog=page.locator('dialog.nq-ach-detail');await expect(dialog).toBeVisible();await expect(dialog).toHaveAttribute('data-acquired','false');
 await expect(dialog.getByRole('heading')).toHaveText(title);await expect(dialog.locator('#nqAchievementArtworkRequirement')).toHaveText(requirement);
 await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(art).toBeFocused();
 expect(await art.evaluate(el=>getComputedStyle(el).outlineStyle==='solid'&&parseFloat(getComputedStyle(el).outlineWidth)>=2)).toBe(true);
 expect(await snapshot(page)).toEqual(before);
});

test('Meus Troféus conserva a seleção de itens conquistados ao reabrir a vitrine', async ({ page }) => {
  const pane = await open(page, 'few');
  const before = await snapshot(page);
  const showcase = pane.getByRole('region', { name: 'Meus Troféus' });
  const toggle = showcase.getByRole('button', { name: 'Escolher troféus', exact: true });
  const choices = showcase.getByRole('checkbox');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(choices).toHaveCount(0);
  await toggle.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(choices).toHaveCount(4);
  expect(await choices.evaluateAll(inputs => inputs.every(input => input.getBoundingClientRect().height >= 44))).toBe(true);
  const name = await choices.first().evaluate(el => (el as HTMLInputElement).labels![0].textContent!.trim());
  const preview = showcase.getByRole('button', { name: `${name} — conquistado — ampliar arte e requisito`, exact: true });
  await expect(preview).toBeVisible();
  const hiddenTrophy = await choices.first().getAttribute('data-trophy-choice');
  await choices.first().uncheck();
  await expect(preview).toBeHidden();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('nq-trophy-showcase:normal:visitor')!))).toEqual([hiddenTrophy]);
  expect(await snapshot(page)).toEqual(before);

  await page.evaluate(() => {
    (window as any).closeDashboard();
    return (window as any).openDashboard();
  });
  await page.getByRole('tab', { name: 'Conquistas', exact: true }).click();
  await expect(preview).toBeHidden();
  await toggle.click();
  await expect(choices.first()).not.toBeChecked();
  const otherTrophy = await choices.nth(1).getAttribute('data-trophy-choice');
  await page.evaluate(id => {
    // Another tab saved its own choice while this panel was open.
    const key = 'nq-trophy-showcase:normal:visitor';
    const hidden = JSON.parse(localStorage.getItem(key) ?? '[]');
    localStorage.setItem(key, JSON.stringify([...hidden, id]));
  }, otherTrophy);
  await choices.first().check();
  await expect(preview).toBeVisible();
  await expect(choices.nth(1)).not.toBeChecked();
  expect(await snapshot(page)).toEqual(before);
});

test('emblemas sem placa CSS e texto200% permanecem íntegros sem overflow',async({page})=>{
 const pane=await open(page);
 expect(await pane.locator('.nqd-badge-art').evaluateAll(els=>els.every(el=>getComputedStyle(el).backgroundColor==='rgba(0, 0, 0, 0)'))).toBe(true);
 const first=pane.locator('.nqd-achievement').first();await first.scrollIntoViewIfNeeded();
 const original=await first.boundingBox();await first.hover();
 await expect.poll(async()=>Math.abs((await first.boundingBox())!.width-original!.width)).toBeLessThan(1);
 await page.emulateMedia({reducedMotion:'reduce'});
 expect(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
 await page.evaluate(()=>document.documentElement.style.fontSize='32px');
 const violations=await pane.evaluate(root=>{
  const bad:string[]=[];const main=root.closest('#nqDashboard')!.querySelector('.nqd-main')!;
  if(main.scrollWidth>main.clientWidth+1)bad.push('horizontal');
  for(const el of root.querySelectorAll('button,select,h1,h2,h3,.nqd-achievement-copy')){
   const b=el.getBoundingClientRect();if(!b.width)continue;
   if(el.scrollWidth>el.clientWidth+1)bad.push(el.className||el.tagName);
   if(el.matches('button,select')&&b.height<44)bad.push('target');
  }return bad;
 });expect(violations).toEqual([]);
 expect(await pane.locator('.nqd-achievement').first().evaluate(el=>getComputedStyle(el).transitionDuration)).toBe('0s');
});

test('condição real do Clube100 celebra uma vez após registro e não ao abrir',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await open(page,'none');await expect(page.locator('#nqAchievementCelebrations')).toHaveCount(0);
 await page.evaluate(()=>{
  const stats=JSON.parse(localStorage.getItem('nefroquest-detailed-stats')!);stats.totalQuestions=100;
  localStorage.setItem('nefroquest-detailed-stats',JSON.stringify(stats));(window as any).checkAchievements();
 });
 await expect(page.locator('.nq-ach-celebration')).toHaveCount(1);
 await expect(page.locator('.ach-notification-name')).toHaveText('Clube dos 100');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('nefroquest-achievements')!))).toEqual(['century_club']);
 await page.evaluate(()=>(window as any).checkAchievements());await expect(page.locator('.nq-ach-celebration')).toHaveCount(1);
 expect(await page.locator('.nq-ach-celebration').evaluate(el=>getComputedStyle(el).animationName)).toBe('none');
});

test('nota administrativa permanece completa no detalhe sem contar acesso como aquisição',async({page})=>{
 await open(page,'none');
 await page.evaluate(()=>{(window as any).closeDashboard();(window as any).isAdminUser=()=>true;return (window as any).openDashboard();});
 await expect(page.locator('#nqDashboard')).toHaveAttribute('data-dashboard-state','ready');
 await page.getByRole('tab',{name:'Conquistas',exact:true}).click();
 const card=page.locator('[data-achievement-id="grimoire_master"]');
 await expect(card).toHaveClass(/is-locked/);
 await card.locator('button').click();
 await expect(page.locator('#nqAchievementArtworkRequirement')).toContainText('O acesso administrativo exibe o acervo, mas não registra desbloqueios do perfil.');
 await expect(page.locator('dialog.nq-ach-detail')).toHaveAttribute('data-acquired','false');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('nefroquest-achievements')!))).toEqual([]);
});

test('Lenda Hardcore mostra recorde próprio em vermelho sem confundir acertos do modo normal', async ({ page }) => {
  const pane = await open(page, 'few');
  const button = pane.locator('[data-achievement-preview="hardcore_champion"]');
  const dialog = page.getByRole('dialog', { name: 'Lenda Hardcore' });
  await button.click();
  await expect(dialog.locator('#nqAchievementHardcoreRecord')).toContainText('Nenhuma tentativa com acertos registrados');
  await expect(dialog).toHaveAttribute('data-acquired', 'false');
  await dialog.getByRole('button', { name: 'Voltar à coleção' }).click();
  await page.evaluate(() => {
    localStorage.setItem('nefroquest-stats', JSON.stringify({bestScore: 900, bestHardcoreCorrect: {owner:null, correct:17}}));
  });
  const before = await snapshot(page);
  await button.click();
  await expect(dialog.locator('#nqAchievementHardcoreRecord span')).toHaveText('Melhor tentativa registrada no Hardcore');
  await expect(dialog.locator('#nqAchievementHardcoreRecord strong')).toHaveText('17 acertos');
  await expect(dialog.locator('#nqAchievementHardcoreRecord strong')).toHaveCSS('color', 'rgb(255, 154, 158)');
  await expect(dialog).toHaveAttribute('data-acquired', 'false');
  await dialog.getByRole('button', { name: 'Voltar à coleção' }).click();
  expect(await snapshot(page)).toEqual(before);
});

test('Lenda Hardcore conquistada antes do registro numérico mantém a vitória sem inferir o recorde', async ({ page }) => {
  const pane = await open(page, 'all');
  const best = page.locator('#nqAchievementHardcoreRecord');
  const before = await snapshot(page);
  await pane.locator('[data-achievement-id="hardcore_champion"] button').click();
  await expect(page.getByRole('dialog', { name: 'Lenda Hardcore' })).toHaveAttribute('data-acquired', 'true');
  await expect(best).toContainText('Vitória registrada. Histórico de acertos indisponível neste perfil.');
  expect(await page.evaluate(() => localStorage.getItem('nefroquest-stats'))).toBeNull();
  expect(await snapshot(page)).toEqual(before);
});

test('recorde Hardcore do visitante ou de outra conta não é adotado pelo perfil ativo', async ({ page }) => {
  await open(page, 'none');
  const result = await page.evaluate(() => {
    const run = (code:string) => (0,eval)(code);
    const stats = 'nefroquest-stats';
    const record = () => run('window.getHardcoreBestCorrect()');
    const current = () => JSON.parse(localStorage.getItem(stats) ?? '{}').bestHardcoreCorrect ?? null;
    localStorage.setItem(stats, JSON.stringify({bestScore:900, bestHardcoreCorrect:{owner:null,correct:17}}));
    const visitor = record();
    run("_prepareProgressOwner('fixture-A'); _setAuthSessionUser({id:'fixture-A',email:'a@example.invalid'})");
    const aBefore = record(), exportedGuest = run('_buildCloudProgress().stats.bestHardcoreCorrect ?? null');
    run("_mergeCloudProgress({stats:{bestScore:999}},{keepSave:true})"); // older cloud has no record
    const aLegacy = current();
    run("_mergeCloudProgress({stats:{bestHardcoreCorrect:{owner:'fixture-Z',correct:87}}},{keepSave:true})");
    const aForeign = current();
    run("_mergeCloudProgress({stats:{bestHardcoreCorrect:{owner:'fixture-A',correct:0}}},{keepSave:true})");
    const zero = record();
    run("_mergeCloudProgress({stats:{bestHardcoreCorrect:{owner:'fixture-A',correct:42}}},{keepSave:true})");
    run("_mergeCloudProgress({stats:{bestHardcoreCorrect:{owner:'fixture-A',correct:16}}},{keepSave:true})");
    const aBest = record();
    run("_prepareProgressOwner('fixture-B'); _setAuthSessionUser({id:'fixture-B',email:'b@example.invalid'})");
    const bBefore = record();
    run("_mergeCloudProgress({stats:{bestHardcoreCorrect:{owner:'fixture-A',correct:42}}},{keepSave:true})");
    return {visitor,aBefore,exportedGuest,aLegacy,aForeign,zero,aBest,bBefore,bAfter:record()};
  });
  expect(result).toEqual({visitor:17,aBefore:null,exportedGuest:null,aLegacy:null,aForeign:null,zero:0,aBest:42,bBefore:null,bAfter:null});
});
