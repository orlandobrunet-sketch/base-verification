import{test,expect}from'@playwright/test';test.use({serviceWorkers:'block',contextOptions: { reducedMotion:'no-preference' }});
import{advanceToFilm}from'../helpers/cinema';
const cards={nephros:['Os néfrons do reino estão virando pedra.','Cada acerto seu salva um.'],aquaria:['Onde outros veem números, você vê correntes.','O Arqui-Nefromante envenenou as águas do reino.'],glomerulus:['A guerra acontece no nível celular.','O Arqui-Nefromante semeia imunocomplexos pelo reino.']};
for(const[key,copy]of Object.entries(cards))test('dark cards flow without a pause control and lead into a controllable film: '+key,async({page})=>{
 await page.goto('/cinema-preview.html',{waitUntil:'domcontentloaded'});await page.locator('[data-preview="'+key+'"]').click();const d=page.locator('dialog[open]'),card=d.locator('.nq-movie-prologue'),text=card.locator('.nq-prologue-copy');await expect(card).toBeVisible();await expect(text).toHaveText(copy[0]);expect(await card.evaluate(el=>getComputedStyle(el).backgroundColor)).toBe('rgba(3, 3, 4, 0.86)');
 expect(await card.evaluate(el=>el.scrollHeight<=el.clientHeight)).toBe(true);await expect(d.locator('video')).toHaveJSProperty('paused',true);
 await expect(d.locator('.nq-entry-cinema__play')).toBeHidden();
 await expect(text).toHaveText(copy[1],{timeout:5000});await advanceToFilm(d);await expect(card).toHaveCount(0);
 await expect.poll(()=>d.locator('video').evaluate((v:HTMLVideoElement)=>!v.paused&&v.currentTime>.1)).toBe(true);
 await d.getByRole('button',{name:'Pausar filme',exact:true}).click();await expect(d.locator('video')).toHaveJSProperty('paused',true);
 await d.getByRole('button',{name:'Continuar filme',exact:true}).click();await expect(d.locator('video')).toHaveJSProperty('paused',false);
 await d.getByRole('button',{name:'Pular introdução',exact:true}).click();await expect(d).toBeHidden();
});

test.beforeEach(async({page})=>{test.skip(!await page.evaluate(()=>matchMedia('(min-width:769px) and (hover:hover) and (pointer:fine)').matches&&!matchMedia('(any-pointer:coarse)').matches&&navigator.maxTouchPoints===0),'Desktop cinema only; native touch presentation is preserved.');});
