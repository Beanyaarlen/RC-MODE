// Mechanical response of the R6. No pose overrides or scripted drift state.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Car,STEP,rad,presets,RPM} from '../src/physics.js';
import {acEngine,acBoostGoal,acEngineTorque,acLimit,acSpool,acShiftTime} from '../src/a-chassis.js';
import {buildSpec,stockSpec,emptyState,setupFor} from '../src/chassis.js';
import {dynoPoint} from '../src/dyno.js';
import {startingOptions} from '../src/session.js';
import {saveData} from '../src/save.js';
import {dynamicBrakeFirst,dynamicOverlap,replay,sequence} from './drift.mjs';
import {dynamicJunctions,heldTurn} from './handbrake.mjs';

const close=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b);
function hold(c,t,input={gas:1}){
  for(let i=0;i<Math.round(t/STEP);i++)c.step(STEP,input);
  return c;
}
function launch(speed){
  const c=new Car();
  for(let i=0;i<15000&&c.kmh<speed;i++){
    if(c.kmh>[0,44,89,124,151,190,210][c.gear])c.shift(c.gear+1);
    c.step(STEP,{gas:1});
  }
  assert.ok(c.kmh>=speed);return c;
}

test('2.4 saves keep bindings, records, car setup and slots when the previous default moves to 2.5',()=>{
  const old=startingOptions();delete old.modelVersion;old.roadModel='ac';
  [old.bindings.gas,old.bindings.music]=[old.bindings.music,old.bindings.gas];
  delete old.setup.rearDamping;old.setup.damping=136;old.setup.gear2=1.945;
  old.tune.final=3.80;old.ac.CSAmt=45;
  const v=saveData({settings:old,records:{haru:{score:47.15,trail:[14,16,.4],brakes:'1'}},slots:[old]});
  assert.equal(v.settings.modelVersion,25);assert.equal(v.settings.roadModel,'ac25');
  assert.equal(v.settings.bindings.gas,old.bindings.gas);
  assert.equal(v.settings.ac.CSAmt,45);assert.equal(v.settings.tune.final,3.80);
  assert.equal(v.settings.setup.gear2,1.945);
  assert.equal(v.slots[0].setup.rearDamping,136);
  assert.equal(v.settings.setup.rearDamping,136);assert.equal(v.settings.setup.flywheel,100);
  assert.equal(v.records.haru.score,47.15);assert.equal(v.records.haru.brakes,'1');
  v.settings.roadModel='ac';assert.equal(saveData(v).settings.roadModel,'ac');
  const cfg=setupFor({rearDamping:1e5,flywheel:1,bitePoint:NaN,revMatch:-1});
  assert.deepEqual([cfg.rearDamping,cfg.flywheel,cfg.bitePoint,cfg.revMatch],[145,70,42,0]);
});
test('the dyno uses engine torque, boost and true gear spacing for the equipped car',()=>{
  const pt=(rpm,gear=2,spec=stockSpec)=>dynoPoint(rpm,gear,presets.street,spec,emptyState());
  const at=pt(4600);
  close(at.torque,345);close(at.power,at.torque*4600/(RPM*1000));close(at.bar,.78);
  assert.ok(at.speed>64&&at.speed<65);close(at.next,4600*1.515/2.09);
  for(let r=1000;r<=7650;r+=50){
    const p=pt(r);close(p.torque,acEngineTorque(r,acBoostGoal(r,1),0));assert.ok(p.torque<=at.torque);
  }
  assert.equal(pt(6400,6).next,null);
  const fast=buildSpec(setupFor({gear2:1.85}),{gearbox:2,turbo:2,ecu:2});
  const tuned=pt(4600,2,fast);
  assert.ok(tuned.torque>at.torque&&tuned.bar>at.bar&&tuned.speed>at.speed);
  assert.ok(pt(5000,6,fast).next>0);assert.equal(pt(5000,7,fast).next,null);
});
test('turbo builds pressure progressively at full gas and unloads when lifted',()=>{
  close(acBoostGoal(5300,.5),.125);close(acBoostGoal(1400,1),0);
  const run=(stage,hz)=>{
    let p=0;
    for(let i=0;i<2*hz;i++){
      const q=acSpool(p,1,stage,1/hz);assert.ok(q>=p&&q<=1);p=q;
      if(i===hz/10-1)assert.ok(p>.2&&p<.45);
    }
    assert.ok(p>.99);
    for(let i=0;i<hz;i++)p=acSpool(p,0,stage,1/hz);
    assert.ok(p>=0&&p<.005);
  };
  for(const hz of [60,120,360])for(const stage of [0,1,2])run(stage,hz);
});
test('limiter releases only after RPM has fallen below its hysteresis band',()=>{
  const c={limiter:0};
  for(const [rpm,active] of [[7540,false],[acEngine.redline,true],[7530,true],[7450,true],[7449,false],[7500,false]])
    assert.equal(acLimit(c,rpm),active);
  c.stalled=true;assert.equal(acLimit(c,8000),false);
});

test('upshift, downshift and pedal-controlled shifts take different amounts of time',()=>{
  close(acShiftTime(stockSpec,2,3,false),.164);close(acShiftTime(stockSpec,3,2,false),.11);
  close(acShiftTime(stockSpec,3,2,true),.055);
  const tuned=buildSpec(setupFor(),{gearbox:2});
  assert.ok(acShiftTime(tuned,1,2,false)<acShiftTime(stockSpec,1,2,false));
  const c=launch(60);c.shift(3);hold(c,.08);
  assert.ok(c.shifting>0&&c.coupling===0&&c.throttle<.05);
  hold(c,.4);assert.ok(c.gear===3&&c.shifting===0&&c.coupling>.8);
});
test('rev matching reduces the torque spike when the clutch closes in second',()=>{
  function downshift(revMatch){
    const c=hold(launch(89.5),.58,{gas:.67});
    assert.equal(c.gear,3);c.configure(buildSpec(setupFor({revMatch})));
    c.shift(2);hold(c,.095,{});
    assert.equal(c.coupling,0);const diff=c.shaftRPM-c.rpm;
    hold(c,.25,{});return {diff,braking:-c.driveTorque,speed:c.kmh};
  }
  const on=downshift(100),off=downshift(0);
  assert.ok(on.diff>0&&on.diff<off.diff*.50);
  assert.ok(on.braking>0&&on.braking<off.braking*.65&&on.speed>off.speed);
});
test('a lighter flywheel runs up faster in neutral without driving the wheels',()=>{
  const runs=[70,100,135].map(flywheel=>{
    const c=new Car();c.configure(buildSpec(setupFor({flywheel})));c.shift(0);hold(c,.56);
    close(c.kmh,0);close(c.coupling,0);return c.rpm;
  });
  assert.ok(runs[0]>runs[1]+1000&&runs[1]>runs[2]+600);
});
test('in full manual the bite point changes plate engagement at the same pedal position',()=>{
  const v=[20,42,70].map(bitePoint=>{
    const c=new Car(presets.street,'clutch');c.configure(buildSpec(setupFor({bitePoint})));
    hold(c,.2,{clutch:1,gas:.6});c.shift(1,true);hold(c,.18,{clutch:1,gas:.6});
    close(c.coupling,0);close(c.kmh,0);
    return hold(c,.25,{clutch:.52,gas:.4});
  });
  assert.ok(v[0].coupling>v[1].coupling&&v[1].coupling>v[2].coupling);
  assert.ok(v[0].kmh>v[1].kmh&&v[1].kmh>v[2].kmh);close(v[2].kmh,0);
});
test('reverse under sustained throttle stays below forty km/h',()=>{
  const c=new Car();c.shift(-1);hold(c,9);assert.equal(c.gear,-1);
  assert.ok(c.u<0&&c.kmh>35&&c.kmh<40&&!c.stalled);
});
test('stiffer springs reduce body roll and nose dive while load still moves between four wheels',()=>{
  function maneuver(p,d){
    const c=launch(70);c.configure(buildSpec(setupFor({frontSpring:p,rearSpring:p,damping:d,rearDamping:d})));
    hold(c,.245,{gas:.35,steer:1});
    const roll=c.bodyMotion.roll/rad;
    const [fl,fr,rl,rr]=c.wheels.map(w=>w.load);
    assert.ok(fl>fr&&rl>rr&&rr>0&&fr>0&&fl>rl);
    hold(c,.55,{brake:1});
    const [a,b,f,g]=c.wheels.map(w=>w.load);
    assert.ok(a+b>f+g&&c.kmh<60);
    return {roll,pitch:c.bodyMotion.pitch/rad};
  }
  const soft=maneuver(60,55),stock=maneuver(100,100),firm=maneuver(145,145);
  assert.ok(soft.roll>stock.roll&&stock.roll>firm.roll&&firm.roll>0);
  assert.ok(soft.pitch<stock.pitch&&stock.pitch<firm.pitch&&firm.pitch<0);
});
test('both brakes, gas and either direction still change the actual travel path',()=>{
  for(const speed of [30,40,50,60,70,80,90,110,140,149,160,180])for(const side of [-1,1]){
    const c=hold(launch(speed),.78,{gas:1,steer:side,brake:1,hand:1});
    assert.ok(c.x*side>1.65&&Math.atan2(c.vx,c.vy)*side>6.5*rad);
    assert.ok(c.kmh<speed-4&&c.kmh>speed-19&&c.u>0);
  }
});
test('2.5 · 34 real city turns clear the roads with separate, concurrent and sustained handbrake use',()=>{
  for(const side of [-1,1]){
    const moves=[...dynamicBrakeFirst,...dynamicOverlap].map(a=>sequence(a,side,{overlap:.08}));
    for(let index=0;index<dynamicJunctions.length;index++)moves.push(heldTurn(index,side,28,'ac25'));
    for(const q of moves){
      const r=replay(q,true,{roadModel:'ac25'}),desc=q.name+' '+side+' '+JSON.stringify(r);
      assert.ok(!r.hits&&!r.spin&&!r.contact,desc);
      assert.ok(r.peak>30&&r.peak<44&&r.course>47&&Math.abs(r.end-90)<.2,desc);
      assert.ok(r.settled<.90&&r.slipAfter<.86&&r.points>80,desc);
      if(q.continuous){
        assert.ok(Math.abs(r.y+100)<.2&&side*(r.x-q.start[0])>36,desc);
        if(q.speed===99)assert.ok(r.points>1200&&r.duration>2.60&&r.slip>35,desc);
      }else assert.ok(r.duration>1.6&&r.points>480,desc);
    }
  }
});
