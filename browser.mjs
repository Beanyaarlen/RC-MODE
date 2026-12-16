import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync} from 'node:fs';
import {drive} from './drive.mjs';
mkdirSync('qa',{recursive:true});
execFileSync(process.execPath,['build.mjs','--test'],{stdio:'inherit'});
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']});
const errors=[],requests=[];
try{
  const ctx=await browser.newContext({viewport:{width:1366,height:768},offline:true});
  const p=await ctx.newPage();
  p.on('pageerror',e=>{errors.push(e.stack);console.error(e.stack)});
  p.on('console',e=>{if(e.type()==='error'){errors.push(e.text());console.error(e.text().slice(0,600))}});
  p.on('request',req=>{if(req.url().startsWith('http'))requests.push(req.url())});
  const url=pathToFileURL(resolve('qa/test.html')).href;
  const launch=async()=>{
    await p.goto(url+'#freeze',{timeout:65000});
    await p.waitForFunction(()=>window.ready,{},{timeout:35000});
  };
  await launch();
  const state=()=>p.evaluate(()=>({page:game.page,rpm:game.car.rpm,kmh:game.car.kmh,gear:game.car.gear,drift:game.run.drift.score,session:game.run.id,lesson:game.run.lesson,settings:game.settings,slip:game.car.beta*180/Math.PI}));
  const click=async id=>{await p.locator('[data-action="'+id+'"]').first().click({timeout:7000})};
  const key=code=>p.keyboard.press(code),down=code=>p.keyboard.down(code),up=code=>p.keyboard.up(code);
  const tick=async time=>p.evaluate(time=>{
    for(let i=0;i<Math.round(time*60);i++)game.tick(1/60);
    game.renderScene(.016,true);
  },time);
  const page=async name=>assert.equal((await state()).page,name);
  console.log('Offline boot',await state());
  await page('home');await key('Enter');await page('play');
  await down('w');await tick(3);
  let r=await state();assert.ok(r.kmh>42&&r.kmh<51&&r.gear===1);
  await key('e');await tick(.9);r=await state();assert.equal(r.gear,2);assert.ok(r.kmh>54);
  await up('w');await down('s');await tick(3);await up('s');assert.equal((await state()).kmh,0);
  await key('x');await down('w');await tick(.9);await up('w');
  assert.equal((await state()).gear,-1);assert.ok((await state()).kmh>4);
  await key('r');await tick(.1);assert.equal((await state()).gear,1);
  await key('q');await tick(.23);assert.equal((await state()).gear,0);
  await key('e');await tick(.18);assert.equal((await state()).gear,1);
  await key('y');assert.equal((await state()).settings.telemetry,true);
  for(let c of ['far','hood','cockpit','chase']){
    await key('c');await tick(.12);assert.equal((await state()).settings.cam,c);
  }
  await key('F1');await page('help');await key('Escape');await page('play');
  await key('Tab');await page('map');await click('pick:mapTab:travel');await click('warp:dock');await page('play');await tick(.2);
  assert.equal(await p.evaluate(()=>game.car.x),522);
  await key('Escape');await page('pause');await click('settings');await page('settings');
  await click('pick:transmission:clutch');await click('pick:assist:raw');await click('pick:settingsTab:visual');
  await click('pick:quality:low');await click('toggle:rain');
  await click('credits');await page('credits');assert.ok((await p.locator('#license-data').textContent()).includes('Permission is hereby granted'));
  await key('Escape');await click('back');await page('pause');await click('restart');
  assert.equal((await state()).gear,0);
  await key('e');assert.equal((await state()).gear,0);
  await down('z');await tick(.16);await key('e');await tick(.3);assert.equal((await state()).gear,1);
  await down('w');await tick(.24);await up('z');await tick(2);await up('w');
  assert.ok((await state()).kmh>14);await down('s');await tick(4);await up('s');
  assert.ok(await p.evaluate(()=>game.car.stalled));
  await down('z');await tick(.2);await key('i');await tick(.14);assert.ok(!await p.evaluate(()=>game.car.stalled));await up('z');
  await key('Escape');await click('home');await page('home');
  console.log('Driving, clutch, view controls, map, offline credits OK');
  await click('settings');await click('defaults');await click('back');
  // Keep the recorded 2.0 inputs as a backwards-compatibility check.
  await click('settings');await click('pick:settingsTab:driver');await click('pick:roadModel:yoru2');await click('back');
  // Send real key events from the ordinary start. Accelerate, brake with
  // Space + S, enter left, reapply W, catch with D while A is still held.
  await click('start:free');await key('u');await key('y');
  await down('w');await tick(3);await key('e');await tick(2.75);await up('w');
  await down('Space');await down('s');await tick(.10);await down('a');await tick(.45);
  await up('s');await up('Space');await down('w');await tick(3.15);
  const turn=await p.evaluate(()=>({slip:game.car.beta*180/Math.PI,side:game.run.drift.counterDir,heading:game.car.a*180/Math.PI}));
  assert.equal(turn.side,1);assert.ok(turn.slip>15 && Math.abs(turn.heading+90)<1);
  await p.screenshot({path:'qa/drift-entry.jpg',quality:95});
  await down('d');await tick(.05);await up('a');await tick(.24);
  assert.ok(Math.abs((await state()).slip)<turn.slip-4);
  await p.screenshot({path:'qa/drift-catch.jpg',quality:95});
  await tick(.42);await p.screenshot({path:'qa/drift-align.jpg',quality:95});
  await up('d');await tick(2.5);await up('w');
  const caught=await p.evaluate(()=>({score:game.run.drift.score,slip:game.car.beta*180/Math.PI,
    heading:game.car.a*180/Math.PI,x:game.car.x,hits:game.run.touches}));
  assert.ok(Math.abs(caught.slip)<1&&Math.abs(caught.heading+90)<4&&caught.x< -65);
  assert.equal(caught.hits,0);assert.ok(caught.score>900);
  console.log('Brake, slide, opposite lock and go',caught);
  await key('u');await key('y');await key('Escape');await click('home');
  await click('settings');await click('pick:roadModel:street');await click('back');
  // Also follow the brake-first practice method with W pressed before A.
  await click('start:practice');
  const instructions=()=>p.evaluate(()=>{
    const hud=game.hud,draw=hud.text,lines=[];
    hud.text=function(line,...rest){lines.push(String(line));return draw.call(this,line,...rest)};
    try{game.renderScene(.016,true)}finally{hud.text=draw}
    return lines.join(' ');
  });
  await down('w');await tick(3);await key('e');await tick(1.4);await up('w');
  await down('s');await tick(.28);
  assert.match(await instructions(),/Lepas S saat cukup pelan/);
  await up('s');await down('Space');await tick(.2);
  assert.match(await instructions(),/Tahan Spasi sambil gas dan belok untuk drift lebih rapat/);
  await up('Space');await down('w');await tick(.12);
  await down('a');await tick(1.35);
  const holding=await instructions();
  assert.match(holding,/Pertahankan selip/);assert.doesNotMatch(holding,/UNTUK LURUS/);
  await tick(.83);assert.match(await instructions(),/Koreksi sebentar dengan D/);
  await up('a');await down('d');await tick(.5);await up('d');await tick(1.75);await up('w');
  r=await state();
  assert.equal(r.lesson,5);assert.ok(r.drift>200&&Math.abs(r.slip)<1);
  console.log('Practice after throttle-first steering',r.lesson,r.drift,'PT');
  await key('Escape');await click('home');
  await click('garage');await click('pick:preset:drift');
  await p.locator('#input-power').focus();await key('ArrowRight');
  assert.equal((await state()).settings.tune.power,111);
  await click('pick:garageTab:look');await click('pick:paint:2');await click('pick:rim:2');await click('toggle:wing');
  r=await state();assert.equal(r.settings.paint,2);assert.equal(r.settings.wing,false);
  await p.reload({timeout:65000});await p.waitForFunction(()=>window.ready);
  r=await state();assert.equal(r.settings.rim,2);assert.equal(r.settings.paint,2);assert.equal(r.settings.tune.power,111);
  await click('garage');await click('pick:preset:street');await click('start:practice');await page('play');
  await down('w');await tick(3);await key('e');await tick(.9);
  await down('d');await tick(.36);await down('f');await down('Space');await tick(.21);
  await up('Space');await tick(1.25);r=await state();
  assert.ok(Math.abs(r.slip)>10&&Math.abs(r.slip)<46);assert.equal(r.gear,2);
  await up('d');await up('w');await up('f');await tick(2.3);
  r=await state();console.log('Practice',r.lesson,r.drift,'PT');
  assert.equal(r.lesson,5);assert.ok(r.drift>100);
  await key('Escape');await click('home');await click('races');await click('select:bay');await click('start:bay');
  await page('play');await down('w');await tick(2.5);assert.equal((await state()).kmh,0);
  await tick(2);assert.ok((await state()).kmh>6);await up('w');
  assert.ok(await p.evaluate(()=>game.run.ghostPose()?.length===3));
  await key('Tab');await page('map');assert.equal(await p.locator('[data-action^="warp:"]').count(),0);
  await key('Tab');await key('r');assert.equal(await p.evaluate(()=>game.run.penalty),3);
  await key('Escape');await click('home');await click('races');await click('pick:raceTab:skill');await click('select:drift');await click('start:drift');
  await p.evaluate(()=>{
    for(let i=0;i<33500;i++)game.run.step({});
  });
  await page('finish');await click('restart');await page('play');assert.equal((await state()).session,'drift');
  await key('Escape');await click('home');await page('home');
  console.log('Races, timer, ghost, garage persistence, results and restart OK');
  await click('start:free');
  for(const id of ['tunnel','bridge','center','west','coast','dock']){
    await key('Tab');await page('map');await click('pick:mapTab:travel');
    if(id==='tunnel'||id==='bridge')await p.locator('g[data-action="warp:'+id+'"] circle').last().click({timeout:5000});
    else await p.locator('button[data-action="warp:'+id+'"]').click({timeout:5000});
    await page('play');await tick(.25);
    assert.equal(await p.evaluate(()=>game.car.contact),false);
  }
  // Exercise standard gamepad mappings with synthetic buttons and axes.
  const pad=await p.evaluate(()=>{
    const buttons=Array.from({length:17},()=>({pressed:false,value:0}));
    const axis=[0,0,0,0];
    Object.defineProperty(navigator,'getGamepads',{value:()=>[null,{mapping:'standard',axes:axis,buttons}],configurable:true});
    const button=(idx,value)=>{buttons[idx]={value,pressed:value>.1};game.gamepad()};
    const drive=(frames)=>{for(let i=0;i<frames;i++)game.tick(1/60)};
    button(7,.88);drive(195);button(5,1);drive(22);button(5,0);
    let gear=game.car.gear,speed=game.car.kmh;
    axis[0]=.5;game.gamepad();drive(22);
    let steering=game.car.steer;
    button(0,1);drive(10);let hand=game.car.hand;
    button(0,0);button(7,0);button(3,1);button(3,0);
    let cam=game.settings.cam;
    button(9,1);button(9,0);let paused=game.page;
    button(9,1);button(9,0);
    delete navigator.getGamepads;game.gamepad();
    return {gear,speed,steering,hand,cam,paused};
  });
  assert.equal(pad.gear,2);assert.ok(pad.speed>35&&pad.steering>0);
  assert.equal(pad.hand,1);assert.equal(pad.paused,'pause');assert.equal(pad.cam,'far');
  await page('play');await key('Escape');await click('home');
  console.log('Map destinations and simulated gamepad input OK');
  await click('settings');await click('pick:settingsTab:steer');
  assert.equal((await state()).settings.keyboard,'responsive');
  await down('a');await p.evaluate(()=>game.previewSteering(.11));
  assert.match(await p.locator('#axis-value').innerText(),/←/);
  await down('d');await p.evaluate(()=>game.previewSteering(.11));
  assert.match(await p.locator('#axis-value').innerText(),/→/);
  await up('a');await up('d');
  await click('pick:keyboard:fast');
  await p.locator('#input-turn').focus();await key('ArrowRight');
  let opt=(await state()).settings;
  assert.equal(opt.keyboard,'custom');assert.ok(opt.keyRates.turn>130);
  assert.equal(opt.driftAssist,true);
  await click('toggle:cornerAssist');await click('toggle:driftAssist');await click('back');
  await p.reload({timeout:65000});await p.waitForFunction(()=>window.ready);
  assert.equal((await state()).settings.keyRates.turn,opt.keyRates.turn);
  assert.equal((await state()).settings.cornerAssist,false);
  assert.equal((await state()).settings.driftAssist,false);
  await click('start:free');await key('k');
  assert.equal((await state()).settings.keyboard,'responsive');
  await down('a');await tick(.25);await down('d');
  assert.equal(await p.evaluate(()=>game.input().steer),1);
  await tick(.115);assert.ok(await p.evaluate(()=>game.car.steering>0));
  await up('d');assert.equal(await p.evaluate(()=>game.input().steer),-1);
  await up('a');await down('ArrowRight');await down('ArrowLeft');
  assert.equal(await p.evaluate(()=>game.input().steer),-1);
  await up('ArrowLeft');await up('ArrowRight');
  for(let name of ['fast','soft','classic','custom']){
    await key('k');assert.equal((await state()).settings.keyboard,name);
  }
  await key('Escape');await click('settings');await click('pick:settingsTab:steer');
  await click('steerDefault');await click('back');await click('home');
  opt=(await state()).settings;
  assert.equal(opt.keyboard,'responsive');assert.equal(opt.cornerAssist,true);
  assert.equal(opt.driftAssist,true);
  assert.equal(opt.keyRates.turn,100);
  console.log('WASD, simultaneous direction changes, keyboard settings and reload OK');
  const capture=[];
  const reference=drive('sprint',{capture,max:35});
  assert.equal(reference.ended,true);
  await click('settings');await click('pick:settingsTab:driver');
  await click('pick:transmission:auto');await click('back');
  await click('races');await click('select:sprint');await click('start:sprint');
  const result=await p.evaluate(capture=>{
    for(let input of capture){
      for(let j=0;j<9;j++)game.run.step(input);
      if(game.run.ended)break;
    }
    return {score:game.run.result?.score,gate:game.run.gate,impacts:game.run.touches};
  },capture);
  await page('finish');assert.equal(result.gate,20);assert.equal(result.impacts,0);
  assert.ok(Math.abs(reference.clock-result.score)<.01);
  await p.reload({timeout:65000});await p.waitForFunction(()=>window.ready);
  await click('races');await click('select:sprint');await click('start:sprint');
  const pb=await p.evaluate(()=>{
    for(let i=0;i<7*360;i++)game.run.step({});
    return {score:game.run.high?.score,replay:game.run.ghostPose()};
  });
  assert.equal(pb.score,result.score);assert.ok(pb.replay?.every(Number.isFinite));
  console.log('Full 20-gate time trial and personal record replay after reload OK');
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  console.log('Browser assertions passed offline');
}finally{await browser.close()}
