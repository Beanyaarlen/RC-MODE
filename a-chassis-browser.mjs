// Offline checks through real input events and UI. The test build exposes
// the running state for assertions and exact 360 Hz replay timing only.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {acDefaults} from '../src/a-chassis.js';
import {dynamicJunctions} from './handbrake.mjs';
const channel=process.env.BROWSER||'chrome';
const browser=await chromium.launch({channel,headless:true});
try{
  const p=await browser.newPage({offline:true,acceptDownloads:true,viewport:{width:1366,height:768}});
  const errors=[],external=[];
  p.on('pageerror',e=>errors.push(e.stack));
  p.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url())});
  const click=k=>p.locator('[data-action="'+k+'"]').first().click({timeout:9500});
  const ready=()=>p.waitForFunction(()=>window.ready,null,{timeout:75000});
  const press=code=>p.keyboard.press(code),down=code=>p.keyboard.down(code),up=code=>p.keyboard.up(code);
  const shot=name=>p.screenshot({path:'qa/ac-'+channel+'-'+name+'.jpg',quality:94});
  const slider=(id,k)=>p.locator('#input-'+id).press(k);
  const config=()=>p.evaluate(()=>({...game.car.ac}));
  const preview=()=>p.evaluate(()=>{
    for(let i=0;i<48;i++)game.previewSteering(1/60);
    return ['axis-status','axis-value'].map(id=>document.getElementById(id).textContent);
  });
  const tick=(n,draw=false)=>p.evaluate(({n,draw})=>{
    for(let i=0;i<n;i+=6)game.tick(Math.min(n-i,6)/360);
    if(draw)game.renderScene(.016,true);
    const c=game.car,r=game.run;
    return {cs:c.cs,request:c.csRequest,y:c.y,x:c.x,kmh:c.kmh,gear:c.gear,yaw:c.r,
      course:Math.atan2(c.vx,c.vy)*180/Math.PI,slip:c.beta*180/Math.PI,steer:c.steerInput,
      hand:r.controls.hand,gas:r.controls.gas,hits:r.touches,score:r.drift.score,
      turn:r.trace?.turn,model:c.roadModel,lesson:r.lesson};
  },{n,draw});
  await p.goto(pathToFileURL(resolve('qa/test.html')).href+'#freeze',{timeout:95000});
  await ready();
  assert.match(await p.title(),/Yoru Drive 2\.5/);
  await click('settings');
  assert.equal(await p.getAttribute('[data-action="pick:roadModel:ac25"]','aria-pressed'),'true');
  await click('pick:settingsTab:chassis');
  assert.deepEqual(await config(),acDefaults);
  assert.deepEqual(await preview(),['Koreksi otomatis','← 50%']);
  await shot('settings');
  await down('d');assert.deepEqual(await preview(),['Input manual','→ 100%']);
  await down('a');assert.deepEqual(await preview(),['Input manual','← 100%']);
  await up('d');await up('a');assert.deepEqual(await preview(),['Koreksi otomatis','← 50%']);
  await slider('CSAmt','Home');assert.deepEqual(await preview(),['Tanpa koreksi','0%']);
  await slider('CSAmt','End');assert.deepEqual(await preview(),['Koreksi otomatis','← 74%']);
  await slider('CSSteerThresh','Home');assert.deepEqual(await preview(),['Tanpa koreksi','0%']);
  await slider('CSSteerThresh','ArrowRight');
  await slider('CSSpeedThresh','End');assert.deepEqual(await preview(),['Tanpa koreksi','0%']);
  await slider('SteerSmoothing','ArrowRight');
  assert.equal(await p.locator('#value-SteerSmoothing').textContent(),'3,25');
  assert.equal(await p.locator('#value-CSSpeedThresh').textContent(),'80 km/jam');
  const adjusted={CSAmt:150,CSSteerThresh:1,CSSpeedThresh:80,SteerSmoothing:3.25};
  assert.deepEqual(await config(),adjusted);
  await click('back');await p.reload({timeout:95000});await ready();
  assert.deepEqual(await config(),adjusted);
  await click('settings');await click('pick:roadModel:street');
  await click('pick:settingsTab:chassis');assert.deepEqual(await preview(),['Tanpa koreksi','0%']);
  await click('pick:roadModel:ac25');await click('acDefault');
  assert.deepEqual(await config(),acDefaults);
  await click('pick:settingsTab:visual');await click('credits');
  await p.locator('summary').click();
  const notices=await p.locator('#license-data').textContent();
  assert.ok(notices.includes('A-Chassis 1.7.2')&&notices.includes('Mozilla Public License'));
  await p.locator('summary').click();await shot('credits');
  const [download]=await Promise.all([p.waitForEvent('download',{timeout:7000}),click('acSource')]);
  assert.equal(download.suggestedFilename(),'a-chassis.js');
  assert.deepEqual(readFileSync(await download.path()),readFileSync('src/a-chassis.js'));
  await click('back');await click('back');
  console.log(channel,'Sliders, priority, saved tune, individual reset and offline MPL source passed.');

  const [approach,hold]=dynamicJunctions[7];
  // Stock free-roam spawn. Include one brief overlap of the steering keys.
  await click('start:free');await press('u');
  for(const side of [-1,1]){
    const into=side<0?'a':'d',out=side<0?'d':'a';
    await down('w');await tick(1080);await press('ShiftRight');
    const entry=await tick(approach-1080);
    assert.ok(Math.abs(entry.kmh-99.13)<.15&&entry.gear===2&&entry.model==='ac25');
    if(side<0){await down(into);await down('Space')}else {await down('Space');await down(into)}
    const first=await tick(360);
    assert.ok(side*(first.x-entry.x)>3.6&&side*first.course>18&&first.hand===1&&first.gas===1);
    const apex=await tick(hold-360,true);
    assert.ok(side*apex.course>55&&-side*apex.slip>35&&apex.request===0&&apex.cs===0);
    await shot('junction-'+into);
    await down(out);await up('Space');
    const counter=await tick(28);assert.ok(counter.cs===0&&counter.steer===-side);
    await up(into);await tick(141);await up(out);
    const exit=await tick(800,true);await up('w');
    assert.ok(Math.abs(exit.course-90*side)<.3&&Math.abs(exit.y+100)<.4,JSON.stringify(exit));
    assert.ok(exit.hits===0&&exit.score>1200);
    console.log(channel,into,entry.kmh.toFixed(1)+' km/h',exit.course.toFixed(2)+' degrees',exit.score,'PT');
    await press('Escape');await click(side<0?'restart':'home');
  }
  await click('start:practice');
  async function launch(){
    await down('w');await tick(1080);await press('ShiftRight');const entry=await tick(544);
    assert.ok(Math.abs(entry.kmh-70)<.06);assert.equal(entry.gear,2);
  }
  await launch();await down('d');await down('Space');
  const sliding=await tick(594);
  assert.equal(sliding.cs,0);assert.ok(sliding.slip< -35);
  await press('y');await up('Space');await up('d');
  const release=await tick(50,true);
  assert.ok(release.cs<-.4&&release.steer===0);
  await shot('countersteer');
  await down('a');
  const manual=await tick(1);assert.equal(manual.cs,0);assert.equal(manual.request,0);
  await tick(104);await up('a');
  const caught=await tick(430,true);assert.ok(Math.abs(caught.slip)<1&&caught.hits===0);
  await up('w');await press('y');
  await press('Escape');await click('restart');
  await launch();await down('a');await down('Space');
  const turn=await tick(1950,true);
  assert.equal(turn.hits,0);
  assert.ok(turn.turn.done&&Math.abs(turn.turn.width-33.20)<.04&&Math.abs(turn.turn.peak-41.31)<.04);
  await shot('turn');await up('a');await up('Space');await up('w');
  console.log(channel,'Practice',JSON.stringify(turn.turn));
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
}finally{await browser.close()}
