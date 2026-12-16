import {test} from 'node:test';
import assert from 'node:assert/strict';
import {World} from '../src/world.js';
import {cityMap} from '../map.mjs';
import {Session,startingOptions} from '../src/session.js';
import {vehicleOptions} from '../src/garage.js';
import {Pilot} from '../src/racing.js';
import {Room} from '../src/lan/room.js';
import {pose,at,trim,dock,grid,crossing,standing,tracks,capture,protocol,Motion,nickname,validPin} from '../src/lan/shared.js';

const setup=(edition='base')=>({...startingOptions(),...vehicleOptions(edition),transmission:'auto'});
const join=(room,name='Akari',time=1)=>room.join({protocol,name,car:trim(setup())},time);
const packet=(pose,n=0,rev=0)=>({type:'pose',pose,rev,n});
const ready=(room,id,time=15)=>room.handle(id,{type:'ready',n:room.race.n,track:room.race.track,value:true},time);
function race(count=2,track='kaigan'){
  const room=new Room();
  for(let n=1;n<=count;n++)join(room,'P'+n);
  room.handle(1,{type:'track',value:track},2);
  for(let n=1;n<=count;n++)ready(room,n);
  return room;
}
const world=new World(cityMap());

test('LAN profiles are limited to short names, trims and a six-digit string',()=>{
  assert.equal(nickname('  Kaze  25.1  '),'Kaze 25.1');
  assert.equal(nickname('Chūō'),'Chūō');
  for(const value of [true,{},'<script>',null,'A'.repeat(15),'break"out','a\nnext'])assert.equal(nickname(value),'');
  assert.equal(validPin('005412'),true);
  for(const value of [123456,'1234',null,{},' 123456'])assert.equal(validPin(value),false);
  assert.equal(trim({...setup(),edition:'constructor'}),null);
  assert.equal(trim({...setup(),paint:8}),null);
  assert.deepEqual(Object.keys(trim(setup())),['edition','paint','rim','wing']);
  const p=at(dock(0));assert.deepEqual(pose({...p,secret:1}),p);
  for(const v of [{x:Infinity},{x:'12'},{gear:1.1},{y:1e10},{score:-1},{flags:-2},{flags:128},{rpm:-45},{gas:123},{slide:NaN}])
    assert.equal(pose({...p,...v}),null);
});
test('LAN has four stable slots, unique names and automatic leader transfer',()=>{
  const room=new Room();
  assert.equal(room.join({protocol:0},10).error,'version');
  assert.equal(join(room).id,1);
  assert.equal(join(room,'AKARI').error,'name');
  for(const name of ['B','C','D'])assert.ok(join(room,name).id);
  assert.equal(join(room,'E').error,'full');
  assert.equal(room.snapshot(2).leader,1);
  room.leave(1,10);assert.equal(join(room,'E',20).id,5);
  const s=room.snapshot(21);
  assert.equal(s.leader,2);
  assert.deepEqual(s.players.map(q=>q.slot),[1,2,3,0]);
  assert.deepEqual(s.players.at(-1).pose,at(dock(0)));
  for(const q of s.players)room.leave(q.id,40);
  assert.equal(room.people.size,0);assert.equal(room.race.phase,'free');
});
test('LAN interpolates the short way across pi, caps extrapolation and snaps on recovery',()=>{
  const motion=new Motion();
  const add=(x,a,t,rev=0)=>motion.push({pose:{...at([x,10,a]),vx:10},id:1,rev},t);
  add(0,3.12,100);add(.5,-3.12,150);
  assert.equal(motion.sample(125).x,.25);assert.ok(Math.abs(motion.sample(125).a-Math.PI)<.0001);
  assert.equal(motion.sample(8000).x,1.5);
  add(1,0,200,1);assert.equal(motion.sample(125).x,1);
  add(900,0,250,1);assert.equal(motion.sample(160).x,900);
  add(20,0,205,1);assert.equal(motion.sample(160).x,900);
});
test('LAN only the leader chooses the route and everyone must confirm the current track',()=>{
  const room=new Room();join(room);join(room,'Kai');
  ready(room,1);room.handle(2,{type:'track',value:'akari'},20);
  assert.equal(room.race.track,'kaigan');
  room.handle(1,{type:'track',value:'akari'},21);
  assert.ok([...room.people.values()].every(p=>!p.ready));
  ready(room,2,22);room.handle(1,{type:'ready',value:true,track:'kaigan',n:0},23);
  assert.equal(room.race.phase,'free');ready(room,1,24);
  assert.equal(room.race.phase,'count');
  room.handle(1,{type:'track',value:'kaigan'},25);assert.equal(room.race.track,'akari');
  room.leave(2,26);assert.equal(room.race.phase,'free');
});
test('LAN matches drift direction and proximity and disconnects a stale tandem partner',()=>{
  const room=new Room();join(room);join(room,'Rei');
  for(let t=0;t<=1500;t+=50){
    for(let id=1;id<=2;id++){
      room.handle(id,packet({...at(dock(id-1)),flags:17,slide:.41,vy:14}),t);
    }
    room.snapshot(t);
  }
  const [a,b]=room.snapshot(1500).players;
  assert.equal(a.pair,b.id);assert.equal(a.chain,1500);assert.equal(a.chain,b.chain);
  room.handle(b.id,packet({...b.pose,slide:-.4}),1550);
  assert.equal(room.snapshot(1550).players[0].chain,0);
  room.handle(b.id,packet(b.pose),1600);room.snapshot(1600);
  assert.equal(room.snapshot(1650).players[0].chain,50);
  const paused=room.snapshot(2200);assert.equal(paused.best,1500);assert.equal(paused.players[0].pair,0);
  room.handle(1,{type:'dock'},2500);assert.equal(room.people.get(1).rev,1);
  room.handle(1,packet(b.pose),2501);assert.deepEqual(room.people.get(1).pose,at(dock(0)));
});
test('LAN a finish needs the correct direction and order even between two frames',()=>{
  const line=tracks.kaigan.gates.at(-1);
  const a={x:89,y:-300},b={x:94,y:-300};
  assert.ok(Math.abs(crossing(a,b,line,13)-.2672)<.00001);
  assert.equal(crossing(b,a,line,13),null);
  assert.equal(crossing({x:88,y:-260},{x:98,y:-260},line,13),null);
  const room=race(),start=room.race.start;
  room.handle(1,packet({...at(grid(tracks.kaigan,0,2)),x:100},1,1),start-1);
  assert.equal(room.people.get(1).pose.x,-312);
  room.handle(1,packet({...at(grid(tracks.kaigan,0,2)),x:100},1,1),start+4000);
  assert.equal(room.people.get(1).pose.x,-312);assert.equal(room.race.order[0].gate,0);
  room.handle(1,{type:'finish',time:1},start+4010);
  assert.equal(room.race.order[0].finish,null);
});
test('LAN penalty, late arrival, timeout, results and replay are host-controlled',()=>{
  const room=race(),start=room.race.start;
  room.handle(1,{type:'recover'},start+1000);
  assert.equal(room.race.order[0].penalty,3000);
  room.handle(1,{type:'recover'},start+1120);assert.equal(room.race.order[0].penalty,3000);
  const guest=join(room,'Third',start+1100);
  assert.equal(room.race.order.length,2);
  assert.equal(room.people.get(guest.id).rev,0);
  room.leave(2,start+1200);room.snapshot(start+75001);
  assert.equal(room.race.phase,'result');assert.ok(room.race.order.every(d=>d.out));
  room.snapshot(start+90000);assert.equal(room.race.phase,'free');
  ready(room,1,start+91000);ready(room,guest.id,start+91010);
  assert.equal(room.race.phase,'count');assert.equal(room.race.n,2);
  assert.ok(room.race.order.every(d=>d.gate===0&&d.penalty===0));
});
test('LAN isolated consumables, drift points, shifts and wear leave solo career and records intact',()=>{
  const s=new Session(world,setup());s.player.state.fuel=0;
  const before=JSON.stringify([s.player,s.records]);
  s.start('lan',dock(0));assert.equal(s.traffic.enabled,false);
  assert.notEqual(s.car.state,s.player.state);assert.ok(s.car.state.fuel>0);
  for(let i=0;i<1500;i++)s.step({gas:1});
  s.drift.bankable=true;s.drift.pending=4890;s.drift.bank(s.emit);
  assert.ok(s.car.state.fuel<44);assert.equal(s.drift.score,4890);
  s.start('free');assert.equal(s.car.state,s.player.state);
  assert.equal(JSON.stringify([s.player,s.records]),before);
});
for(const track of ['kaigan','akari'])test('LAN '+track+' race with four physical cars resolves every gate without a wall hit',()=>{
  const room=race(4,track),r=room.race;
  const drivers=['base','gt','rs','base'].map((edition,i)=>{
    const s=new Session(world,setup(edition));s.start('lan',r.order[i].lane);
    return {s,id:i+1,pilot:new Pilot(tracks[track].points,26)};
  });
  for(let t=50;r.phase!=='result'&&t<80000;t+=50){
    for(const {s,id,pilot} of drivers){
      if(r.order[id-1].finish)continue;
      for(let m=0;m<2;m++){
        const input=track==='akari'?pilot.control(s.car):{gas:1};
        for(let i=0;i<9;i++)s.step(input);
      }
      const d=capture(s,s.options,false);
      room.handle(id,packet(d,r.n,1),r.start+t);
    }
  }
  assert.equal(r.phase,'result');
  for(const {s,id} of drivers){
    assert.equal(s.touches,0);assert.equal(room.people.get(id).rev,1);
    const d=r.order[id-1];
    assert.ok(!d.out&&d.finish>9000&&d.finish<65000);
    assert.equal(d.gate,tracks[track].gates.length);
  }
  assert.equal(standing(r.order)[0].finish,Math.min(...r.order.map(d=>d.finish)));
});
