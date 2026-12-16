import {test} from 'node:test';
import assert from 'node:assert/strict';
import {World} from '../src/world.js';
import {cityMap} from '../map.mjs';
import {Session,startingOptions} from '../src/session.js';
import {Car,STEP,rad,presets} from '../src/physics.js';
import {buildSpec,factorySetup,setupFor} from '../src/chassis.js';
import {editions} from '../src/variants.js';
import {vehicleOptions,chooseCar} from '../src/garage.js';
import {saveData,serialize} from '../src/save.js';
import {purchase} from '../src/career.js';
import {actions,baseLayout,cleanBindings,keyInput,layouts,mapping} from '../src/controls.js';
import {replay} from './drift.mjs';
import {heldTurn} from './handbrake.mjs';

const world=new World(cityMap());
const ids=Object.keys(editions);
const near=(a,b,delta)=>assert.ok(Math.abs(a-b)<delta,a+' ~ '+b);
const settings=id=>({...startingOptions(),...vehicleOptions(id),traffic:false});
const bearing=c=>Math.atan2(c.vx,c.vy)/rad;
const drive=(c,seconds,controls,watch=()=>{})=>{
  for(let i=0;i<Math.round(seconds/STEP);i++){
    c.step(STEP,controls);watch(c);
  }
};
const launch=(id,k=0,mode='manual',gear=k<90?2:4)=>{
  const op=vehicleOptions(id);
  const c=new Car(op.tune,mode);c.configure(buildSpec(op.setup,{},null,id));c.reset(0,0,0);
  for(let i=0;i<21000&&c.kmh<k;i++){
    if(mode==='manual'&&c.gear<gear&&c.kmh>[0,41,74,80,133,183,231][c.gear])c.shift(c.gear+1);
    c.step(STEP,{gas:1});
  }
  assert.ok(c.kmh>=k);near(c.x,0,.001);near(c.beta,0,.001);return c;
};

test('all original factory settings fit their sliders, including overdrive and independent dampers',()=>{
  for(const id of ids){
    const v=editions[id],opts=vehicleOptions(id);
    for(const [k,n] of Object.entries(v.setup))assert.equal(factorySetup(id)[k],n,k);
    assert.deepEqual(saveData({settings:opts}).settings,{...startingOptions(),...opts});
    const spec=buildSpec(opts.setup,{},null,id);
    assert.equal(spec.inertia,v.inertia);assert.equal(spec.mass,v.mass);
    assert.ok(spec.ratios.slice(3).every((ratio,i)=>ratio<spec.ratios[i+2]));
  }
  assert.deepEqual(factorySetup('base'),setupFor());assert.deepEqual(editions.base.tune,presets.street);
});

test('old profiles, vehicle-specific service, paint, upgrades and slots survive parking and JSON export',()=>{
  const original={...startingOptions(),paint:6};delete original.edition;delete original.bindings.abs;
  original.bindings.gas='F2';
  const slot={tune:{...original.tune,power:107},setup:{...original.setup,gear3:1.55}};
  const g=saveData({settings:original,slots:[slot],records:{haru:{score:45}}});
  assert.equal(g.settings.edition,'base');assert.equal(g.settings.bindings.gas,'F2');
  assert.notEqual(g.settings.bindings.abs,'F2');
  purchase(g.player,'buy','ecu');g.player.state.fuel=8;g.player.state.frontHealth=74;
  const money=g.player.credits;
  assert.ok(chooseCar(g,'gt'));assert.equal(g.player.owned.ecu,1);assert.equal(g.player.fitted.ecu,0);
  assert.equal(g.player.state.fuel,44);assert.deepEqual(g.slots,[null,null,null]);
  g.player.state.rearTire='race';g.player.state.fuel=27;g.settings.rim=2;
  g.settings.wing=false;g.settings.tune.final=3.8;g.settings.setup.gear4=.967;
  g.slots[2]={tune:{...g.settings.tune},setup:{...g.settings.setup}};
  assert.ok(chooseCar(g,'rs'));g.player.state.engineHealth=86;
  assert.equal(g.settings.paint,3);assert.equal(g.player.state.rearTire,'road');
  const loaded=saveData(JSON.parse(serialize(g)));
  assert.equal(loaded.player.credits,money);assert.equal(loaded.records.haru.score,45);
  assert.equal(loaded.player.state.engineHealth,86);
  assert.ok(chooseCar(loaded,'base'));assert.equal(loaded.player.state.frontHealth,74);
  assert.equal(loaded.settings.paint,6);assert.equal(loaded.player.fitted.ecu,1);
  assert.equal(loaded.player.state.fuel,8);assert.deepEqual(loaded.slots[0],slot);
  assert.ok(chooseCar(loaded,'gt'));assert.equal(loaded.settings.wing,false);
  assert.equal(loaded.settings.rim,2);assert.equal(loaded.player.state.fuel,27);
  assert.equal(loaded.slots[2].setup.gear4,.967);assert.equal(loaded.player.state.rearTire,'race');
  assert.equal(loaded.settings.tune.final,3.8);
  assert.ok(chooseCar(loaded,'rs'));assert.equal(loaded.player.state.engineHealth,86);
  assert.equal(loaded.settings.bindings.gas,'F2');
});

test('invalid car ids and duplicate parked records cannot replace the active vehicle',()=>{
  const g=saveData({settings:{edition:'toString'},parked:{
    rs:{paint:100,setup:{gear4:1e5},state:{fuel:67},fitted:{ecu:9},slots:[{},1,'x',{}]},
    base:{state:{fuel:0}},notACar:{}
  }});
  assert.equal(g.settings.edition,'base');assert.equal(g.player.state.fuel,44);
  assert.deepEqual(Object.keys(g.parked),['rs']);
  for(const id of ['base','__proto__','constructor','invalid',null,[]])assert.equal(chooseCar(g,id),false);
  assert.ok(chooseCar(g,'rs'));assert.equal(g.settings.paint,7);
  assert.equal(g.player.fitted.ecu,0);assert.equal(g.settings.setup.gear4,1.32);
  assert.deepEqual(g.slots,[null,null,null]);
});

test('Touge keeps the newest A/D, holds W and Space independently and has no binding collisions',()=>{
  for(const layout of Object.keys(layouts)){
    const bindings=baseLayout(layout);
    assert.deepEqual(cleanBindings(layout,bindings),bindings);
    assert.equal(new Set(Object.values(bindings)).size,Object.keys(actions).length);
    assert.ok(Object.keys(actions).every(k=>k in bindings));
  }
  const options=saveData({settings:{layout:'hill'}}).settings,lookup=mapping(options);
  for(const [code,k] of Object.entries({KeyE:'up',KeyQ:'down',KeyM:'mode',KeyT:'tc',KeyY:'abs',
    ShiftLeft:'clutch',ShiftRight:'boost',KeyG:'data',Tab:'map'}))assert.equal(lookup[code],k);
  const held=new Set(['KeyW','KeyA','Space']);
  assert.equal(keyInput(held,lookup).steer,-1);held.add('KeyD');
  const v=keyInput(held,lookup);assert.equal(v.steer,1);assert.equal(v.gas,1);assert.equal(v.hand,1);
  held.delete('Space');assert.equal(keyInput(held,lookup).gas,1);assert.equal(keyInput(held,lookup).brake,0);
});

test('arcade brakes to a stop before reversing, releases at W, and never selects R during a drift',()=>{
  for(const id of ids){
    const c=launch(id,0,'auto');c.arcade=true;
    drive(c,1,{brake:1,hand:1});assert.equal(c.gear,1);
    drive(c,.25,{brake:1});assert.equal(c.gear,1);
    drive(c,1.2,{brake:1});assert.equal(c.gear,-1);assert.ok(c.u<-2);
    drive(c,.18,{gas:1});assert.equal(c.gear,-1);assert.ok(c.u<0);
    let speedWhenChanged=null;
    drive(c,6,{gas:1},c=>{if(c.gear===1&&speedWhenChanged===null)speedWhenChanged=c.speed});
    assert.ok(speedWhenChanged!==null&&speedWhenChanged<.15);assert.ok(c.kmh>60);
    drive(c,.4,{gas:1,hand:1,steer:1});assert.ok(c.vx>0);
    drive(c,7,{brake:1,hand:1,steer:1},c=>assert.ok(c.gear>0));
    const manual=launch(id);manual.arcade=true;drive(manual,1,{brake:1});assert.equal(manual.gear,1);
    const normal=launch(id,0,'auto');drive(normal,1,{brake:1});assert.equal(normal.gear,1);
  }
});

test('GT holds fourth above 200, RS runs shorter gearing and uses fifth by 192 km/h',()=>{
  for(const id of ['gt','rs']){
    const c=launch(id,165,'auto');
    assert.equal(c.gear,4);
    near(c.rpm,id==='gt'?4700:5320,100);
    const shifts=[];
    let before=c.gear;
    while(c.kmh<202&&c.distance<1600){
      c.step(STEP,{gas:1});
      if(c.gear!==before){shifts.push(c.kmh);before=c.gear}
      if(c.kmh>=192)assert.equal(c.gear,id==='gt'?4:5);
    }
    assert.ok(c.kmh>=202);assert.equal(shifts.length,id==='gt'?0:1);
    if(id==='rs')near(shifts[0],187,.15);
  }
});

test('same timed W, E, A/D and Space input makes a true right-angle turn from the city spawn in each car',()=>{
  for(const [id,speed,peak,exit] of [['base',99.13,37.99,89.96],['gt',96.09,35.45,89.19],['rs',99.99,43.74,90.05]]){
    for(const side of [-1,1])for(const overlap of [0,62]){
      const r=replay(heldTurn(7,side,overlap,'ac25'),true,settings(id));
      near(r.speed,speed,.05);near(r.peak,peak,.07);near(r.end,exit,.12);
      assert.ok(r.course>55&&r.points>1000&&!r.contact&&!r.spin&&r.hits===0);
    }
  }
});

test('at 70 km/h in second both GT and RS complete a 180 on the pad and keep separate turn summaries',()=>{
  const s=new Session(world,settings('base'));
  for(const [id,width,peak,time] of [['gt',33.419,35.177,4.064],['rs',30.267,46.072,4.028]]){
    for(const side of [-1,1]){
      Object.assign(s.options,vehicleOptions(id));s.start('practice');
      for(let i=0;i<4000&&s.car.kmh<70;i++){if(i===1080)s.shift(2);s.step({gas:1})}
      for(let i=0;i<360*6&&!s.trace.turn?.done;i++)s.step({gas:1,hand:1,steer:side});
      const t=s.trace.turn;
      assert.ok(t?.done&&Math.sign(t.sweep)===side);assert.equal(s.touches,0);
      near(t.entry,70,.05);near(t.peak,peak,.025);near(t.width,width,.025);near(t.time,time,.005);
      s.recover();assert.equal(s.trace.turn,null);assert.equal(s.practiceRuns[id],t);
    }
    s.start('free');
  }
  assert.ok(s.practiceRuns.rs.peak>s.practiceRuns.gt.peak+10);
  assert.ok(s.practiceRuns.rs.width<s.practiceRuns.gt.width-3);
  assert.equal(JSON.parse(serialize({player:s.player,settings:s.options,practiceRuns:s.practiceRuns})).practiceRuns,undefined);
});

test('GT and RS respond to gas + handbrake and to a separate foot-brake entry in both directions at speed',()=>{
  for(const k of [70,91,99,117,129,149,165]){
    for(const side of [-1,1])for(const brake of [true,false]){
      const peaks=[];
      for(const id of ['gt','rs']){
        const c=launch(id,k);let peak=0,spin=false;
        const run=(t,input)=>drive(c,t,input,c=>{peak=Math.max(peak,Math.abs(c.slideAngle/rad));spin||=c.u<=0});
        run(.41,{steer:side,hand:1,gas:+!brake,brake:+brake});
        assert.ok(side*bearing(c)>2.7&&side*c.x>.25);
        run(.64,{steer:side,gas:1});assert.ok(c.x*side>3&&bearing(c)*side>8);
        run(.38,{steer:-side,gas:1});run(1.67,{gas:1});
        assert.ok(!spin&&peak<55&&Math.abs(c.slideAngle/rad)<1&&bearing(c)*side>15);
        peaks.push(peak);
      }
      assert.ok(peaks[1]>peaks[0]+5);
    }
  }
});

test('short lever pull before steering still turns the path, with and without a pause before the throttle',()=>{
  for(const id of ids)for(const k of [40,70,117,165])for(const steer of [-1,1]){
    for(const delay of [0,.18]){
      const c=launch(id,k,'manual',k<48?1:k<90?2:k<130?3:4);
      drive(c,.24,{brake:1});drive(c,.27,{brake:1,hand:1});drive(c,delay,{});
      drive(c,.84,{gas:1,steer});
      assert.ok(c.x*steer>2.1&&bearing(c)*steer>9);
      drive(c,.38,{gas:1,steer:-steer});drive(c,2,{gas:1});
      assert.ok(c.u>0&&Math.abs(c.slideAngle/rad)<2.5);
    }
  }
});

test('162 open-pad starts and rolls through 200 km/h in both automatic and manual gearboxes turn and recover',()=>{
  const speeds=[0,15,20,25,30,35,40,45,50,55,60,65,70,75,80,90,100,110,120,130,140,150,160,170,180,190,200];
  for(const id of ids)for(const mode of ['manual','auto'])for(const [i,k] of speeds.entries()){
    const c=launch(id,k,mode,k<41?1:k<91?2:k<126?3:k<158?4:5);
    const side=i%2?1:-1,desc=[id,mode,k,side].join(' '),lever={gas:1,hand:1,steer:side};
    let peak=0,minU=Infinity;
    const monitor=car=>{peak=Math.max(peak,Math.abs(car.slideAngle/rad));minU=Math.min(minU,car.u)};
    drive(c,1,lever,monitor);
    assert.ok(side*c.x>(k<25?.3:2.6)&&side*bearing(c)>6.8,desc);
    drive(c,.45,lever,monitor);drive(c,.37,{gas:1,steer:-side},monitor);drive(c,1.8,{gas:1},monitor);
    assert.ok(minU>-.5&&peak<65&&Math.abs(c.slideAngle/rad)<1,desc);
  }
});
