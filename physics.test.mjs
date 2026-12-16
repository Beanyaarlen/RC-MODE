import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Car,STEP,presets,rad,speedAt,REDLINE} from '../src/physics.js';
import {cityMap} from '../map.mjs';
import {World,makeCourses,dist,dir} from '../src/world.js';

function run(car,time,input,fn){
  for(let i=0;i<Math.round(time/STEP);i++){
    car.step(STEP,input); if(fn)fn(car);
  }
}
test('idle holds on flat roads, neutral decouples power, reverse works',()=>{
  const c=new Car();
  run(c,4,{});assert.equal(c.kmh,0);assert.ok(Math.abs(c.rpm-940)<3);
  c.shift(0);run(c,1.6,{gas:1});assert.ok(c.rpm>6000);assert.equal(c.kmh,0);
  c.shift(-1);run(c,2,{gas:.55});assert.ok(c.u< -4);assert.match(c.shift(1),/Berhenti/);
});
test('manual gears, rev limiter, mechanical overrev guard, ABS and braking distance',()=>{
  const c=new Car();run(c,7,{gas:1});
  assert.equal(c.gear,1);assert.ok(c.kmh>64 && c.kmh<speedAt(1,4.1)+1);assert.ok(c.rpm<REDLINE+250);
  c.shift(2);run(c,1.5,{gas:1});assert.ok(c.kmh>82);
  assert.match(c.shift(1),/Terlalu/);assert.equal(c.gear,2);
  const x=c.y; let abs=false;
  run(c,4,{brake:1},car=>abs ||= car.abs);
  assert.ok(abs);assert.equal(c.kmh,0);assert.ok(c.y-x>23 && c.y-x<55);
});
test('auto shifts up, travel stays straight, load transfer changes sign',()=>{
  const c=new Car(presets.street,'auto');
  run(c,6.8,{gas:1});assert.ok(c.kmh>100);assert.equal(c.gear,3);assert.equal(c.x,0);
  const front=c.wheels[0].load;
  run(c,.6,{brake:1});assert.ok(c.wheels[0].load>front+800);
  run(c,4,{brake:1});assert.equal(c.gear,1);assert.equal(c.kmh,0);
});
test('clutch pedal decouples rear wheels, stall and restart',()=>{
  const c=new Car(presets.street,'clutch');
  assert.match(c.shift(1,false),/kopling/);
  run(c,.42,{clutch:1});c.shift(1,true);run(c,.4,{clutch:1,gas:.6});assert.equal(c.kmh,0);
  run(c,2,{gas:.7});assert.ok(c.kmh>12);
  run(c,4,{brake:1});assert.ok(c.stalled);assert.match(c.startEngine(),/kopling/);c.startEngine(true);assert.equal(c.stalled,false);
});
test('handbrake breaks rear traction, recoverable sustained drift in second',()=>{
  const c=new Car();run(c,3,{gas:1});c.shift(2);run(c,.9,{gas:1});
  run(c,.5,{gas:1,steer:1});
  let minimum=0;
  run(c,.25,{hand:1,gas:1,steer:1},car=>{minimum=Math.min(minimum,car.rearSpin)});
  assert.ok(minimum<-.7);
  assert.ok(c.hand>.99 && c.coupling>.7 && c.rearSpin>-.2 && c.driveTorque>0);
  let seconds=0;
  run(c,2.25,{gas:.53,steer:1},car=>{if(car.beta/rad< -12&&car.beta/rad> -40&&car.steer<0)seconds+=STEP});
  assert.ok(seconds>1.8);run(c,2,{gas:.48});assert.ok(Math.abs(c.beta)<.04);
});
test('symmetrical handling and different final drives',()=>{
  const a=new Car(),b=new Car();
  for(const c of [a,b]){run(c,2.7,{gas:.84});run(c,.67,{steer:c===a?-1:1,gas:.5})}
  assert.ok(Math.abs(a.x+b.x)<1e-7);assert.ok(Math.abs(a.a+b.a)<1e-7);
  assert.ok(speedAt(2,presets.drift.final)<speedAt(2,presets.grip.final));
});
const world=new World(cityMap());
test('all road centre lines and event segments are open, with no hidden wall at junctions',()=>{
  const c=new Car();let tested=0;
  function walk(points){
    for(let i=1;i<points.length;i++) {
      const p=points[i-1],q=points[i],n=Math.ceil(dist(p,q)/1.5);c.a=dir(p,q);
      for(let j=0;j<=n;j++){
        c.x=p[0]+(q[0]-p[0])*j/n;c.y=p[1]+(q[1]-p[1])*j/n;
        world.collide(c);assert.equal(c.contact,false,JSON.stringify([p,q]));tested++;
      }
    }
  }
  for(const road of world.roads)walk(road.points);
  for(const event of makeCourses(world))walk(event.points);
  assert.ok(tested>14000);
});
test('collision keeps a high-speed car inside the road',()=>{
  const c=new Car();c.reset(32,-201,Math.PI/2);c.u=64;c.gear=5;
  let hit=0;
  run(c,1,{},car=>{hit=Math.max(hit,world.collide(car));assert.ok(car.x<49)});
  assert.ok(hit>50);assert.ok(c.kmh<60);
});
