// Two real browser profiles use the real host and local WebSockets. The
// test build decouples physics from rendering to reduce GPU contention.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {readFileSync} from 'node:fs';
import {serve} from '../src/lan/host.js';

const host=await serve({html:readFileSync('qa/wifi-test.html','utf8'),port:0});
const errors=[],browsers=[],players=[];
const shot=async(p,n)=>{
  await p.evaluate(()=>game.renderScene(.016,true));
  await p.screenshot({path:'qa/lan-'+n+'.jpg',quality:92,timeout:30000});
};
const wait=(p,fn,arg=null,timeout=14000)=>p.waitForFunction(fn,arg,{timeout,polling:60});
const click=(p,action)=>p.locator('[data-action="'+action+'"]').first().click({timeout:17000});
const open=async(channel,width,height)=>{
  const browser=await chromium.launch({channel,headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
  browsers.push(browser);
  const p=await browser.newPage({viewport:{width,height}});
  players.push(p);
  p.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))});
  p.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(host.link).origin)errors.push('External request '+r.url())});
  p.on('websocket',ws=>{if(new URL(ws.url()).host!==new URL(host.link).host)errors.push('Unexpected socket')});
  await p.goto(host.link+'&freeze',{timeout:75000});
  await wait(p,()=>window.ready,null,85000);
  assert.equal(await p.evaluate(()=>game.page),'lan');
  assert.equal(await p.inputValue('#lan-pin'),host.pin);
  assert.equal(new URL(p.url()).hash,'');
  return p;
};
const join=async(p,name,model)=>{
  await p.fill('#lan-name',name);
  await click(p,'lan:car:'+model);await click(p,'lan:join');
  await wait(p,()=>game.page==='play');
  assert.equal(await p.evaluate(()=>game.settings.edition),model);
  assert.equal(await p.evaluate(()=>game.run.id),'lan');
};
const state=()=>players.map(p=>p.evaluate(()=>{
  const g=window.game,l=g?.lan,c=g?.car;
  return {page:g?.page,status:l?.error,id:l?.id,race:l?.race?.phase,track:l?.race?.track,ready:l?.me?.ready,
    score:l?.race?.order.map(d=>[d.name,d.gate,d.finish,d.out]),pose:[c?.x,c?.y,c?.kmh],n:l?.world?.players.length};
}));
const drive=(p,t)=>p.evaluate(t=>{for(let n=0;n<Math.round(t*60);n++)game.tick(1/60)},t);
const untilBoth=(fn,n=12000)=>Promise.all(players.map(p=>wait(p,fn,null,n)));

try{
  const a=await open('chrome',1366,768);
  await shot(a,'join');
  await a.fill('#lan-name','Akari');await a.fill('#lan-pin',host.pin==='123456'?'654321':'123456');
  await a.locator('#lan-pin').press('Enter');
  await wait(a,()=>game.lan.error.includes('PIN salah'));
  await a.fill('#lan-pin',host.pin);
  await join(a,'Akari','gt');console.log('Chrome joined');
  const b=await open(process.env.LAN_SECOND||'msedge',1024,680);
  await shot(b,'join-small');
  await join(b,'Kaede','rs');console.log('Second browser joined');
  await untilBoth(()=>game.lan.others.length===1);
  await shot(a,'pair');
  await a.keyboard.down('h');await drive(a,.1);
  await wait(b,()=>game.lan.others[0].pose.flags&64);
  assert.ok(await b.evaluate(()=>game.lan.nearby.voices[0].horn.gain.value>=0));
  await a.keyboard.up('h');await drive(a,.1);
  await wait(b,()=>!(game.lan.others[0].pose.flags&64));
  assert.deepEqual(await a.evaluate(()=>[game.lan.others[0].car.edition,game.lan.fleet.cars[0].root.visible]),['rs',true]);
  await b.keyboard.press('m');await wait(b,()=>document.getElementById('lan-pins')?.children.length===2);
  await shot(b,'room');
  assert.equal(await b.inputValue('#lan-invite'),host.link);
  assert.equal(await b.locator('[data-action="lan:track:akari"]').isDisabled(),true);
  await b.keyboard.press('m');
  await a.keyboard.press('Escape');await click(a,'lan:track:akari');
  await untilBoth(()=>game.lan.race.track==='akari');
  await shot(a,'akari-room');
  await click(a,'lan:track:kaigan');
  await click(a,'lan:resume');
  await untilBoth(()=>game.page==='play'&&game.lan.race.track==='kaigan');
  const saved=await a.evaluate(()=>JSON.stringify([game.player,game.records]));
  await a.keyboard.down('w');await drive(a,2.55);
  await a.keyboard.press('e');await drive(a,1.75);
  await wait(b,()=>game.lan.others[0].pose.y> -48);
  await a.keyboard.down('a');await a.keyboard.down('Space');await drive(a,.2);
  await wait(b,()=>!!(game.lan.others[0].pose.flags&4));
  await a.keyboard.up('Space');await drive(a,.51);
  await wait(b,()=>Math.abs(game.lan.others[0].pose.slide)>.17&&(game.lan.others[0].pose.flags&16));
  await b.waitForTimeout(180);await shot(b,'friend');
  await a.keyboard.up('w');await a.keyboard.up('a');
  await a.keyboard.press('Escape');await click(a,'lan:dock');
  await wait(a,()=>game.car.kmh===0&&game.car.y===-60);
  for(const p of players){await p.keyboard.press('g');await p.keyboard.press('g')}
  await untilBoth(()=>game.car.transmission==='auto');
  console.log('Steering, peer position, lights, route and dock OK');
  await a.keyboard.press('Enter');await wait(b,()=>game.lan.others[0].ready);
  await b.keyboard.press('Enter');
  await untilBoth(()=>game.run.countdown>0&&game.run.course?.id==='kaigan');
  await shot(a,'start');
  await Promise.all(players.map(async p=>{
    await p.keyboard.down('w');
    await p.evaluate(()=>{
      let prev=performance.now();
      window.pump=setInterval(()=>{
        const now=performance.now();game.tick(Math.min(.12,(now-prev)/1000));prev=now;
      },1000/60);
    });
  }));
  await untilBoth(()=>game.lan.race.phase==='run');
  await untilBoth(()=>game.run.gate>=1,26000);
  await shot(b,'race');
  await untilBoth(()=>game.lan.race.phase==='result',42000);
  for(const p of players){await p.evaluate(()=>clearInterval(window.pump));await p.keyboard.up('w')}
  const scores=await Promise.all(players.map(p=>p.evaluate(()=>game.lan.race.order.map(d=>[d.name,d.finish,d.gate,d.out]))));
  console.log('Finishes',scores[0]);assert.deepEqual(scores[0],scores[1]);
  assert.ok(scores[0].every(d=>d[1]>9000&&d[2]===4&&!d[3]));
  await shot(a,'result');
  assert.equal(await a.evaluate(()=>JSON.stringify([game.player,game.records])),saved);
  await untilBoth(()=>game.lan.race.phase==='free',16000);
  await a.keyboard.press('Escape');await click(a,'lan:leave');
  await wait(a,()=>game.page==='lan');await wait(b,()=>game.lan.world?.leader===game.lan.id&&game.lan.others.length===0);
  await join(a,'Akari','base');
  await untilBoth(()=>game.lan.others.length===1);
  await b.keyboard.press('Escape');await click(b,'lan:track:akari');await click(b,'lan:ready');
  await wait(a,()=>game.lan.others[0].ready);await a.keyboard.press('Enter');
  await untilBoth(()=>game.run.course?.id==='akari'&&game.lan.race.phase==='count');
  await a.keyboard.press('Escape');await click(a,'lan:leave');
  await wait(b,()=>!game.run.course&&game.lan.race.phase==='free');
  await click(a,'home');await click(a,'start:free');
  assert.equal(await a.evaluate(()=>game.run.id==='free'&&!game.run.lan&&game.lan.socket===null),true);
  await host.close();
  await wait(b,()=>game.page==='lan'&&game.lan.error.includes('terputus'));
  assert.deepEqual(errors,[]);
  console.log('Result, free roam, rejoin, leader transfer, launch cancellation, solo and server shutdown OK');
}catch(e){
  console.error(JSON.stringify(await Promise.allSettled(state())));console.error(errors);throw e;
}finally{
  await Promise.allSettled(browsers.map(b=>b.close()));
  await host.close();
}
