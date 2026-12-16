import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Car,STEP,rad,RADIUS,speedAt} from '../src/physics.js';
import {Drift} from '../src/session.js';
import {approaches,brakeFirst,replay as runReplay,sequence} from './drift.mjs';
import {LAT_PEAK,LONG_PEAK} from '../src/road-control.js';
// Preserve the original time-coded comparison replays and their scores.
// Street runs through the same junctions in handbrake.test.mjs, with new timings.
const replay=(q,enabled=true)=>runReplay(q,enabled,{roadModel:'yoru2'});

function hold(c,seconds,input){
  for(let i=0;i<Math.round(seconds/STEP);i++)c.step(STEP,input);
}
function start(speed=80){
  const c=new Car();
  for(let i=0;i<5000&&c.kmh<speed;i++){
    if(c.kmh>=speedAt(c.gear)*.886)c.shift(c.gear+1);
    c.step(STEP,{gas:1});
  }
  assert.ok(c.kmh>=speed);
  return c;
}

test('braking before a separate handbrake tap works with early, simultaneous or late steering',()=>{
  for(const a of brakeFirst)for(const side of [-1,1]){
    const script=sequence(a,side);
    const footUp=script.events.find(e=>e.up?.includes('KeyS')).i;
    const pull=script.events.find(e=>e.down?.includes('Space')).i;
    assert.ok(footUp<=pull && pull>script.entry);
    const r=replay(script);
    assert.ok(r.handSpeed<r.speed-8 && r.handSpeed>60);
    assert.ok(!r.spin && !r.contact && !r.hits);
    assert.ok(r.course>65 && r.course<75 && r.slip>15 && r.peak<27);
    assert.ok(r.settled<.8 && r.slipAfter<2 && Math.abs(r.end-90)<1);
    assert.ok(r.duration>2 && r.points>500);
  }
});

test('a power slide is recoverable without using either brake or shifting gears to initiate it',()=>{
  for(const dir of [-1,1]){
    const c=start(60);c.cornerAssist=false;
    hold(c,3,{gas:1,steer:dir});
    assert.ok(c.driftAid>.9 && -dir*c.beta/rad>14);
    assert.equal(c.handTime,0);assert.equal(c.brake,0);
    hold(c,.5,{gas:1,steer:-dir});hold(c,.4,{gas:.51});
    assert.ok(Math.abs(c.beta/rad)<4);
  }
});

test('the foot brake remains independent before and during a slide with the handbrake released',()=>{
  const c=start(80);
  hold(c,.45,{brake:1});
  assert.ok(c.kmh<71&&c.kmh>65);assert.equal(c.driftHold,0);
  assert.equal(c.handDemand,0);assert.equal(c.brakeDemand,1);
  hold(c,.20,{hand:1,steer:-1});hold(c,1.3,{gas:1,steer:-1});
  assert.ok(c.driftAid>.9 && c.beta/rad>14);
  const entering=c.kmh;
  // At 10% per 60 Hz tick the A-Chassis foot brake fills in 1/6 s.
  hold(c,.16,{brake:1,steer:-1});
  assert.ok(c.brakeDemand>.95 && c.brakeDemand<1);
  hold(c,.01,{brake:1,steer:-1});
  assert.equal(c.handDemand,0);assert.equal(c.brakeDemand,1);
  assert.ok(c.kmh<entering);
});

test('overlapping the two brakes is also recoverable at left and right junctions',()=>{
  for(const a of approaches)for(const side of [-1,1]){
    const script=sequence(a,side);
    const prev=replay(script,false),r=replay(script);
    assert.equal(r.speed,prev.speed);
    assert.ok(Math.abs(r.speed-a.speed)<.45);
    assert.ok(r.course>prev.course+12 && r.course>67);
    assert.ok(r.slip>14 && r.slip<26 && r.peak<32);
    assert.ok(r.yawTime>0 && r.yawTime<.15);
    assert.ok(r.front>12 && r.settled>.25 && r.settled<.8);
    assert.ok(r.slipAfter<2 && Math.abs(r.end-90)<1);
    assert.ok(!r.spin && !r.contact && !r.hits);
    assert.ok(r.duration>2.5 && r.points>500);
    assert.ok(prev.spin||prev.contact);
  }
});

test('a sustained second-gear drift from the normal start exits into Akari and banks the combo',()=>{
  const r=replay(sequence(approaches[1],1,{entry:2101,turn:3.76}));
  assert.equal(r.hits,0);assert.ok(!r.contact && !r.spin);
  assert.ok(r.x>118&&Math.abs(r.y+95)<3);
  assert.ok(Math.abs(r.end-90)<1.5&&r.slipAfter*rad<.04);
  assert.ok(r.points>1050 && r.duration>3);
});

test('opposite lock permits short taps, overlap, a longer hold and steering as the brakes are released',()=>{
  for(const side of [-1,1]){
    const neutral=replay(sequence(approaches[0],side,{counter:0}));
    for(const changes of [{counter:.20},{counter:.36},{counter:.75},{overlap:.07},{lead:.55,turn:3.45},{hand:1.25,turn:3.1}]){
      const r=replay(sequence(approaches[0],side,changes));
      assert.ok(!r.spin&&!r.contact&&r.points>400);
      assert.ok(Math.abs(r.end-90)<4 && Math.abs(r.end-90)<Math.abs(neutral.end-90));
    }
  }
});

test('countersteer slows yaw before a sustained opposite command steers the other way',()=>{
  for(const dir of [-1,1]){
    const c=start();
    hold(c,.1,{hand:1,brake:1});hold(c,.45,{hand:1,brake:1,steer:dir});
    hold(c,2.65,{gas:1,steer:dir});
    assert.ok(-c.beta*dir/rad>16 && c.r*dir>.28);
    const nose=c.a,course=c.a+c.beta;
    hold(c,.2,{gas:1,steer:-dir});
    assert.ok(c.r*dir<0 && -c.beta*dir/rad>8);
    hold(c,.42,{gas:1,steer:-dir});
    assert.ok(Math.abs(c.beta/rad)<5 && Math.abs((c.a-nose)/rad)<4);
    assert.ok((c.a+c.beta-course)*dir/rad>11);
    hold(c,.95,{gas:1,steer:-dir});
    assert.ok((c.a-nose)*dir/rad < -10 && c.r*dir<-.15);
  }
});

test('a straight stop, with or without the handbrake, never receives drift assistance',()=>{
  for(const hand of [0,1]){
    const stop=enabled=>{
      const c=start(105);c.driftAssist=enabled;
      hold(c,4.5,{brake:1,hand});
      assert.equal(c.kmh,0);assert.equal(c.driftAid,0);
      assert.equal(c.x,0);assert.equal(c.a,0);
      return [c.y,c.distance,c.rpm];
    };
    assert.deepEqual(stop(true),stop(false));
  }
});

test('Yoru 2.0 retains the old isolation of the clutch for the entire handbrake press',()=>{
  const c=start();c.roadModel='yoru2';
  hold(c,.11,{brake:1,hand:1,steer:1});
  assert.ok(c.rearSpin<-.75 && c.handDemand>.95);
  hold(c,.64,{hand:1,steer:1,gas:1});
  assert.ok(c.handDemand<.16 && c.coupling===0 && c.driveTorque===0);
  assert.ok(c.wheels[2].spin*RADIUS>1);
  hold(c,.65,{gas:1,steer:1});
  assert.ok(c.coupling>.9 && c.driveTorque>0 && c.driftCut>0);
  c.reset(0,0,0);
  assert.equal(c.driftAid+c.handTime+c.driftCut+c.handDemand+c.brakeDemand,0);
  assert.equal(c.driftActive,false);
});

test('old, unassisted, opt-out and analogue steering retain full pedal control',()=>{
  for(const mode of ['classic','raw','off','stick']){
    const c=start();
    if(mode==='classic')c.keyboard='classic';
    if(mode==='raw')c.assist='raw';
    if(mode==='off')c.driftAssist=false;
    hold(c,.67,{hand:1,steer:-1,brake:1,analog:mode==='stick'});
    assert.equal(c.driftAid,0);assert.equal(c.driftCut,0);
    assert.equal(c.handDemand,c.hand);assert.equal(c.brakeDemand,c.brake);
  }
});

test('control assistance changes driver commands only and preserves the combined tyre friction limit',()=>{
  for(const roadModel of ['street','yoru2']){
    const c=start(108);c.roadModel=roadModel;
    const original=c.driver.bind(c);
    c.driver=(dt,input)=>{
      const before=[c.u,c.v,c.r,c.a,c.x,c.y];
      original(dt,input);
      assert.deepEqual([c.u,c.v,c.r,c.a,c.x,c.y],before);
    };
    for(let i=0;i<1750;i++){
      const brake=i<630?1:0;
      const steer=i<36?0:i<1375?-1:i<1555?1:0;
      c.step(STEP,{steer,brake,gas:1-brake,hand:brake});
      for(const w of c.wheels){
        const fx=roadModel==='street'?LONG_PEAK:1,fy=roadModel==='street'?LAT_PEAK:1;
        assert.ok(Math.hypot(w.longForce/fx,w.latForce/fy)<=1.006*1.08*w.load+1e-6);
        assert.ok(w.force>=0&&w.force<=1+1e-8);
      }
    }
  }
});

test('the countersteer cue remembers the last slip direction only until banking or resetting',()=>{
  const d=new Drift(),c=new Car();
  c.u=15;c.v=6;
  for(let i=0;i<200;i++)d.tick(STEP,c,0,()=>{});
  assert.equal(d.counterDir,1);
  c.v=0;d.tick(STEP,c,0,()=>{});assert.equal(d.counterDir,1);
  d.bank(()=>{});assert.equal(d.counterDir,0);
  c.v=-6;d.tick(STEP,c,0,()=>{});assert.equal(d.counterDir,-1);
  d.reset();assert.equal(d.counterDir,0);
});
