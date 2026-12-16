import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const pWidth=Number(process.env.WIDTH)||1366,pHeight=Number(process.env.HEIGHT)||768;
const b=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
try{
const p=await b.newPage({viewport:{width:pWidth,height:pHeight}});
p.on('pageerror',e=>console.log('Error',e.stack));
p.on('console',e=>{if(e.type()==='error')console.log(e.text().slice(0,4000))});
await p.goto(pathToFileURL(resolve('qa/test.html')).href,{timeout:120000});
await p.waitForFunction(()=>window.ready,{},{timeout:50000});
console.log('ready',await p.evaluate(()=>[performance.now(),game.software,game.view.r.getContext().getParameter(game.view.r.getContext().getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)]));
await p.evaluate(()=>{
  window.s=[];window.getTimes=()=>{window.s.push([performance.now(),game.car.kmh,game.car.gear,game.page,game.view.quality,game.view.screen.width,game.view.r.info.render.calls,game.view.r.info.render.triangles]);requestAnimationFrame(window.getTimes)};window.getTimes();
});
for(let q of (process.argv.length>2?process.argv.slice(2):['auto','low','medium','high'])){
 await p.evaluate(q=>{
   game.settings.quality=q;game.settings.transmission='auto';game.start('free');game.settings.hints=false;
 },q);
 await p.waitForTimeout(650);
 await p.evaluate(()=>{s.length=0});
 await p.keyboard.down('w');
 await p.waitForTimeout(5800);
 const res=await p.evaluate(()=>{
   let frames=s.slice(1).map(([t],i)=>t-s[i][0]).sort((a,b)=>a-b);
   return {n:s.length,ms:Math.round(s.at(-1)[0]-s[0][0]),median:frames[Math.floor(frames.length*.5)],p95:frames[Math.floor(frames.length*.95)],last:s.at(-1),worst:frames.at(-1),elapsed:game.run.elapsed};
 });
 await p.keyboard.up('w');
 console.log(q,JSON.stringify(res));
 await p.screenshot({path:'qa/bench-'+q+'.jpg',quality:94,timeout:40000});
}
}finally{await b.close()}
