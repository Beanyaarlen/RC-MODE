import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cityMap} from '../map.mjs';
import {World,dist} from '../src/world.js';
import {Session,startingOptions} from '../src/session.js';
import {destinations} from '../src/city.js';
import {presets,STEP,angle} from '../src/physics.js';
import {Pilot} from '../src/racing.js';
import {events,purse} from '../src/career.js';
import {drive} from './drive.mjs';

const world=new World(cityMap());
const hold=(s,seconds,cmd={})=>{
  for(let i=0;i<Math.round(seconds/STEP);i++)s.step(cmd);
};
test('all six delivery routes finish with traffic, using the road plan and vehicle physics',()=>{
  for(const d of destinations.filter(d=>d.end)){
    const s=new Session(world,{...startingOptions(),transmission:'auto',traffic:true});
    s.start('free',d.pos);
    assert.ok(s.city.begin(d));
    const route=s.city.gps.path;
    const track=route.filter((p,i)=>i===0||i===route.length-1||dist(p,route[0])>19&&dist(p,route.at(-1))>12);
    const pilot=new Pilot(track,28),c=s.car;
    let input={};
    for(let i=0;i<=d.limit*360&&s.city.job;i++){
      if(i%9===0){
        const gap=Math.hypot(c.x-d.end[0],c.y-d.end[1]);
        input=pilot.control(c,-1,Math.sqrt(11*Math.max(0,gap-4)));
      }
      s.step(input);
    }
    console.log(d.id,d.name,'time',s.elapsed.toFixed(1),'limit',d.limit,'impacts',s.touches);
    assert.equal(s.player.delivery,1,d.name);
    assert.ok(s.elapsed<d.limit);
    assert.equal(s.touches,0);
    assert.equal(s.city.active,null);
    assert.equal(s.car.state,s.player.state);
  }
});
test('a 402 m drag uses working timed starts, gear changes, live rivals and just one prize',()=>{
  const s=new Session(world,{...startingOptions(),transmission:'auto'});s.start('drag');
  assert.equal(s.rivals.length,1);assert.ok(Math.abs(s.course.length-402.336)<1e-6);
  const input={gas:1,boost:1};
  hold(s,2.95,input);assert.equal(s.car.kmh,0);assert.equal(s.rivals[0].gate,0);
  hold(s,20,input);
  assert.ok(s.ended);assert.equal(s.place,1);assert.equal(s.gate,s.course.gates.length);
  assert.ok(s.launch>0&&s.launch<.6);assert.ok(s.car.distance>402&&s.car.distance<403);
  assert.equal(s.player.wins.drag,1);assert.ok(s.result.paid>=purse('drag'));
  const credits=s.player.credits;s.finish();s.step(input);
  assert.equal(s.player.credits,credits);
});
test('recovery in a local race costs real time while the opponent continues',()=>{
  const s=new Session(world);s.start('duel');hold(s,5,{gas:1});
  s.recover();const rival=s.rivals[0].car,lead=rival.distance;
  hold(s,2.6,{gas:1});assert.equal(s.car.kmh,0);assert.ok(rival.distance>lead);
  assert.ok(s.hold>0);assert.equal(s.penalty,3);assert.equal(s.clock,s.elapsed);
  hold(s,1.2,{gas:1});assert.ok(s.car.kmh>1);
});
test('slalom, duel, two-lap circuit and elite race are reachable with simulated steering and no warps',()=>{
  for(const [id,max] of [['gym',18],['duel',26],['circuit',32],['elite',32]]){
    const s=drive(id,{max});assert.ok(s.ended,id);assert.equal(s.touches,0,id);
    assert.equal(s.gate,s.course.gates.length);assert.ok(s.result.paid>0);
    if(id==='circuit'){assert.equal(s.lap,2);assert.equal(s.course.lapGates*2,s.gate)}
    if(id!=='gym')assert.ok(s.rivals.every(r=>r.gate>s.gate*.88));
  }
});
for(const roadModel of ['ac25','ac','street22','street'])test(roadModel+' tandem transfer works on both sides, with no wall touches',()=>{
  const s=new Session(world,{...startingOptions(),roadModel,tune:{...presets.drift}});s.start('tandem');
  assert.equal(s.lead.car.roadModel,roadModel);
  // Follow a fraction of a second behind the Street lead car.
  const turns=roadModel==='ac25'?[3.95,12.69,23.50,36.05,48.79]:roadModel==='ac'?[3.87,12.68,23.76,36.37,48.99]:roadModel==='street22'?[4.08,15.96,29.77,44.05,58.36]:[3.88,13.88,24.53,34.77,45.14,55.59];
  let contacts=0;
  while(!s.ended){
    const t=s.elapsed,c=s.car;
    if(t>=3&&c.gear===1)s.shift(2);
    const n=turns.filter(v=>t>=v).length;
    const start=turns[n-1]+(n>1?(roadModel.startsWith('ac')?.90:.75):0);
    s.step({gas:+!s.countdown,steer:n?(n%2?-1:1):0,hand:+(t>=start&&t<start+.21)});
    if(s.lead.car.contact)contacts++;
    assert.ok(t<61);
  }
  assert.equal(s.lead.switches,turns.length-1);assert.equal(s.touches,0);assert.equal(contacts,0);
  assert.ok(s.lead.seconds>(roadModel==='street22'?25:35));assert.ok(s.displayScore>=events.tandem.levels[0]);
  assert.equal(s.result.medal,'Emas');assert.equal(s.result.score,s.records.tandem.score);
});
test('no tandem points without a matching partner and no rewards for inactivity',()=>{
  const s=new Session(world);s.start('tandem');
  const cr=s.player.credits;hold(s,64);
  assert.equal(s.result.score,0);assert.equal(s.result.paid,0);assert.equal(s.player.credits,cr);
  assert.equal(s.records.tandem,undefined);assert.equal(s.result.improved,false);
});
test('only a slide through a numbered gate earns zone points, even after a long drift',()=>{
  const s=new Session(world);s.start('zones');
  s.drift.score=18000;s.drift.pending=3000;s.drift.bankable=true;
  s.drift.bank(s.emit);
  assert.equal(s.displayScore,0);
  s.car.reset(...s.checkpoint);s.raceTick(s.car);
  assert.equal(s.gate,1);assert.equal(s.displayScore,0);
  s.finish();assert.equal(s.result.paid,0);assert.equal(s.player.wins.zones,undefined);
});
test('two clean figure eights with digital controls earn gold and count each gate once',()=>{
  const clips=[];
  const s=new Session(world,{...startingOptions(),tune:{...presets.drift}},{},e=>{
    if(e.type==='clip')clips.push(e.points);
  });
  s.start('zones');
  const c=s.car,route=s.course.points;
  let last=-2,input={};
  for(let i=0;!s.ended&&i<360*79;i++){
    const t=s.elapsed;
    if(t>=3&&c.gear===1)s.shift(2);
    if(i%36===0){
      const target=route[(5*(s.gate+1)+(s.nextDistance<28?4:0))%40];
      const error=angle(Math.atan2(target[0]-c.x,target[1]-c.y)-c.a-.75*c.beta-.26*c.r);
      const steer=Math.abs(error)>.14?Math.sign(error):0;
      if(steer&&c.kmh>40&&t-last>1.85&&Math.abs(c.beta)<.158&&Math.abs(error)>.16)last=t;
      input={gas:+(c.kmh<57&&!s.countdown),brake:+(c.kmh>60),steer,hand:+(t<last+.2)};
    }
    s.step(input);
  }
  assert.ok(s.ended);assert.equal(s.touches,0);assert.ok(s.laps>=2);assert.ok(s.clips>=8);
  assert.equal(s.laps*8+s.gate,clips.length);
  assert.equal(s.result.score,clips.reduce((v,n)=>v+n,0));
  assert.equal(s.result.medal,'Emas');
  console.log('Figure eight',s.clips,'successful clips in',clips.length,'gates',s.result.score,'PT');
});
test('timed solo drift charges recovery time only after the signal',()=>{
  const s=new Session(world);s.start('drift');s.recover();
  assert.equal(s.penalty,0);
  hold(s,5);const time=s.clock;s.recover();assert.equal(s.penalty,3);
  assert.ok(Math.abs(s.clock-time+3)<1e-8);
});
