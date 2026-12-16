// Test the real front end in a temporary offline browser profile.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const channel=process.env.BROWSER||'chrome';
const browser=await chromium.launch({channel,headless:true});
try{
  const p=await browser.newPage({offline:true,viewport:{width:1366,height:768}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Network request '+r.url())});
  const wait=()=>p.waitForFunction(()=>window.ready,null,{timeout:80000});
  const click=cmd=>p.locator('[data-action="'+cmd+'"]').first().click({timeout:10000});
  const set=(k,v)=>p.locator('#input-'+k).press(v,{timeout:7000});
  const shot=name=>p.screenshot({path:'qa/driveline-'+channel+'-'+name+'.jpg',quality:94});
  const co=()=>p.evaluate(()=>({rev:game.car.spec.revMatch,body:game.car.activeSuspension,fly:game.car.spec.flywheel,
    second:game.car.spec.ratios[3],front:game.car.spec.springs.front.damper,rear:game.car.spec.springs.rear.damper,
    final:game.car.tune.final,credit:game.player.credits,ac:game.car.ac.CSAmt}));
  const dyno=()=>p.locator('#dyno-output').innerText({timeout:6000});
  await p.goto(pathToFileURL(resolve('qa/test.html')).href+'#freeze',{timeout:95000});await wait();
  const initial=await co();assert.ok(initial.body&&initial.rev===1);
  await click('garage');await click('pick:garageTab:dyno');
  const first=await dyno();assert.match(first,/345/);assert.match(first,/166/);assert.match(first,/64 km/);
  assert.match(first,/3334 rpm/);await shot('dyno');
  for(const [width,height] of [[1366,768],[800,600],[1280,720],[1920,1080]]){
    await p.setViewportSize({width,height});
    const measurement=await p.evaluate(()=>{
      const panel=document.querySelector('.tune-panel'),bottom=document.querySelector('.savebar').getBoundingClientRect().bottom;
      return [panel.scrollHeight-panel.clientHeight,Math.floor(innerHeight-bottom)];
    });
    console.log(channel,width,measurement);
    if(width===800)await shot('small');
  }
  await p.setViewportSize({width:1366,height:768});
  await set('dynoRPM','End');assert.match(await dyno(),/242/);
  await click('pick:dynoGear:6');assert.match(await dyno(),/Gigi tertinggi/);
  await click('pick:dynoGear:2');await set('dynoRPM','Home');
  assert.deepEqual(await co(),initial);
  const before=await dyno();await set('gear2','End');assert.notEqual(await dyno(),before);
  assert.equal((await co()).second,2.55);await set('final','Home');assert.equal((await co()).final,3.5);
  await click('pick:garageTab:setup');await click('pick:tuneTab:motor');
  await set('flywheel','Home');await set('bitePoint','ArrowUp');await set('revMatch','Home');
  const changed=await co();assert.equal(changed.rev,0);assert.ok(changed.fly<initial.fly);await shot('engine');
  await click('pick:tuneTab:suspension');await set('rearDamping','End');
  const damp=await co();assert.equal(damp.front,initial.front);assert.ok(damp.rear>initial.rear);
  await click('pick:garageTab:slots');await click('slot:store:1');
  await click('pick:garageTab:setup');await click('stock');
  assert.equal((await co()).rear,initial.rear);
  await click('pick:tuneTab:motor');await click('stock');assert.equal((await co()).rev,1);
  await click('pick:garageTab:slots');await click('slot:use:1');assert.deepEqual(await co(),damp);
  await p.reload({timeout:95000});await wait();assert.deepEqual(await co(),damp);
  await click('settings');await click('pick:roadModel:ac');await click('back');
  await p.reload({timeout:95000});await wait();assert.equal((await co()).body,false);
  await click('garage');await click('pick:garageTab:dyno');
  assert.equal(await p.locator('#input-dynoRPM').count(),0);
  await click('pick:roadModel:ac25');assert.deepEqual(await co(),damp);
  await click('start:practice');await p.keyboard.press('y');await p.keyboard.down('w');
  await p.evaluate(()=>{for(let i=0;i<177;i++)game.tick(1/60)});
  await p.keyboard.press('ShiftRight');await p.keyboard.down('d');await p.keyboard.down('Space');
  const s=await p.evaluate(()=>{
    for(let i=0;i<80;i++)game.tick(1/60);game.renderScene(.016,true);
    const c=game.car;return {roll:c.bodyMotion.roll,rpm:c.rpm,boost:c.boost,coupling:c.coupling,
       loads:c.wheels.map(w=>w.load),crank:c.crankTorque};
  });
  assert.ok(s.roll>0&&s.loads[0]>s.loads[1]&&s.loads[2]>s.loads[3]);
  assert.ok(s.rpm>0&&s.boost>=0&&s.coupling>0&&Number.isFinite(s.crank));
  await shot('telemetry');assert.deepEqual(errors,[]);
  console.log(channel,'Dyno, manual tuning, gear ratios, separate dampers, slots, migration and live drift OK');
}finally{await browser.close()}
