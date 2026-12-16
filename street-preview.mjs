// The camera, city, car, dashboard, tyres and engine audio all run locally.
// Use the deterministic test build to sample real simulation steps at 30 fps.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {presets} from '../src/physics.js';
import {locations} from '../src/city.js';

const width=1280,height=720;
const b=await chromium.launch({channel:'chrome',headless:true,args:[
  '--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling',
  '--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'
]});
try{
  const p=await b.newPage({offline:true,viewport:{width,height}});
  const warnings=[];
  p.on('pageerror',e=>{console.log('Page error',e.message?.slice(0,260));warnings.push(e.message)});
  p.on('console',e=>{if(e.type()==='error'||e.text().startsWith('Cut '))console.log(e.text().slice(0,340))});
  await p.addInitScript({path:resolve('tests/movie.js')});
  await p.goto(pathToFileURL(resolve('qa/test.html')).href+'#freeze',{timeout:120000});
  await p.waitForFunction(()=>window.ready,undefined,{timeout:65000});
  await p.mouse.move(10,5);
  await p.evaluate(()=>{game.settings.reduced=true;game.settings.quality='high';game.apply();game.renderScene(.016,true)});
  const cards={};
  for(const [name,page,values] of [['title','home',{}],['jobs','map',{mapTab:'jobs',pin:'job0'}],
    ['tyres','service',{serviceTab:'tires'}],['shop','garage',{garageTab:'parts'}],['clubs','career',{careerTab:'clubs'}]]){
    await p.evaluate(({page,values})=>{
      const g=game;g.goto('home',true);
      if(page==='map')g.start('free',[288,-520,-1.956]);
      if(page==='garage')g.settings.paint=3;
      Object.assign(g,values);g.goto(page);
    },{page,values});
    await p.waitForTimeout(325);
    cards[name]='data:image/png;base64,'+(await p.screenshot({type:'png'})).toString('base64');
  }
  const shots=[
    {n:'title',secs:1.6},
    {n:'street',secs:8,pre:4.65,mode:'free',paint:0,telemetry:true},
    {n:'jobs',secs:1.8},
    {n:'courier',secs:4,pre:1.65,mode:'free',paint:0},
    {n:'tyres',secs:1.6},
    {n:'shop',secs:1.8},
    {n:'drag',secs:5.2,pre:2.2,mode:'drag',paint:3},
    {n:'tandem',secs:6.4,pre:6.15,mode:'tandem',paint:3},
    {n:'clubs',secs:2},
    {n:'outro',secs:1.4,mode:'free',pre:0,paint:0}
  ];
  const report=await p.evaluate(async ({shots,width,height,cards,presets,job})=>{
    const g=game,s=g.run,c=g.car,a=g.audio,pictures={};
    for(const [name,src] of Object.entries(cards)){
      const pic=new Image();pic.src=src;await pic.decode();pictures[name]=pic;
    }
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d',{alpha:false}),road=document.querySelector('#view'),dash=document.querySelector('#dash');
    const total=shots.reduce((sum,q)=>sum+Math.round(q.secs*30),0);
    const movie=createMovie(canvas,a,total/30,window,8100000);
    const stats={frames:0,segments:[]};
    Object.assign(g.settings,{quality:'high',hints:true,cam:'chase',volume:.65,radio:1,radioLevel:62,reduced:false});
    for(const q of shots){
      let step=0,peak=0,min=0;
      const advance=()=>{
        const t=step/360;
        if(q.n==='tandem'){
          if(step===2160)g.shift(2,false);
          const turn=t>=6.93;
          s.step({gas:+!s.countdown,steer:turn?-1:0,hand:+(turn&&t<7.14)});
        }else if(q.n==='drag'){
          s.step({gas:1,boost:+(!s.countdown&&t>5)});
        }else if(q.n==='courier'){
          if(step===1080)g.shift(2,false);
          s.step({gas:1});
        }else if(q.n==='street'){
          if(step===1080)g.shift(2,false);
          if(step===4270)g.shift(3,false);
          const j=step-2070;
          s.step({gas:+(j<0||j>=252),brake:+(j>=0&&j<180),hand:+(j>=180&&j<252),
            steer:j<180?0:j<1382?-1:j<1562?1:0});
        }
        peak=Math.max(peak,c.beta*180/Math.PI);min=Math.min(min,c.beta*180/Math.PI);
        step++;
      };
      console.log('Cut '+q.n+' @ '+stats.frames);
      if(q.mode){
        const saved=a.cue;a.cue=()=>{};
        Object.assign(g.settings,{traffic:q.n==='courier',paint:q.paint,telemetry:!!q.telemetry,
          transmission:q.n==='drag'?'auto':'manual',tune:{...presets[q.n==='tandem'?'drift':'street']}});
        g.apply();g.start(q.mode,q.n==='courier'?job.pos:undefined);
        if(q.n==='courier'&&!s.city.begin(job))throw Error('Courier failed');
        if(q.n==='outro')g.goto('home',true);
        while(step<Math.round(360*q.pre))advance();
        a.cue=saved;
      }else{
        a.paused=true;a.update(c,g.settings,false,.03);a.cue('click');
      }
      const frames=Math.round(q.secs*30);
      for(let i=0;i<frames;i++){
        if(q.mode){
          if(q.n==='outro')g.view.dragAngle=-.12+i*.0045;
          while(step<Math.round(360*q.pre)+12*i)advance();
          a.update(c,g.settings,true,1/30);
          g.renderScene(1/30,!i);
          ctx.drawImage(road,0,0,width,height);
          if(q.n!=='outro')ctx.drawImage(dash,0,0,width,height);
        }else ctx.drawImage(pictures[q.n],0,0,width,height);
        if(!q.mode||q.n==='outro'){
          a.volume(g.settings);a.radio.update(a.ctx,g.settings,true);
        }
        if(q.n==='outro'&&i>frames-18){
          const fade=(i-frames+18)/17;
          ctx.fillStyle='rgba(3,6,18,'+fade+')';ctx.fillRect(0,0,width,height);
          a.master.gain.setTargetAtTime(.65*(1-fade),a.ctx.currentTime,.02);
        }
        stats.frames++;
        await movie.picture();
      }
      if(q.mode&&q.n!=='outro')stats.segments.push({name:q.n,peak,min,score:s.displayScore,
        heading:c.a*180/Math.PI,speed:c.kmh,hits:s.touches,launch:s.launch,paired:s.lead?.seconds});
    }
    window.captureFile=await movie.finish();stats.bytes=captureFile.size;
    return stats;
  },{shots,width,height,cards,presets,job:locations.job0});
  console.log('Rendered',JSON.stringify(report,null,2));
  assert.deepEqual(warnings,[]);
  assert.equal(report.frames,1014);assert.equal(report.segments.length,4);
  assert.ok(report.segments.every(v=>v.hits===0));
  const [slide,delivery,drag,tandem]=report.segments;
  assert.ok(slide.score>800&&slide.peak>15&&slide.heading< -75&&slide.heading> -105);
  assert.ok(delivery.speed>60&&drag.speed>50&&tandem.paired>3);
  const chunks=[];
  for(let start=0;start<report.bytes;start+=1048576){
    const part=await p.evaluate(start=>new Promise(resolve=>{
      const r=new FileReader();
      r.onload=()=>resolve(r.result.split(',')[1]);
      r.readAsDataURL(window.captureFile.slice(start,start+1048576));
    }),start);
    chunks.push(Buffer.from(part,'base64'));
  }
  writeFileSync('Yoru Drive - Aoba 2.0.mp4',Buffer.concat(chunks));
}finally{await b.close()}
