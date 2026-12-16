import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Car,STEP,rad,presets,speedAt} from '../src/physics.js';
import {getRates,keyAxis,readSteer} from '../src/steering.js';
import {fixture,corner} from './corners.mjs';

function launch(speed=80,keyboard='responsive',assist='sport',tune=presets.street){
  const c=new Car(tune,'manual',assist);c.keyboard=keyboard;c.keyRates=getRates({keyboard});
  for(let i=0;i<15000&&c.kmh<speed;i++){
    if(c.kmh>speedAt(c.gear,tune.final)*.815)c.shift(c.gear+1);
    c.step(STEP,{gas:1});
  }
  assert.ok(c.kmh>=speed);
  return c;
}
function hold(c,seconds,input={}){
  for(let i=0;i<Math.round(seconds/STEP);i++)c.step(STEP,input);
}
test('both sides of Chuo-dori, identical gas, second gear and steering times at three entry speeds',()=>{
  for(const model of ['ac25','ac','street','street21','yoru2'])for(let side of [-1,1])for(let speed of [60,70,80]){
    const course=fixture(speed,side,model);
    const a=corner('classic',course),b=corner('responsive',course);
    assert.equal(b.entrySpeed,a.entrySpeed);
    assert.ok(Math.abs(b.entrySpeed-speed)<1);
    assert.ok(b.metres<a.metres*.72 && b.delay<a.delay*.72);
    assert.ok(b.slip<7);assert.equal(b.touches,0);
    assert.ok(Math.abs(b.heading-90*side)<2);
    assert.ok(side*(b.exitX-32)>75 && Math.abs(b.exitY+100)<6);
  }
});
test('straight-line acceleration and braking including ABS are identical across profiles',()=>{
  const run=mode=>{
    const c=launch(100,mode);
    const start=[c.y,c.kmh,c.rpm,c.gear];let abs=false;
    for(let i=0;i<1600;i++){c.step(STEP,{brake:1});abs||=c.abs}
    assert.ok(abs);assert.equal(c.kmh,0);assert.equal(c.x,0);
    return [...start,c.y,c.rpm];
  };
  const baseline=run('classic');
  for(let name of ['soft','responsive','fast'])assert.deepEqual(run(name),baseline);
});
test('overlapping keydown order is respected, including the arrow keys',()=>{
  for(const [l,r] of [['KeyA','KeyD'],['ArrowLeft','ArrowRight'],['KeyA','ArrowRight']]){
    const keys=new Set(['KeyW',l,r]);
    assert.equal(readSteer(keys),1);assert.equal(readSteer(keys,true),0);
    keys.delete(r);assert.equal(readSteer(keys),-1);
    keys.clear();keys.add(r);keys.add(l);keys.add(r);assert.equal(readSteer(keys),-1);
    keys.delete(l);assert.equal(readSteer(keys),1);
  }
});
test('independent slider rates, seamless reversal, high-speed progression and release',()=>{
  const rates=getRates({keyboard:'responsive'});
  const f=(v,d,r=rates,speed=60)=>keyAxis(v,d,speed/3.6,r,.1);
  assert.ok(f(0,1)>f(0,1,rates,135));
  assert.ok(f(-1,1)>0);assert.ok(f(1,-1)<0);
  assert.ok(f(0,1,{...rates,turn:125})>f(0,1));
  assert.ok(f(1,0,{...rates,release:125})<f(1,0));
  assert.ok(f(-1,1,{...rates,opposite:125})>f(-1,1));
  let v=-1;for(let i=0;i<36;i++)v=keyAxis(v,1,60/3.6,rates,STEP);
  assert.ok(Math.abs(f(-1,1)-v)<1e-8);
});
test('brief steering corrections stay controllable at highway speed',()=>{
  for(let mode of ['soft','responsive','fast']){
    const c=launch(130,mode);
    hold(c,.08,{gas:1,steer:1});hold(c,1.45,{gas:1});
    assert.ok(c.a/rad>.1 && c.a/rad<2.25);
    assert.ok(Math.abs(c.beta/rad)<.4 && Math.abs(c.r)<.015);
  }
});
test('full direction change reverses yaw sooner, without triggering a drift',()=>{
  for(let speed of [40,60,80,100,120]){
    const measure=mode=>{
      const c=launch(speed,mode);hold(c,.5,{gas:1,steer:-1});
      let flip=0,peak=0;
      for(let i=0;i<180;i++){
        c.step(STEP,{gas:1,steer:1});
        if(!flip&&c.r>0)flip=i+1;
        peak=Math.max(peak,Math.abs(c.beta/rad));
      }
      return {flip,peak};
    };
    const next=measure('responsive'),previous=measure('classic');
    assert.ok(next.flip>0 && next.flip<previous.flip*.7);
    assert.ok(next.peak<8);
  }
});
test('short low-speed turns settle without throwing the back out when the key is released',()=>{
  for(let speed of [15,20,30,40,50,60]){
    const c=launch(speed);
    hold(c,.85,{gas:1,steer:1});hold(c,1.65,{gas:1});
    assert.ok(Math.abs(c.r/rad)<2 && Math.abs(c.beta/rad)<1.2);
    assert.ok(c.a>0 && c.a/rad<78);
  }
});
test('raw steering, analogue input and explicit opt-out do not request keyboard torque reduction',()=>{
  for(const id of ['raw','analog','off','classic']){
    const c=launch(65,id==='classic'?id:'responsive',id==='raw'?id:'sport');
    if(id==='off')c.cornerAssist=false;
    hold(c,.35,{gas:1,steer:1,analog:id==='analog'});
    assert.equal(c.cornerCut,0);
  }
  const c=launch(65);hold(c,.35,{gas:1,steer:1});
  assert.ok(c.cornerCut>.4);assert.equal(c.brake,0);
  hold(c,.25,{gas:.5,steer:1,hand:1});
  assert.ok(c.cornerCut<.13 && c.driftHold>0);
});
test('a deliberate clutch kick invites a drift while a gear change keeps corner assistance',()=>{
  for(const when of ['kick','shift','same-frame']){
    const c=launch(72);
    c.transmission='clutch';
    assert.equal(c.gear,2);
    hold(c,.24,{gas:1,steer:1});
    if(when==='same-frame')assert.equal(c.shift(3,true),'');
    hold(c,.10,{gas:1,steer:1,clutch:1});
    if(when==='shift')assert.equal(c.shift(3,true),'');
    hold(c,.07,{gas:1,steer:1,clutch:1});
    assert.ok(c.rpm>3200 && c.clutch>.68);
    hold(c,.15,{gas:1,steer:1});
    if(when==='kick'){
      assert.ok(c.driftHold>0 && c.cornerCut<.3);
    }else{
      assert.equal(c.driftHold,0,when);
      assert.ok(c.cornerCut>.4);
    }
  }
});
