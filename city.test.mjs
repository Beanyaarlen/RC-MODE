import test from 'node:test';
import assert from 'node:assert/strict';
import {World,dir,dist,isPad} from '../src/world.js';
import {Car,STEP,rad,presets} from '../src/physics.js';
import {cityMap} from '../map.mjs';
import {Session,startingOptions} from '../src/session.js';
import {destinations,locations,customPoint,interaction} from '../src/city.js';
import {network,instructions} from '../src/navigation.js';
import {events,eventIds,career,progress,reward,claimBonuses,estimate,purchase,fit,level,payRace,needs,rescue} from '../src/career.js';
import {tankSeconds,tank,emptyState,setupFor} from '../src/chassis.js';
import {saveData,serialize} from '../src/save.js';
const w=new World(cityMap()),graph=network(w);
function run(opts={},player=career()){
  const o=Object.assign(startingOptions(),{traffic:false},opts);
  return new Session(w,o,{},()=>{},player);
}
function ticks(s,t,input={}){for(let i=0;i<Math.round(t/STEP);i++)s.step(input)}
test('all road graph components connect, GPS routes and delivery endpoints stay on driveable surfaces',()=>{
  const c=new Car();
  function free(pt,heading){
    c.reset(pt[0],pt[1],heading);const nearest=w.nearestRoad(...pt);
    assert.ok(isPad(...pt)||nearest.d<=nearest.s.road.r+.1,'off road '+pt.join(' '));
    w.collide(c);assert.ok(!c.contact,'collides '+pt.join(' '));
  }
  const from=[29.34,-236],dest=graph.destination(from);
  assert.ok(dest.cost.every(Number.isFinite));
  assert.equal(destinations.length,new Set(destinations.map(p=>p.id)).size);
  for(const id of eventIds)assert.ok(destinations.find(x=>x.event===id));
  const pairs=new Set();
  for(const d of destinations){
    free(d.pos,d.pos[2]||0);
    if(d.end)free(d.end,0);
    const plan=graph.destination(d.pos);
    for(const other of destinations){
      if(other===d)continue;
      const path=graph.route(other.pos,plan),info=instructions(path,0);
      assert.ok(info.distance>=dist(d.pos,other.pos)-.001&&info.distance<3400);
      for(let i=1;i<path.length;i++){
        const a=path[i-1],b=path[i],n=Math.ceil(dist(a,b)/2.2),az=dir(a,b);
        const id=a.join(',')+'/'+b.join(',');
        if(pairs.has(id))continue;
        pairs.add(id);
        for(let k=0;k<n;k++)free([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n],az);
      }
    }
  }
  const custom=customPoint(w,80,14);
  assert.ok(w.nearestRoad(...custom.pos).d<.001);
  assert.equal(instructions([[0,0],[0,8],[0,65],[50,65]],0).turn.side,1);
  assert.equal(instructions([[0,0],[0,8],[0,65],[-50,65]],0).turn.side,-1);
  assert.equal(instructions([[0,0],[0,-70]],0).turn.side,2);
});
test('all city services can be selected while stopped, travel to arbitrary locations reroutes automatically',()=>{
  const s=run(),p=s.player;
  for(const d of destinations.filter(d=>d.fuel||d.property||d.end||d.event)){
    s.start('free',[d.pos[0],d.pos[1],0]);ticks(s,.22);assert.equal(s.city.near?.id,d.id);
    assert.ok(interaction(p,d));assert.equal(s.touches,0);
  }
  s.start('free');s.city.route(locations.job2);const before=s.city.gps.distance;
  s.car.reset(32,272,0);ticks(s,.4);assert.ok(s.city.gps.distance>before);
  s.city.route(customPoint(w,32,272));ticks(s,.2);assert.equal(s.city.active,null);
});
test('property upgrades unlock income, discounted tyres and recover the selected home',()=>{
  const p=career({credits:15000});const price=estimate(p,'front','road');
  assert.equal(purchase(p,'property','garage'),'');assert.equal(purchase(p,'property','warehouse'),'');
  assert.ok(estimate(p,'front','road')<price);assert.notEqual(purchase(p,'property','garage'),'');
  p.home='warehouse';const s=run({},p);
  p.meters=992;ticks(s,3,{gas:1});assert.equal(p.profit,85);
  p.home='warehouse';assert.equal(career(p).home,'warehouse');
  p.home='loft';assert.equal(career(p).home,'home');
});
test('economy validates funds, parts, lower tiers, refills, charge limits and repairs',()=>{
  const p=career({credits:0});
  assert.notEqual(purchase(p,'buy','ecu'),'');assert.equal(p.fitted.ecu,0);assert.equal(p.credits,0);
  assert.equal(fit(p,'gearbox',2),false);assert.notEqual(purchase(p,'buy','toString'),'');
  reward(p,16500,185);assert.equal(level(p.xp),2);
  const cost=estimate(p,'buy','gearbox');
  assert.equal(purchase(p,'buy','gearbox'),'');assert.equal(p.credits,16500-cost);
  assert.equal(purchase(p,'buy','gearbox'),'');assert.notEqual(purchase(p,'buy','gearbox'),'');
  assert.equal(fit(p,'gearbox',1),true);assert.equal(p.fitted.gearbox,1);assert.equal(p.owned.gearbox,2);
  purchase(p,'buy','bottle');assert.equal(tankSeconds(p),8);purchase(p,'nitro');assert.equal(p.state.nitro,8);
  fit(p,'bottle',0);assert.equal(p.state.nitro,6);
  p.state.fuel=31;assert.equal(estimate(p,'top'),30);purchase(p,'top');assert.equal(p.state.fuel,36);
  assert.equal(estimate(p,'fuel','race'),8*12+36*6);purchase(p,'fuel','race');
  assert.equal(p.state.fuel,tank);assert.equal(p.state.blend,'race');
  p.state.engineHealth=31;purchase(p,'repair');assert.equal(p.state.engineHealth,100);
  assert.equal(purchase(p,'rear','slide'),'');assert.equal(p.state.rearTire,'slide');
  const last=p.credits;assert.notEqual(purchase(p,'rear','slide'),'');assert.equal(p.credits,last);
});
test('empty fuel never strands a player with zero credits and practice never drains an owned car',()=>{
  const p=career({credits:0,state:{fuel:.00001,frontHealth:.1,nitro:.001}});
  const s=run({},p);ticks(s,1,{gas:1});assert.equal(p.state.fuel,0);assert.ok(s.car.stalled);
  assert.ok(rescue(p));assert.equal(p.state.fuel,3);s.setOptions();
  assert.equal(s.car.stalled,false);ticks(s,2,{gas:1});assert.ok(s.car.kmh>15);
  assert.equal(rescue(p),false);
  const before={...p.state},distance=p.distance;
  s.start('practice');ticks(s,4,{gas:1,boost:1});assert.equal(s.car.state.fuel>40,true);
  assert.deepEqual(p.state,before);assert.equal(p.distance,distance);
  s.start('free');assert.equal(s.car.state,p.state);
});
test('automatic tyre service charges once for each low axle and can be disabled',()=>{
  const p=career({state:{frontHealth:17,rearHealth:16}});
  const s=run({replaceTires:true},p);
  for(const wheel of s.car.wheels)wheel.temp=124;
  ticks(s,.1);
  assert.deepEqual(s.car.wheels.map(w=>w.temp),[36,36,36,36]);
  assert.equal(p.credits,3200-560);
  assert.equal(p.state.rearHealth,100);assert.equal(p.state.frontHealth,100);
  s.options.replaceTires=false;p.state.frontHealth=4;ticks(s,12);assert.equal(p.state.frontHealth,4);
});
test('a short boost and the last fraction of a nitro charge are consumed exactly once',()=>{
  const s=run({transmission:'auto'}),c=s.car;
  ticks(s,5.4,{gas:1});
  assert.ok(c.u>12&&c.coupling>.6);
  const full=c.state.nitro;
  s.step({gas:1,boost:1});
  const dose=c.nitroFlow*STEP;
  assert.ok(dose>0);
  ticks(s,.1,{gas:1});
  assert.ok(Math.abs(full-c.state.nitro-dose)<1e-10);
  c.state.nitro=.00001;
  s.step({gas:1,boost:1});assert.ok(c.nitroFlow>0);
  assert.ok(c.state.nitro<1e-10);
  s.step({gas:1,boost:1});assert.ok(c.nitroFlow<1e-10);
  assert.ok(c.state.nitro>=0);
});
test('local music selection expires on reload without substituting a different station',()=>{
  const settings=startingOptions();
  for(const id of [1,2,3]){
    settings.radio=id;
    assert.equal(saveData({settings}).settings.radio,id===3?0:id);
  }
});
test('a delivery uses its route, expires, takes impact damage and rewards only at a low arrival speed',()=>{
  const s=run(),p=s.player,d=locations.job0;
  assert.equal(s.city.begin(d),false);
  s.start('free',d.pos);assert.ok(s.city.begin(d));assert.equal(s.city.active.name,d.to);
  assert.ok(s.city.gps.distance>600);s.city.route(locations.job2);assert.ok(s.city.active.drop);
  s.city.tick(.1,5);assert.ok(s.city.job.health<100);
  const cash=p.credits;
  s.car.reset(...d.end,0);s.car.u=9;s.city.nearby();assert.equal(p.credits,cash);
  s.car.u=0;s.city.nearby();assert.ok(!s.city.job);assert.ok(p.credits>cash);assert.equal(p.delivery,1);
  const paid=p.credits;s.city.finishJob(true);assert.equal(p.credits,paid);
  s.start('free',d.pos);s.city.begin(d);s.city.tick(d.limit+.3,0);assert.ok(!s.city.job);assert.equal(p.credits,paid);
  s.city.begin(d);s.city.tick(.01,55);assert.equal(s.city.job,null);assert.equal(p.delivery,1);
});
test('a customer Kaze is independent of the owned car, including cancelling and failing a contract',()=>{
  const s=run(),p=s.player;
  purchase(p,'buy','ecu');purchase(p,'rear','race');
  const before={...p.state};
  for(const id of ['job4','job5']){
    const d=locations[id];s.start('free',d.pos);
    assert.ok(s.city.begin(d));assert.notEqual(s.car.state,p.state);assert.equal(s.car.spec.torque,1);
    ticks(s,2,{gas:1});assert.deepEqual(p.state,before);s.city.cancel();assert.equal(s.car.state,p.state);
    assert.ok(s.car.spec.torque>1);
    s.start('free',d.pos);s.city.begin(d);s.city.tick(.1,40);assert.equal(s.car.state,p.state);
    s.start('free',d.pos);s.city.begin(d);s.car.reset(...d.end,0);s.city.nearby();
    assert.equal(s.car.state,p.state);assert.deepEqual(p.state,before);
  }
  assert.equal(p.fleet,2);assert.equal(p.delivery,2);
});
test('radars need speed and a new personal best, stamps cannot be duplicated, overtaking needs a clean pass',()=>{
  const s=run(),p=s.player;let cash=p.credits;
  const radar=locations.radar0;s.start('free',radar.pos);
  s.car.u=120/3.6;s.city.nearby();assert.equal(p.cameras.radar0,120);assert.ok(p.credits>cash);
  cash=p.credits;s.city.nearby();assert.equal(cash,p.credits);
  s.start('free',radar.pos);s.car.u=115/3.6;s.city.nearby();assert.equal(cash,p.credits);
  for(let i=0;i<8;i++){
    const d=locations['stamp'+i];s.start('free',[...d.pos,0]);s.city.nearby();cash=p.credits;
    s.city.nearby();assert.equal(cash,p.credits);
  }
  assert.equal(Object.keys(p.stamps).length,8);assert.equal(p.earned.sakura,1);
  const other={x:32,y:0,a:0,sin:0,cos:1,speed:8};
  s.traffic.cars=[other];
  const pass=offset=>{
    const c=s.car;c.reset(32+offset,-8,0);c.u=18;
    for(const y of [-8,-1,0,1,6]){c.y=y;s.city.overtake(c)}
  };
  pass(1);assert.equal(p.passes,0);pass(3.2);assert.equal(p.passes,1);
});
test('personal top five and club progression respect scoring direction, wins, and one-time grants',()=>{
  const p=career();assert.deepEqual(needs(p,'circuit'),['drag']);
  payRace(p,'drag',{score:14.94,place:2,medal:'Perak'});
  assert.deepEqual(needs(p,'circuit'),['drag']);
  for(const [i,id] of ['drag','circuit','duel','elite'].entries()){
    assert.equal(needs(p,id).length,0);
    const x=payRace(p,id,{score:13+i,place:1,medal:'Emas',clean:true});
    assert.ok(x.first);assert.ok(x.paid>events[id].prize);
  }
  assert.equal(p.cups.night,1);assert.deepEqual(claimBonuses(p),[]);
  for(const n of [920,4200,370,820,6200,4000,170])payRace(p,'drift',{score:n,medal:'Perunggu'});
  assert.deepEqual(p.leader.drift.map(x=>x.score),[6200,4200,4000,920,820]);
  assert.deepEqual(p.leader.drag.map(x=>x.score),[13,14.94]);
  progress(p,'delivery',1);assert.ok(claimBonuses(p).length);assert.deepEqual(claimBonuses(p),[]);
  assert.equal(p.daily.paid.delivery,1);assert.equal(career(p,20000505).daily.paid.delivery,undefined);
});
test('save migration retains 1.2 settings and best laps, validates arbitrary data, and round-trips 2.0 state',()=>{
  const old=saveData({settings:{paint:5,keyboard:'fast',tune:{power:107}},records:{sprint:{score:137,trail:[11,22,33]}}});
  assert.equal(old.settings.paint,5);assert.equal(old.settings.tune.power,107);assert.equal(old.settings.layout,'street');
  assert.deepEqual(old.records.sprint.trail,[11,22,33]);assert.equal(old.player.state.fuel,44);
  const bad=saveData({settings:{layout:'hack',bindings:{gas:'<script>'},setup:{gear1:-10}},
    player:{home:'__proto__',fitted:{turbo:2},credits:-10,state:{nitro:12345,fuel:Infinity,frontTire:'valueOf',blend:'xx'}},
    records:{gym:{score:10,trail:['bad',32,32]}}});
  assert.equal(bad.player.home,'home');assert.equal(bad.player.credits,0);assert.equal(bad.player.fitted.turbo,0);
  assert.deepEqual(bad.player.state,emptyState());assert.equal(bad.settings.bindings.gas,'KeyW');assert.equal(bad.records.gym.trail,null);
  const slot={tune:{...presets.drift},setup:setupFor({frontPsi:36})};
  old.slots[1]=slot;purchase(old.player,'buy','turbo');old.player.state.fuel=11.42;
  const data=saveData(JSON.parse(serialize(old)));
  assert.equal(data.player.state.fuel,11.42);assert.deepEqual(data.slots[1],slot);assert.equal(data.player.fitted.turbo,1);
});
