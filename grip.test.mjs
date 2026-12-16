import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Car,STEP,RADIUS,rad,angle,presets} from '../src/physics.js';
import {Drift,startingOptions} from '../src/session.js';
import {keyInput,mapping} from '../src/controls.js';
import {getRates} from '../src/steering.js';
import {saveData} from '../src/save.js';

const lookup=mapping(startingOptions());
const read=(...codes)=>keyInput(new Set(codes),lookup);
const gas=read('KeyW'),key=side=>side<0?'KeyA':'KeyD';
const turning=side=>read('KeyW',key(side));
const course=c=>Math.atan2(c.vx,c.vy);
const hold=(c,t,input)=>{for(let i=0;i<Math.round(t/STEP);i++)c.step(STEP,input)};
const extra=c=>Math.max(0,RADIUS*(c.wheels[2].spin+c.wheels[3].spin)*.5-c.u);

// Measure driven-wheel travel relative to the axle, after contact force
// integration. A tyre turning through a longer outside arc is not wheelspin.
function launch(model,input,transmission='manual',preset='street',duration=4){
  const c=new Car(presets[preset],transmission),d=new Drift();
  c.roadModel=model;
  let tread=0,peak=0,spin=0,lock=0,skids=0,slip=0,early=0;
  for(let i=0;i<Math.round(duration/STEP);i++){
    c.step(STEP,input);
    d.tick(STEP,c,0,()=>{});
    tread+=extra(c)*STEP;peak=Math.max(peak,extra(c));
    spin=Math.max(spin,c.rearSpin);
    lock=Math.max(lock,Math.abs(c.steer/rad));
    skids+=Math.max(...c.wheels.map(w=>w.skid))*STEP;
    slip=Math.max(slip,Math.abs(c.slideAngle/rad));
    if(i===71)early=Math.abs(c.steer/rad);
  }
  return {c,d,tread,peak,spin,lock,skids,slip,early};
}
function approach(model,kmh){
  const c=new Car();c.roadModel=model;
  for(let i=0;i<9000&&c.kmh<kmh;i++){
    if(c.kmh>[0,44,89,124,151,190,210][c.gear])c.shift(c.gear+1);
    c.step(STEP,gas);
  }
  assert.ok(c.kmh>=kmh&&c.kmh<kmh+.06);
  return c;
}

test('standing W launch reduces wheelspin without sacrificing acceleration or touching the brake',()=>{
  const a=launch('street21',gas),b=launch('street',gas);
  assert.ok(b.tread<a.tread*.45&&b.tread<1.55);
  assert.ok(b.spin<.12&&b.peak<1.1&&b.skids<.02);
  assert.ok(b.c.kmh>=a.c.kmh-.25&&b.c.kmh>63&&b.c.y>=a.c.y-.25);
  assert.equal(b.c.x,0);assert.equal(b.c.handDemand,0);assert.equal(b.c.brakeDemand,0);
  console.log('W, 4s, excess tread distance in m',a.tread.toFixed(3),b.tread.toFixed(3));
});

test('traction survives W plus a steering key from rest and a normal turn earns no drift score',()=>{
  for(const side of [-1,1]){
    const a=launch('street21',turning(side)),b=launch('street',turning(side));
    assert.ok(a.d.total>1&&a.tread>3.5&&a.lock>36);
    assert.ok(b.tread<.6&&b.tread<a.tread*.15&&b.peak<.45);
    assert.ok(b.c.kmh>25&&b.c.x*side>14&&b.c.a*side>110*rad);
    assert.ok(b.early>12&&b.early<15&&b.lock<=18.01&&b.slip<1);
    assert.equal(b.d.total,0);assert.equal(b.d.pending,0);assert.equal(b.c.driftHold,0);
    assert.ok(b.skids<.04);
    for(const preset of ['drift','grip']){
      const t=launch('street',turning(side),'manual',preset);
      assert.equal(t.d.total,0);assert.ok(t.peak<.65);
    }
  }
  const c=new Car();hold(c,.6,{steer:1});
  assert.ok(c.steer/rad>36.9,'mechanical steering lock is retained at rest');
});

test('upshifts re-engage with limited driven-wheel slip on all three stock presets',()=>{
  for(const preset of ['street','grip','drift']){
    const a=launch('street21',gas,'auto',preset,6.8);
    const b=launch('street',gas,'auto',preset,6.8);
    assert.ok(b.peak<2.6&&b.peak<a.peak*.55);
    assert.ok(b.c.kmh>99&&b.c.gear>=2&&b.c.coupling>.9);
    assert.ok(b.skids<.05&&b.spin<.125);
  }
});

function reverse(model,kmh,side){
  const c=approach(model,kmh);
  hold(c,.54,turning(side));
  const start=course(c),keys=read('KeyW',key(side),key(-side));
  let yaw=0,courseTime=0,old=0,slip=0;
  for(let i=1;i<=360;i++){
    c.step(STEP,i<28?keys:turning(-side));
    const change=side*angle(course(c)-start)/rad;
    if(!yaw&&c.r*side<0)yaw=i*STEP;
    if(!courseTime&&change<-2)courseTime=i*STEP;
    old=Math.max(old,change);slip=Math.max(slip,Math.abs(c.slideAngle/rad));
    assert.equal(c.steerInput,-side);assert.equal(c.driftAid,0);
  }
  assert.ok(courseTime>0&&yaw>0&&side*angle(course(c)-start)<-5*rad);
  return {yaw,courseTime,old,slip};
}
test('A to D and D to A reverse the velocity vector sooner with W held, including overlapping keys',()=>{
  for(const side of [-1,1])for(const kmh of [15,30,50,70,90,110,130]){
    const prev=reverse('street21',kmh,side),next=reverse('street',kmh,side);
    assert.ok(next.yaw<prev.yaw*.9&&next.courseTime<prev.courseTime);
    assert.ok(next.old<prev.old&&next.slip<4.5);
    if(side<0)console.log('km/h',kmh,'ms to change course by 2 deg',
      Math.round(1000*prev.courseTime),Math.round(1000*next.courseTime));
  }
});

for(const model of ['street','ac','ac25'])test(model+' repeated direction changes stay planted on all assisted key profiles and straighten after release',()=>{
  for(const keyboard of ['soft','responsive','fast'])for(const kmh of [15,30,50,70,100,145]){
    const c=approach(model,kmh);
    c.keyboard=keyboard;c.keyRates=getRates({keyboard});
    let peak=0;
    for(let j=0;j<16;j++)for(let i=0;i<135;i++){
      c.step(STEP,turning(j%2?-1:1));
      peak=Math.max(peak,Math.abs(c.slideAngle/rad));
      assert.equal(c.driftHold,0);
    }
    assert.ok(peak<5.5);
    hold(c,1.3,gas);
    assert.ok(Math.abs(c.r)<.035&&Math.abs(c.beta/rad)<.8);
  }
});

for(const model of ['street','ac','ac25'])test(model+' a parking turn cannot keep the handbrake assistance latched when the rear tyres recover',()=>{
  for(const side of [-1,1])for(const speed of [12,15,18,20,22,25,28,30]){
    const c=approach(model,speed);
    hold(c,.22,read('KeyW',key(side),'Space'));
    hold(c,2.5,turning(side));
    assert.equal(c.handDemand,0);assert.equal(c.driftHold,0);assert.equal(c.driftAid,0);
    assert.ok(c.steer*side>0&&Math.abs(c.slideAngle)<2*rad);
  }
});

for(const model of ['street','ac','ac25'])test(model+' a settled rear axle is ready for a grip turn in either direction before drift assist finishes fading',()=>{
  for(const kmh of (model.startsWith('ac')?[38,60,80,100,120,160,180,200]:[38,60,80,100,120,160]))for(const side of [-1,1])for(const next of [side,-side]){
    const c=approach(model,kmh);
    hold(c,1.4,read('KeyW',key(side),'Space'));
    assert.ok(Math.abs(c.slideAngle)>18*rad);
    let steps=0;
    while((Math.abs(c.beta)>.032||Math.abs(c.r)>.13||Math.abs(c.rearSlip)>.04)&&steps++<540)c.step(STEP,gas);
    assert.ok(steps<540&&c.driftHold>0);
    const input=turning(next);
    let peak=0;
    for(let i=0;i<720;i++){
      c.step(STEP,input);
      peak=Math.max(peak,Math.abs(c.slideAngle));
    }
    const bound=model.startsWith('ac')&&kmh>=160?4.5:4;
    assert.ok(peak<bound*rad&&!c.driftActive&&c.r*next>0,[model,kmh,side,next,peak/rad].join(' '));
    hold(c,.75,read('KeyW',key(next),'Space'));
    assert.ok(c.driftActive&&Math.abs(c.slideAngle)>10*rad);
  }
});

for(const model of ['ac','ac25']){
test(model+' A-Chassis launch builds traction without adding brake torque or a false skid',()=>{
  const a=launch('street',gas),b=launch(model,gas);
  assert.ok(b.spin<.12&&b.tread<1.2&&b.tread<a.tread&&b.peak<1);
  assert.ok(b.c.kmh>64&&b.c.y>33&&b.skids<.02);
  assert.equal(b.c.x,0);assert.equal(b.c.handDemand+b.c.brakeDemand,0);
  for(const preset of ['street','drift','grip']){
    const shift=launch(model,gas,'auto',preset,6.8);
    assert.ok(shift.c.kmh>99&&shift.peak<2.5&&shift.spin<.125&&shift.skids<.05);
    for(const dir of [-1,1]){
      const t=launch(model,turning(dir),'manual',preset);
      assert.equal(t.d.total,0);assert.equal(t.d.pending,0);
      assert.ok(t.peak<.55&&t.lock<=18.01&&t.c.x*dir>14);
    }
  }
});
test(model+' A-Chassis directional changes cross the centre sooner without an unrequested drift',()=>{
  for(const side of [-1,1])for(const speed of [15,30,50,70,90,110,130]){
    const a=reverse('street',speed,side),b=reverse(model,speed,side);
    assert.ok(b.courseTime<a.courseTime&&b.yaw<a.yaw&&b.slip<4);
    assert.ok(b.old<a.old);
  }
});
}
test('vehicle models 2.0 to 2.5 survive profile changes and keep custom bindings',()=>{
  const settings=startingOptions();
  settings.bindings.gas='KeyB';settings.bindings.music='KeyW';settings.tc='off';
  for(const model of ['ac25','ac','street','street22','street21','yoru2']){
    settings.roadModel=model;
    const o=saveData({settings}).settings;
    assert.equal(o.roadModel,model);assert.equal(o.bindings.gas,'KeyB');assert.equal(o.tc,'off');
  }
});
