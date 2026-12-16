import test from 'node:test';
import assert from 'node:assert/strict';
import {Car,STEP,presets,rad} from '../src/physics.js';
import {mapping,label,baseLayout,cleanBindings,bindKey,keyInput,analogAxis} from '../src/controls.js';
import {emptyState,buildSpec,setupFor,usage,gripHealth,tank,rubber} from '../src/chassis.js';
import {startingOptions} from '../src/session.js';

function hold(c,t,cmd={},wear=false){
  for(let i=0;i<Math.round(t/STEP);i++){c.step(STEP,cmd);if(wear)usage(c,c.state,STEP)}
}
test('Street PC separates physical modifiers, arrows, keypad gears and browser-safe alternatives',()=>{
  const o=startingOptions(),m=mapping(o);
  for(const [code,action] of Object.entries({
    KeyW:'gas',KeyS:'brake',KeyA:'left',KeyD:'right',KeyT:'tc',KeyO:'hud',KeyM:'map',
    Space:'hand',ShiftLeft:'boost',ShiftRight:'up',ControlRight:'down',ControlLeft:'clutch',
    KeyL:'lamp',KeyH:'horn',KeyJ:'hazard',KeyR:'recover',KeyV:'rear',KeyC:'camera',
    KeyZ:'clutch',KeyQ:'down',KeyE:'up',Enter:'interact',NumpadEnter:'interact',
    ArrowDown:'brake',ArrowUp:'gas',ArrowLeft:'left',ArrowRight:'right',
    NumpadDecimal:'gearR',F1:'help',Escape:'pause'
  }))assert.equal(m[code],action,code);
  for(let i=0;i<=7;i++)assert.equal(m['Numpad'+i],'gear'+i);
  assert.equal(label(o,'clutch'),'Ctrl kiri');assert.equal(label(o,'up'),'Shift kanan');
  const input=(...codes)=>keyInput(new Set(codes),m);
  assert.equal(input('ShiftRight').boost,0);
  assert.equal(input('ControlRight').clutch,0);
  assert.equal(input('KeyA','KeyD').steer,1);assert.equal(input('KeyD','KeyA').steer,-1);
  assert.equal(input('KeyW','KeyF').gas,.51);
  assert.equal(input('KeyH').horn,1);
  assert.equal(input('KeyA','KeyS','Space','KeyW','ShiftLeft','ControlLeft').steer,-1);
  assert.equal(input('KeyS').hand,0);assert.equal(input('Space').brake,0);
});
test('binding collisions swap, old layout is selectable, reserved keys cannot be overwritten',()=>{
  const o=startingOptions();
  assert.equal(bindKey(o,'gas','KeyS'),true);
  assert.equal(mapping(o).KeyS,'gas');assert.equal(mapping(o).KeyW,'brake');
  assert.equal(bindKey(o,'gas','Escape'),false);assert.equal(bindKey(o,'gas','Numpad2'),false);
  assert.equal(bindKey(o,'pause','KeyP'),false);assert.equal(bindKey(o,'wrong','KeyP'),false);
  assert.equal(bindKey(o,'left','KeyE'),true);assert.equal(mapping(o).KeyE,'left');
  assert.deepEqual(cleanBindings('street',{up:'KeyW'}),baseLayout('street'));
  const old=mapping({layout:'yoru'});
  assert.equal(old.KeyM,'mode');assert.equal(old.Tab,'map');assert.equal(old.KeyT,'data');
  assert.equal(old.ShiftLeft,'clutch');assert.equal(old.ShiftRight,'clutch');
  assert.ok(analogAxis(.07)===0);assert.ok(analogAxis(.35,.2,1)>0&&analogAxis(.35,.2,1)<.2);
  assert.equal(analogAxis(-1,.28,2.2),-1);
});
test('foot brake independently accepts reduced simultaneous demand with throttle only',()=>{
  for(const assist of ['raw','light','sport','safe']){
    const c=new Car(presets.street,'manual',assist);
    hold(c,.22,{brake:1});assert.equal(c.brakeDemand,1);
    hold(c,.11,{gas:1,brake:1});assert.equal(c.brakeDemand,.62);assert.equal(c.handDemand,0);
    hold(c,.13,{brake:1,hand:1});assert.equal(c.brakeDemand,1);assert.equal(c.handDemand,1);
    hold(c,.15,{hand:1});assert.equal(c.brakeDemand,0);assert.equal(c.handDemand,1);
  }
});
test('degrees of assistance actually change driver demand, never turn without steering input',()=>{
  const observations=[];
  for(const assist of ['sport','light','raw']){
    const c=new Car(presets.street,'manual',assist);
    hold(c,3,{gas:1});c.shift(2);hold(c,1.4,{gas:1});
    hold(c,.28,{brake:1});hold(c,.2,{hand:1});hold(c,.22,{gas:1});
    assert.equal(c.a,0);assert.equal(c.r,0);
    hold(c,1.15,{gas:1,steer:-1});
    observations.push(c.driftAid);assert.ok(c.a<-.18);
  }
  assert.ok(observations[0]>.95&&observations[1]>.6&&observations[1]<.9);
  assert.equal(observations[2],0);
});
test('physical seven-speed gearbox, ratio, clutch, brake force, camber and suspension tuning',()=>{
  const c=new Car();
  assert.match(c.shift(7),/tertinggi/);
  c.configure(buildSpec(setupFor({gear7:.59,gearR:3.7,gear2:2.51,camberF:-3.5,frontSpring:145,height:-45}),
    {gearbox:2,clutch:2,light:2,brakes:2,ecu:2}));
  assert.equal(c.shift(7),'');assert.equal(c.gear,7);assert.ok(c.shifting<.11);
  assert.ok(Math.abs(c.ratio-.59*c.tune.final)<1e-6);
  assert.ok(c.spec.mass<1240&&c.spec.rollScale<1&&c.spec.h<.45);
  assert.ok(c.spec.front.lateral>1&&c.spec.brake>1&&c.spec.capacity>1&&c.spec.torque>1);
  c.configure(buildSpec());assert.equal(c.gear,0);assert.equal(c.coupling,0);
  const cfg=setupFor({gear1:0,camberF:NaN,rearPsi:400});
  assert.equal(cfg.gear1,2.6);assert.equal(cfg.camberF,-1);assert.equal(cfg.rearPsi,48);
  assert.equal(buildSpec(setupFor({ackermann:0})).ackermann,0);
});
test('fuel grade, boost, empty tank, engine health and the torque cut all affect acceleration',()=>{
  function launch(opts={}){
    const c=new Car(presets.street,'auto');Object.assign(c.state,opts);
    hold(c,9.4,{gas:1,boost:!!opts.use},true);
    c.speedAt94=c.kmh;c.chargeAt94=c.state.nitro;
    hold(c,4.6,{gas:1,boost:!!opts.use},true);return c;
  }
  const normal=launch(),premium=launch({blend:'race'}),fast=launch({use:true}),broken=launch({engineHealth:0});
  assert.ok(fast.speedAt94>normal.speedAt94+3&&fast.chargeAt94>1);
  assert.ok(fast.kmh>normal.kmh+8);assert.ok(premium.kmh>normal.kmh+1);assert.ok(broken.kmh<normal.kmh-10);
  assert.ok(premium.state.fuel<normal.state.fuel&&normal.state.fuel<tank);
  assert.ok(fast.state.nitro<.01);assert.equal(normal.state.nitro,6);
  const empty=launch({fuel:0});assert.equal(empty.kmh,0);assert.equal(empty.rpm,0);
  assert.match(empty.startEngine(true),/Bensin/);empty.state.fuel=2;assert.equal(empty.startEngine(true),'');
  hold(empty,1,{gas:1},true);assert.ok(empty.kmh>1);
  const coasting=launch();
  hold(coasting,.4,{boost:1},true);assert.equal(coasting.state.nitro,6);
  hold(coasting,.4,{gas:1,hand:1,boost:1},true);assert.equal(coasting.state.nitro,6);
});
test('independent traction and anti-lock switches operate at tyre level',()=>{
  const a=new Car(),b=new Car();b.tc='off';a.tc='on';b.absOn=false;
  let cut=false,abs=false;
  for(let i=0;i<1800;i++){
    for(const c of [a,b])c.step(STEP,{gas:1});
    assert.equal(b.assistCut,0);cut||=a.assistCut>.05;
  }
  for(let i=0;i<450;i++){
    for(const c of [a,b])c.step(STEP,{brake:1});
    assert.equal(b.abs,false);abs||=a.abs;
  }
  assert.ok(abs&&cut);
});
test('tyre wear, heat, distance, compound and impacts change resources without refilling on reset',()=>{
  const results=[];
  for(const id of ['road','endurance']){
    const c=new Car(presets.drift);c.state.rearTire=id;c.configure(buildSpec(setupFor(),{},c.state));
    hold(c,3,{gas:1},true);c.shift(2);hold(c,1.6,{gas:1},true);
    hold(c,.22,{gas:1,steer:-1,hand:1},true);hold(c,5,{gas:1,steer:-1},true);
    assert.ok(c.wheels[3].temp>48);assert.ok(c.state.frontHealth<100&&c.state.rearHealth<100);
    usage(c,c.state,STEP,19);assert.ok(c.state.engineHealth<95);
    const before={...c.state};c.reset(0,0,0);assert.deepEqual(c.state,before);results.push(c.state.rearHealth);
  }
  assert.ok(results[1]>results[0]);assert.ok(gripHealth(8,115)<gripHealth(100,65));
  assert.ok(buildSpec(setupFor(),{},{...emptyState(),rearTire:'race'}).rear.grip>1);
});
