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
      await expect(page.locator('.chat-log')).toContainText('mengajak');await expect(page.locator('.deal-effect')).toContainText('tidak ada gunanya');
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
  await expect(page.locator('[data-swap]:disabled')).toHaveCount(1);await page.locator('[data-swap]:enabled').nth(0).click();await page.locator('[data-swap]:enabled').nth(1).click();await page.locator('#swap-russia').click();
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

test('Nusantara menampilkan 18 wilayah, enam pelabuhan, posisi awal dan pusat Sulawesi',async({page},info)=>{
  const errors=collectErrors(page);await start(page,1);
  await expect(page.locator('.region')).toHaveCount(18);await expect(page.locator('.port-mark')).toHaveCount(6);
  await expect(page.locator('.sea-label')).toHaveCount(4);
  await expect(page.locator('[data-region="5"]')).toHaveAttribute('aria-label',/Jawa Tengah, Front Pembaruan/);
  await expect(page.locator('[data-region="11"]')).toHaveAttribute('aria-label',/Sulawesi Utara, Koalisi Utara/);
  await expect(page.locator('[data-region="12"]')).toHaveAttribute('aria-label',/NTT, Koalisi Selatan/);
  await expect(page.locator('[data-region="1"]')).toHaveAttribute('aria-label',/Riau–Kepri, Konsorsium/);
  await page.locator('[data-region="10"]').click();
  await expect(page.locator('.land-info')).toContainText('Pusat perebutan');
  await expect(page.locator('.land-info')).toContainText('6 sambungan');await expect(page.locator('.region.neighbor')).toHaveCount(6);await page.screenshot({path:info.outputPath('tetangga.png')});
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

test('tutorial menjelaskan empat bab lalu menuntun satu ronde sampai ronde 2',async({page},info)=>{
  const errors=collectErrors(page),title=page.locator('#coach h3'),next=page.locator('[data-coach="next"]');
  await page.goto('/?qa=1');await page.locator('[name="reduced"]').check();await page.locator('#start-tutorial').click();
  // On a small screen the button first scrolls through the page, so nothing is skipped unread.
  const onward=async()=>{const b=page.locator('#page-next');for(let n=0;n<6&&(await b.textContent())!.includes('Baca terus');n++){await b.click();await page.waitForTimeout(80);}await b.click();};
  const panel=page.locator('#control-panel'),heading=panel.locator('h2'),seen:string[]=[];
  await expect(page.locator('#stage-card .dispatch')).toHaveCount(0);await expect(page.locator('#coach')).toBeHidden();
  for(let i=1;i<=11;i++){
    await expect(panel.locator('.lesson-top')).toContainText(`${i} / 11`);seen.push((await panel.locator('[aria-current]').textContent())!);
    expect(await panel.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(0);
    if(i===6)await expect.poll(()=>panel.locator('.mini').evaluateAll(list=>list.filter(e=>(e as HTMLImageElement).naturalWidth>1).length)).toBe(4);
    await page.screenshot({path:info.outputPath(`bab-${i}.png`)});
    if(i===4){await panel.getByLabel('Halaman sebelumnya').click();await expect(panel.locator('.lesson-top')).toContainText('3 / 11');await onward();}
    if(i===7){await expect(page.locator('.region.coach-target')).toHaveCount(4);await expect(page.locator('.region.neighbor')).toHaveCount(3);}
    if(i===9){
      const press=panel.locator('[data-coach="duel"]'),note=panel.locator('.duel-note'),needle=panel.locator('.lesson-duel .needle'),turn=()=>needle.evaluate(e=>(e as HTMLElement).style.transform);
      const a=await turn();await expect.poll(turn).not.toBe(a);await press.click();await expect(note).toContainText(/milikmu|milik lawan/);
      const still=await turn();await page.waitForTimeout(150);expect(await turn()).toBe(still);await press.click();await expect.poll(turn).not.toBe(still);
      // Press at the top: always a win.
      await panel.evaluate(p=>new Promise<void>(done=>{const look=()=>{const at=Number((p.querySelector('.needle') as HTMLElement).style.transform.match(/-?[\d.]+/)![0]);if(Math.abs(at)<15){(p.querySelector('[data-coach="duel"]') as HTMLElement).click();done();}else requestAnimationFrame(look);};look();}));
      await expect(note).toHaveClass(/won/);await page.screenshot({path:info.outputPath('duel-coba.png')});
    }
    if(i===10)await expect(panel).toContainText('termasuk milikmu');
    if(i<11)await onward();
  }
  expect([...new Set(seen)]).toEqual(['1. Tujuan','2. Papan','3. Token','4. Giliran']);
  await page.locator('[data-region="11"]').click();await expect(heading).toHaveText('Enam tahap setiap ronde');
  await onward();await expect(heading).toHaveText('Kabar Istana');await expect(page.locator('#coach')).toContainText('Tahap 1 dari 6');
  await page.locator('#advance').click();await expect(title).toHaveText('Terima Pakta');
  await page.locator('.proposal [data-yes]').click();await page.locator('#advance').click();
  await page.locator('[data-token="0"]').click();await expect(page.locator('.token.chosen')).toHaveCount(0);
  for(const [token,land] of [[3,9],[2,14],[1,11]]){
    await page.locator(`[data-token="${token}"]`).click();await expect(page.locator('.region.legal')).toHaveCount(1);
    await page.locator(`[data-region="${land}"]`).click();
  }
  const from=(await page.locator('[data-token="0"]').boundingBox())!,wrong=(await page.locator('[data-region="12"]').boundingBox())!,right=(await page.locator('[data-region="10"]').boundingBox())!;
  for(const to of [wrong,right]){
    await page.mouse.move(from.x+from.width/2,from.y+from.height/2);await page.mouse.down();await page.mouse.move(to.x+to.width/2,to.y+to.height/2,{steps:8});await page.mouse.up();
    await expect(page.locator('.token.placed')).toHaveCount(to===wrong?3:4);
  }
  await page.locator('[name="loyalty"][value="khianat"]').check();await page.locator('#advance').click();await page.locator('#advance').click();
  await expect(page.locator('#coach p')).toContainText('Malut');await page.locator('#advance').click();
  await expect(page.locator('#coach p')).toContainText('Kaltim milikmu');await page.locator('#advance').click();
  await expect(page.locator('#coach p')).toContainText('Gertak berhasil');await page.locator('#advance').click();
  await expect(page.locator('#coach p')).toContainText('+2');await next.click();await expect(title).toHaveText('Incar labelnya');await next.click();await next.click();
  await expect(page.locator('#coach')).toHaveCount(0);await expect(page.locator('.round-chip')).toContainText('2');
  await page.locator('#advance').click();await page.locator('#advance').click();expect(await page.locator('.region.legal').count()).toBeGreaterThan(1);
  expect(errors).toEqual([]);
});
test('latihan bisa dilewati dan permainan biasa tidak terpengaruh',async({page})=>{
  const errors=collectErrors(page);await page.goto('/?qa=1');const seed=await page.locator('[name="seed"]').inputValue();
  await page.locator('#start-tutorial').click();await page.locator('#rules-button').click();await page.locator('#close-help').click();
  await page.locator('[data-coach="skip"]').click();await expect(page.locator('#coach')).toHaveCount(0);await expect(page.locator('[name="seed"]')).toHaveValue(seed);
  await page.locator('.start-button').click();await page.locator('#advance').click();await expect(page.locator('#control-panel h2')).toContainText('berjanji');expect(errors).toEqual([]);
});

/** A real, tiny WAV: a quarter second of tone. */
function wav(){
  const rate=8000,count=rate/4,b=Buffer.alloc(44+count*2);b.write('RIFF',0);b.writeUInt32LE(36+count*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(count*2,40);
  for(let i=0;i<count;i++)b.writeInt16LE(Math.round(Math.sin(i/4)*6000),44+i*2);
  return `data:audio/wav;base64,${b.toString('base64')}`;
}
const heard=(page:Page)=>page.evaluate(()=>window.__NUSA_SFX__!.history);

test('suara: berkas dipakai bila ada, cadangan bila rusak, musik mengikuti fase',async({page})=>{
  const errors=collectErrors(page);await page.goto('/?qa=1');
  await page.evaluate(good=>{const f=window.__NUSA_SFX__!.files;f.clear();f.set('sfx-kabar-istana',good);f.set('sfx-pasang-token','data:audio/wav;base64,AAAA');f.set('musik-strategi',good);f.set('musik-pertempuran',good);},wav());
  await page.locator('[name="timer"]').uncheck();await page.locator('[name="auto"]').check();
  await expect.poll(()=>heard(page)).toContain('file:musik-strategi');
  await page.waitForTimeout(300);await page.locator('.start-button').click();
  await expect.poll(()=>heard(page)).toContain('file:sfx-kabar-istana');
  await page.locator('#advance').click();await page.locator('#advance').click();
  await page.locator('[data-token="3"]').click();await page.locator('.region.legal').first().click();
  await expect.poll(()=>heard(page)).toContain('synth:sfx-pasang-token');
  await page.locator('#advance').click();await page.locator('#advance').click();
  await expect.poll(()=>heard(page)).toContain('file:musik-pertempuran');
  await page.locator('#skip-reveal').click();
  await expect.poll(()=>page.evaluate(()=>window.__NUSA_SFX__!.track)).toBe('musik-strategi');
  expect(errors).toEqual([]);
});

test('suara: volume terpisah dan bisu tersimpan, dari menu maupun saat bermain',async({page},info)=>{
  const errors=collectErrors(page);await page.goto('/?qa=1');
  await page.locator('#menu-sound').click();await expect(page.locator('#sound-panel')).toBeVisible();
  await page.locator('[data-volume="music"]').fill('20');await page.locator('#mute-all').click();
  await page.screenshot({path:info.outputPath('suara-menu.png')});
  await page.keyboard.press('Escape');await expect(page.locator('#sound-panel')).toBeHidden();
  await page.reload();
  expect(await page.evaluate(()=>{const s=window.__NUSA_SFX__!;return[s.muted,s.levels];})).toEqual([true,{music:.2,sfx:.8}]);
  await start(page,1);await page.locator('#mute-button').click();
  await expect(page.locator('[data-volume="music"]')).toHaveValue('20');
  await page.locator('[data-volume="sfx"]').fill('60');
  expect(await page.evaluate(()=>window.__NUSA_SFX__!.muted)).toBe(false);
  const box=(await page.locator('#sound-panel').boundingBox())!,view=page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(view.width);expect(box.y+box.height).toBeLessThanOrEqual(view.height);
  await page.screenshot({path:info.outputPath('suara-bermain.png')});
  await page.locator('#scoreboard').click({position:{x:20,y:10}});await expect(page.locator('#sound-panel')).toBeHidden();
  expect(errors).toEqual([]);
});

test('suara: duel berdetak dan penekanan terdengar',async({page})=>{
  await start(page,1,'as',false);
  for(let round=1;round<=6;round++){
    for(let i=0;i<4;i++)await page.locator('#advance').click();
    if(await page.locator('#needle').count())break;
    await page.locator('#skip-reveal').click();await page.locator('#advance').click();
  }
  await expect(page.locator('#needle')).toBeVisible();await expect.poll(()=>heard(page)).toContain('synth:sfx-duel-detak');
  await page.locator('[id^="duel-"]:is(button):enabled').first().click();await expect.poll(()=>heard(page)).toContain('synth:sfx-duel-kunci');
});

test('HP tegak meminta diputar dan menjeda waktu; mendatar melanjutkan',async({page},info)=>{
  const errors=collectErrors(page),wide=page.viewportSize()!;await page.goto('/?qa=1');
  await expect(page.locator('#rotate')).toBeHidden();
  await page.locator('.start-button').click();await page.locator('#advance').click();
  await expect(page.locator('#control-panel')).toContainText('Ajukan tawaran');
  await page.setViewportSize({width:390,height:844});await expect(page.locator('#rotate')).toBeVisible();
  const before=await page.locator('#timer-value').textContent();await page.waitForTimeout(2300);
  expect(await page.locator('#timer-value').textContent()).toBe(before);
  await page.screenshot({path:info.outputPath('putar.png')});
  await page.setViewportSize(wide);await expect(page.locator('#rotate')).toBeHidden();
  await expect.poll(()=>page.locator('#timer-value').textContent()).not.toBe(before);
  await page.setViewportSize({width:820,height:1180});await expect(page.locator('#rotate')).toBeVisible();
  expect(errors).toEqual([]);
});

test('papan mengisi layar: seluruh peta terlihat dan label tidak bertumpuk',async({page},info)=>{
  const sizes=info.project.name==='laptop'?[[1440,900],[1366,768],[1920,1080],[1280,720]]:[[844,390],[740,360],[915,412],[932,430],[956,440]];
  await start(page,1);
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height});await page.waitForTimeout(250);
    const m=await page.evaluate(()=>{const a=document.querySelector('#board-area')!,p=window.__NUSA_PROJECT__!,nw=p(93.6,9.4),se=p(142.6,-14.4),boxes=[...document.querySelectorAll('.region')].map(e=>e.getBoundingClientRect());let overlaps=0;boxes.forEach((r,i)=>boxes.slice(i+1).forEach(q=>{if(r.left<q.right-1&&q.left<r.right-1&&r.top<q.bottom-1&&q.top<r.bottom-1)overlaps++;}));return{w:(se.x-nw.x)/a.clientWidth,h:(se.y-nw.y)/a.clientHeight,left:nw.x,overlaps};});
    expect(m.w,`${width} lebar`).toBeGreaterThan(.9);expect(m.h,`${width} tinggi`).toBeGreaterThan(.7);expect(m.overlaps,`${width} label`).toBe(0);
    if(info.project.name==='laptop')expect(m.left).toBeGreaterThanOrEqual(0);
    console.log(width,height,JSON.stringify(m));
  }
});

test('keunggulan label tampil di papan skor dan panel, Intel dan Logistik berfungsi',async({page},info)=>{
  const errors=collectErrors(page);await page.goto('/?qa=1');await page.evaluate(()=>window.__THREE_GAME_TEST_HOOKS__!.setState('label-edges'));
  const scores=page.locator('.faction-score');
  await expect(scores.nth(0).locator('.edges i')).toHaveCount(2);await expect(scores.nth(2).locator('.edges i')).toHaveCount(1);await expect(scores.nth(1).locator('.edges')).toHaveCount(0);
  const panel=page.locator('#control-panel');await expect(panel).toContainText('Unggul Logistik');
  const spy=(await panel.locator('.edge').filter({hasText:'Unggul Intel'}).textContent())!;const [,token,place]=spy.match(/token (\d) di (.+) ronde ini/)!;
  await page.screenshot({path:info.outputPath('label.png')});
  const region=page.locator('.region').filter({has:page.locator('.region-title')}).filter({hasText:`Token ${token}`});await expect(region).toHaveCount(1);expect(await region.getAttribute('aria-label')).toContain(place);
  for(const box of await scores.evaluateAll(list=>list.map(e=>e.scrollWidth-e.clientWidth)))expect(box).toBeLessThanOrEqual(0);
  await page.locator('#rules-button').click();await expect(page.locator('.help-sheet')).toContainText('Keunggulan label');
  expect(errors).toEqual([]);
});

test('indikator status: peringkat, sektor, target, dan wilayah sendiri terbaca di setiap tahap',async({page},info)=>{
  const errors=collectErrors(page);await page.goto('/?qa=1');await page.locator('[name="reduced"]').check();await page.locator('[name="auto"]').check();await page.locator('[name="timer"]').uncheck();await page.locator('.start-button').click();
  await expect(page.locator('.sector')).toHaveCount(3);await expect(page.locator('.sector-cells i')).toHaveCount(18);await expect(page.locator('.id-warning .take')).toHaveCount(10);
  const fits=async(what:string)=>{const m=await page.evaluate(()=>{const p=document.querySelector('#control-panel')!,s=document.querySelector('#sectors')!.getBoundingClientRect();return{panel:p.scrollWidth-p.clientWidth,bar:document.documentElement.scrollWidth-innerWidth,cards:[...document.querySelectorAll('.faction-score')].map(e=>e.scrollWidth-e.clientWidth),hidden:[...document.querySelectorAll('.region')].filter(e=>e.getBoundingClientRect().bottom>s.top+6).length};});
    expect(m.panel,what).toBeLessThanOrEqual(0);expect(m.bar,what).toBeLessThanOrEqual(0);expect(m.hidden,`${what}: kartu tertutup baris sektor`).toBe(0);for(const c of m.cards)expect(c,what).toBeLessThanOrEqual(0);};
  await fits('kabar');await page.locator('#advance').click();await expect(page.locator('.region.mine')).toHaveCount(1);await fits('nego');
  await page.locator('#advance').click();await fits('token');await page.locator('#advance').click();
  for(const e of await page.locator('.region.contested').all())expect(await e.locator('.region-detail .counter').count()).toBeGreaterThan(1);
  await expect(page.locator('.moves.hot li')).toHaveCount(await page.locator('.region.contested').count());await fits('tukar');
  await page.locator('#advance').click();await expect(page.locator('.side.wins').first()).toBeVisible();await fits('buka');await page.screenshot({path:info.outputPath('buka.png')});
  await page.locator('#skip-reveal').click();await expect(page.locator('.ladder li')).toHaveCount(4);await expect(page.locator('.ladder li.mine')).toContainText('Kamu');
  await expect(page.locator('.moves li')).toHaveCount(await page.locator('.region.taken').count());await fits('skor');await page.screenshot({path:info.outputPath('skor.png')});
  expect(errors).toEqual([]);
});

test('negosiasi menjelaskan langkah, akibat, dan kesepakatan, lalu peta menandai ancaman Indonesia',async({page},info)=>{
  const errors=collectErrors(page);await page.goto('/?qa=1');await page.locator('[name="timer"]').uncheck();await page.locator('.start-button').click();await page.locator('#advance').click();
  const panel=page.locator('#control-panel'),effect=page.locator('.deal-effect'),fits=async()=>expect(await panel.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(0);
  await expect(page.locator('.agreements')).toContainText('Belum ada');await expect(page.locator('.proposal .effects li')).toHaveCount(2*await page.locator('.proposal').count());
  await expect(page.locator('.region.mine .region-alert .emblem')).toHaveCount(1);await expect(page.locator('.region.mine')).toHaveAttribute('aria-label',/bisa diserang Indonesia/);
  // One emblem per attacker, and no count that could be read as a bonus.
  expect(await page.locator('.region-alert').allTextContents()).not.toContainEqual(expect.stringMatching(/\d/));
  // Keep asking until someone signs. Every refusal and every yes must be readable.
  for(const f of ['china','rusia','aus'])for(let i=0;i<3;i++){
    if(await page.locator('.agreements li.pakta').count())break;
    await page.locator(`[data-target="${f}"]`).click();if(await page.locator('[data-kind="pakta"]').getAttribute('aria-disabled'))break;
    await page.locator('[data-kind="pakta"]').click();await expect(effect).toContainText('dikhianati');await fits();
    await page.locator('#send-message').click();await expect(page.locator('.chat-log p:last-child')).toContainText(/setuju|menolak/);
  }
  await expect(page.locator('.agreements li.pakta')).toHaveCount(1);await expect(page.locator('.deal-targets')).toContainText('Paktamu');await expect(page.locator('.proposal').filter({hasText:'Mari buat Pakta'})).toHaveCount(0);
  await expect(page.locator('[data-kind="pakta"]')).toHaveAttribute('aria-pressed','false');await page.locator('[data-kind="pakta"]').click({force:true});await expect(page.locator('#toast')).toContainText('sudah terikat');
  for(const kind of ['janji','ajak','ancam']){await page.locator(`[data-kind="${kind}"]`).click();await expect(effect.locator('.place-name').first()).toBeVisible();await expect(page.locator('.region.selected')).toHaveCount(1);await fits();}
  await panel.evaluate(e=>{e.scrollTop=0;});await page.screenshot({path:info.outputPath('nego-atas.png')});
  await page.locator('.deal-targets').evaluate(e=>e.scrollIntoView());await page.screenshot({path:info.outputPath('nego-tengah.png')});
  await page.locator('.chat-log').evaluate(e=>e.scrollIntoView({block:'center'}));await page.screenshot({path:info.outputPath('nego-bawah.png')});
  await page.locator('#advance').click();await expect(page.locator('.pact-info .pact-table')).toBeVisible();await fits();expect(errors).toEqual([]);
});
