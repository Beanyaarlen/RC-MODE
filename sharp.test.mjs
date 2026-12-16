import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cityMap} from '../map.mjs';
import {World} from '../src/world.js';
import {Session,startingOptions} from '../src/session.js';
import {Car,rad,angle,STEP,presets} from '../src/physics.js';
import {driftAim} from '../src/road-control.js';
import {keyInput,mapping} from '../src/controls.js';

const world=new World(cityMap());
const controls=mapping(startingOptions());
const keys=(...codes)=>keyInput(new Set(codes),controls);
const gas=keys('KeyW');
const hold=d=>keys('KeyW',d===1?'KeyD':'KeyA','Space');
const steer=d=>keys('KeyW',d===1?'KeyD':'KeyA');
const bearing=c=>Math.atan2(c.vx,c.vy);
const near=(a,b,eps)=>assert.ok(Math.abs(a-b)<eps,JSON.stringify({a,b,eps}));

function launch(speed,model='street',transmission='manual',tune=presets.street){
  const c=new Car(tune,transmission,'sport');c.roadModel=model;
  for(let i=0;i<15000&&c.kmh<speed;i++){
    if(transmission==='manual'&&c.kmh>[0,44,89,124,151,190,210][c.gear])c.shift(c.gear+1);
    c.step(STEP,gas);
  }
  near(c.kmh,speed,.06);
  return c;
}

// Stop when the velocity vector has turned 180 degrees. A spin with the
// nose pointing backwards must never qualify as a turn.
function loop(speed,side,model='street',lever=Infinity){
  const c=launch(speed,model),held=hold(side),free=steer(side),x=c.x;
  let prev=bearing(c),sweep=0,peak=0,minimum=90,at90=null;
  for(let i=1;i<=12*360;i++){
    c.step(STEP,i<=lever*360?held:free);
    const a=bearing(c),slip=-side*c.slideAngle/rad;
    assert.ok(c.u>0&&Math.abs(slip)<65);
    sweep+=side*angle(a-prev);prev=a;
    peak=Math.max(peak,slip);
    if(i>=360)minimum=Math.min(minimum,slip);
    if(sweep>=Math.PI/2&&!at90)at90=i*STEP;
    if(sweep>=Math.PI)return {peak,minimum,at90,time:i*STEP,width:side*(c.x-x),exit:c.kmh};
  }
  assert.fail('The path never completed a U-turn');
}

test('2.3 turns a shorter path than 2.2 from either side at common drift entry speeds',()=>{
  for(const speed of [40,50,60,70,80,90,100,110,120])for(const dir of [-1,1]){
    const old=loop(speed,dir,'street22'),now=loop(speed,dir);
    const detail=JSON.stringify({speed,dir,old,now});
    assert.ok(now.width<old.width*(speed>=60?.70:.8),detail);
    assert.ok(now.time<old.time&&now.at90<old.at90,detail);
    assert.ok(now.peak>32&&now.peak<44&&now.minimum>19,detail);
    if(speed===70){
      near(now.width,36.5,.1);near(old.width,59.57,.1);
      near(now.peak,41.53,.1);near(old.peak,22.83,.1);
      near(now.time,4.48,.015);near(old.time,5.59,.015);
    }
  }
});
test('the lever changes curvature continuously while W and the steering direction stay held',()=>{
  for(const speed of [50,70,90])for(const dir of [-1,1]){
    const tap=loop(speed,dir,'street',.2),pull=loop(speed,dir,'street',1),full=loop(speed,dir);
    assert.ok(tap.width>pull.width&&pull.width>full.width&&full.width<.83*tap.width);
    assert.ok(tap.peak>29&&tap.exit>full.exit);
  }
});
test('first gear sustains a compact, powered slide at low entry speed',()=>{
  for(const dir of [-1,1]){
    const r=loop(30,dir);
    assert.ok(r.width<16&&r.width>12&&r.peak>25&&r.exit>27);
  }
});
test('garage steering lock changes the assisted drift angle without any input macro',()=>{
  const slips=[];
  for(const lock of [30,37,48]){
    const c=launch(70,'street','manual',{...presets.street,angle:lock});
    const input=hold(1);
    for(let i=0;i<486;i++)c.step(STEP,input);
    slips.push(-c.slideAngle/rad);
  }
  assert.equal(driftAim(37),34);assert.equal(driftAim(48),40);
  assert.ok(slips[0]+3<slips[1]&&slips[1]+3<slips[2],JSON.stringify(slips));
});
test('a powered automatic slide can downshift when slow, manual stays in the chosen gear',()=>{
  for(const speed of [100,120,155,180,200]){
    const c=launch(speed,'street','auto'),input=hold(1);
    let peak=0;
    for(let i=0;i<360*16;i++){
      const gear=c.gear;c.step(STEP,input);assert.ok(c.gear<=gear);
      peak=Math.max(peak,Math.abs(c.slideAngle/rad));
    }
    assert.ok(c.gear===2&&c.kmh>35&&-c.slideAngle>30*rad&&peak<49);
  }
  const c=launch(95),input=hold(1);
  for(let i=0;i<12*360;i++)c.step(STEP,input);
  assert.equal(c.gear,3);assert.ok(c.kmh>36&&-c.slideAngle>33*rad);
});

// The on-screen measurement must match the independent two-camera recording.
// Same W and Shift timings as in the movie, including both directions.
function practice(side,roadModel='street'){
  const emitted=[],s=new Session(world,{...startingOptions(),roadModel},{},e=>emitted.push(e));
  s.start('practice');
  for(let i=0;i<1602;i++){if(i===1080)s.shift(2);s.step(gas)}
  const input=hold(side);
  for(let i=0;i<360*7&&!s.trace.turn?.done;i++)s.step(input);
  return {s,emitted};
}
test('A-Chassis practice holds a tight 180 in both directions with each drift angle preset',()=>{
  for(const [preset,width,peak,time] of [['street',33.262,41.288,4.192],['drift',33.414,49.162,4.408]]){
    for(const side of [-1,1]){
      const s=new Session(world,{...startingOptions(),roadModel:'ac',preset,tune:{...presets[preset]}});
      s.start('practice');
      for(let i=0;i<5000&&s.car.kmh<70;i++){if(i===1080)s.shift(2);s.step(gas)}
      const input=hold(side);
      for(let i=0;i<360*6&&!s.trace.turn?.done;i++)s.step(input);
      const t=s.trace.turn;
      assert.ok(t?.done&&Math.sign(t.sweep)===side);
      assert.equal(s.touches,0);
      near(t.entry,70,.05);
      near(t.peak,peak,.02);
      near(t.width,width,.025);
      near(t.time,time,.005);
    }
  }
});
test('A-Chassis 2.5 practice holds a tight 180 in both directions with each drift angle preset',()=>{
  for(const [preset,width,peak,time] of [['street',33.197,41.313,4.172],['drift',33.364,49.132,4.386]]){
    for(const side of [-1,1]){
      const s=new Session(world,{...startingOptions(),roadModel:'ac25',preset,tune:{...presets[preset]}});
      s.start('practice');
      for(let i=0;i<5000&&s.car.kmh<70;i++){if(i===1080)s.shift(2);s.step(gas)}
      const input=hold(side);
      for(let i=0;i<360*6&&!s.trace.turn?.done;i++)s.step(input);
      const t=s.trace.turn;
      assert.ok(t?.done&&Math.sign(t.sweep)===side);
      assert.equal(s.touches,0);
      near(t.entry,70,.05);
      near(t.peak,peak,.02);
      near(t.width,width,.025);
      near(t.time,time,.005);
    }
  }
});
test('practice measures the travel path, not just the nose, and clears the line on recovery',()=>{
  for(const model of ['street22','street'])for(const side of [-1,1]){
    const {s}=practice(side,model),t=s.trace.turn;
    assert.equal(s.touches,0);
    assert.ok(t?.done&&Math.sign(t.sweep)===side);
    assert.equal(s.trace.line.length,120);
    near(t.entry,70.0253,.01);
    near(t.width,model==='street22'?59.579:36.509,.015);
    near(t.peak,model==='street22'?22.83:41.53,.02);
    near(t.time,model==='street22'?5.592:4.478,.002);
    s.recover();
    assert.equal(s.trace.turn,null);assert.equal(s.trace.line.length,0);
    s.start('free');assert.equal(s.trace,null);
  }
});
test('practice banks the observed peak once on recovery and never reports a collision as a completed U-turn',()=>{
  const {s,emitted}=practice(-1);
  for(let i=0;i<2.5*360;i++)s.step(i<169?steer(1):gas);
  const banks=emitted.filter(e=>e.type==='bank');
  assert.equal(banks.length,1);
  near(banks[0].peakAngle,41.53,.15);
  assert.equal(s.drift.peakAngle,0);
  s.trace.beforeStep(s.car,hold(1));s.trace.afterStep(s.car,5);
  assert.equal(s.trace.turn,null);
});
