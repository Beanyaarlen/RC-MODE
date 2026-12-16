import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {drive} from './drive.mjs';
import {cityMap} from '../map.mjs';
import {dir,dist,World} from '../src/world.js';
import {Session} from '../src/session.js';
import {angle,rad,clamp} from '../src/physics.js';
function pilot(time,x=27){
 const world=new World(cityMap()),s=new Session(world),c=s.car;s.options.traffic=false;
 const tunnel=world.roads.find(r=>r.name==='Kita Tunnel');
 s.start('free',[x,316,.005]);
 let inputs=[],ctrl,idx=2;
 for(let i=0;i<time*360;i++){
  let t=i/360;
  if(i===1199)c.shift(2);
  if(i===2124)c.shift(3);
  if(i%9===0){
   const pos=[c.x,c.y],track=tunnel.points;
   for(let j=idx;j<Math.min(track.length,idx+6);j++)if(dist(pos,track[j])<dist(pos,track[idx]))idx=j;
   let look=track[Math.min(track.length-1,idx+Math.round(2+c.speed*.064))];
   const err=angle(dir(pos,look)-c.a-c.beta*.35);
   const cap=.032+37*rad/(1+(Math.abs(c.u)/8.4)**1.88);
   const steering=clamp(Math.atan2(5.2*Math.sin(err),Math.max(5,dist(pos,look)))/cap,-1,1);
   ctrl={gas:clamp((25.7-c.speed)*.45+.21,.04,1-Math.abs(steering)*.57),brake:clamp((c.speed-26)*.42),steer:steering,analog:true};
   inputs.push(ctrl);
  }
  s.step(ctrl);
 }
 assert.equal(s.touches,0);
 return inputs;
}

// Capture the real game renderer, controls, dashboard and Web Audio mix.
// Replay the same fixed-rate driver input that builds the coastal ghost,
// with a delayed getaway to make the reference car visible.
const capture=[];
const coast=drive('bay',{max:32,capture,delay:.55});
assert.ok(coast.ended && !coast.touches);
const width=1280,height=720;
const b=await chromium.launch({channel:'chrome',headless:true,args:[
  '--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling',
  '--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'
]});
try{
  const p=await b.newPage({offline:true,viewport:{width,height}});
  p.on('pageerror',e=>console.log('ERROR',e.stack));
  p.on('console',e=>{if(e.type()==='error')console.log(e.text().slice(0,600))});
  await p.addInitScript({path:resolve('tests/movie.js')});
  await p.goto(pathToFileURL(resolve('qa/test.html')).href+'#freeze',{timeout:120000});
  await p.waitForFunction(()=>window.ready,{},{timeout:40000});
  const tunnel=pilot(10);
  const title='data:image/png;base64,'+(await p.screenshot({type:'png'})).toString('base64');
  const stats=await p.evaluate(async ({width,height,title,capture,tunnel})=>{
    const g=game,r=g.run,a=g.audio,c=g.car;
    const card=new Image();card.src=title;await card.decode();
    Object.assign(g.settings,{hints:false,quality:'high',volume:.65,reduced:false});
    // Prepare all render paths before starting the realtime recorder.
    for(const [mode,cam] of [['bay','chase'],['free','cockpit'],['free','chase']]){
      g.settings.cam=cam;g.start(mode);g.renderScene(.016,true);
    }
    g.goto('home',true);
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const ct=canvas.getContext('2d',{alpha:false});
    const screen=document.querySelector('#view'),hud=document.querySelector('#dash');
    ct.drawImage(card,0,0,width,height);
    const shots=[
      {secs:1.55},
      {secs:4.4,paint:0,mode:'free',traffic:true,pre:0},
      {secs:4.42,paint:0,mode:'free',traffic:false,pre:3.87,start:[27,316,.005],cam:'cockpit'},
      {secs:8.2,paint:3,mode:'free',traffic:false,pre:4.65},
      {secs:8.45,paint:1,mode:'bay',traffic:false,pre:43.8},
      {secs:1.4}
    ];
    const total=shots.reduce((time,q)=>time+q.secs,0);
    const movie=window.createMovie(canvas,a,total,window,7900000);
    let shot=-1,step=0,elapsed=0,frames=0,peakSlip=0;
    const report=[];
    const record=()=>{
      if(shot>0&&shot<5)report.push({shot,gear:c.gear,kmh:c.kmh,score:r.drift.score,touches:r.touches,angle:c.a/Math.PI*180,peakSlip,gate:r.gate});
    };
    const start=n=>{
      record();
      shot=n;step=0;peakSlip=0;
      const q=shots[shot];
      if(q.mode){
        Object.assign(g.settings,{cam:q.cam||'chase',paint:q.paint,traffic:q.traffic,transmission:shot===4?'auto':'manual'});
        const emitCue=a.cue;
        a.cue=()=>{};g.apply();g.start(q.mode,q.start);
        while(step<Math.round(q.pre*360))advance();
        a.cue=emitCue;
      }else if(n>0){
        a.paused=true;a.update(c,g.settings,false,.03);
      }
    };
    function advance(){
      const t=step/360;
      if(shot===1||shot===2){
        if(step===1199)g.shift(2,false);
        if(step===2124)g.shift(3,false);
        r.step(shot===1?{gas:1}:tunnel[Math.floor(step/9)]);
      }else if(shot===3){
        if(step===1080)g.shift(2,false);
        if(step===4270)g.shift(3,false);
        const j=step-2034;
        // Brake to set up the corner. Tap the rear handbrake at turn-in.
        r.step(j<0?{gas:1}:j<126?{brake:1,steer:j<83?0:-1}:j<198?{hand:1,steer:-1}:
          {gas:1,steer:j<1379?-1:j<1559?1:0});
      }else if(shot===4)r.step(capture[Math.floor(step/9)]);
      peakSlip=Math.max(peakSlip,Math.abs(c.beta/Math.PI*180));
      step++;
    }
    start(0);
    for(;frames<Math.round(total*30);frames++){
      const time=frames/30,dt=1/30;
      let cut=false;
      if(time-elapsed>=shots[shot].secs){
        elapsed+=shots[shot].secs;
        start(shot+1);cut=true;
      }
      const q=shots[shot],within=time-elapsed;
      if(q.mode){
        const target=Math.round((q.pre+within)*360);
        while(step<target)advance();
        a.update(c,g.settings,true,dt);
        g.renderScene(dt,cut);
        ct.drawImage(screen,0,0,width,height);
        ct.drawImage(hud,0,0,width,height);
      }else ct.drawImage(card,0,0,width,height);
      if(shot===5&&within>.75){
        ct.fillStyle='rgba(4,6,14,'+Math.min(1,(within-.75)*2)+')';ct.fillRect(0,0,width,height);
      }
      await movie.picture();
    }
    const file=window.captureFile=await movie.finish();
    return {bytes:file.size,frames,report};
  },{width,height,title,tunnel,capture:capture.slice(0,2200)});
  console.log('Capture',JSON.stringify(stats,null,2));
  assert.equal(stats.report.length,4);
  assert.ok(stats.report.every(x=>!x.touches));
  assert.ok(stats.report[2].score>1000);
  const parts=[];
  for(let start=0;start<stats.bytes;start+=1048576){
    let data=await p.evaluate(start=>new Promise(resolve=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(reader.result.split(',')[1]);
      reader.readAsDataURL(window.captureFile.slice(start,start+1048576));
    }),start);
    parts.push(Buffer.from(data,'base64'));
  }
  writeFileSync('Yoru Drive - Cuplikan.mp4',Buffer.concat(parts));
}finally{await b.close()}
