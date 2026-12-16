// Local test profile, no connection to a production browser or game client.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const channel=process.env.BROWSER||'chrome';
const browser=await chromium.launch({channel,headless:true});
try{
  const p=await browser.newPage({offline:true,acceptDownloads:true,viewport:{width:1366,height:768}});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.stack);console.error(e.stack)});
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  const cmd=v=>p.locator('[data-action="'+v+'"]').first();
  const click=v=>cmd(v).click({timeout:13000});
  const ready=()=>p.waitForFunction(()=>window.ready,null,{timeout:80000});
  const press=k=>p.keyboard.press(k),down=k=>p.keyboard.down(k),up=k=>p.keyboard.up(k);
  const image=name=>p.screenshot({path:'qa/cars-'+channel+'-'+name+'.jpg',quality:94});
  const tab=name=>click('pick:garageTab:'+name);
  const car=()=>p.evaluate(()=>{
    const c=game.car,o=game.settings,m=game.view.model;
    return {id:o.edition,kg:c.spec.mass,k:c.spec.ratios[5],angle:c.tune.angle,final:c.tune.final,
      paint:game.settings.paint,wheel:m.wheelStyle,slots:game.slots.map(s=>!!s),
      wings:Object.keys(m.trims).filter(k=>m.trims[k].wing.visible),
      kits:Object.keys(m.trims).filter(k=>m.trims[k].parts.visible)};
  });
  const tick=(n,draw=false)=>p.evaluate(({n,draw})=>{
    for(let i=0;i<n;i+=6)game.tick(Math.min(n-i,6)/360);
    if(draw)game.renderScene(.016,true);
    const c=game.car,r=game.run;
    return {x:c.x,y:c.y,kmh:c.kmh,u:c.u,gear:c.gear,yaw:c.r,tc:c.tc,abs:c.absOn,layout:game.settings.layout,
      data:game.settings.telemetry,mode:c.transmission,arcade:c.arcade,slip:c.slideAngle*180/Math.PI,
      direction:Math.atan2(c.vx,c.vy)*180/Math.PI,steer:c.steerInput,
      hand:r.controls.hand,gas:r.controls.gas,hits:r.touches};
  },{n,draw});
  await p.goto(pathToFileURL(resolve('qa/test.html')).href+'#freeze',{timeout:95000});await ready();
  const stock=await car();assert.equal(stock.id,'base');
  await click('garage');await tab('slots');await click('slot:store:1');await tab('cars');
  await click('car:gt');const gt=await car();
  assert.equal(gt.k,.948);assert.equal(gt.paint,2);assert.equal(gt.kg,1380);assert.equal(gt.wheel,1);
  assert.deepEqual(gt.wings,['gt']);assert.deepEqual(gt.kits,['gt']);assert.ok(!gt.slots.some(Boolean));
  await image('gt');await tab('dyno');assert.match(await p.locator('#dyno-output').innerText(),/421/);
  await tab('tune');await p.locator('#input-angle').press('End');assert.equal((await car()).angle,52);
  await click('pick:preset:street');assert.deepEqual(await car(),gt);
  await tab('look');await click('toggle:wing');assert.deepEqual((await car()).wings,[]);
  await tab('cars');await click('car:rs');const rs=await car();
  assert.equal(rs.paint,3);assert.equal(rs.kg,1180);assert.equal(rs.wheel,2);
  assert.deepEqual(rs.wings,['rs']);assert.deepEqual(rs.kits,['rs']);
  await image('rs');
  await p.setViewportSize({width:800,height:600});await image('small');
  await p.setViewportSize({width:1366,height:768});
  await click('car:base');assert.deepEqual(await car(),{...stock,slots:[false,true,false]});
  await click('car:gt');assert.deepEqual(await car(),{...gt,wings:[]});
  await tab('look');await click('toggle:wing');await tab('cars');await click('car:rs');
  await click('back');assert.match(await p.locator('.vehicle-tag').innerText(),/R6 RS/);
  await click('settings');await click('pick:transmission:auto');await click('toggle:arcade');
  await click('pick:settingsTab:keys');await click('pick:layout:hill');await image('keys');
  await click('back');await p.reload({timeout:95000});await ready();
  assert.deepEqual(await car(),rs);
  await image('home');await click('start:practice');
  const atRest=await tick(3);assert.equal(atRest.layout,'hill');assert.ok(atRest.arcade);assert.equal(atRest.mode,'auto');
  await down('s');await down('Space');assert.equal((await tick(276)).gear,1);
  await up('Space');const reverse=await tick(532);assert.equal(reverse.gear,-1);assert.ok(reverse.u<0);
  await up('s');await down('w');const start=await tick(920);
  assert.ok(start.u>0&&start.gear===1);await up('w');
  await press('m');assert.equal((await tick(4)).mode,'manual');
  await press('g');await press('t');await press('y');const toggled=await tick(5);
  assert.equal(toggled.data,true);assert.equal(toggled.tc,'off');assert.equal(toggled.abs,false);
  await press('y');await press('t');await press('Tab');assert.equal(await p.evaluate(()=>game.page),'map');await press('Tab');
  await press('Escape');await click('home');
  const results={};
  for(const id of ['gt','rs']){
    await click('garage');await tab('cars');await click('car:'+id);await click('start:practice');
    await down('w');await tick(1080);await press('e');await tick(540);await down('a');await down('Space');
    const entry=await tick(148);assert.equal(entry.gear,2);assert.ok(entry.x<550&&entry.hand&&entry.gas);
    await up('Space');const mid=await tick(230,true);await image('slide-'+id);
    await down('d');const overlap=await tick(30);assert.equal(overlap.steer,1);await up('a');
    await tick(107);await up('d');const exit=await tick(601,true);await up('w');
    assert.equal(exit.hits,0);assert.ok(Math.abs(exit.slip)<1&&exit.direction<-45);
    results[id]={entry,mid,exit};
    console.log(channel,id,'km/h',entry.kmh.toFixed(1),'mid slip',mid.slip.toFixed(2),
      'exit',exit.direction.toFixed(1),'deg, contacts',exit.hits);
    await press('Escape');assert.match(await cmd('restart').innerText(),/km\/j/);
    if(id==='rs'){
      await image('pause');
      await click('practiceCar:gt');assert.equal((await tick(2,true)).kmh,0);
      assert.deepEqual(await car(),gt);await press('Escape');
      for(const key of ['restart','practiceCar:rs'])assert.match(await cmd(key).innerText(),/km\/j/);
      await image('compare');
      await p.setViewportSize({width:800,height:600});await image('compare-small');
      await click('restart');assert.equal((await tick(2)).kmh,0);await press('Escape');
    }
    await click('home');
  }
  assert.ok(results.rs.mid.slip>results.gt.mid.slip+4);
  assert.deepEqual(errors,[]);
  console.log(channel,'Garage, per-car slots, aero, persistence, Touge keyboard, auto reverse and drift OK');
}finally{await browser.close()}
