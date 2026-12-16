// Exercise the packaged Pages experience, the downloaded ZIP, its compiled
// server, and a live browser with no test API. Only loopback is used.
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {once} from 'node:events';
import {isBuiltin} from 'node:module';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {unzipSync} from 'fflate';
import {WebSocket} from 'ws';
import {chromium} from 'playwright-core';
import {protocol,dock,at} from '../src/lan/shared.js';

mkdirSync('qa',{recursive:true});
const work=mkdtempSync(resolve('qa/release-')),dir=resolve(work,'Yoru Wi-Fi');
const web='GitHub Pages/',site=readFileSync(web+'index.html'),zip=readFileSync(web+'Yoru-WiFi.zip');
const pages=createServer((req,res)=>{
  if(req.url==='/yoru-drive/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(site)}
  if(req.url==='/yoru-drive/Yoru-WiFi.zip'){res.setHeader('Content-Type','application/zip');return res.end(zip)}
  res.writeHead(404);res.end();
});
pages.listen(0,'127.0.0.1');await once(pages,'listening');
const link='http://127.0.0.1:'+pages.address().port+'/yoru-drive/';
let browser,server,stdout='',state;
const errors=[],sockets=[],websockets=[];
const until=async(fn,ms=25000)=>{
  const begin=Date.now();
  while(!fn()){
    if(Date.now()-begin>ms)throw Error('Timeout '+fn+'; '+JSON.stringify(state?.players.map(p=>({id:p.id,x:p.pose.x,y:p.pose.y,gear:p.pose.gear,flags:p.pose.flags}))));
    await new Promise(resolve=>setTimeout(resolve,32));
  }
};
try{
  browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:['--disable-background-timer-throttling']});
  const p=await browser.newPage({acceptDownloads:true,viewport:{width:1280,height:720}});
  const shot=name=>p.screenshot({path:'qa/release-'+name+'.jpg',quality:94,timeout:40000});
  const click=op=>p.locator('[data-action="'+op+'"]').first().click({timeout:25000});
  const go=async url=>{
    await p.goto(url,{timeout:75000});
    await p.waitForFunction(()=>window.ready===true,null,{timeout:75000});
    assert.ok(await p.evaluate(()=>!window.game));
  };
  p.on('pageerror',error=>{errors.push(error.message);console.error(error.stack)});
  p.on('request',req=>{if(/^https?:/.test(req.url())&&new URL(req.url()).hostname!=='127.0.0.1')errors.push('External '+req.url())});
  p.on('websocket',ws=>websockets.push(ws.url()));
  await go(link);await shot('pages');
  await click('lan');await shot('guide');
  const downloading=p.waitForEvent('download');
  await p.locator('a.lan-download').click();
  const download=await downloading;
  assert.equal(download.suggestedFilename(),'Yoru-WiFi.zip');
  const file=resolve(work,download.suggestedFilename());
  await download.saveAs(file);
  const copy=readFileSync(file);
  assert.ok(copy.equals(zip));assert.equal(websockets.length,0);
  const files=unzipSync(copy);
  const names=['Main Bareng.cmd','host.cjs','index.html','BACA DULU.txt'];
  assert.deepEqual(Object.keys(files).sort(),names.map(n=>'Yoru Wi-Fi/'+n).sort());
  mkdirSync(dir);
  for(const n of names)writeFileSync(resolve(dir,n),files['Yoru Wi-Fi/'+n]);
  const code=readFileSync(resolve(dir,'host.cjs'),'utf8');
  for(const req of code.matchAll(/require\(["']([^"']+)["']\)/g))assert.ok(isBuiltin(req[1]),req[1]);
  assert.ok(code.includes('Einar Otto Stangvik'));
  await click('home');await click('start:free');await p.locator('#playbar').waitFor({state:'visible'});
  assert.equal(websockets.length,0);console.log('Local static site, relative ZIP download, server dependencies and solo play OK');
  server=spawn(process.execPath,['host.cjs','--loopback'],{cwd:dir,stdio:['ignore','pipe','pipe'],windowsHide:true});
  server.stdout.on('data',buf=>{stdout+=buf.toString()});
  server.stderr.on('data',buf=>{errors.push(buf.toString());console.error(buf.toString().slice(0,360))});
  const pattern=/Untuk host\s+(http:\/\/127\.0\.0\.1:\d+\/#join=\d{6})/;
  await until(()=>pattern.test(stdout),9000);
  const url=new URL(stdout.match(pattern)[1]),pin=url.hash.split('=')[1];
  assert.ok(stdout.includes('HANYA PC INI'));
  await go(url.href);assert.equal(await p.inputValue('#lan-pin'),pin);
  assert.equal(websockets.length,0);
  await p.fill('#lan-name','Rin');await click('lan:car:rs');await click('lan:join');
  await p.locator('#playbar').waitFor({state:'visible'});assert.equal(websockets.length,1);
  console.log('Packaged host accepts the release browser');
  for(const [slot,name,edition,paint] of [[1,'Jiro','gt',2],[2,'Aki','base',0],[3,'Kana','rs',5]]){
    const ws=new WebSocket('ws://'+url.host+'/room',{origin:url.origin});
    sockets.push(ws);let id;
    ws.on('message',bytes=>{
      const m=JSON.parse(bytes.toString());
      if(m.type==='welcome')id=m.id;
      if(m.type==='error')errors.push(m.error);
      if(m.type!=='world'||!id)return;
      if(slot===1)state=m;
      const me=m.players.find(p=>p.id===id);
      if(!me||ws.readyState!==WebSocket.OPEN)return;
      ws.send(JSON.stringify({type:'pose',n:m.race.n,rev:me.rev,pose:at(dock(slot))}));
    });
    await once(ws,'open');
    ws.send(JSON.stringify({type:'join',name,pin,protocol,car:{edition,paint,rim:slot%3,wing:true}}));
    await until(()=>!!id,6000);
  }
  await until(()=>state?.players.length===4);
  await p.waitForTimeout(2600);await shot('four');
  const self=()=>state.players[0].pose;
  await p.keyboard.down('w');await until(()=>self().vy>9);
  await p.keyboard.press('e');await until(()=>self().gear===2);
  await p.keyboard.down('a');await p.keyboard.down('Space');
  await until(()=>self().flags&4,8000);await p.keyboard.up('Space');
  await until(()=>self().a<-.16,8000);await p.keyboard.up('a');await p.keyboard.up('w');
  console.log('Live physics, keyboard, braking, steering and 4 connected players OK');
  await p.keyboard.press('Escape');
  await p.locator('#lan-total').waitFor({state:'visible'});
  assert.ok((await p.textContent('#lan-total')).includes('4/4'));
  await shot('room');
  for(const [width,height] of [[800,600],[1024,768],[1366,768]]){
    await p.setViewportSize({width,height});
    const size=await p.locator('.lan-room').evaluate(el=>({cw:el.clientWidth,sw:el.scrollWidth,ch:el.clientHeight,sh:el.scrollHeight}));
    assert.ok(size.sw<=size.cw+1&&size.sh<=size.ch+1);console.log('Room',width,height,size);
    if(width===800)await shot('small');
  }
  await click('lan:leave');await p.locator('#lan-name').waitFor({state:'visible'});
  await until(()=>state.players.length===3);
  assert.deepEqual(errors,[]);
  console.log('Bundled LAN release OK');
}finally{
  for(const ws of sockets)ws.terminate();
  if(server&&server.exitCode===null)server.kill();
  pages.close();pages.closeAllConnections();
  await browser?.close();
}
