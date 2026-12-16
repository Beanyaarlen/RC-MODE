// Exercise the actual exported page with ordinary keyboard and mouse input.
// This test never invokes internal game methods or the frozen test page.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
mkdirSync('qa',{recursive:true});
const channels=process.argv.slice(2);
const width=Number(process.env.WIDTH)||1366,height=Number(process.env.HEIGHT)||768;
for(const channel of channels.length?channels:['chrome','msedge']){
  const browser=await chromium.launch({channel,headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
  const errors=[],network=[];
  try{
    const p=await browser.newPage({offline:true,viewport:{width,height}});
    p.on('pageerror',e=>{errors.push(e.stack);console.log(e.stack)});
    p.on('console',e=>{if(e.type()==='error'){errors.push(e.text());console.log(e.text().slice(0,500))}});
    p.on('request',req=>{if(/^https?:/.test(req.url()))network.push(req.url())});
    const wait=t=>p.waitForTimeout(t);
    const press=k=>p.keyboard.press(k), down=k=>p.keyboard.down(k), up=k=>p.keyboard.up(k);
    const click=id=>p.locator('[data-action="'+id+'"]').first().click({timeout:8500});
    const panel=async id=>p.locator('#layer[data-page="'+id+'"]').waitFor({state:'attached',timeout:5000});
    const shot=name=>p.screenshot({path:'qa/play-'+channel+'-'+name+'.jpg',quality:95,timeout:40000});
    const startMeasure=()=>p.evaluate(()=>window.frameTimes=[]);
    const stopMeasure=async name=>{
      const info=await p.evaluate(()=>{
        const times=window.frameTimes;
        const d=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b);
        const fps=d.length*1000/(times.at(-1)-times[0]);
        return {frames:d.length,fps:Number(fps.toFixed(1)),p95ms:Number(d[Math.floor(.95*d.length)].toFixed(1)),maxms:Number(d.at(-1).toFixed(1))};
      });
      console.log(channel,name,info);await panel('play');
    };
    const url=pathToFileURL(resolve('Yoru Drive.html')).href;
    await p.goto(url,{timeout:90000});
    await p.waitForFunction(()=>window.ready,null,{timeout:40000});
    assert.equal(await p.evaluate(()=>typeof window.game),'undefined');
    const boot=await p.evaluate(()=>{
      const update=now=>{window.frameTimes.push(now);requestAnimationFrame(update)};
      window.frameTimes=[];requestAnimationFrame(update);
      return Math.round(performance.now());
    });
    console.log(channel,browser.version(),width,height,'file: boot',boot+'ms');
    await panel('home');assert.match(await p.title(),/Yoru Drive 2\.5/);await shot('title');
    await click('settings');
    assert.equal(await p.getAttribute('[data-action="pick:roadModel:ac25"]','aria-pressed'),'true');
    await click('pick:settingsTab:chassis');
    const expectAxis=async value=>p.waitForFunction(t=>document.getElementById('axis-value')?.textContent===t,value,{timeout:2200});
    await expectAxis('← 50%');await down('d');await expectAxis('→ 100%');
    assert.equal(await p.locator('#axis-status').innerText(),'Input manual');
    await up('d');await expectAxis('← 50%');
    await p.locator('#input-CSAmt').press('Home');await expectAxis('0%');
    await click('acDefault');await expectAxis('← 50%');
    await click('pick:settingsTab:steer');
    await down('w');await down('Space');await down('a');await wait(260);assert.match(await p.locator('#axis-value').innerText(),/← 100%/);
    assert.equal(await p.getAttribute('#axis-preview','data-gas'),'1');
    assert.equal(await p.getAttribute('#axis-preview','data-hand'),'1');
    await shot('keyboard');
    await up('Space');await up('w');
    await down('d');await wait(365);assert.match(await p.locator('#axis-value').innerText(),/→ 100%/);
    await up('a');await up('d');await wait(270);assert.equal(await p.locator('#axis-value').innerText(),'0%');
    await click('pick:keyboard:fast');await click('back');
    await press('Enter');await panel('play');await wait(650);
    for(const label of ['Halus','Klasik','Kustom','Responsif']){
      await press('k');assert.ok((await p.locator('#toast').innerText()).includes(label));
    }
    await press('u');assert.match(await p.locator('#toast').innerText(),/Mati/);
    await press('u');assert.match(await p.locator('#toast').innerText(),/Aktif/);
    await startMeasure();await down('w');await wait(3130);await press('e');await wait(1000);
    await stopMeasure('Jelajah');await shot('free');
    for(let i=0;i<3;i++)await press('c');
    assert.match(await p.locator('#toast').innerText(),/Kokpit/);
    await wait(450);await startMeasure();await wait(1150);await press('e');await wait(1350);await up('w');
    await stopMeasure('Kokpit');await shot('cockpit');
    await press('c');await press('Escape');await panel('pause');await click('home');
    await click('start:practice');await panel('play');await wait(460);await startMeasure();
    await down('w');await wait(3000);await press('e');await wait(1400);await up('w');
    await down('s');await wait(280);await up('s');
    await down('Space');await wait(200);await up('Space');
    await down('w');await wait(120);await down('a');await wait(2180);
    await up('a');await down('d');await wait(500);await up('d');await up('w');
    await stopMeasure('Latihan drift');await shot('slide');
    await p.locator('#toast').filter({hasText:/PT/}).waitFor({state:'visible',timeout:5200});
    const bank=await p.locator('#toast').innerText();
    console.log(channel,bank);await shot('score');
    await press('Escape');await click('restart');await panel('play');await wait(400);
    await startMeasure();
    await down('w');await wait(3050);await press('e');await wait(1470);
    await down('d');await down('Space');await wait(1320);
    await shot('held');await wait(340);await down('a');await up('d');await up('Space');
    await wait(445);await up('a');await up('w');
    await stopMeasure('W + D + Space');
    await p.locator('#toast').filter({hasText:/PT/}).waitFor({state:'visible',timeout:5300});
    console.log(channel,'held slide',await p.locator('#toast').innerText());
    await press('Escape');await click('home');await click('races');
    await click('select:bay');await click('start:bay');await wait(2450);
    await startMeasure();await wait(600);await down('w');await wait(3050);await press('e');await wait(1660);await up('w');
    await stopMeasure('Lingkar Teluk');await shot('rival');
    await press('F1');await panel('help');await press('Escape');await panel('play');
    await press('Tab');await panel('map');await press('Tab');
    await press('Escape');await click('home');
    await click('garage');await click('pick:garageTab:look');await click('pick:paint:3');
    await p.reload({timeout:90000});await p.waitForFunction(()=>window.ready);
    await click('garage');await click('pick:garageTab:look');
    assert.equal(await p.locator('[data-action="pick:paint:3"]').getAttribute('aria-pressed'),'true');
    await click('pick:garageTab:cars');await click('car:gt');
    await click('pick:garageTab:dyno');
    assert.match(await p.locator('#dyno-output').innerText(),/421/);
    await click('back');await panel('home');
    assert.match(await p.locator('.vehicle-tag').innerText(),/R6 GT/);
    await click('settings');await click('pick:settingsTab:keys');await click('pick:layout:hill');await click('back');
    await click('start:practice');await panel('play');
    for(const name of ['GT','RS']){
      await down('w');await wait(3000);await press('e');await wait(1510);
      await down('a');await down('Space');await wait(780);await up('Space');
      await wait(350);await down('d');await up('a');await wait(340);await up('d');await up('w');
      await wait(1250);await press('Escape');await panel('pause');
      const summary=await p.locator('.practice-car[aria-pressed="true"]').innerText();
      assert.ok(summary.includes(name)&&summary.includes('km/j')&&summary.includes('°'),summary);
      console.log(channel,'Practice',summary.replace(/\\s+/g,' '));
      if(name==='GT'){await click('practiceCar:rs');await panel('play')}
    }
    await shot('cars');await click('home');await panel('home');
    await p.reload({timeout:90000});await p.waitForFunction(()=>window.ready);
    assert.match(await p.locator('.vehicle-tag').innerText(),/R6 RS/);
    assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
    console.log(channel,'offline release OK');
  }finally{await browser.close()}
}
