import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const w=Number(process.env.WIDTH)||1440,h=Number(process.env.HEIGHT)||810;
const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']});
try{
 const p=await b.newPage({viewport:{width:w,height:h}});
 p.on('pageerror',e=>console.log('ERROR',e.stack));
 p.on('console',e=>{if(e.type()==='error'||!e.text().includes('ReadPixels'))console.log(e.type(),e.text().slice(0,4000))});
 await p.goto(pathToFileURL(resolve('qa/test.html')).href+'#freeze',{timeout:120000});
 await p.waitForFunction(()=>window.ready,{},{timeout:40000});
 console.log('ready',await p.evaluate(()=>[performance.now(),game.software]));
 const ids=process.argv.slice(2);
 for(let id of ids.length?ids:['home','garage','races','help','settings','free','practice','sprint','drift','cockpit','pause','map']){
   const stats=await p.evaluate(id=>{
     let g=window.game;g.settings.quality='high';g.settings.rain=true;g.view.dragAngle=0;
     if(['free','practice','sprint','drift','cockpit','slip','bay','touge','finish','telemetry'].includes(id)){
       g.settings.cam=id==='cockpit'?'cockpit':'chase';
       g.settings.telemetry=id==='telemetry';
       g.start(['cockpit','slip','telemetry'].includes(id)?'free':id==='finish'?'drift':id);
       g.run.countdown=0;
       if(id==='finish')g.run.finish();
       if(id==='slip'){
         g.car.reset(28,-162,0);
         const step=(n,o)=>{for(let i=0;i<n;i++){for(let k=0;k<12;k++)g.run.step(o);g.effects.update(g.run,1/30,true)}};
         step(90,{gas:1});g.car.shift(2);step(27,{gas:1});step(12,{gas:1,steer:1});step(6,{gas:1,steer:1,hand:1});step(20,{gas:.57,steer:1});
       }
       g.renderScene(.015,true);
     }else if(id==='map'||id==='pause'||id==='home')g.goto(id,true);
     else if(id.startsWith('spot')){
       const [,kind,seg,cam='chase',y='0',x='0',a='0']=id.split('_');
       const rd=g.world.roads.find(r=>r.name===(kind==='bay'?'Bay Loop':'Kita Tunnel'));
       const s=rd.segs[Number(seg)];
       g.settings.cam=cam;g.settings.traffic=false;g.settings.hints=false;
       g.start('free',[s.ax-s.rx*5+Number(x),s.ay-s.ry*5+Number(y),s.angle+Number(a)]);g.renderScene(0,true);
     }
     else if(id.startsWith('body')){
       const [,yaw,paint,wing]=id.split('_');
       g.settings.paint=Number(paint);g.settings.wing=wing!=='no';g.apply();g.goto('home',true);
       g.view.dragAngle=Number(yaw);g.renderScene(0,true);
     }
     else if(id==='keys'||id==='testkeys'||id==='classic'){
       g.settingsTab='steer';if(id==='classic')g.settings.keyboard='classic';g.goto('settings',true);
       if(id==='testkeys'){g.keys.add('KeyA');g.previewSteering(.11)}
     }
     else if(id==='look'){g.garageTab='look';g.goto('garage',true)}
     else g.goto(id,true);
     const rects=[...document.querySelectorAll('.dialog,.tune-panel,.titleart,.menu')].filter(e=>e.clientWidth>0).map(e=>[e.getAttribute('class'),e.clientWidth,e.clientHeight,e.scrollWidth,e.scrollHeight]);
     return [rects,g.view.r.info.render.calls,g.view.r.info.render.triangles];
   },id);
   console.log(id,JSON.stringify(stats));
   await p.screenshot({path:'qa/'+(process.env.TAG||'ui-')+id+'.jpg',quality:96,timeout:120000});
 }
}finally{await b.close()}
