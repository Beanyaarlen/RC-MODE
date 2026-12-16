import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {WebSocket} from 'ws';
import {adapters,serve,local,privateIp} from '../src/lan/host.js';
import {protocol,at,validPin} from '../src/lan/shared.js';

const html='<!doctype html><head><!--LAN--></head><body>Yoru</body>';
const host=()=>serve({html,port:0});
const url=h=>'ws://127.0.0.1:'+h.port+'/room';
const origin=h=>new URL(h.localLink).origin;
const driver=(h,n)=>({type:'join',name:'Driver '+n,protocol,pin:h.pin,car:{edition:'gt',paint:2,rim:1,wing:true}});
async function peer(h,profile){
  const socket=new WebSocket(url(h),{origin:origin(h)});
  const events=[];
  socket.on('message',buf=>events.push(JSON.parse(buf.toString())));
  await once(socket,'open');
  const send=p=>socket.send(JSON.stringify(p));
  const wait=async fn=>{
    const deadline=Date.now()+4500;
    while(Date.now()<deadline){
      const event=events.find(fn);if(event)return event;
      await new Promise(resolve=>setTimeout(resolve,12));
    }
    throw Error('Missing event. Last type '+events.at(-1)?.type);
  };
  if(profile)send(profile);
  return {socket,send,wait,events};
}
test('LAN host selects only private IPv4 adapters and checks the subnet mask',()=>{
  const nic=(address,internal=false)=>({address,netmask:'255.255.255.0',internal});
  const list=adapters({Virtual:[nic('100.64.0.1')],Ethernet:[nic('10.0.1.7')],'Wi-Fi':[nic('192.168.4.5'),nic('2001:db8::1')],Local:[nic('127.0.0.1',true)]});
  assert.deepEqual(list.map(n=>n.name),['Wi-Fi','Ethernet']);
  for(const ip of ['10.10.0.121','172.16.0.2','172.31.255.6','192.168.5.4'])assert.ok(privateIp(ip));
  for(const ip of ['example.com','10:abc:0','127.0.0.1','192.169.0.1','172.32.0.5','0.0.0.0','169.254.1.3','8.8.8.8'])assert.equal(privateIp(ip),false);
  assert.equal(local('192.168.4.11',list[0].address,list[0].netmask),true);
  assert.equal(local('192.168.5.11',list[0].address,list[0].netmask),false);
  assert.equal(local('127.0.0.1',list[0].address,list[0].netmask),false);
  assert.equal(local('127.0.0.1','127.0.0.1','255.0.0.0'),true);
});
test('LAN host exposes only the game document and omits PIN from HTTP responses',async()=>{
  const h=await host();
  try{
    assert.ok(validPin(h.pin));assert.equal(h.link,h.localLink);
    assert.equal(new URL(h.localLink).hash,'#join='+h.pin);
    const response=await fetch(h.localLink);
    assert.equal(response.status,200);
    assert.equal(response.headers.get('cache-control'),'no-store');
    const data=await response.text();assert.ok(data.includes('yoru-lan'));assert.ok(!data.includes(h.pin));
    for(const file of ['/src/app.js','/host.cjs','/node_modules/ws','/package.json','/icon.png','/room','/?join=1']){
      const result=await fetch(origin(h)+file);assert.equal(result.status,404,file);
    }
    assert.equal((await fetch(origin(h)+'/index.html',{method:'HEAD'})).status,200);
    assert.equal((await fetch(origin(h),{method:'POST'})).status,404);
    for(const other of ['https://example.org',origin(h)+'1']){
      const s=new WebSocket(url(h),{origin:other});
      const [error]=await once(s,'error');assert.match(error.message,/403/);
    }
  }finally{await h.close()}
});
test('LAN host rejects a wrong PIN, invalid protocol and untrusted profiles before joining',async()=>{
  const h=await host();
  try{
    const me=driver(h,1);
    for(const [change,reason] of [[{protocol:-1},'version'],[{pin:'wrong'},'pin'],[{name:'<svg>'},'profile'],[{car:{edition:'abc'}},'profile']]){
      const p=await peer(h,{...me,...change});
      const error=await p.wait(x=>x.type==='error');assert.equal(error.error,reason);
      assert.ok(!p.events.some(e=>e.type==='welcome'||e.type==='world'));
    }
    const binary=await peer(h);binary.socket.send(Buffer.from('abc'));
    assert.equal((await binary.wait(x=>x.type==='error')).error,'limit');
  }finally{await h.close()}
});
test('LAN host synchronizes four independent sockets, replay and leadership',async()=>{
  const h=await host();
  try{
    const people=[];
    for(let n=1;n<=4;n++){
      const p=await peer(h,driver(h,n));people.push(p);
      const welcome=await p.wait(e=>e.type==='welcome');assert.equal(welcome.id,n);assert.equal(welcome.link,h.link);
    }
    const full=await peer(h,driver(h,5));
    assert.equal((await full.wait(e=>e.type==='error')).error,'full');
    const [a,b,c,d]=people;
    const field=await d.wait(e=>e.type==='world'&&e.players.length===4);
    assert.equal(field.leader,1);assert.equal(field.players[0].car.paint,2);
    a.send({type:'pose',n:0,rev:0,pose:{...at([490,35,.2]),flags:5,score:431}});
    const seen=await b.wait(e=>e.type==='world'&&e.players[0].pose.score===431);
    assert.equal(seen.players[0].pose.flags,5);
    b.send({type:'ping',t:771});assert.equal((await b.wait(e=>e.type==='pong')).t,771);
    a.send({type:'track',value:'akari'});
    await d.wait(e=>e.race?.track==='akari');
    for(const p of people)p.send({type:'ready',n:0,track:'akari',value:true});
    const grids=await Promise.all(people.map(p=>p.wait(e=>e.race?.phase==='count')));
    assert.equal(new Set(grids.map(g=>g.race.start)).size,1);
    assert.equal(new Set(grids[0].players.map(p=>p.pose.x)).size,4);
    a.socket.close();await c.wait(e=>e.leader===2&&e.players.length===3);
    b.socket.close();await c.wait(e=>e.leader===3&&e.players.length===2);
    d.socket.close();await c.wait(e=>e.leader===3&&e.players.length===1&&e.race?.phase==='free');
    const next=await peer(h,driver(h,5));
    await next.wait(e=>e.type==='world'&&e.players.length===2&&e.players.at(-1).slot===0);
    c.socket.close();next.socket.close();
  }finally{await h.close()}
});
