import {test,expect,type Page} from '@playwright/test';
import {injectGameState} from '../helpers/game';
import {medirContraste} from '../helpers/contraste';
test.use({serviceWorkers:'block',contextOptions: { reducedMotion:'reduce' }});
async function open(page:Page,boss:boolean){
 const origin=new URL(test.info().project.use.baseURL as string).origin;
 await page.route('**/*',r=>r.request().method()==='GET'&&new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await page.routeWebSocket('**/*',s=>s.close());
 await page.goto('/jogar/',{waitUntil:'domcontentloaded'});
 if(boss){await page.waitForFunction(()=>typeof (window as any).startBossPreview==='function');await page.evaluate(async()=>await (window as any).startBossPreview());}
 else await injectGameState(page,{}, {asGuest:true});
 await expect(page.locator('#options .option')).toHaveCount(4);await page.evaluate(()=>document.fonts.ready);
}

test('Enter mantido preserva a correção da jornada até uma nova pressão', async ({ page }) => {
  await open(page, false);
  const question = page.locator('#question');
  const firstQuestion = await question.innerText();
  const answer = page.locator('#options .option').first();
  const feedback = page.locator('#feedback');
  const next = page.locator('#nextBtn');
  const answerTime = new Date();
  await page.clock.setFixedTime(answerTime);
  await answer.focus();
  await expect(answer).toBeFocused();
  await page.keyboard.down('Enter');
  await expect(answer).toBeDisabled();
  await expect(feedback).toBeVisible();
  await expect(next).toBeVisible();
  await next.evaluate(button => {
    button.setAttribute('data-test-advances', '0');
    button.addEventListener('click', () => {
      button.setAttribute('data-test-advances', String(Number(button.getAttribute('data-test-advances')) + 1));
    });
  });

  // The second keydown is a real browser repeat while the first key is held.
  await page.clock.setFixedTime(new Date(answerTime.getTime() + 1000));
  await page.keyboard.down('Enter');
  await expect(next).toHaveAttribute('data-test-advances', '0');
  await expect(question).toHaveText(firstQuestion);
  await expect(feedback).toBeVisible();

  await page.keyboard.up('Enter');
  await page.keyboard.press('Enter');
  await expect(next).toHaveAttribute('data-test-advances', '1');
  await expect(question).not.toHaveText(firstQuestion);
  await expect(page.locator('#options .option').first()).toBeEnabled();
});

for(const boss of [false,true]){
 for(let index=0;index<4;index++)test(`${boss?'final':'main'} numeric shortcut ${index+1} selects the displayed option`,async({page})=>{
  await open(page,boss);const options=page.locator('#options .option');
  await expect(options.locator('.opt-key')).toHaveText(['A','B','C','D']);
  await expect(options.locator('.nq-option-shortcut')).toHaveText(['1','2','3','4']);
  const before=await page.evaluate(()=>({answer:(window as any).state.current.a,text:[...(window as any).state.current.o]}));
  await expect(options.locator('.opt-body')).toHaveText(before.text);
  for(let i=0;i<4;i++){await expect(options.nth(i).locator('.nq-option-shortcut')).toBeVisible();await expect(options.nth(i)).toHaveAttribute('aria-keyshortcuts',`${i+1} ${String.fromCharCode(65+i)}`);await expect(options.nth(i).locator('.nq-option-shortcut')).toHaveAttribute('aria-hidden','true');}
  const chosen=options.nth(index);await chosen.focus();await expect(chosen).toBeFocused();await expect(chosen).not.toHaveCSS('outline-style','none');
  await page.keyboard.press(String(index+1));await expect(chosen).toHaveClass(index===before.answer?/correct/:/wrong/);await expect(chosen).toBeDisabled();
  await expect(options.nth(before.answer)).toHaveClass(/correct/);await expect(page.locator('#nextBtn')).toBeVisible();
  expect(await page.evaluate(()=>(window as any).state.answered)).toBe(true);for(const hint of await options.locator('.nq-option-shortcut').all())await expect(hint).toBeHidden();
 });
 for(const layout of [{width:1159,height:684,font:16},{width:390,height:800,font:16},{width:320,height:740,font:32}])test(`${boss?'final':'main'} hints fit at ${layout.width}/${layout.font}`,async({page})=>{
  await page.setViewportSize(layout);await open(page,boss);await page.evaluate(font=>document.documentElement.style.fontSize=font+'px',layout.font);
  await expect(page.locator('html')).toHaveCSS('font-size',layout.font+'px');
  await page.locator('#options .opt-body').evaluateAll(nodes=>nodes.forEach((node,index)=>node.textContent=index%2?'Alternativa longa de teste para conferir leitura completa em várias linhas, sem sobreposição com o atalho numérico.':'Texto curto.'));
  const hints=page.locator('#options .nq-option-shortcut');for(const hint of await hints.all())await expect(hint).toBeVisible();
  // O mínimo legado de 40px no marcador de letra atravessava a coluna de texto do chefe.
  const gaps=await page.locator('#options .option').evaluateAll(options=>options.map(option=>{
    const key=option.querySelector('.opt-key')!.getBoundingClientRect();
    const body=option.querySelector('.opt-body')!.getBoundingClientRect();
    return body.left-key.right;
  }));
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(7.9);
  const bounds=await hints.evaluateAll(nodes=>nodes.map((node,index)=>{const r=node.getBoundingClientRect(),b=node.closest('button')!.getBoundingClientRect(),previous=index?nodes[index-1].closest('button')!.getBoundingClientRect():null,text=node.closest('button')!.querySelector('.opt-body')!.getBoundingClientRect();return {clearOfPrevious:!previous||r.top>=previous.bottom,insideWidth:r.left>=b.left&&r.right<=b.right,centered:Math.abs((r.top+r.bottom-b.top-b.bottom)/2)<=2,separate:r.left>=text.right+8,inViewport:r.left>=0&&r.right<=innerWidth};}));expect(bounds.every(b=>b.clearOfPrevious&&b.insideWidth&&b.centered&&b.separate&&b.inViewport)).toBe(true);
  for(const option of await page.locator('#options .option').all())await expect(option).toHaveCSS('overflow','visible');
  const geometry=await page.locator('#options').evaluate(el=>{
   const measure=()=>[...el.querySelectorAll('.option')].map(b=>({height:b.getBoundingClientRect().height,textWidth:b.querySelector('.opt-body')!.getBoundingClientRect().width}));
   const shown=measure();for(const k of el.querySelectorAll<HTMLElement>('.nq-option-shortcut'))k.style.display='none';const hidden=measure();for(const k of el.querySelectorAll<HTMLElement>('.nq-option-shortcut'))k.style.removeProperty('display');return {shown,hidden};
  });expect(geometry.shown).toEqual(geometry.hidden);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);expect(await page.evaluate(medirContraste,'#options .nq-option-shortcut')).toEqual([]);
  await expect(page.locator('html')).toHaveCSS('font-size',layout.font+'px');
  const last=page.locator('#options .option').last();
  await last.evaluate(node=>node.scrollIntoView({block:'end'}));
  await last.evaluate(button=>{
   const range=document.createRange();range.selectNodeContents(button.querySelector('.opt-body')!);
   const rects=[...range.getClientRects()],r=rects[rects.length-1],dock=document.getElementById('mobileBottomDock');
   const dockRect=dock?.getBoundingClientRect(),edge=dockRect&&dockRect.height&&getComputedStyle(dock!).display!=='none'?Math.min(innerHeight,dockRect.top):innerHeight;
   // Scroll to the actual last line, rather than past the options to the page footer.
   window.scrollBy(0,r.bottom-edge+12);
  });
  const tail=await last.evaluate(button=>{
   const text=button.querySelector('.opt-body')!,range=document.createRange();range.selectNodeContents(text);
   const rects=[...range.getClientRects()],r=rects[rects.length-1];
   const hit=document.elementFromPoint(r.left+Math.min(8,r.width/2),r.top+r.height/2);
   return {readable:button.contains(hit),text:text.textContent,overflow:text.scrollWidth>text.clientWidth+1};
  });
  expect(tail.readable).toBe(true);expect(tail.overflow).toBe(false);expect(tail.text).toContain('sem sobreposição com o atalho numérico.');
  await page.locator('#options .option').first().scrollIntoViewIfNeeded();
  await test.info().attach('keyboard-guides',{body:await page.screenshot(),contentType:'image/png'});
 });
}
