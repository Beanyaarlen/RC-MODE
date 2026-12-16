// Real keyboard and mouse input into a frozen offline test build. No input
// injection into the physics object. Advance its normal fixed-timestep loop.
import {junctions} from './handbrake.mjs';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const channel=process.env.BROWSER||'chrome';
const b=await chromium.launch({channel,headless:true});
try{
  const p=await b.newPage({offline:true,viewport:{width:1366,height:768}});
  const errors=[],network=[];
  p.on('pageerror',e=>errors.push(e.stack));
  p.on('request',req=>{if(/^https?:/.test(req.url()))network.push(req.url())});
  const click=k=>p.locator('[data-action="'+k+'"]').first().click({timeout:8500});
  const press=k=>p.keyboard.press(k);
  const down=k=>p.keyboard.down(k),up=k=>p.keyboard.up(k);
  const shot=name=>p.screenshot({path:'qa/hand-'+channel+'-'+name+'.jpg',quality:93});
  const tick=t=>p.evaluate(t=>{
    for(let i=0;i<Math.round(t*360);i+=6)game.tick(Math.min(6,Math.round(t*360)-i)/360);
    game.renderScene(.016,true);
    const c=game.car;
    return {...game.input(),x:c.x,y:c.y,heading:Math.atan2(c.vx,c.vy)*180/Math.PI,
      nose:c.a*180/Math.PI,beta:c.beta*180/Math.PI,kmh:c.kmh,score:game.run.drift.score,hits:game.run.touches};
  },t);
  await p.goto(pathToFileURL(resolve('qa/test.html')).href+'#freeze',{timeout:95000});
  await p.waitForFunction(()=>window.ready,null,{timeout:75000});
  assert.match(await p.title(),/Yoru Drive 2\.5/);
  await click('settings');
  assert.equal(await p.getAttribute('[data-action="pick:roadModel:ac25"]','aria-pressed'),'true');
  await shot('models');
  await click('pick:roadModel:yoru2');await click('back');
  await p.reload({timeout:95000});await p.waitForFunction(()=>window.ready);
  assert.equal(await p.evaluate(()=>game.car.roadModel),'yoru2');
  await click('settings');await click('pick:assist:raw');
  await click('pick:settingsTab:steer');await click('steerDefault');
  assert.deepEqual(await p.evaluate(()=>[game.car.roadModel,game.car.assist,game.car.driftAssist]),['ac25','sport',true]);
  await down('w');await down('a');await down('Space');
  const preview=()=>p.evaluate(()=>{
    for(let i=0;i<20;i++)game.previewSteering(.016);
    const a=document.querySelector('#axis-preview').dataset;
    return [a.gas,a.dir,a.brake,a.hand];
  });
  assert.deepEqual(await preview(),['1','-1','0','1']);await shot('keys');
  await down('d');await up('a');await down('s');assert.deepEqual(await preview(),['1','1','1','1']);
  await up('w');await up('d');await up('Space');await up('s');
  assert.deepEqual(await preview(),['0','0','0','0']);
  // Replay the original 2.3 lap at its recorded timestamps.
  await click('pick:settingsTab:driver');await click('pick:roadModel:street');
  await click('back');await click('start:free');await press('u');
  for(const [left,first,mouse] of [[true,true,false],[false,false,false],[true,false,true]]){
    const dir=left?-1:1,into=left?'a':'d',out=left?'d':'a';
    const [approach,hold,,speed]=junctions[7];
    await down('w');await tick(3);await press('ShiftRight');const entry=await tick(approach/360-3);
    assert.ok(Math.abs(entry.kmh-speed)<.5);
    if(first)await down(into);
    if(mouse){await p.mouse.move(688,422);await p.mouse.down()}else await down('Space');
    if(!first)await down(into);
    const turning=await tick(1);
    assert.equal(turning.gas,1);assert.equal(turning.hand,1);assert.equal(turning.steer,dir);
    assert.ok(dir*(turning.x-entry.x)>3.8&&dir*turning.heading>18,JSON.stringify(turning));
    await shot(mouse?'mouse':left?'left':'right');
    const slide=await tick(hold/360-1);
    // The path is still turning while the nose is already pointed across the junction.
    assert.ok(-dir*slide.beta>34&&dir*slide.nose>94&&Math.abs(dir*slide.heading-60.4)<.5,JSON.stringify(slide));
    await down(out);
    if(mouse)await p.mouse.up();else await up('Space');
    const counter=await tick(.05);
    assert.equal(counter.steer,-dir);assert.equal(counter.hand,0);
    await up(into);await tick(169/360-.05);await up(out);
    const end=await tick(800/360);await up('w');
    assert.equal(end.hits,0);assert.ok(end.score>1200);
    assert.ok(Math.abs(end.heading-90*dir)<.6&&Math.abs(end.y+100)<1,JSON.stringify(end));
    console.log(channel,into,mouse?'mouse':'space',turning.heading.toFixed(1),end.heading.toFixed(1),end.score,'PT');
    await press('Escape');await click('restart');
  }
  await down('ArrowUp');await down('ArrowLeft');await down('Space');
  await p.mouse.move(678,414);await p.mouse.down();await up('Space');
  const moved=await tick(1.4);
  assert.ok(moved.x<28.5&&moved.hand===1&&moved.steer===-1);
  await p.mouse.move(1334,44);await p.mouse.up();
  assert.equal((await tick(.1)).hand,0);
  await p.mouse.move(688,411);await p.mouse.down();
  await press('Escape');await p.mouse.up();await up('ArrowLeft');await up('ArrowUp');await press('Escape');
  const resumed=await tick(.12);assert.equal(resumed.gas+resumed.hand+Math.abs(resumed.steer),0);
  await p.mouse.down();await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await p.mouse.up();
  assert.deepEqual(await p.evaluate(()=>[game.page,game.pointerBrake,game.keys.size]),['pause',false,0]);
  await click('home');await click('start:practice');
  await down('w');await tick(3);await press('e');await tick(1.5);await down('a');await down('Space');
  const a=await tick(1.7);await shot('practice');
  await down('d');await tick(.04);await up('a');
  const d=await tick(1.26);
  assert.equal(d.hand,1);assert.equal(d.gas,1);
  assert.ok(a.beta>18&&d.beta< -15&&d.heading>a.heading+15,JSON.stringify({a,d}));
  await up('d');await up('Space');await up('w');
  await press('Escape');await click('home');
  await click('garage');
  const aim=()=>p.locator('#gearing span').last().innerText();
  assert.match(await aim(),/34°/);
  await click('pick:preset:drift');assert.match(await aim(),/40°/);
  await shot('angle');
  await click('pick:preset:street');
  await p.locator('input[data-range="angle"]').press('ArrowRight');
  assert.match(await aim(),/35°/);
  await click('pick:preset:street');await click('back');
  for(const [model,width,peak] of [['street22',59.58,22.83],['street',36.51,41.53]]){
    await click('settings');await click('pick:settingsTab:driver');
    await click('pick:roadModel:'+model);await click('back');
    await click('start:practice');
    assert.equal(await p.evaluate(()=>game.car.roadModel),model);
    await down('w');await tick(3);await press('ShiftRight');const entry=await tick(1.45);
    assert.ok(Math.abs(entry.kmh-70)<.05);
    await down('d');await down('Space');
    await tick(2.3);
    if(model==='street'){
      await press('y');await tick(.1);await shot('arc');await press('y');
    }
    await tick(3.45);await shot('turn-'+model);
    const turn=await p.evaluate(()=>game.run.trace.turn);
    assert.ok(turn.done&&Math.abs(turn.width-width)<.03&&Math.abs(turn.peak-peak)<.03,JSON.stringify(turn));
    console.log(channel,model,turn.time.toFixed(2)+' s',turn.width.toFixed(2)+' m',turn.peak.toFixed(2)+' degrees');
    await up('Space');await up('d');await up('w');
    await press('r');assert.equal(await p.evaluate(()=>game.run.trace.turn),null);
    await press('Escape');await click('home');
  }
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  console.log('Handbrake, key preview, keyboard, mouse, reversal, persistence and pause checks passed.');
}finally{await b.close()}
