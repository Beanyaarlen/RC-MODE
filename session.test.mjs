import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Car,STEP,presets,rad} from '../src/physics.js';
import {cityMap} from '../map.mjs';
import {World,makeCourses,dist} from '../src/world.js';
import {Session,Drift,startingOptions,timeString} from '../src/session.js';
import {drive} from './drive.mjs';

const w=new World(cityMap());
const ticks=(s,n,input={})=>{for(let i=0;i<Math.round(n*360);i++)s.step(input)};
test('three time trial routes can be completed by the physics-driven benchmark',()=>{
  for(const id of ['sprint','bay','touge']){
    let s=drive(id,{max:id==='bay'?32:28});
    assert.equal(s.ended,true);assert.equal(s.touches,0);
    assert.equal(s.gate,s.course.gates.length);
    assert.equal(s.records[id].splits.length,s.gate);
    assert.ok(s.trail.length>500);
    assert.ok(s.topSpeed>80);
    const end=s.clock;s.step({gas:1});assert.equal(s.clock,end);
    s.start(id);assert.equal(s.elapsed,0);assert.equal(s.gate,0);assert.equal(s.high.score,end);
    ticks(s,6.4,{gas:1});let pose=s.ghostPose();
    assert.ok(pose.every(Number.isFinite));assert.ok(dist(pose,s.origin)>8);
  }
});
test('checkpoint sequence, countdown, recovery penalty and cooldown',()=>{
  let s=new Session(w);s.start('sprint');
  ticks(s,2.99,{gas:1});assert.equal(s.gate,0);assert.equal(s.elapsed,0);assert.equal(s.car.kmh,0);
  ticks(s,.51);
  s.car.reset(...s.course.gates[1]);s.step({});assert.equal(s.gate,0);
  s.car.reset(...s.course.gates[0]);s.step({});assert.equal(s.gate,1);
  s.recover();s.recover();assert.equal(s.penalty,3);assert.equal(s.gate,1);
  assert.ok(dist([s.car.x,s.car.y],s.course.gates[0])<.01);
});
test('drift banking rewards sustained angle and clears collisions and spins',()=>{
  const emit=()=>{};
  const d=new Drift(),c=new Car();c.u=15;c.v=-6;
  for(let i=0;i<720;i++)d.tick(STEP,c,0,emit);
  assert.ok(d.sliding&&Math.round(d.pending)===462&&d.multiplier===1.5);d.tick(STEP,c,5,emit);
  assert.equal(d.pending,0);assert.equal(d.score,0);
  for(let i=0;i<720;i++)d.tick(STEP,c,0,emit);
  c.v=0;for(let i=0;i<450;i++)d.tick(STEP,c,0,emit);
  const points=d.score;assert.equal(points,462);assert.equal(d.pending,0);
  c.v=-6;for(let i=0;i<720;i++)d.tick(STEP,c,0,emit);
  c.v=-45;d.tick(STEP,c,0,emit);assert.equal(d.score,points);assert.equal(d.pending,0);
});
test('drift tutorial is achievable with keyboard steering, gear two and a handbrake tap',()=>{
  let s=new Session(w);s.start('practice');let c=s.car;
  ticks(s,3,{gas:1});c.shift(2);ticks(s,.9,{gas:1});
  ticks(s,.36,{gas:1,steer:1});ticks(s,.21,{gas:.51,hand:1,steer:1});
  ticks(s,1.25,{gas:.51,steer:1});ticks(s,2.25,{});
  assert.equal(s.lesson,5);assert.equal(s.touches,0);assert.ok(s.drift.score>100);
});
test('practice allows a delay between releasing the handbrake and steering',()=>{
  for(const dir of [-1,1])for(const gap of [.12,.30,.50]){
    const s=new Session(w);s.start('practice');const c=s.car;
    ticks(s,3,{gas:1});c.shift(2);
    // Initiate at the same road speed across changes to the throttle ramp.
    for(let n=0;n<720&&c.kmh<69;n++)s.step({gas:1});
    assert.ok(c.kmh>65&&c.kmh<70);
    const initial=c.a;
    ticks(s,.28,{brake:1});ticks(s,.20,{hand:1});
    ticks(s,gap,{gas:1});
    assert.equal(c.driftAid,0);assert.equal(c.a,initial);
    ticks(s,1.35,{gas:1,steer:dir});
    assert.equal(s.lesson,3);assert.ok(s.drift.bankable);
    ticks(s,.83,{gas:1,steer:dir});
    assert.equal(s.lesson,4);assert.equal(s.drift.counterDir,-dir);
    assert.ok(-dir*c.beta/rad>15 && (c.a+c.beta-initial)*dir/rad>45);
    const nose=c.a;
    ticks(s,.5,{gas:1,steer:-dir});ticks(s,.25,{gas:1});
    assert.ok(Math.abs(c.beta/rad)<4 && Math.abs((c.a-nose)/rad)<4);
    ticks(s,1.5,{gas:1});
    assert.equal(s.lesson,5);assert.equal(s.touches,0);assert.ok(s.drift.score>200);
  }
});
test('90 second drift event ends once and protects better records',()=>{
  let completions=0;
  const records={drift:{score:8123}};
  let s=new Session(w,startingOptions(),records,e=>{if(e.type==='finish')completions++});
  s.start('drift');ticks(s,92.984);assert.ok(!s.ended);
  ticks(s,.1);assert.ok(s.ended);assert.equal(completions,1);assert.equal(s.clock,0);
  assert.equal(s.result.improved,false);assert.equal(records.drift.score,8123);assert.equal(timeString(91.125),'01:31.12');
});
test('stress test every assist and transmission for stability',()=>{
  let seed=9425;
  const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
  for(const assist of ['sport','safe','raw'])for(const transmission of ['manual','clutch','auto']){
    const c=new Car(presets.drift,transmission,assist);
    c.reset(510,0,0);c.gear=2;c.u=22;
    for(let n=0;n<280;n++){
      const key={steer:rand()*2-1,gas:rand()>.14?1:0,brake:rand()>.89?1:0,hand:rand()>.95?1:0,clutch:rand()>.93?1:0};
      if(c.stalled)c.startEngine(true);
      for(let i=0;i<85;i++){c.step(STEP,key);w.collide(c)}
      for(let v of [c.x,c.y,c.u,c.v,c.a,c.r,c.rpm,c.steer])assert.ok(Number.isFinite(v));
      assert.ok(c.speed<115);
      assert.ok(c.rpm<8700);
    }
  }
});

test('traffic stays inside the roads, leaves spawn clear and yields to a parked car',()=>{
  const s=new Session(w);
  const c=s.car,t=s.traffic;
  assert.ok(t.cars.length>=54 && t.cars.length<=60);
  assert.ok(t.cars.every(m=>Math.hypot(c.x-m.x,c.y-m.y)>10));
  for(const [line] of t.loops)for(const segment of line.path){
    const n=Math.ceil(segment.l/3);
    for(let i=0;i<n;i++){
      c.reset(segment.p[0]+segment.dx*i/n,segment.p[1]+segment.dy*i/n,segment.a);
      w.collide(c);assert.equal(c.contact,false);
    }
  }
  const npc=t.cars[0];
  c.reset(npc.x+32,npc.y,npc.a);
  ticks(s,8);
  assert.equal(s.touches,0);
  assert.ok(npc.speed<.5);assert.ok(Math.abs(c.x-npc.x-7)<.6);
  s.start('practice');assert.equal(t.cars.length,0);
  s.start('sprint');assert.equal(t.cars.length,0);
  s.options.traffic=false;s.start('free');assert.equal(t.enabled,false);
});
test('a rear-end impact with traffic slows the player and emits an impact',()=>{
  const s=new Session(w);
  const t=s.traffic,npc=t.cars[0],c=s.car;
  c.reset(npc.x-6,npc.y,npc.a);c.u=25;c.gear=3;
  for(const wheel of c.wheels)wheel.spin=25/.318;
  ticks(s,.3);
  assert.equal(s.touches,1);assert.ok(c.u<14);
  assert.ok(c.x<npc.x-4.2);
});
// Preserve the two historical input recordings (v1.0 and v1.1) verbatim
// for the opt-out modes. Drift assist and countersteer are in drift.test.
for(const [profile,approach,engage,slide] of [['classic',.9,.4,3.27],['responsive',1.15,.25,3.2]]){
test('legacy second-gear drift clears a city intersection and banks the combo, '+profile,()=>{
  const s=new Session(w);s.options.traffic=false;s.options.roadModel='yoru2';s.options.keyboard=profile;
  if(profile==='responsive')s.options.driftAssist=false;
  s.start('free',[28,-181,0]);const c=s.car;
  ticks(s,3,{gas:1});c.shift(2);
  ticks(s,approach,{gas:1});ticks(s,engage,{gas:1,steer:1});ticks(s,.2,{gas:.51,steer:1,hand:1});
  ticks(s,slide,{gas:.51,steer:1});ticks(s,.33);ticks(s,.4,{gas:1});c.shift(3);
  ticks(s,2.3,{gas:1});
  assert.equal(s.touches,0);
  assert.ok(c.x>118&&Math.abs(c.y+95)<3);
  assert.ok(Math.abs(c.a/rad-90)<1.5&&Math.abs(c.beta)<.02);
  assert.ok(s.drift.score>1050 && s.drift.longest>3);
});

}
test('the clutch switch at rest and failed drift attempts leave the driver ready to retry',()=>{
  const s=new Session(w);s.start('practice');const c=s.car;
  s.options.transmission='clutch';s.setOptions();ticks(s,1.1);
  assert.equal(c.gear,0);assert.ok(!c.stalled);
  s.options.transmission='auto';s.setOptions();ticks(s,4.3,{gas:1});assert.equal(s.lesson,2);
  ticks(s,.42,{gas:1,steer:1});ticks(s,.29,{gas:.51,steer:1,hand:1});
  ticks(s,.8,{gas:.51,steer:1});
  assert.ok(s.lesson>=3);s.recover();assert.equal(s.lesson,0);
  ticks(s,1);assert.equal(s.lesson,0);
});
test('the chase camera stays inside the tunnel even with the car facing the wall',()=>{
  const s=w.roads.find(r=>r.name==='Kita Tunnel').segs[13];
  assert.equal(w.cameraRoom(s.ax,s.ay,-1,0,9),9);
  const near=w.cameraRoom(s.ax-11.5,s.ay,-1,0,9);
  assert.ok(near>1.5 && near<2.45);
  assert.ok(w.cameraRoom(s.ax-11.5,s.ay,0,1,9)>8);
});
