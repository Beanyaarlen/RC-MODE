import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Car,STEP,presets,rad,angle} from '../src/physics.js';
import {keyInput,baseLayout,mapping} from '../src/controls.js';
import {sequence,replay,streetBrakeFirst,streetOverlap,streetBrakeFirst22,streetOverlap22} from './drift.mjs';
import {saveData} from '../src/save.js';
import {startingOptions} from '../src/session.js';
import {heldTurn,junctions,junctions22} from './handbrake.mjs';
import {patchForce,LAT_PEAK,LONG_PEAK} from '../src/road-control.js';

const lookup=mapping({layout:'street',bindings:baseLayout('street')});
const direction=side=>side<0?'KeyA':'KeyD';
const keys=(...codes)=>keyInput(new Set(codes),lookup);
const throttle=keys('KeyW');
const slide=side=>keys('KeyW',direction(side),'Space');
function drive(c,duration,input){
  for(let i=0;i<Math.round(duration/STEP);i++)c.step(STEP,input);
}
function launch(kmh,{model='street',preset='street',transmission='manual',assist='sport'}={}){
  const c=new Car(presets[preset],transmission,assist);c.roadModel=model;
  for(let i=0;i<10000&&c.kmh<kmh;i++){
    if(transmission==='manual'&&c.kmh>[0,44,89,124,151,190,210][c.gear])c.shift(c.gear+1);
    c.step(STEP,throttle);
  }
  assert.ok(c.kmh>=kmh);
  return c;
}
const course=c=>Math.atan2(c.vx,c.vy);
const offset=(c,x,y,a)=>(c.x-x)*Math.cos(a)-(c.y-y)*Math.sin(a);
for(const model of ['street22','street'])test(model+' W, A/D and Space turn the path in both directions from rest through 200 km/h',()=>{
  const old=model==='street22';
  for(const side of [-1,1])for(const kmh of [0,5,10,20,25,30,35,40,45,50,60,70,80,90,100,120,140,160,180,200]){
    const c=launch(kmh,{model}),input=slide(side);
    drive(c,.3,input);
    if(kmh>=20)assert.ok(side*c.x>.19 && side*course(c)>1.7*rad,kmh);
    drive(c,.7,input);
    const min=kmh>=30?3:kmh>=10?2:kmh>=5?1:.3;
    const ctx=JSON.stringify({side,kmh,x:c.x,course:course(c)/rad,slip:c.beta/rad});
    assert.ok(side*c.x>min&&side*course(c)>7*rad,ctx);
    assert.equal(c.steerInput,side);assert.equal(c.hand,1);assert.equal(c.gas,1);
    assert.equal(c.brake,0);
    if(kmh>=40)assert.ok(old? -side*c.beta>16*rad&&-side*c.beta<33*rad : -side*c.beta>32*rad&&-side*c.beta<43*rad,ctx);
  }
});
test('repeated complaint: W remains down, comparison against the same steering and handbrake in 2.0',()=>{
  for(const side of [-1,1])for(const kmh of [50,70,90,120,150]){
    const old=launch(kmh,{model:'yoru2'}),next=launch(kmh);
    const input=slide(side);
    // Different launch controllers reach the requested speed on different
    // ticks. Require both unmodified approaches within one acceleration step.
    const legacy=launch(kmh,{model:'street21'});
    assert.equal(old.kmh,legacy.kmh);
    assert.ok(Math.abs(old.kmh-next.kmh)<.06&&Math.abs(next.kmh-kmh)<.06);
    drive(old,1,input);drive(next,1,input);
    const dx=side*next.x,base=side*old.x;
    assert.ok(dx>base*1.55&&side*course(next)>side*course(old)*1.4,
      JSON.stringify({kmh,base,dx}));
    assert.ok(next.coupling>.75&&next.driveTorque>0&&old.coupling===0);
    if(side<0)console.log(kmh,'km/h, 1 s, left, 2.0 / Street, metres',
      base.toFixed(2),dx.toFixed(2),'travel degrees',
      (-course(old)/rad).toFixed(1),(-course(next)/rad).toFixed(1));
  }
});
for(const model of ['street22','street'])test(model+' steer before, with or after Space, including held throttle, light assist and automatic',()=>{
  const old=model==='street22';
  for(const side of [-1,1])for(const kmh of [40,70,110,145]){
    for(const options of [{},{transmission:'auto'},{assist:'light'},{assist:'safe'},{preset:'drift'},{preset:'grip'}]){
      for(const held of [['KeyW','Space'],['KeyW',direction(side)],['KeyW']]){
        const c=launch(kmh,{...options,model});
        drive(c,.37,keys(...held));
        const {x,y}=c,a=course(c);
        drive(c,1,slide(side));
        const travel=side*angle(course(c)-a)/rad,dx=side*offset(c,x,y,a);
        assert.ok(dx>(old?2.5:3.2)&&travel>(old?7.5:10)&&Math.abs(c.beta)<(old?40:47)*rad,
          JSON.stringify({side,kmh,options,held,travel,dx,slip:c.beta/rad}));
        assert.ok(c.kmh>kmh*(old?.5:.79));
      }
    }
  }
});
test('rear lock initiates a slide, then the rear tyres regain drive with Space still held',()=>{
  for(const kmh of [45,70,100,130]){
    const c=launch(kmh),input=slide(-1);
    let lock=0,pressure=0,powered=0;
    for(let i=0;i<720;i++){
      c.step(STEP,input);lock=Math.min(lock,c.rearSpin);
      pressure=Math.max(pressure,c.handDemand);
      if(i>=180&&c.coupling>.65&&c.driveTorque>0)powered++;
    }
    assert.ok(lock<-.75&&pressure>.72&&powered>440);
    assert.ok(c.handDemand>0&&c.handDemand<.15&&c.hand===1);
    assert.ok(c.wheels.slice(0,2).every(w=>w.spin>0));
    c.reset(0,0,0);
    assert.equal(c.driftAid+c.handTime+c.handRelease+c.handDemand+c.turnBrake+c.driftCut,0);
  }
});
for(const model of ['street22','street'])test(model+' a long slide remains powered and can be caught by releasing Space and applying opposite lock',()=>{
  const old=model==='street22';
  for(const side of [-1,1])for(const kmh of [50,70,90]){
    const c=launch(kmh,{model});
    drive(c,12,slide(side));
    assert.ok(c.kmh>36&&c.kmh<kmh+6&&-side*c.beta>(old?14:35)*rad&&-side*c.beta<(old?34:41)*rad);
    drive(c,.47,keys('KeyW',direction(-side)));drive(c,.8,throttle);
    assert.ok(Math.abs(c.beta)<3*rad&&Math.abs(c.r)<.11);
  }
});
for(const model of ['street22','street'])test(model+' holding Space through opposite lock reverses both yaw and actual lateral acceleration',()=>{
  const old=model==='street22';
  for(const side of [-1,1])for(const kmh of [40,50,70,90,120,150,180]){
    const c=launch(kmh,{model});
    drive(c,1.7,slide(side));
    const a=course(c),input=keys('KeyW','Space',direction(side),direction(-side));
    let nose=0,force=0,max=0;
    for(let i=1;i<=540;i++){
      c.step(STEP,input);max=Math.max(max,Math.abs(c.beta));
      if(!nose&&c.r*side<0)nose=i*STEP;
      if(!force&&c.ay*side<-.8)force=i*STEP;
    }
    assert.ok(nose>0&&nose<.2&&force>nose&&force<.62);
    assert.ok(max<(old?38:46)*rad&&side*angle(course(c)-a)<(old?-4:-9)*rad);
    assert.equal(c.hand,1);assert.equal(c.gas,1);
  }
});
test('Space without steering still locks the rear wheels, independent of foot brake and gas',()=>{
  for(const gas of [0,1])for(const brake of [0,1]){
    const c=launch(70);
    drive(c,.8,{gas,brake,hand:1});
    assert.equal(c.handDemand,1);assert.equal(c.handRelease,0);assert.equal(c.coupling,0);
    assert.equal(c.driveTorque,0);assert.equal(c.a,0);assert.equal(c.x,0);
    assert.ok(c.kmh<65&&c.rearSpin<-.8);
  }
});
test('lifting off the throttle with the handbrake held cannot pull the car along on idle torque',()=>{
  for(const kmh of [10,30,50,70,100])for(const side of [-1,1]){
    const c=launch(kmh);
    drive(c,1.55,slide(side));
    const input=keys(direction(side),'Space');
    drive(c,10,input);
    assert.equal(c.kmh,0);assert.equal(c.coupling,0);assert.equal(c.handDemand,1);
    const atRest=c.distance;
    drive(c,1,input);
    assert.equal(c.distance,atRest);
  }
});
for(const model of ['street22','street'])test(model+' Street handles a tap after S and overlapping foot and hand brakes, on actual city roads',()=>{
  const old=model==='street22';
  const approaches=old?[...streetBrakeFirst22,...streetOverlap22]:[...streetBrakeFirst,...streetOverlap];
  for(const a of approaches)for(const side of [-1,1]){
    const r=replay(sequence(a,side),true,{roadModel:model});
    assert.ok(!r.spin&&!r.contact&&!r.hits,JSON.stringify(r));
    if(!old){
      assert.ok(r.course>57&&r.course<75&&r.slip>17&&r.peak>32&&r.peak<38,JSON.stringify(r));
      assert.ok(r.settled<.75&&r.slipAfter<.8&&Math.abs(r.end-90)<.25);
      assert.ok(r.duration>1.7&&r.points>450);
      continue;
    }
    assert.ok(r.course>65&&r.course<75&&r.slip>15&&r.peak<27);
    assert.ok(r.settled<.7&&r.slipAfter<1.5&&Math.abs(r.end-90)<1);
    assert.ok(r.duration>1.8&&r.points>400);
  }
});
for(const model of ['street22','street'])test(model+' Street takes the junction in both directions under continuous gas and handbrake',()=>{
  const old=model==='street22';
  for(const [index] of (old?junctions22:junctions).entries())for(const side of [-1,1]){
    const q=heldTurn(index,side,27,model),r=replay(q,true,{roadModel:model});
    assert.ok(Math.abs(r.speed-q.speed)<1);
    assert.ok(!r.spin&&!r.contact&&!r.hits,JSON.stringify(r));
    assert.ok(Math.abs(r.end-90)<1&&Math.abs(r.y+100)<1);
    assert.ok(side*(r.x-q.start[0])>35&&r.points>30);
    if(!old){
      assert.ok(r.slip>28&&r.slip<40&&r.peak<42&&r.slipAfter<1,JSON.stringify(r));
      assert.ok(Math.abs(r.end-90)<.25&&r.points>125);
      if(q.start[1]===-236)assert.ok(r.points>1200&&r.duration>2.6&&side*(r.x-q.start[0])>79);
      continue;
    }
    if(q.speed>=46)assert.ok(r.slip>15&&r.slip<32&&r.slipAfter<2);
    if(q.start[1]===-236)assert.ok(r.points>900&&r.duration>2.5&&side*(r.x-q.start[0])>95);
  }
});
for(const model of ['street22','street'])test(model+' staying in first and hitting the limiter still allows a powered turn on the wet road',()=>{
  const old=model==='street22';
  for(const preset of ['street','drift','grip'])for(const assist of ['sport','light','safe']){
    const c=launch(0,{model,preset,assist});
    drive(c,8,throttle);
    assert.equal(c.gear,1);assert.ok(c.kmh>60);
    drive(c,1,slide(1));
    assert.ok(c.x>3.6&&course(c)>25*rad);
    drive(c,2,slide(1));
    assert.ok(c.beta< -(old?12:15)*rad && c.beta> -(old?36:45)*rad);
    drive(c,.46,keys('KeyW','KeyA'));drive(c,1,throttle);
    assert.ok(Math.abs(c.beta)<3*rad&&!c.stalled);
  }
});
test('a worn set of tyres still turns under handbrake but has less lateral grip',()=>{
  for(const side of [-1,1]){
    const testPair=[10,100].map(health=>{
      const c=launch(85);c.state.frontHealth=c.state.rearHealth=health;
      drive(c,1,slide(side));
      assert.ok(side*c.x>3&&side*course(c)>16*rad&&-side*c.beta>14*rad);
      return side*c.x;
    });
    assert.ok(testPair[0]<testPair[1]-.25);
  }
});
test('foot brake, handbrake and steering share the road without cancelling the steering request',()=>{
  for(const side of [-1,1])for(const kmh of [40,70,100,140]){
    const foot=keys('KeyW',direction(side),'KeyS');
    for(const input of [foot,{...foot,hand:1}]){
      const c=launch(kmh);
      drive(c,1,input);
      assert.equal(c.steerInput,side);assert.equal(c.brake,1);assert.equal(c.hand,input.hand);
      assert.ok(side*c.x>2.4&&side*course(c)>8*rad&&c.kmh<kmh-5);
    }
  }
});
test('a pre-2.1 save gets A-Chassis without discarding custom keys, transmission, credits or records',()=>{
  const settings=startingOptions();
  delete settings.roadModel;
  settings.bindings.hand='KeyJ';settings.bindings.hazard='Space';
  settings.transmission='auto';settings.paint=4;
  const data=saveData({settings,v:2,player:{credits:4765},records:{drift:{score:4523}}});
  assert.equal(data.settings.roadModel,'ac25');
  assert.equal(data.settings.transmission,'auto');assert.equal(data.settings.paint,4);
  assert.equal(data.records.drift.score,4523);assert.equal(data.player.credits,4765);
  const input=keyInput(new Set(['KeyW','KeyA','KeyJ']),mapping(data.settings));
  assert.deepEqual(input,slide(-1));
  const c=launch(70,{transmission:data.settings.transmission});drive(c,1,input);
  assert.ok(c.x< -3.5&&course(c)< -20*rad);
  data.settings.roadModel='yoru2';assert.equal(saveData(data).settings.roadModel,'yoru2');
  data.settings.roadModel='unsupported';assert.equal(saveData(data).settings.roadModel,'ac25');
});
test('the contact patch never exceeds the combined longitudinal and lateral budget',()=>{
  for(const speed of [null,5,13,20,45])for(const load of [200,500,2000,4000,7430])for(let i=-24;i<=24;i++)for(let j=-32;j<=32;j++){
    const x=i*.4,y=j*.32,w={alpha:y/9};
    patchForce(w,Math.hypot(x,y),x,y,load,speed!==null,speed);
    assert.ok(Math.hypot(w.longForce/LONG_PEAK,w.latForce/LAT_PEAK)<=load+1e-8);
    assert.ok(w.longForce*x>=0&&w.latForce*y>=0);
  }
});
