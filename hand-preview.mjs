// Reproduce the same held keys in both selectable models. All camera views,
// telemetry, engine sounds and map traces come from the running game.
import {chromium} from 'playwright-core';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {heldTurn} from './handbrake.mjs';
import {pad} from '../src/world.js';
const quick=process.argv.includes('--stills');
const left=heldTurn(4,-1,0,'street21'),right=heldTurn(7,1,0,'street21');
const transfer={...left,start:pad,practice:true,events:[
  {i:0,down:['KeyW']},{i:1080,shift:true},{i:1620,down:['KeyA','Space']},
  {i:2232,down:['KeyD'],up:['KeyA']},{i:2928,down:['KeyA'],up:['KeyD','Space']},
  {i:3097,up:['KeyA']}
]};
const b=await chromium.launch({channel:'chrome',headless:true,args:[
  '--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling',
  '--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
try{
  const p=await b.newPage({offline:true,viewport:{width:896,height:504}});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.stack);console.error(e.stack)});
  p.on('console',e=>{if(e.type()==='log')console.log(e.text().slice(0,220))});
  await p.addInitScript({path:resolve('tests/movie.js')});
  await p.goto(pathToFileURL(resolve('qa/test.html')).href+'#freeze',{timeout:100000});
  await p.waitForFunction(()=>window.ready,null,{timeout:65000});
  await p.evaluate(source=>{
    const f=document.createElement('iframe');
    f.style.cssText='position:absolute;inset:0;width:100%;height:100%;border:0;z-index:2000';
    f.id='street';f.srcdoc=source;document.body.append(f);
  },readFileSync('qa/test.html','utf8'));
  await p.waitForFunction(()=>document.getElementById('street').contentWindow?.game?.ready,null,{timeout:65000});
  const {report,bytes,frames,stills}=await p.evaluate(async ({list,quick})=>{
    const windows=[window,document.getElementById('street').contentWindow];
    const canvas=document.createElement('canvas');
    canvas.width=1280;canvas.height=720;
    const ct=canvas.getContext('2d',{alpha:false}),pi=Math.PI;
    const navy='#080e1d',white='#f4f9ff',muted='#b3c3db',pink='#ff6888',cyan='#61f4ff',orange='#ffd378';
    const text=(s,x,y,size,color=white,align='left',font='Raj',weight=700,max=1280)=>{
      ct.textAlign=align;ct.textBaseline='middle';ct.font=weight+' '+size+'px '+font+', Jakarta, sans-serif';
      ct.fillStyle=color;ct.fillText(s,x,y,max);
    };
    const rect=(x,y,w,h,r,col)=>{ct.fillStyle=col;ct.beginPath();ct.roundRect(x,y,w,h,r);ct.fill()};
    const line=(x,y,r,s,col,w=1)=>{ct.beginPath();ct.moveTo(x,y);ct.lineTo(r,s);ct.lineWidth=w;ct.strokeStyle=col;ct.stroke()};
    const fmt=n=>n.toFixed(2).replace('.',',');
    const degrees=a=>Math.atan2(Math.sin(a),Math.cos(a))*180/pi;
    const bearing=a=>Math.abs(a)<.5?'0°':Math.round(Math.abs(a))+'° '+(a<0?'kiri':'kanan');
    const back=ct.createLinearGradient(0,0,1280,720);
    back.addColorStop(0,'#141b35');back.addColorStop(.45,navy);back.addColorStop(1,'#0b2130');
    const shade=ct.createLinearGradient(0,420,0,497);
    shade.addColorStop(0,'#060c1900');shade.addColorStop(1,'#060c19e5');
    const sims=windows.map((win,i)=>{
      const g=win.game;g.frozen=true;win.cancelAnimationFrame(g.frameId);
      Object.assign(g.settings,{roadModel:i?'street21':'yoru2',quality:'high',rain:true,traffic:false,cam:'chase',
        transmission:'manual',hints:false,hideHud:true,keyboard:'responsive',assist:'sport',driftAssist:true,
        cornerAssist:true,paint:0,volume:.65,reduced:false,telemetry:false,mute:false});
      g.apply();
      return {g,c:g.car,view:win.document.getElementById('view'),initial:structuredClone(g.player),col:i?cyan:pink};
    });
    const audio=sims[1].g.audio;
    const movie=quick?null:window.createMovie(canvas,audio,22.5,windows[1],8300000);
    const stills=[],report=[];
    let frames=0;
    function advance(s,q,goal){
      const {g,c}=s;
      while(s.tick<goal){
        const i=s.tick++;
        if(i===q.entry){s.x=c.x;s.y=c.y;s.speed=c.kmh;s.trace.push([0,0])}
        while(q.events[s.cursor]?.i===i){
          const e=q.events[s.cursor++];
          if(e.shift)g.driveKey('KeyE');
          for(const k of e.up||[])g.keys.delete(k);
          for(const k of e.down||[])g.keys.add(k);
        }
        g.run.step(g.input());
        if(i>=q.entry&&i%4===0)s.trace.push([c.x-s.x,c.y-s.y]);
        if(i===q.entry+359){
          s.offset=Math.abs(c.x-s.x);
          s.direction=degrees(Math.atan2(c.vx,c.vy));
        }
        if(c.contact&&!s.hit)s.hit=[c.x-s.x,c.y-s.y];
      }
    }
    function trace(s,x,q){
      const y=508,w=165,h=130;
      const scale=q.practice?1.20:q.speed>80?1.32:1.70;
      const sx=x+(q.practice?102:q.side<0?139:26),sy=y+115;
      ct.save();ct.beginPath();ct.roundRect(x,y,w,h,9);ct.clip();
      rect(x,y,w,h,0,'#0e1a2c');
      for(let k=-8;k<=8;k++){
        const gap=10*scale;
        line(sx+k*gap,y,sx+k*gap,y+h,'#203148');
        line(x,sy+k*gap,x+w,sy+k*gap,'#203148');
      }
      if(!q.practice&&s.trace.length){
        const crossing=sy-(-100-s.y)*scale;
        const center=sx+(32-s.x)*scale;
        line(center,y,center,y+h,'#364960',33*scale);
        line(x,crossing,x+w,crossing,'#364960',33*scale);
        line(center,y,center,y+h,'#50607a',1);
        line(x,crossing,x+w,crossing,'#50607a',1);
      }
      if(s.trace.length){
        ct.beginPath();ct.moveTo(sx,sy);
        for(const v of s.trace)ct.lineTo(sx+v[0]*scale,sy-v[1]*scale);
        ct.strokeStyle=s.col;ct.lineWidth=3.4;ct.lineJoin='round';ct.stroke();
        const dot=(a,b,col,r)=>{ct.beginPath();ct.fillStyle=col;ct.arc(a,b,r,0,2*pi);ct.fill()};
        dot(sx,sy,'#abc2db',3);
        if(s.hit)dot(sx+s.hit[0]*scale,sy-s.hit[1]*scale,orange,4.2);
        const [u,v]=s.trace.at(-1);
        dot(sx+u*scale,sy-v*scale,s.col,5);dot(sx+u*scale,sy-v*scale,white,2);
      }else text('LINTASAN',x+w/2,y+h/2,17,muted,'center');
      ct.restore();
    }

    function draw(q,n,t,dt,f){
      ct.fillStyle=back;ct.fillRect(0,0,1280,720);
      rect(30,20,5,64,2,cyan);
      text('YORU DRIVE    /    UJI REM TANGAN     '+(n+1)+'  /  3',51,29,18,cyan);
      text(['Belok kiri','Belok kanan','Pindah dari kiri ke kanan'][n],50,66,44,white,'left','Barlow',800);
      text('TOMBOL AKTIF',1247,24,16,muted,'right');
      const held=sims[1].g.keys;
      for(const [id,key] of ['W','A','S','D','SPASI'].entries()){
        const on=held.has(id===4?'Space':'Key'+key),x=882+id*63,w=id===4?114:54;
        rect(x,40,w,47,8,on?(id===4||id===2?orange:cyan):'#23324a');
        text(key,x+w/2,64,25,on?navy:'#93a6c4','center');
      }
      const slow=t>=0&&t<1;
      const phase=t<0?'MASUK  ·  '+q.speed+' KM/JAM':slow?'GERAK LAMBAT  0,5×':'WAKTU NYATA';
      text(phase,838,31,17,slow?orange:muted,'right');
      text(t<0?'SIAP':'+'+fmt(t)+' dtk',838,69,33,white,'right');
      for(const [i,s] of sims.entries()){
        const x=i?655:30,{g,c,col}=s;
        rect(x,107,595,3,1,col);
        text(i?'2.1    STREET':'2.0    SEBELUMNYA',x,135,26,col);
        if(s.hit)text('MENYENTUH PEMBATAS',x+595,135,18,orange,'right');
        else if(t>=0)text(q.practice?'LATIHAN DRIFT':'JELAJAH KOTA',x+595,135,17,muted,'right');
        g.renderScene(dt,f===0||quick);
        ct.save();ct.beginPath();ct.roundRect(x,158,595,335,10);ct.clip();
        ct.drawImage(s.view,x,158,595,335);
        ct.fillStyle=shade;ct.fillRect(x,419,595,78);
        text(Math.round(c.kmh)+' km/jam',x+16,471,24,white);
        text('GIGI  '+c.gear,x+577,471,20,white,'right');
        ct.restore();
        trace(s,x,q);
        const rot=degrees(Math.atan2(c.vx,c.vy));
        const dist=s.offset??Math.abs(c.x-(s.x??c.x));
        const dx=x+189;
        text('ARAH LAJU',dx,530,17,muted);
        text(bearing(rot),dx,571,37,white,'left','Raj',700,176);
        text('Selip  '+Math.round(Math.abs(degrees(c.beta)))+'°',dx,614,18,muted,'left','Jakarta',650);
        line(x+374,520,x+374,625,'#33445c');
        text('GESER DALAM 1 DETIK',x+398,530,17,muted);
        text(fmt(dist)+' m',x+398,571,41,col);
        rect(x+398,608,194,8,4,'#273955');
        if(dist>0)rect(x+398,608,Math.min(194,dist*40),8,4,col);
      }
      line(30,655,1250,655,'#2a405b');
      const note=q.practice?(t<1.70?'W dan Spasi tetap ditahan saat setir berganti arah.':
        t<3.64?'D membalik arah selip selama rem tangan masih ditahan.':'Lepas Spasi dan balas setir sebentar untuk meluruskan mobil.'):
        t<0?'Kedua mobil memakai posisi awal, gigi, dan tekanan tombol yang sama.':
        t<q.hold/360?'W, '+(q.side<0?'A':'D')+' dan Spasi ditahan bersamaan. Garis di peta mengikuti posisi mobil.':
        'Spasi dilepas. Setir dibalas sebentar, lalu mobil keluar dari tikungan.';
      text(note,30,683,19,white,'left','Jakarta',650,1090);
      text('AOBA CITY',1250,683,20,muted,'right');
      rect(0,715,1280*(frames+1)/675,5,0,cyan);
    }
    for(const [n,q] of list.entries()){
      for(const s of sims){
        const g=s.g;
        g.player=g.run.player=g.run.city.player=structuredClone(s.initial);
        g.start(q.practice?'practice':'free',q.start);
        Object.assign(s,{trace:[],hit:null,tick:0,cursor:0,offset:null,x:null,y:null});
        advance(s,q,q.entry-432);
      }
      for(let f=0;f<225;f++){
        const frame=n*225+f,slow=f>=36&&f<96;
        const ticks=f<36?(f-36)*12:f<96?(f-36)*6:360+(f-96)*12;
        for(const s of sims)advance(s,q,q.entry+ticks);
        if(quick&&![10,96,120,145,190,218].includes(f))continue;
        if(movie){
          audio.update(sims[1].c,sims[1].g.settings,true,1/30);
          if(frame>=664)audio.master.gain.setTargetAtTime(Math.max(0,(673-frame)*.07),frame/30,.035);
        }
        draw(q,n,ticks/360,slow?1/60:1/30,f);
        if(movie)await movie.picture();
        else if([10,96,145,218].includes(f))stills.push([n,f,canvas.toDataURL('image/jpeg',.94)]);
        frames++;
      }
      report.push(sims.map(s=>({kmh:s.speed,metres:s.offset,course:s.direction,hits:s.g.run.touches,
        x:s.c.x,y:s.c.y,heading:degrees(Math.atan2(s.c.vx,s.c.vy)),points:s.g.run.drift.score})));
      console.log('Recorded scene '+(n+1));
    }
    const clip=window.clip=movie?await movie.finish():null;
    return {report,bytes:clip?.size,frames,stills};
  },{list:[left,right,transfer],quick});
  assert.deepEqual(errors,[]);
  console.log('Results',JSON.stringify(report));
  for(const [i,[old,street]] of report.entries()){
    assert.equal(old.kmh,street.kmh);
    assert.ok(street.metres>old.metres*1.8);
    assert.equal(street.hits,0);
    if(i<2){assert.ok(Math.abs(Math.abs(street.heading)-90)<1);assert.ok(old.hits>0)}
  }
  if(quick)for(const [n,f,url] of stills)writeFileSync('qa/hand-frame-'+n+'-'+f+'.jpg',Buffer.from(url.split(',')[1],'base64'));
  else{
    assert.equal(frames,675);
    const chunks=[];
    for(let i=0;i<bytes;i+=1048576){
      const raw=await p.evaluate(i=>new Promise(resolve=>{
        const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);
        reader.readAsDataURL(window.clip.slice(i,i+1048576));
      }),i);
      chunks.push(Buffer.from(raw,'base64'));
    }
    writeFileSync('Yoru Drive - Rem Tangan 2.1.mp4',Buffer.concat(chunks));
    console.log('MP4',frames,bytes);
  }
}finally{await b.close()}
