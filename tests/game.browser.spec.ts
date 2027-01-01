import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

async function start(page:Page,humans:number,faction='as',auto=true){
  await page.goto('/?qa=1');
  await expect(page.getByText('Skenario fiksi. Bukan gambaran peristiwa atau kebijakan nyata.')).toBeVisible();
  await page.locator(`[name="humans"][value="${humans}"]`).check();
  await page.locator(`[name="faction"][value="${faction}"]`).check();
  await page.locator('[name="timer"]').uncheck();
  if(!auto){await page.locator('.more-settings summary').click();await page.locator('[name="seed"]').fill('2');}
  if(auto)await page.locator('[name="auto"]').check();
  await page.locator('.start-button').click();
}
async function uncover(page:Page){
  if(await page.locator('#uncover').count()){
    await expect(page.locator('[data-token]')).toHaveCount(0);
    await expect(page.locator('[name="loyalty"]')).toHaveCount(0);
    await expect(page.locator('.region-detail').filter({hasText:/Token [123]|Gertak/})).toHaveCount(0);
    await page.locator('#uncover').click();
  }
}
async function finishRound(page:Page){
  await page.locator('#advance').click();
  await expect(page.locator('#skip-reveal')).toBeVisible();
  await page.locator('#skip-reveal').click();
  await expect(page.locator('#control-panel h2')).toContainText('selesai');
  await page.locator('#advance').click();
}
function collectErrors(page:Page){const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});return errors;}

test('1 manusia: enam ronde, klik & seret token, negosiasi, hasil dan main lagi',async({page},info)=>{
  const errors=collectErrors(page);await start(page,1);
  for(let round=1;round<=6;round++){
    await expect(page.locator('#control-panel h2')).toHaveText('Kabar Istana');await page.locator('#advance').click();
    if(round===1){
      for(const kind of ['janji','ancam','ajak']){await page.locator('[data-target="china"]').click();await page.locator(`[data-kind="${kind}"]`).click();await page.locator('#nego-land').selectOption('1');await page.locator('#send-message').click();}
      await expect(page.locator('.chat-log')).toContainText('mengajak');
    }else{await page.locator('[data-kind="pakta"]').click();await page.locator('#send-message').click();}
    await page.locator('#advance').click();
    if(round===1){
      await page.locator('[data-token="3"]').click();
      const land=page.locator('.region.legal').first();const region=await land.getAttribute('data-region');await land.click();
      await expect(page.locator(`[data-region="${region}"] .region-detail`)).toContainText('Token 3');
      await page.locator('[data-token="2"]').click();
      const target=page.locator('.region.legal').filter({hasNot:page.locator('.region-detail', {hasText:'Token 3'})}).first();
      const b=await page.locator('[data-token="2"]').boundingBox(),dest=await target.boundingBox();
      if(b&&dest){await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();await page.mouse.move(dest.x+dest.width/2,dest.y+dest.height/2,{steps:12});await page.mouse.up();}
      await expect(page.locator('.token.placed')).toHaveCount(2);
      await page.screenshot({path:`artifacts/aksi-dan-negosiasi/browser/${info.project.name}-placement.png`});
    }
    await page.locator('#advance').click();await finishRound(page);
  }
  await expect(page.locator('.final-table>div')).toHaveCount(4);
  await page.screenshot({path:`artifacts/aksi-dan-negosiasi/browser/${info.project.name}-final.png`});
  const diagnostics=await page.evaluate(()=>window.__THREE_GAME_DIAGNOSTICS__);
  await info.attach('diagnostics',{body:JSON.stringify(diagnostics,null,2),contentType:'application/json'});
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#export-state').click()]);
  const state=JSON.parse(await readFile((await download.path())!,'utf8'));
  expect(state.version).toBe(2);expect(state.scenario).toBe("nusantara-18");expect(state.lands).toHaveLength(18);expect(state.history).toHaveLength(6);expect(state.negotiations.length).toBeGreaterThanOrEqual(3);
  await page.locator('#play-again').click();await expect(page.locator('.start-button')).toBeVisible();
  await page.locator('.start-button').click();await expect(page.locator('#control-panel h2')).toHaveText('Kabar Istana');
  expect(errors).toEqual([]);
});

test('2 manusia: enam ronde dengan penutup, Pakta timbal balik, pilihan rahasia',async({page},info)=>{
  const errors=collectErrors(page);await start(page,2);
  for(let round=1;round<=6;round++){
    await page.locator('#advance').click();
    if(round===1){await page.locator('[data-target="china"]').click();await page.locator('[data-kind="pakta"]').click();await page.locator('#send-message').click();}
    await page.locator('#advance').click();await uncover(page);
    if(round===1)await page.locator('[data-accept="yes"]').click();
    await page.locator('#advance').click();await uncover(page);
    await page.locator('[name="loyalty"][value="khianat"]').check();
    await page.locator('[data-token="3"]').click();await page.locator('.region.legal').first().click();
    await page.locator('#advance').click();
    if(round===1)await page.screenshot({path:`artifacts/aksi-dan-negosiasi/browser/${info.project.name}-privacy.png`});
    await uncover(page);
    await expect(page.locator('.token.placed')).toHaveCount(0);
    await expect(page.locator('.region-detail').filter({hasText:/Token 3/})).toHaveCount(0);
    await expect(page.locator('[name="loyalty"][value="setia"]')).toBeChecked();
    await page.locator('#advance').click();
    await finishRound(page);
  }
  await expect(page.locator('#play-again')).toBeVisible();
  await page.locator('#export-state').click();
  await page.locator('#play-again').click();await expect(page.locator('.start-button')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Konsorsium menukar tepat dua posisi tanpa membuka angka',async({page})=>{
  const errors=collectErrors(page);await start(page,1,'rusia');
  await page.locator('#advance').click();await page.locator('#advance').click();await page.locator('#advance').click();
  await expect(page.locator('.region-detail').filter({hasText:/Token [123]|Gertak/})).toHaveCount(0);
  await page.locator('[data-swap]').nth(0).click();await page.locator('[data-swap]').nth(1).click();await page.locator('#swap-russia').click();
  await expect(page.locator('#swap-russia')).toBeDisabled();
  await finishRound(page);expect(errors).toEqual([]);
});

test('duel manual mencapai bukaan tanpa macet',async({page})=>{
  const errors=collectErrors(page);await start(page,1,'as',false);
  let duelCount=0;
  for(let round=1;round<=6;round++){
    await page.locator('#advance').click();await page.locator('#advance').click();await page.locator('#advance').click();await page.locator('#advance').click();
    while(await page.locator('#duel-time').count()){
      if(duelCount===0){
        const side=await page.locator('#duel-0:enabled').count()?0:1;
        await page.locator('#rules-button').click();await page.keyboard.press(side===0?'a':'l');
        await expect(page.locator(`#duel-${side}`)).toBeEnabled();
        await page.locator('#close-help').click();
      }
      duelCount++;
      if(await page.locator('#duel-0:enabled').count())await page.locator('#duel-0').click();
      if(await page.locator('#duel-1:enabled').count())await page.locator('#duel-1').click();
      await page.waitForTimeout(30);
    }
    await page.locator('#skip-reveal').click();await page.locator('#advance').click();
  }
  await expect(page.locator('#play-again')).toBeVisible();expect(duelCount).toBeGreaterThan(0);expect(errors).toEqual([]);
});

test('timer mengisi token sah saat waktu habis',async({page})=>{
  const errors=collectErrors(page);await page.clock.install();await start(page,1);
  await page.locator('#timer-toggle').click();
  await page.clock.fastForward(16000);await expect(page.locator('[data-kind="pakta"]')).toBeVisible();
  await page.clock.fastForward(61000);await expect(page.locator('[data-token]')).toHaveCount(4);
  await page.clock.fastForward(46000);await expect(page.locator('#control-panel h2')).toContainText('Konsorsium');
  await page.clock.fastForward(11000);await expect(page.locator('#skip-reveal')).toBeVisible();
  expect(errors).toEqual([]);
});

test('empat manusia menyelesaikan ronde pertama melalui serah perangkat',async({page})=>{
  const errors=collectErrors(page);await start(page,4);
  await page.locator('#advance').click();
  for(let i=0;i<4;i++){await uncover(page);await page.locator('#advance').click();}
  for(let i=0;i<4;i++){await uncover(page);await expect(page.locator('.token.placed')).toHaveCount(0);await page.locator('#advance').click();}
  await uncover(page);await finishRound(page);await expect(page.locator('#control-panel h2')).toHaveText('Kabar Istana');expect(errors).toEqual([]);
});

test('sentuhan memilih token dan wilayah pada HP',async({page},info)=>{
  test.skip(info.project.name!=='phone-landscape','Input sentuh hanya di profil HP.');
  const errors=collectErrors(page);await start(page,1);
  await page.locator('#advance').tap();await page.locator('#advance').tap();
  await page.locator('[data-token="3"]').tap();await page.locator('.region.legal').first().tap();
  await expect(page.locator('.token.placed')).toHaveCount(1);
  const regions=await page.locator('.region').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return{w:r.width,h:r.height};}));
  expect(regions.every(r=>r.w>=44&&r.h>=44)).toBeTruthy();expect(errors).toEqual([]);
});

test('Nusantara menampilkan 18 wilayah, enam pelabuhan, posisi awal dan pusat Sulawesi',async({page})=>{
  const errors=collectErrors(page);await start(page,1);
  await expect(page.locator('.region')).toHaveCount(18);await expect(page.locator('.port-mark')).toHaveCount(6);
  await expect(page.locator('.sea-label')).toHaveCount(4);
  await expect(page.locator('[data-region="5"]')).toHaveAttribute('aria-label',/Jawa Tengah, Perlawanan/);
  await expect(page.locator('[data-region="11"]')).toHaveAttribute('aria-label',/Sulawesi Utara, Koalisi Utara/);
  await expect(page.locator('[data-region="12"]')).toHaveAttribute('aria-label',/NTT, Koalisi Selatan/);
  await expect(page.locator('[data-region="1"]')).toHaveAttribute('aria-label',/Riau–Kepri, Konsorsium/);
  await page.locator('[data-region="10"]').click();
  await expect(page.locator('.land-info')).toContainText('Pusat perebutan');
  await expect(page.locator('.land-info')).toContainText('6 sambungan');
  await expect(page.locator('.land-info')).toContainText('Logistik');
  await expect(page.locator('.land-info')).toContainText('Pelabuhan');
  await expect(page.locator('.land-info')).toContainText('Selat Makassar');
  await expect(page.locator('.land-info')).toContainText('Laut Banda');
  const covered=await page.locator('.region').evaluateAll(nodes=>nodes.filter(n=>{const r=n.getBoundingClientRect();const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return hit?.closest('[data-region]')!==n;}).map(n=>n.getAttribute('data-region')));
  expect(covered).toEqual([]);
  expect(errors).toEqual([]);
});

test('bukaan menahan hasil sampai benturan, lalu meteran Indonesia ikut berubah',async({page})=>{
  const errors=collectErrors(page);await start(page,1);
  for(let i=0;i<4;i++)await page.locator('#advance').click();
  await expect(page.locator('.battle-list')).toContainText('Token masih tertutup');
  await expect(page.locator('.battle-list')).not.toContainText(/merebut|bertahan/);
  await expect(page.locator('#battle-banner')).toHaveClass(/visible/);
  await expect(page.locator('.battle-list')).toContainText(/merebut|bertahan/,{timeout:8000});
  await page.locator('#advance').click();await expect(page.locator('.battle-list')).toContainText('Token masih tertutup');
  await expect(page.locator('#board-area')).toHaveClass(/battle-focus/);
  await page.locator('#skip-reveal').click();await expect(page.locator('#board-area')).not.toHaveClass(/battle-focus/);
  await expect(page.locator('.delta').first()).toBeVisible();expect(errors).toEqual([]);
});

test('dengan timer, pertempuran berjalan sendiri sampai skor',async({page})=>{
  test.setTimeout(75000);const errors=collectErrors(page);await start(page,1);
  for(let i=0;i<4;i++)await page.locator('#advance').click();
  await page.locator('#timer-toggle').click();
  await expect(page.locator('#control-panel h2')).toContainText('selesai',{timeout:65000});expect(errors).toEqual([]);
});

test('AI mendatangi pemain, menjawab sekali ketuk, dan bosan setelah tiga pesan',async({page})=>{
  const errors=collectErrors(page);await start(page,1);await page.locator('#advance').click();
  const offers=await page.locator('.proposal').count();expect(offers).toBeGreaterThan(0);expect(offers).toBeLessThanOrEqual(2);
  await page.locator('[data-reply][data-yes]').first().click();
  await expect(page.locator('.proposal')).toHaveCount(offers-1);await expect(page.locator('.chat-log')).toBeVisible();
  await page.locator('[data-target="aus"]').click();await page.locator('[data-kind="ancam"]').click();
  for(let i=0;i<4;i++)await page.locator('#send-message').click();
  await expect(page.locator('#toast')).toContainText('bosan');await expect(page.locator('[data-target="aus"]')).toContainText('Bosan');
  expect(errors).toEqual([]);
});

test('kurangi gerakan langsung menampilkan hasil tanpa animasi',async({page})=>{
  const errors=collectErrors(page);await page.goto('/?qa=1');await page.locator('[name="timer"]').uncheck();await page.locator('[name="auto"]').check();await page.locator('[name="reduced"]').check();await page.locator('.start-button').click();
  for(let i=0;i<4;i++)await page.locator('#advance').click();
  await expect(page.locator('.battle-list')).toContainText(/merebut|bertahan/,{timeout:500});await expect(page.locator('#board-area')).not.toHaveClass(/battle-focus/);expect(errors).toEqual([]);
});

test('mengeklik daratan di peta memilih wilayahnya, laut dan negara tetangga tidak',async({page})=>{
  const errors=collectErrors(page);await start(page,1);await page.waitForTimeout(600);
  const box=(await page.locator('#game-canvas').boundingBox())!,at=async(lon:number,lat:number)=>page.evaluate(([x,y])=>window.__NUSA_PROJECT__!(x,y),[lon,lat]);
  for(const [lon,lat,name] of [[116.0,1.8,'Kalimantan Timur'],[103.6,-2.6,'Sumatra Selatan'],[138.6,-2.4,'Papua Tengah']] as const){const p=await at(lon,lat);await page.mouse.click(box.x+p.x,box.y+p.y);await expect(page.locator('.land-info')).toContainText(name);}
  for(const [lon,lat] of [[127.0,-12.0],[132.5,-13.6]] as const){const p=await at(lon,lat);await page.mouse.click(box.x+p.x,box.y+p.y);await expect(page.locator('.land-info')).toContainText('Papua Tengah');}
  expect(errors).toEqual([]);
});
