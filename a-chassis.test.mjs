// A-Chassis driver, four contact patches and the actual Aoba road network.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {acDefaults,acSetup,acCounter,acAxis,acSteerLimit,acKnuckle,acPedals,
  acABS,acTCS,acLSD,acHeat,acHeatGrip} from '../src/a-chassis.js';
import {magic,combinedTyre,LATERAL,LONGITUDINAL} from '../src/pacejka.js';
import {keyRates} from '../src/steering.js';
import {Car,STEP,angle,rad,presets} from '../src/physics.js';
import {startingOptions} from '../src/session.js';
import {saveData} from '../src/save.js';
import {acBrakeFirst,acOverlap,replay,sequence} from './drift.mjs';
import {heldTurn,acJunctions} from './handbrake.mjs';

function close(a,b,tolerance=1e-8){assert.ok(Math.abs(a-b)<=tolerance,a+' vs '+b)}
const path=c=>Math.atan2(c.vx,c.vy);
const slide=(steer=1)=>({gas:1,hand:1,steer});
function hold(c,t,input){
  for(let i=0;i<Math.round(t/STEP);i++)c.step(STEP,input);
  return c;
}
function approach(speed,model='ac',tune=presets.street,transmission='manual'){
  const c=new Car(tune,transmission);c.roadModel=model;
  for(let n=0;n<14500&&c.kmh<speed;n++){
    if(transmission==='manual'&&c.kmh>[0,44,89,124,151,190,210][c.gear])c.shift(c.gear+1);
    c.step(STEP,{gas:1});
  }
  assert.ok(c.kmh>=speed);
  return c;
}
test('A-Chassis is the new default, saves preserve custom values and old models stay selectable',()=>{
  const settings=startingOptions();
  assert.equal(settings.roadModel,'ac25');
  assert.deepEqual(settings.ac,{CSAmt:100,CSSteerThresh:10,CSSpeedThresh:10,SteerSmoothing:3});
  settings.ac.CSAmt=30;settings.ac.SteerSmoothing=2.25;
  assert.equal(startingOptions().ac.CSAmt,100);
  for(const roadModel of ['ac25','ac','street','street22','street21','yoru2']){
    const saved=saveData({settings:{...settings,roadModel}}).settings;
    assert.equal(saved.roadModel,roadModel);
    assert.deepEqual(saved.ac,settings.ac);
  }
  delete settings.ac;settings.roadModel='street';settings.tune.angle=49;
  settings.bindings.hand='KeyJ';settings.bindings.hazard='Space';settings.transmission='clutch';
  const old=saveData({settings,records:{drift:{score:4809}},player:{credits:4789}});
  assert.equal(old.settings.roadModel,'ac25');assert.equal(old.settings.tune.angle,49);
  assert.equal(old.settings.bindings.hand,'KeyJ');assert.equal(old.settings.transmission,'clutch');
  assert.equal(old.player.credits,4789);assert.equal(old.records.drift.score,4809);
  assert.deepEqual(acSetup({CSAmt:900,CSSteerThresh:-1,CSSpeedThresh:null,SteerSmoothing:NaN,foo:1}),
    {CSAmt:150,CSSteerThresh:0,CSSpeedThresh:10,SteerSmoothing:3});
});
test('local lateral motion, raw steering and km/h thresholds independently gate the correction',()=>{
  const side=60/3.6*.5;
  close(acCounter(side,60,0),side/.28/60);
  close(acCounter(-side,60,0),-acCounter(side,60,0));
  close(acCounter(side,60,.099,acSetup({CSAmt:50})),.5*acCounter(side,60,0));
  for(const raw of [-1,-.1,.1,1])assert.equal(acCounter(side,60,raw),0);
  assert.equal(acCounter(2,10,0),0);assert.equal(acCounter(2,0,0,acSetup({CSSpeedThresh:0})),0);
  for(const config of [{CSAmt:0},{CSSteerThresh:0},{CSSpeedThresh:60}]){
    assert.equal(acCounter(side,60,0,acSetup(config)),0);
  }
  assert.equal(acCounter(28,100,0,acSetup({CSAmt:150})),1);
});
test('steering ramps, reversal, smoothing, decay and left/right knuckles use the vehicle tune',()=>{
  const rates=keyRates('responsive');
  const next=(current,target,kmh=60,config=acDefaults)=>acAxis(current,target,kmh,STEP,rates,config);
  close(next(0,1),-next(0,-1));assert.ok(next(0,1,5)>next(0,1,100));
  close(next(0,1,300),next(0,1,0)*.6);
  close(.5-next(.5,0),2*(next(.5,1)-.5));
  assert.ok(next(.5,1,60,acSetup({SteerSmoothing:7}))>next(.5,1));
  const reverse=acAxis(1,-1,60,STEP,{...rates,opposite:150});
  assert.ok(reverse<next(1,-1));assert.equal(acSteerLimit(0),1);assert.equal(acSteerLimit(400),.25);
  for(const side of [-1,1]){
    const inner=acKnuckle(.5*side,side,1,.6),outer=acKnuckle(.5*side,-side,1,.6);
    assert.ok(side*inner>side*outer&&side*inner<=.6);
    close(acKnuckle(.5*side,-side,0,.6),.5*side);
    close(acKnuckle(.6*side,side,1,.6),.6*side);
  }
});
test('pedal slew follows the 60 Hz tune at 360 Hz, preserving independent handbrake input',()=>{
  let d={gas:0,brake:0,hand:1};
  for(let i=0;i<60;i++)acPedals(d,{gas:1,brake:1},STEP);
  close(d.gas,.5);close(d.brake,1);assert.equal(d.hand,1);
  for(let i=0;i<60;i++)acPedals(d,{gas:1},STEP);
  close(d.gas,1);close(d.brake,0);
  for(let i=0;i<30;i++)acPedals(d,{},STEP);
  close(d.gas,0);close(d.hand,1);
  for(const gas of [0,1]){
    const c=hold(approach(70),.8,{hand:1,gas});
    assert.equal(c.cs,0);assert.equal(c.handDemand,1);assert.equal(c.driveTorque,0);
    assert.equal(c.x,0);assert.ok(c.rearSpin<-.8&&c.kmh<65);
  }
});
test('ABS and traction relief use opposite speed errors, differential impulse cannot overshoot lock',()=>{
  for(const sign of [-1,1]){
    close(acABS(20*sign,20*sign),0);close(acABS(20*sign,16*sign),1);
    close(acABS(20*sign,24*sign),0);close(acTCS(20*sign,16*sign),0);
    close(acTCS(20*sign,26*sign),.96);close(acTCS(20*sign,22*sign),0);
    for(const diff of [.001,1,25,48])for(const gas of [0,.3,1]){
      let a=20+sign*diff,b=20;
      const p=acLSD(a,b,gas,80,25,1700,STEP,1.66);
      close(p,-acLSD(b,a,gas,80,25,1700,STEP,1.66));
      assert.ok(p*sign>=0&&Math.abs(p)<=Math.abs(a-b)*.83+1e-9);
      close(a-p/1.66+b+p/1.66,a+b);
    }
  }
  close(acLSD(0,0,0,100,100,0,STEP,1.66),0);
});
test('Magic Formula is odd and the combined forces stay inside each tyre friction ellipse',()=>{
  for(const coeff of [LONGITUDINAL,LATERAL]){
    close(magic(0,coeff),0);close(magic(.2,coeff),-magic(-.2,coeff));
    assert.ok(magic(1.6,coeff)>magic(.2,coeff)&&magic(1.6,coeff)>magic(50,coeff));
  }
  for(const normal of [310,2900,7200])for(const speed of [0,12,14,17,45]){
    for(let i=-18;i<=18;i++)for(let j=-20;j<=20;j++){
      const x=i*.5,y=j*.5,w={alpha:y/10};
      combinedTyre(w,x,y,normal,speed);
      const use=Math.hypot(w.longForce/LONGITUDINAL.D,w.latForce/LATERAL.D)/normal;
      close(w.force,use);assert.ok(use<=1+1e-10);
      assert.ok(w.longForce*x>=0&&w.latForce*y>=0);
    }
  }
});
test('work heats each tyre progressively, road temperature and compound affect grip',()=>{
  const hot={stress:0,temp:48},cold={stress:0,temp:48};
  for(let i=0;i<600;i++){
    hot.temp=acHeat(hot,1,18,{heat:1},1,1/60);
    cold.temp=acHeat(cold,0,18,{heat:1},1,1/60);
    if(!i)close(hot.stress,.05);
  }
  assert.ok(hot.temp>100&&cold.temp<48);
  for(const front of [false,true]){
    close(acHeatGrip(front,48),1);
    assert.ok(acHeatGrip(front,24)<1&&acHeatGrip(front,125)<1);
  }
  const initial=hot.temp;
  for(let i=0;i<600;i++)hot.temp=acHeat(hot,0,0,{heat:1},1,1/60);
  assert.ok(hot.temp<initial&&hot.stress===0);
});
for(const model of ['ac','ac25']){
  const launch=speed=>approach(speed,model);
test(model+' holding gas, steering and Space changes the travel vector from rest to 200 km/h',()=>{
  for(const speed of [0,15,25,35,45,50,60,70,85,90,100,120,160,200]){
    const pair=[];
    for(const side of [-1,1]){
      const c=launch(speed);const x=c.x;
      hold(c,1,slide(side));
      assert.equal(c.cs,0);assert.equal(c.csRequest,0);close(c.steering,side);
      assert.ok(side*path(c)>7*rad&&side*(c.x-x)>(speed<25?.3:2.7),String(speed));
      if(speed>=40)assert.ok(-side*c.beta/rad>20);
      let lo=90,hi=0;
      for(let i=0;i<1080;i++){
        c.step(STEP,slide(side));
        lo=Math.min(lo,-side*c.beta/rad);hi=Math.max(hi,-side*c.beta/rad);
      }
      if(speed>=40)assert.ok(lo>15&&hi<46,[speed,lo,hi].join(' '));
      assert.ok(c.kmh>20&&c.u>0);
      pair.push([side*c.x,c.y,side*c.a,c.kmh,side*c.r,side*c.beta]);
    }
    pair[0].forEach((v,i)=>close(v,pair[1][i],1e-5));
  }
});
test(model+' releasing the lever and pressing opposite lock catches the slide, holding it transfers sides',()=>{
  for(const speed of [40,55,70,85,100,120])for(const side of [-1,1]){
    for(const hand of [0,1]){
      const c=hold(launch(speed),1.65,slide(side));
      const previous=path(c),nose=c.a;
      assert.ok(-c.beta*side>25*rad);
      for(let i=1;i<=540;i++){
        const steer=i<=169||hand?-side:0;
        c.step(STEP,{gas:1,hand,steer});
        if(steer)assert.equal(c.cs,0);
        if(i===108)assert.ok(side*c.r<0);
        assert.ok(Math.abs(c.beta)<50*rad);
      }
      if(hand){
        assert.ok(side*c.beta>23*rad&&side*angle(path(c)-previous)<-8*rad);
      }else{
        assert.ok(Math.abs(c.beta)<2*rad);
        assert.ok(Math.abs(angle(c.a-nose))<(speed<=90?6:16)*rad);
        assert.ok(side*angle(path(c)-previous)>12*rad);
      }
    }
  }
});
test(model+' neutrally releasing A/D countersteers proportionally and an immediate keypress takes priority',()=>{
  for(const speed of [70,90,110])for(const side of [-1,1]){
    const times=[];
    for(const level of [0,100,150]){
      const c=launch(speed);c.ac.CSAmt=level;
      hold(c,1.65,slide(side));
      assert.ok(-side*c.beta>32*rad);close(c.cs,0);
      let settle=0,peak=0;
      for(let i=1;i<=600;i++){
        c.step(STEP,{gas:1});peak=Math.max(peak,-side*c.cs);
        if(!settle&&Math.abs(c.beta)<3*rad)settle=i/360;
      }
      assert.ok(settle>0);times.push(settle);
      if(!level)close(peak,0);else assert.ok(peak>level*.005);
    }
    assert.ok(times[2]<times[1]&&times[1]<times[0]);
    const c=hold(launch(speed),1.65,slide(side));
    hold(c,.09,{gas:1});
    assert.ok(side*c.cs<-.1);
    c.step(STEP,{gas:1,steer:-side});close(c.cs,0);close(c.csRequest,0);
    c.reset(0,0,0);close(c.cs,0);close(c.steer,0);
  }
});
test(model+' raw, disabled, classic and legacy modes never add A-Chassis correction',()=>{
  for(const props of [{assist:'raw'},{driftAssist:false},{keyboard:'classic'},{roadModel:'street'}]){
    const c=hold(launch(70),1.65,slide());Object.assign(c,props);
    hold(c,.10,{gas:1});close(c.cs,0);close(c.csRequest,0);
  }
  const c=hold(launch(70),1.65,slide());
  c.step(STEP,{steer:.09,analog:true});assert.ok(c.cs<0);
  c.step(STEP,{steer:.1,analog:true});assert.equal(c.cs,0);
});
test(model+' a 0.2 s handbrake tap keeps the rear out without permanently locking it',()=>{
  for(const speed of [40,55,70,85,100,125])for(const side of [-1,1]){
    const c=hold(launch(speed),.20,slide(side));
    hold(c,1.80,{gas:1,steer:side});
    assert.equal(c.hand,0);assert.equal(c.handDemand,0);
    assert.ok(-side*c.beta>26*rad&&side*path(c)>30*rad&&c.gear>=1);
  }
});
}
test('34 real city turns clear the roads with separate, concurrent and sustained handbrake use',()=>{
  for(const side of [-1,1]){
    const moves=[...acBrakeFirst,...acOverlap].map(a=>sequence(a,side,{overlap:.08}));
    for(let index=0;index<acJunctions.length;index++)moves.push(heldTurn(index,side,28,'ac'));
    for(const q of moves){
      const r=replay(q,true,{roadModel:'ac'}),desc=q.name+' '+side+' '+JSON.stringify(r);
      assert.ok(!r.hits&&!r.spin&&!r.contact,desc);
      assert.ok(r.peak>30&&r.peak<44&&r.course>47&&Math.abs(r.end-90)<.2,desc);
      assert.ok(r.settled<.90&&r.slipAfter<.85&&r.points>80,desc);
      if(q.continuous){
        assert.ok(Math.abs(r.y+100)<.2&&side*(r.x-q.start[0])>36,desc);
        if(q.speed===99)assert.ok(r.points>1200&&r.duration>2.60&&r.slip>35,desc);
      }else assert.ok(r.duration>1.8&&r.points>525,desc);
    }
  }
});
