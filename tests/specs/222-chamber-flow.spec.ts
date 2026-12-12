import {test,expect,type Page} from '@playwright/test';
import {answerCouncil, openChamberCase} from '../helpers/chamber';
import {chamberCatalog} from '../helpers/chamber-catalog';
import AxeBuilder from '@axe-core/playwright';

test.use({serviceWorkers:'block',contextOptions:{reducedMotion:'reduce'}});
test.beforeEach(async({context,page})=>{
  expect(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
  await context.route('**/*',r=>r.request().method()==='GET'&&new URL(r.request().url()).hostname==='localhost'?r.continue():r.abort());
  await context.routeWebSocket('**/*',s=>s.close());
  await context.addInitScript(()=>Math.random=()=>0.5);
});
const aldric=chamberCatalog.find(c=>c.id==='aldric');
const council=aldric.acts.find((a:any)=>a.kind==='cards');
async function open(page:Page,width=1159,height=684){
  await page.setViewportSize({width,height});await page.goto('/jogar/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof(window as any).showAcidBaseMinigame==='function');
  await page.evaluate(()=>{document.getElementById('landingScreen')?.classList.add('hidden');document.getElementById('welcomeScreen')?.classList.add('hidden');(window as any).showAcidBaseMinigame();});
  if(await page.locator('#nqEntryCinema[open]').count())await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!(window as any).NQEntryCinema?.inspection.open);
  await expect(page.locator('#acidBaseOverlay')).toBeVisible();
}
async function reachCards(page:Page){
  await openChamberCase(page,'aldric');await page.locator('[data-ab-start-acts]').click();
  for(const act of aldric.acts.slice(0,3)){
    if(act.kind==='num'){await page.locator('#abNumInput').fill(String(act.target));await page.locator('[data-ab-num-submit]').click();}
    else await page.locator('.ab-option').filter({hasText:act.options.find((o:any)=>o.correct).label}).click();
    await page.locator('.ab-next').click();
  }
}
async function intactWidth(page:Page){expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);}

for (const width of [1159,1440]) test(`uma hipótese por vez, escolhas preservadas em ${width}px e texto a 200%`, async ({page}) => {
  await open(page,width,684); await reachCards(page);
  const progress = await page.evaluate(() => localStorage.getItem('nq-acidbase-progress'));
  const card = page.locator('[data-ab-card-id]');
  const steps = page.locator('[data-ab-hypothesis]');
  await expect(card).toHaveCount(1);
  await expect(steps).toHaveCount(council.cards.length);
  const first = await card.getAttribute('data-ab-card-id');
  await page.locator('[data-ab-include]').click();
  await expect(card).not.toHaveAttribute('data-ab-card-id',first!);
  await steps.last().click(); await page.locator('[data-ab-include]').click();
  await expect(page.locator('.ab-council-count')).toContainText('2 incluídas');
  await page.locator('[data-ab-goto="2"]').click();
  await page.locator('[data-ab-goto="3"]').click();
  await page.setViewportSize({width:1280,height:760});
  for (const size of [32,16]) {
    await page.evaluate(size => document.documentElement.style.fontSize = size+'px',size);
    await steps.first().click();
    await expect(card).toHaveAttribute('data-ab-card-id',first!);
    await expect(page.locator('[data-ab-include]')).toHaveAttribute('aria-pressed','true');
    await steps.last().click();
    await expect(page.locator('[data-ab-include]')).toHaveAttribute('aria-pressed','true');
    await intactWidth(page);
  }
  await expect(page.locator('[data-ab-cards-submit]')).toBeHidden();
  await expect(page.locator('.ab-causal-chain, [data-ab-case-physiology]')).toHaveCount(0);
  for (let i = 1; i < council.cards.length - 1; i++) {
    await steps.nth(i).click(); await page.locator('[data-ab-exclude]').click();
  }
  expect(await page.evaluate(()=>localStorage.getItem('nq-acidbase-progress'))).toBe(progress);
  await expect(page.locator('[data-ab-cards-submit]')).toBeFocused();
  await page.locator('[data-ab-cards-submit]').click(); await page.locator('.ab-next').click();
  await page.locator('[data-ab-pick]').first().click(); await page.locator('.ab-next').click();
  await expect(page.locator('.ab-summary-stats strong').nth(1)).toHaveText('0×');
});

test('revisão abre no primeiro erro e mantém o mecanismo, pistas e motivo de cada decisão',async({page})=>{
  await open(page); await reachCards(page);
  const correct=council.cards.find((c:any)=>c.correct), wrong=council.cards.find((c:any)=>!c.correct);
  await answerCouncil(page,[correct.id,wrong.id]);
  const sheet = page.locator('[data-ab-card-id]');
  await expect(sheet).toHaveAttribute('data-result','review');
  await expect(sheet).toHaveAccessibleDescription(/Faltou incluir|Deveria ser descartada/);
  await expect(sheet).toBeFocused();
  const verdicts = new Set();
  for (const width of [1159,390,320]) {
    await page.setViewportSize({width,height:740});
    await page.evaluate(w=>document.documentElement.style.fontSize=w===320?'32px':'16px',width);
    for (const step of await page.locator('[data-ab-hypothesis]').all()) {
      await step.click();
      const id = await sheet.getAttribute('data-ab-card-id');
      const c = council.cards.find((item:any)=>item.id===id);
      await expect(sheet.locator('h3')).toHaveText(c.title);
      verdicts.add(await sheet.locator('.ab-verdict').textContent());
      const mechanism = await sheet.locator('li').allTextContents();
      expect(mechanism.join('→')).toEqual(c.reveal.mechanism.replace(/\s*→\s*/g,'→'));
      await expect(sheet.locator('.ab-council-why')).toHaveText(c.reveal.why);
      expect(await sheet.evaluate(n=>n.scrollWidth <= n.clientWidth+1 && n.querySelector('.ab-verdict')!.getBoundingClientRect().bottom <= n.querySelector('h3')!.getBoundingClientRect().top + 1)).toBe(true);
    }
    await intactWidth(page);
  }
  expect(verdicts.size).toBe(4);
  await sheet.locator('summary').click();await expect(sheet.locator('dl')).toBeVisible();
  await page.locator('[data-ab-case-physiology] summary').click();
  await page.locator('[data-ab-case-physiology] .nqfc-reveal').click();
  await expect(page.locator('[data-ab-case-physiology] .nqfc-prose')).toBeVisible();
  await intactWidth(page);
});

test('teclado, foco e anúncio das decisões antes e depois do julgamento',async({page},info)=>{
  await open(page);await reachCards(page);
  const audit=async(label:string)=>{const a=await new AxeBuilder({page}).include('#acidBaseOverlay').analyze();await info.attach('axe-'+label,{body:JSON.stringify(a.violations,null,2),contentType:'application/json'});expect(a.violations.filter(v=>v.impact==='serious'||v.impact==='critical')).toEqual([]);};
  await audit('cards');
  const steps=page.locator('[data-ab-hypothesis]');
  await steps.first().focus();await page.keyboard.press('End');await expect(steps.last()).toBeFocused();
  await page.keyboard.press('Home');await expect(steps.first()).toBeFocused();
  await expect(page.locator('.ab-council-count')).toHaveAttribute('role','status');
  await expect(page.locator('.ab-council-count')).toHaveAttribute('aria-live','polite');
  for(let i=0;i<council.cards.length;i++){
    await page.locator('[data-ab-exclude]').focus();await page.keyboard.press('Space');
    await expect(steps.nth(i)).toHaveAttribute('data-decision','descartada');
  }
  await expect(page.locator('[data-ab-cards-submit]')).toBeFocused();
  await page.keyboard.press('Enter'); await expect(page.locator('.ab-hypothesis')).toBeFocused();
  await audit('review');
  await page.locator('[data-ab-forward]').focus();await page.keyboard.press('Enter');
  await expect(page.locator('.ab-hypothesis')).toBeFocused();
  await page.locator('.ab-next').press('Enter'); await expect(page.locator('.ab-council')).toHaveCount(0);
});

test('trocar decisões e limpar não revela o gabarito nem confirma antes do fim',async({page})=>{
  await open(page);await reachCards(page);
  const total=council.cards.length, report=page.locator('.ab-council-count');
  const include=page.locator('[data-ab-include]');
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await include.tap();
  else await include.dblclick();
  await expect(report).toContainText('1 de '+total);
  for(let i=1;i<total;i++)await include.click();
  await expect(report).toContainText(total+' incluídas');
  await page.locator('[data-ab-exclude]').click(); await expect(report).toContainText((total-1)+' incluídas');
  await page.locator('[data-ab-cards-clear]').click();await expect(report).toContainText('0 incluídas');
  await expect(page.locator('[data-ab-cards-submit]')).toBeHidden();
  await expect(page.locator('.ab-causal-chain')).toHaveCount(0);
  await answerCouncil(page);await expect(page.locator('.ab-next')).toBeVisible();
});

test('hub and opening are compact, catalogue-labelled and preview only neutral step formats',async({page})=>{
  await open(page,1440,900);const workspace=await page.locator('.nq-chamber-workspace').count();
  await expect(page.locator('#acidBaseOverlay .nq-entry-replay')).toHaveCount(0);
  if(workspace)await expect(page.getByRole('tab',{name:`Casos clínicos (${chamberCatalog.length})`,exact:true})).toBeVisible();
  await openChamberCase(page,'aldric');await expect(page.locator('.ab-intro-route li')).toHaveCount(aldric.acts.length);
  await expect(page.locator('.ab-intro-route')).toHaveText(/Decisão clínica.*Análise numérica.*Conselho de Diagnósticos/s);
  await expect(page.locator('.ab-intro-route :is(button,a)')).toHaveCount(0);
  await expect(page.locator('[data-ab-start-acts]')).toBeEnabled();await intactWidth(page);
  // Start the encounter in the scene, before the optional read-through of the route.
  if(workspace){
    const start=page.locator('[data-ab-start-acts]');
    await expect(start).toBeInViewport({ratio:1});
    expect(await start.evaluate(button=>{
      const route=document.querySelector('.ab-intro-route');
      const bounds=button.getBoundingClientRect();
      return !!route && !!(button.compareDocumentPosition(route)&Node.DOCUMENT_POSITION_FOLLOWING)
        && button.contains(document.elementFromPoint(bounds.x+bounds.width/2,bounds.y+bounds.height/2));
    })).toBe(true);
  }
});

test('opening preview lists real interaction formats without future clinical titles',async({page})=>{
  await open(page,1440,900);
  await page.evaluate(ids=>{localStorage.setItem('nq-acidbase-progress',JSON.stringify({completed:ids}));(window as any).showAcidBaseMinigame();},chamberCatalog.map(c=>c.id));
  for(const id of['kael','helena']){
    await openChamberCase(page,id);const authored=chamberCatalog.find(c=>c.id===id);
    const labels=authored.acts.map((a:any)=>a.kind==='cards'?'Conselho de Diagnósticos':a.kind==='num'?'Análise numérica':'Decisão clínica');
    await expect(page.locator('.ab-intro-route li')).toHaveCount(labels.length);
    await expect(page.locator('.ab-intro-route li strong')).toHaveText(labels);
    await expect(page.locator('.ab-intro-route')).not.toContainText(/aguda|crônica|Winter/i);
    await page.locator('[data-ab-close]').click();await page.evaluate(()=>(window as any).showAcidBaseMinigame());
  }
});
