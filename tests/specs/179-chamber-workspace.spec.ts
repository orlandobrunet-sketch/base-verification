import { test, expect, type Page } from '@playwright/test';
import { openChamberCase } from '../helpers/chamber';
import {chamberCatalog} from '../helpers/chamber-catalog';
test.use({serviceWorkers:'block',contextOptions:{reducedMotion:'reduce'}});
test.beforeEach(async({page})=>{test.skip(!await page.evaluate(()=>matchMedia('(pointer:fine)').matches),'Desktop workspace; touch uses the unchanged native layout.');});
async function prepare(page:Page,width=1159,height=684){await page.setViewportSize({width,height});await page.route('**/*',r=>new URL(r.request().url()).hostname==='localhost'?r.continue():r.abort());await page.goto('/jogar/',{waitUntil:'load'});await page.evaluate(()=>{document.getElementById('landingScreen')?.classList.add('hidden');document.getElementById('welcomeScreen')?.classList.add('hidden');(window as any).showAcidBaseMinigame();});const cinema=page.locator('#nqEntryCinema[open]');if(await cinema.count()){await page.keyboard.press('Escape');await expect(cinema).toHaveCount(0);}await expect(page.getByRole('heading',{name:'Câmara do Equilíbrio',exact:true})).toBeFocused();}
async function integrity(page:Page){
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const m=await page.evaluate(()=>({h:document.documentElement.scrollHeight,w:document.documentElement.scrollWidth,height:innerHeight,width:innerWidth,readings:(window as any).NQChamberWorkspace.inspection.readings}));
 expect(m.w).toBeLessThanOrEqual(m.width+1);expect(m.readings.every((r:any)=>r.textConserved)).toBe(true);
 expect(await page.locator('.ab-scroll').evaluate(n=>getComputedStyle(n).overflowY)).toBe('visible');return m;
}
async function fits(page:Page){const m=await integrity(page);expect(m.h).toBeLessThanOrEqual(m.height+1);}
async function continuous(page:Page,control:string){await integrity(page);await page.locator(control).scrollIntoViewIfNeeded();await expect(page.locator(control)).toBeInViewport({ratio:1});}

for(const[width,height]of[[1159,684],[1280,720]])test(`all20 introductions reflow and first questions retain their frame${width}x${height}`,async({page})=>{test.setTimeout(120000);await prepare(page,width,height);await fits(page);const people=await page.evaluate(()=>Object.values((window as any).NQChamberArt.portraits) as any[]);await page.evaluate(ids=>{localStorage.setItem('nq-acidbase-progress',JSON.stringify({completed:ids}));(window as any).showAcidBaseMinigame();},people.map(p=>p.id));for(const p of people){await openChamberCase(page,p.id);await expect(page.locator(`[data-ab-portrait="${p.id}"]`)).toBeVisible();await expect(page.locator('.ab-context .ab-title')).toHaveText(p.name);const authored=chamberCatalog.find(c=>c.id===p.id);await expect(page.locator('.ab-intro-route li strong')).toHaveText(authored.acts.map((a:any)=>a.kind==='cards'?'Conselho de Diagnósticos':a.kind==='num'?'Análise numérica':'Decisão clínica'));await continuous(page,'[data-ab-start-acts]');await page.locator('[data-ab-start-acts]').click();await fits(page);const total=await page.locator('.ab-option').count();if(total)expect(await page.locator('.ab-option:visible').count()).toBe(total);await page.locator('[data-ab-close]').click();await page.evaluate(()=>(window as any).showAcidBaseMinigame());}});
test('patient pages and keyboard tabs never change native progress',async({page})=>{await prepare(page);const before=await page.evaluate(()=>localStorage.getItem('nq-acidbase-progress'));const overview=page.getByRole('tab',{name:'Visão geral',exact:true});await overview.focus();await page.keyboard.press('ArrowRight');await expect(page.getByRole('tab',{name:`Casos clínicos (${chamberCatalog.length})`,exact:true})).toBeFocused();expect(await page.locator('.ab-case:visible').count()).toBe(4);await fits(page);const nav=page.getByRole('navigation',{name:'Página',exact:true});for(let i=0;i<4;i++){await nav.getByRole('button',{name:'Próxima',exact:true}).click();await fits(page);}await expect(nav).toContainText('Página 5 de 5');expect(await page.locator('.ab-case:visible').count()).toBe(4);await page.getByRole('tab',{name:`Casos clínicos (${chamberCatalog.length})`,exact:true}).focus();await page.keyboard.press('Home');await expect(overview).toBeFocused();expect(await page.evaluate(()=>localStorage.getItem('nq-acidbase-progress'))).toBe(before);});
test('card selection survives continuous comparison and commentary remains complete',async({page})=>{
 await prepare(page);await openChamberCase(page,'aldric');await page.locator('[data-ab-start-acts]').click();
 for(let i=0;i<3;i++){if(await page.locator('#abNumInput:not([disabled])').count()){await page.locator('#abNumInput').fill('10');await page.locator('[data-ab-num-submit]').click();}else await page.locator('[data-ab-pick]').first().click();await fits(page);await page.locator('.ab-next').click();}
 await expect(page.getByRole('tab',{name:'Cartas',exact:true})).toBeVisible();
 const cards=page.locator('[data-ab-card-id]'),total=await cards.count();await expect(page.locator('[data-ab-card-id]:visible')).toHaveCount(total);
 await cards.first().click();await expect(page.locator('#abDdxCount')).toHaveText('1');await cards.last().click();await expect(page.locator('#abDdxCount')).toHaveText('2');
 await cards.first().scrollIntoViewIfNeeded();await expect(cards.first()).toHaveAttribute('aria-pressed','true');
 await page.getByRole('tab',{name:'Orientações',exact:true}).click();await integrity(page);await page.getByRole('tab',{name:'Cartas',exact:true}).click();await expect(page.locator('#abDdxCount')).toHaveText('2');
 await page.locator('[data-ab-cards-submit]').click();await expect(page.getByRole('tab',{name:'Comentário',exact:true})).toHaveAttribute('aria-selected','true');
 await expect(page.locator('.nql-reader-controls')).toHaveCount(0);await expect(page.locator('.ab-feedback-body')).not.toBeEmpty();await continuous(page,'.ab-next');
});

for(const motion of ['reduce','no-preference'] as const)test(`enlarged text and narrower viewport restore accessible native reflow (${motion})`,async({page})=>{
 await page.emulateMedia({reducedMotion:motion});await prepare(page);await openChamberCase(page,'aldric');await page.locator('[data-ab-start-acts]').click();
 const progress=await page.evaluate(()=>localStorage.getItem('nq-acidbase-progress'));
 const original=await page.locator('.ab-context').evaluate(node=>({story:node.querySelector('.ab-narrative')!.textContent,exams:node.querySelector('.ab-gas-grid')!.textContent}));
 await page.getByRole('tab',{name:'História',exact:true}).focus();await page.evaluate(()=>document.documentElement.style.fontSize='32px');
 await expect(page.locator('html')).toHaveCSS('font-size','32px');await expect(page.locator('#acidBaseOverlay')).not.toHaveClass(/nq-chamber-workspace/);await expect(page.locator('.ab-prompt')).toBeFocused();
 const fold=page.locator('.abx-context-fold');await expect(fold).toBeVisible();await expect(fold).not.toHaveAttribute('open');
 const disclosure=fold.locator('summary');await expect(disclosure).toHaveText('História e exames');await disclosure.focus();await page.keyboard.press('Enter');await expect(fold).toHaveAttribute('open','');
 await expect(page.locator('.ab-narrative')).toBeVisible();await expect(page.locator('.ab-gas-grid')).toBeVisible();
 expect(await page.locator('.ab-context').evaluate((node,before)=>node.querySelector('.ab-narrative')!.textContent===before.story&&node.querySelector('.ab-gas-grid')!.textContent===before.exams,original)).toBe(true);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.evaluate(()=>document.documentElement.style.fontSize='16px');await expect(page.locator('#acidBaseOverlay')).toHaveClass(/nq-chamber-workspace/);
 await page.evaluate(()=>document.documentElement.style.fontSize='32px');await expect(page.locator('#acidBaseOverlay')).not.toHaveClass(/nq-chamber-workspace/);await page.setViewportSize({width:768,height:700});
 await expect(page.locator('.ab-context .ab-title')).toBeVisible();await expect(page.locator('.ab-options')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);expect(await page.evaluate(()=>localStorage.getItem('nq-acidbase-progress'))).toBe(progress);
});
test('eligible desktop resize preserves the selected view, focus and original answer',async({page})=>{await prepare(page);await openChamberCase(page,'aldric');await page.locator('[data-ab-start-acts]').click();await page.locator('[data-ab-pick]').first().click();const history=page.getByRole('tab',{name:'História',exact:true}),question=page.getByRole('tab',{name:'Questão',exact:true});await history.click();await question.click();const before=await page.locator('.ab-options').innerHTML();await expect(question).toBeFocused();await page.setViewportSize({width:1280,height:720});await fits(page);await expect(question).toHaveAttribute('aria-selected','true');await expect(question).toBeFocused();await expect(history).toHaveAttribute('aria-selected','true');expect(await page.locator('.ab-options').innerHTML()).toBe(before);});
async function cardBox(page:Page){await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));return page.locator('#acidBaseOverlay .ab-card').evaluate(n=>{const b=n.getBoundingClientRect();return[b.x,b.y,b.width,b.height].map(Math.round);});}
for(const[width,height]of[[1159,684],[1280,720],[1857,721]])test(`card keeps its size between História and Exames ${width}x${height}`,async({page})=>{await prepare(page,width,height);await openChamberCase(page,'aldric');await page.locator('[data-ab-start-acts]').click();const history=page.getByRole('tab',{name:'História',exact:true}),exams=page.getByRole('tab',{name:'Exames',exact:true});const boxes=[];for(const tab of[exams,history,exams,history]){await tab.click();boxes.push(await cardBox(page));await fits(page);}await page.locator('[data-ab-pick]').first().click();for(const tab of[exams,history]){await tab.click();boxes.push(await cardBox(page));await fits(page);}for(const b of boxes)b.forEach((v,i)=>expect(Math.abs(v-boxes[0][i])).toBeLessThanOrEqual(1));expect(boxes[0][3]).toBeLessThanOrEqual(height);await page.setViewportSize({width:width-120,height:height+60});await expect.poll(()=>cardBox(page).then(b=>b[3])).toBeGreaterThan(boxes[0][3]);await fits(page);});
for(const[width,height]of[[1159,684],[1920,1080]])test(`compact hub/opening and stable question frames ${width}x${height}`,async({page})=>{
 await prepare(page,width,height);const compact=[];
 for(const name of[`Casos clínicos (${chamberCatalog.length})`,'Visão geral',`Casos clínicos (${chamberCatalog.length})`]){await page.getByRole('tab',{name,exact:true}).click();compact.push(await cardBox(page));await fits(page);await compactGap(page);}
 await openChamberCase(page,'aldric');const arrival=await cardBox(page);await continuous(page,'[data-ab-start-acts]');await compactGap(page);
 await page.locator('[data-ab-start-acts]').click();const boxes=[];
 for(const name of['Exames','História','Exames']){await page.getByRole('tab',{name,exact:true}).click();boxes.push(await cardBox(page));await fits(page);}
 for(const b of boxes)b.forEach((v,i)=>expect(Math.abs(v-boxes[0][i])).toBeLessThanOrEqual(1));
 // The atlas uses a wider canvas; all its tabs keep the same horizontal frame.
 for(const b of compact){
   expect(Math.abs(b[0]-compact[0][0])).toBeLessThanOrEqual(1);
   expect(Math.abs(b[2]-compact[0][2])).toBeLessThanOrEqual(1);
   expect(b[0]).toBeGreaterThanOrEqual(-1);
   expect(b[0]+b[2]).toBeLessThanOrEqual(width+1);
   expect(b[2]).toBeGreaterThanOrEqual(arrival[2]-1);
 }
 for(const i of [0,2])expect(Math.abs(arrival[i]-boxes[0][i])).toBeLessThanOrEqual(1);
 const frame=Math.min(height-20,760);expect(Math.abs(boxes[0][3]-frame)).toBeLessThanOrEqual(1);expect(Math.abs(boxes[0][1]-Math.max(12,(height-frame)/2))).toBeLessThanOrEqual(1);
});
async function compactGap(page:Page){const gap=await page.locator('.ab-card').evaluate(e=>{const bottom=Math.max(...[...e.querySelectorAll('.ab-scroll *')].map(n=>n.getBoundingClientRect()).filter(b=>b.width&&b.height).map(b=>b.bottom));return e.getBoundingClientRect().bottom-bottom;});expect(gap).toBeLessThan(40);}
