import {test} from 'node:test';
import assert from 'node:assert/strict';
import {driveHaru,haruSlide,acHaruKeys,dynamicHaruKeys} from './haru.mjs';
import {cityMap} from '../map.mjs';
import {World,dist} from '../src/world.js';
import {Session,startingOptions} from '../src/session.js';
import {Car,angle,rad,STEP} from '../src/physics.js';
import {saveData} from '../src/save.js';

const world=new World(cityMap());
test('Haru Pass joins two streets with clear lanes on both sides of the hairpin and S curves',()=>{
  const road=world.roads.find(r=>r.name==='Haru Pass');
  assert.deepEqual(road.points[0],[224,300]);
  assert.deepEqual(road.points.at(-1),[286,610]);
  const car=new Car();
  let degrees=0,peak=0;
  for(const [i,s] of road.segs.entries()){
    if(i){
      const turn=Math.abs(angle(s.angle-road.segs[i-1].angle))/rad;
      degrees+=turn;peak=Math.max(peak,turn);
    }
    for(let n=0;n<Math.ceil(s.len);n++)for(const across of [-9,-4,0,4,9]){
      const x=s.ax+n*s.dx/s.len+s.rx*across;
      const y=s.ay+n*s.dy/s.len+s.ry*across;
      car.reset(x,y,s.angle);world.collide(car);
      assert.equal(car.contact,false,JSON.stringify({x,y,across,i}));
    }
  }
  assert.ok(Math.abs(degrees-530)<.1&&peak<6);
  const s=new Session(world);s.start('haru');
  assert.ok(Math.abs(s.course.length-893)<.1&&s.course.gates.length===11);
  for(const [i,g] of s.course.gates.entries()){
    const prev=s.course.gates[i-1]||s.course.start;
    assert.ok(dist(g,prev)>30);
    assert.ok(world.nearestRoad(...g).d<.05);
  }
});

for(const handling of ['ac25','ac','street'])test(handling+' manual WASD with one upshift clears Haru, records a brake trace and earns a gold time',()=>{
  let maxSlip=0,maxDeviation=0;
  const s=driveHaru(({car:c},i)=>{
    maxSlip=Math.max(maxSlip,Math.abs(c.slideAngle/rad));
    if(i%9===0)maxDeviation=Math.max(maxDeviation,world.nearestRoad(c.x,c.y).d);
  },handling==='ac25'?dynamicHaruKeys:handling==='ac'?acHaruKeys:undefined,60,world,handling);
  assert.ok(s.ended&&s.car.gear===2&&s.result.medal==='Emas');
  assert.equal(s.gate,11);assert.equal(s.touches,0);assert.equal(s.drift.total,0);
  assert.ok(s.elapsed<41&&s.elapsed>40&&s.topSpeed>100);
  assert.ok(maxSlip<4&&maxDeviation<3.3);
  assert.equal(s.player.wins.haru,1);
  assert.ok(s.result.paid>0&&s.records.haru.splits.length===11);
  const r=saveData({settings:s.options,records:s.records}).records.haru;
  assert.equal(r.brakes.length*3,r.trail.length);
  assert.ok(r.brakes.startsWith('0')&&r.brakes.includes('111111'));
  const replay=new Session(world,startingOptions(),{haru:r});
  replay.start('haru');assert.equal(replay.ghostBraking,false);
  for(let i=0;i<11.9*360;i++)replay.step({});
  assert.ok(replay.ghostPose()&&replay.ghostBraking);
  replay.options.ghost=false;
  assert.equal(replay.ghostPose(),null);assert.equal(replay.ghostBraking,false);
  assert.equal(replay.clock, replay.elapsed);
  console.log('Haru, manual',s.elapsed.toFixed(3),'s, max offset',maxDeviation.toFixed(2),'m, peak slip',maxSlip.toFixed(2),'deg');
});

for(const model of ['ac25','ac','street22','street'])test(model+' Haru hairpin accepts varied entry, handbrake and recovery times with no second slide',()=>{
  // Seconds after the signal, time on the lever, time at neutral steering.
  const timings=model==='ac25'?[
    // The 2.5 ghost reaches the hairpin at a different angle. Include
    // delayed steering and both short and long handbrake applications.
    [14.84,2.30,1.60],[14.78,2.30,1.60],[14.90,2.30,1.60],[14.96,2.30,1.60],
    [14.84,2.24,1.60],[14.84,2.36,1.60],[14.84,2.42,1.60],
    [14.84,2.30,1.50],[14.84,2.30,1.70],[14.90,2.35,1.60],
    [14.72,2.36,1.50],[14.72,2.42,1.60],[14.72,2.54,1.70],
    [14.78,2.42,1.70],[14.90,2.18,1.50],[14.90,2.24,1.60],
    [14.90,2.36,1.70],[14.96,2.24,1.70],[15.02,2.24,1.70],[15.08,2.24,1.70]
  ]:model==='ac'?[
    [14.9,2.35,1.6],[14.75,2.35,1.6],[14.8,2.35,1.6],[15,2.35,1.6],[15.05,2.35,1.6],
    [14.9,2.2,1.6],[14.9,2.25,1.6],[14.9,2.45,1.6],[14.9,2.5,1.6],
    [14.9,2.35,1.45],[14.9,2.35,1.5],[14.9,2.35,1.7],[14.9,2.35,1.75]
  ]:model==='street'?[
    [15.2,2.35,1.6],[15.1,2.35,1.6],[15.3,2.35,1.6],[15.2,2.25,1.6],
    [15.2,2.45,1.6],[15.2,2.35,1.5],[15.2,2.35,1.7],[15.2,2.3,1.55],
    [15.2,2.4,1.66],[15,2.35,1.35],[15.4,2.1,1.6],[15.6,1.8,1.6]
  ]:[[15.4,2.4,1],[15.5,2.4,1],[15.6,2.4,1],[15.5,2.3,1],[15.5,2.5,1],
    [15.5,2.4,.86],[15.5,2.4,1.15],[15.5,2.65,1],[15.5,2.1,1],[15.4,2.5,1.1],[15.6,2.3,.9]];
  for(const inputs of timings){
    const release=Math.round((inputs[0]+inputs[1]+inputs[2])*360);
    let maxSlip=0,exitSlip=0;
    const s=driveHaru(({car:c},i)=>{
      const slip=Math.abs(c.slideAngle/rad);
      maxSlip=Math.max(slip,maxSlip);
      if(i>=release)exitSlip=Math.max(slip,exitSlip);
    },haruSlide(...inputs,model==='ac25'?dynamicHaruKeys:model==='ac'?acHaruKeys:undefined),23,world,model);
    const detail=JSON.stringify({inputs,exitSlip,gate:s.gate,touches:s.touches});
    assert.ok(s.gate===5&&!s.touches&&s.car.gear===2,detail);
    if(model.startsWith('ac'))assert.ok(maxSlip>36&&maxSlip<42&&s.drift.score>1100&&exitSlip<3,detail);
    if(model==='street')assert.ok(maxSlip>34&&maxSlip<42&&s.drift.score>=740&&exitSlip<3,detail);
    assert.ok(s.drift.total>2&&s.drift.score>600&&maxSlip>20&&exitSlip<4,detail);
  }
});

test('a missing or malformed brake trace does not invalidate a previous ghost or add braking',()=>{
  for(const brakes of [undefined,null,[],1,'1','00!','00100']){
    const record={score:45,splits:[5,9],trail:[0,0,0,10,10,0,20,20,0],brakes};
    const {records}=saveData({settings:{},records:{haru:record}});
    assert.deepEqual(records.haru.trail,record.trail);
    assert.equal(records.haru.brakes,undefined);
    const s=new Session(world,startingOptions(),records);
    s.start('haru');
    for(let i=0;i<Math.round(3.05/STEP);i++)s.step({});
    assert.ok(s.ghostPose());assert.equal(s.ghostBraking,false);
  }
});
