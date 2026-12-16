// Browser-level replay with the same keyboard events the player uses.
// Only the render clock is advanced manually. No position edits or forced gates.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {dynamicHaruKeys,haruSlide} from './haru.mjs';
import {sceneryClearance} from './clearance.mjs';

const channel=process.env.BROWSER||'chrome';
const b=await chromium.launch({channel,headless:true});
try{
  const p=await b.newPage({offline:true,viewport:{width:1366,height:768}});
  const errors=[],network=[];
  p.on('pageerror',e=>{errors.push(e.stack);console.error(e.stack)});
  p.on('request',req=>{if(/^https?:/.test(req.url()))network.push(req.url())});
  const click=k=>p.locator('[data-action="'+k+'"]').first().click({timeout:9500});
  const press=k=>p.keyboard.press(k);
  const down=k=>p.keyboard.down(k),up=k=>p.keyboard.up(k);
  const shot=name=>p.screenshot({path:'qa/grip-'+channel+'-'+name+'.jpg',quality:94});
  const wait=()=>p.waitForFunction(()=>window.ready,null,{timeout:90000});
  const tick=(n,render=false)=>p.evaluate(({n,render})=>{
    let distance=0,peak=0,lock=0;
    const c=game.car,s=game.run;
    for(let i=0;i<n&&game.page==='play';i++){
      game.tick(1/360);
      const delta=Math.max(0,(c.wheels[2].spin+c.wheels[3].spin)*.159-c.u);
      peak=Math.max(peak,delta);distance+=delta/360;
      lock=Math.max(lock,Math.abs(c.steer)*180/Math.PI);
    }
    if(render)game.renderScene(1/60,true);
    return {x:c.x,y:c.y,angle:c.a*180/Math.PI,beta:c.beta*180/Math.PI,kmh:c.kmh,
      gear:c.gear,score:s.drift.pending+s.drift.score,elapsed:s.elapsed,drift:s.drift.total,
      road:c.roadModel,gate:s.gate,finish:s.ended,hits:s.touches,brakes:s.ghostBraking,
      ghost:game.effects.ghost.visible,lights:game.effects.ghostLamps.visible,
      result:s.result?.medal,distance,peak,lock};
  },{n,render});
  await p.goto(pathToFileURL(resolve('qa/test.html')).href+'#freeze',{timeout:99000});
  await wait();
  assert.equal(await p.evaluate(()=>game.settings.roadModel),'ac25');
  const {closest,roads}=await p.evaluate(sceneryClearance);
  assert.equal(Object.keys(closest).length,roads);
  // The outer metre includes the tunnel ribs, reflectors and rail posts.
  for(const [name,hit] of Object.entries(closest))
    assert.ok(hit.gap>=-1,name+' obstructed by scenery '+JSON.stringify(hit));
  console.log(channel,roads,'roads checked for scenery in the driving lanes');
  for(const model of ['street21','street','ac','ac25']){
    await click('settings');await click('pick:roadModel:'+model);
    await click('back');await p.reload({timeout:99000});await wait();
    assert.equal(await p.evaluate(()=>game.settings.roadModel),model);
    for(const key of ['a','d']){
      await click('start:practice');await down('w');await down(key);
      const t=await tick(1440,true);await shot(model+'-'+key);
      assert.equal(t.hits,0);assert.equal(t.road,model);
      console.log(channel,model,key,t.kmh.toFixed(1),'km/h',t.distance.toFixed(3),'m excess',t.angle.toFixed(1),'deg',t.score.toFixed(1),'PT');
      if(model!=='street21'){
        assert.ok(t.distance<.6&&t.lock<=18.01&&t.kmh>25&&t.drift===0);
        assert.ok((t.x-550)*(key==='a'?-1:1)>14);
      }else assert.ok(t.distance>3.6&&t.lock>36&&t.drift>1);
      await up(key);await up('w');await press('Escape');await click('home');
    }
  }
  await click('races');await click('select:haru');await shot('route');
  await click('start:haru');await tick(1080);await tick(180);
  await down('w');await tick(1152);await press('ShiftRight');
  const rival=await tick(8.9*360-1152-180,true);
  await shot('rival');
  assert.ok(rival.brakes&&rival.ghost&&rival.lights,JSON.stringify(rival));
  await up('w');await press('Escape');await click('restart');
  async function replay(keys,slide){
    await tick(1080);
    let held=[],t;
    for(const [i,e] of keys.entries()){
      for(const code of held)if(!e.codes.includes(code))await up(code);
      if(e.shift)await press('ShiftRight');
      for(const code of e.codes)if(!held.includes(code))await down(code);
      held=e.codes;
      const next=keys[i+1]?.tick??(slide?23:42)*360;
      const snapshot=slide?held.includes('Space')||i===keys.length-1:[8,11,14,20,27,34,41].includes(i);
      t=await tick(next-e.tick,snapshot);
      if(snapshot)await shot((slide?'slide-':'haru-')+i);
      assert.equal(t.hits,0,'wall contact at '+t.elapsed);
    }
    for(const k of held)await up(k);
    return t;
  }
  // Let the car settle before reapplying D through the second half of the hairpin.
  const slide=await replay(haruSlide(14.84,2.30,1.6,dynamicHaruKeys),true);
  console.log(channel,'Haru drift',slide.drift.toFixed(3),'s',slide.gate,'gates',slide.hits,'contacts');
  assert.ok(slide.gate===5&&slide.gear===2&&slide.drift>2.6&&slide.drift<2.75&&slide.score>1150);
  await press('Escape');await click('restart');
  const t=await replay(dynamicHaruKeys,false);
  console.log(channel,'Haru Pass',t.elapsed.toFixed(3),'s',t.gate,'gates',t.hits,'contacts',t.result);
  assert.ok(t.finish&&t.gate===11&&t.result==='Emas'&&t.gear===2);
  assert.ok(Math.abs(t.elapsed-40.578)<.04&&t.drift===0);
  await shot('finish');await click('home');await p.reload({timeout:99000});await wait();
  const saved=await p.evaluate(()=>game.records.haru);
  assert.equal(saved.splits.length,11);assert.equal(saved.brakes.length*3,saved.trail.length);
  assert.ok(saved.brakes.includes('1111'));
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  console.log('Offline launch comparison, braking ghost, manual keyboard run and saved record passed.');
}finally{await b.close()}
