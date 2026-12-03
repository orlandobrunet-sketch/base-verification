import{test,expect}from'@playwright/test';test.use({serviceWorkers:'block',contextOptions: { reducedMotion:'no-preference' }});
test('only the real film pauses, then the portrait flows and replay keeps one music source',async({page})=>{
 await page.goto('/cinema-preview.html');await page.locator('[data-preview="victory"]').click();const d=page.locator('#nqVictoryCinema[open]');
 await expect(d.locator('video')).toHaveCount(1);await expect(d.locator('img.nq-victory-epilogue__image')).toHaveCount(1);await expect(d.locator('audio')).toHaveCount(1);
 await expect(d.locator('audio')).toHaveJSProperty('paused',true);await d.getByRole('button',{name:'Ativar som',exact:true}).click();await expect(d.locator('audio')).toHaveJSProperty('muted',false);
 await d.getByRole('button',{name:'Pausar',exact:true}).click();const time=await page.evaluate(()=>(window as any).NQVictoryCinema.inspection.elapsed);await page.waitForTimeout(900);expect(await page.evaluate(()=>(window as any).NQVictoryCinema.inspection.elapsed)).toBe(time);await expect(d.locator('audio')).toHaveJSProperty('paused',true);
 await d.getByRole('button',{name:'Rever',exact:true}).click();await expect(d.locator('audio')).toHaveCount(1);await expect(d.locator('audio')).toHaveJSProperty('muted',false);
 await expect(d.locator('.nq-victory-cinema__play')).toBeVisible();
 await expect.poll(()=>d.locator('video').evaluate(v=>Number(getComputedStyle(v).opacity)),{timeout:7500}).toBe(0);
 await expect(d.locator('.nq-victory-cinema__play')).toBeHidden();
 await expect(d.locator('.nq-epilogue-caption')).toHaveText('OS RINS FORAM SALVOS!',{timeout:11000});await expect(d).toBeHidden({timeout:13000});
 expect(await page.evaluate(()=>(window as any).NQNativeCinemaAudio.inspection.owners)).toBe(0);await expect(page.locator('audio[data-nq-movie-music]')).toHaveCount(0);
});

test('the native portrait fallback has no pause control and keeps sound and exit',async({page})=>{
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='localhost'?r.continue():r.abort());
 await page.route('**/NefroQuest-vitoria-coletiva-v6.mp4',r=>r.abort());
 await page.goto('/cinema-preview.html',{waitUntil:'domcontentloaded'});await page.locator('[data-preview="victory"]').click();const d=page.locator('#nqVictoryCinema[open]');
 await expect(d).toHaveAttribute('data-epilogue-phase','portrait',{timeout:4000});
 await expect(d.locator('.nq-victory-cinema__play')).toBeHidden();
 await expect(d.getByRole('button',{name:'Rever',exact:true})).toBeVisible();
 await expect(d.getByRole('button',{name:'Ativar som',exact:true})).toBeVisible();
 await expect(d.getByRole('button',{name:'Ver resultados',exact:true})).toBeVisible();
 const elapsed=await page.evaluate(()=>(window as any).NQVictoryCinema.inspection.elapsed);
 await expect.poll(()=>page.evaluate(()=>(window as any).NQVictoryCinema.inspection.elapsed)).toBeGreaterThan(elapsed+300);
 await d.getByRole('button',{name:'Rever',exact:true}).click();await expect(d.locator('.nq-victory-cinema__play')).toBeHidden();
 await page.keyboard.press('Escape');await expect(d).toBeHidden();
});

test('unavailable music never blocks automatic epilogue completion',async({page})=>{
 await page.route('**/victory-sovereign-ascent.mp3',r=>r.abort());await page.goto('/cinema-preview.html');await page.locator('[data-preview="victory"]').click();const d=page.locator('#nqVictoryCinema[open]');await expect(d.locator('img')).toBeVisible();await expect(d).toBeHidden({timeout:16000});expect(await page.evaluate(()=>(window as any).NQNativeCinemaAudio.inspection.owners)).toBe(0);
});
test.beforeEach(async({page})=>{test.skip(!await page.evaluate(()=>matchMedia('(min-width:769px) and (hover:hover) and (pointer:fine)').matches&&!matchMedia('(any-pointer:coarse)').matches&&navigator.maxTouchPoints===0),'Desktop cinema only; native touch presentation is preserved.');});
