// The two cars start at the same mark, on identical tyres, and use the same
// fixed-tick key events. Stop each run at the first 180° change in the actual
// direction of travel. No camera or body orientation enters the width metric.
import {chromium} from 'playwright-core';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {heldTurn} from './handbrake.mjs';
import {haruSlide} from './haru.mjs';
const quick=process.argv.includes('--stills');
const turn={mode:'practice',entry:1602,events:[{i:0,down:['KeyW']},{i:1080,shift:true},
  {i:1602,down:['KeyD','Space']}]};
const slide={...heldTurn(7,-1),mode:'free'};
const haru={mode:'haru',entry:6552,events:haruSlide(15.2,2.35,1.6).map(({tick,shift,codes})=>
  ({i:tick+1080,shift,up:['KeyW','KeyA','KeyS','KeyD','Space'],down:codes}))};
const b=await chromium.launch({channel:'chrome',headless:true,args:[
  '--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling',
  '--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
try{
  const p=await b.newPage({offline:true,viewport:{width:1280,height:720}});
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
    const back=ct.createLinearGradient(0,0,1280,720);
    back.addColorStop(0,'#141b35');back.addColorStop(.45,navy);back.addColorStop(1,'#0b2130');
    const sims=windows.map((win,i)=>{
      const g=win.game;g.frozen=true;win.cancelAnimationFrame(g.frameId);
      Object.assign(g.settings,{roadModel:i?'street':'street22',quality:'high',rain:true,traffic:false,cam:'chase',
        transmission:'manual',hints:false,hideHud:true,keyboard:'responsive',assist:'sport',driftAssist:true,
        cornerAssist:true,paint:0,volume:.65,reduced:false,telemetry:false,mute:false});
      g.apply();
      return {g,c:g.car,view:win.document.getElementById('view'),initial:structuredClone(g.player),col:i?cyan:pink};
    });
    const audio=sims[1].g.audio;
    const movie=quick?null:window.createMovie(canvas,audio,24,windows[1],8200000);
    const stills=[],report=[],count=[270,180,270];
    const title=['Putar balik dari 70 km/jam','Balas setir di simpang Akari','Tikungan tajam di Haru Pass'];
    const shadow=ct.createLinearGradient(0,0,0,138);
    shadow.addColorStop(0,'#060b19f8');shadow.addColorStop(1,'#060b1900');
    const bottom=ct.createLinearGradient(0,515,0,720);
    bottom.addColorStop(0,'#060b1900');bottom.addColorStop(1,'#060b19f9');
    const ring=(x,y,r,col)=>{ct.beginPath();ct.arc(x,y,r,0,pi*2);ct.fillStyle=col;ct.fill()};
    const out=sims[1];
    let frames=0;
    function advance(s,q,tick){
      const {c,g}=s;
      while(s.tick<tick&&!g.run.ended&&!s.done){
        const i=s.tick++;
        if(i===q.entry){
          s.entry=c.kmh;s.x=c.x;s.y=c.y;s.course=Math.atan2(c.vx,c.vy);s.path.push([0,0]);
        }
        while(q.events[s.cursor]?.i===i){
          const event=q.events[s.cursor++];
          for(const k of event.up||[])g.keys.delete(k);
          for(const k of event.down||[])g.keys.add(k);
          if(event.shift)g.driveKey('ShiftRight');
        }
        g.run.step(g.input());
        if(i<q.entry)continue;
        const a=Math.atan2(c.vx,c.vy);
        s.delta+=degrees(a-s.course);s.course=a;
        s.peak=Math.max(s.peak,Math.abs(c.slideAngle)*180/pi);
        if(q.mode==='practice'){
          s.width=c.x-s.x;s.done=s.delta>=180;
          if(i%3===0||s.done)s.path.push([s.width,c.y-s.y]);
        }
      }
    }
    function controls(held){
      for(const [i,key] of ['W','A','S','D','SPASI'].entries()){
        const on=held.has(i===4?'Space':'Key'+key),x=882+i*63,w=i===4?114:54;
        rect(x,40,w,46,7,on?(i===4||i===2?orange:cyan):'#21314a');
        text(key,x+w/2,64,25,on?navy:'#b5c4da','center');
      }
    }
    function header(n){
      rect(30,21,5,63,2,cyan);
      text('YORU DRIVE   /   2.3 TAJAM      •      0'+(n+1)+'   /   03',51,29,18,cyan);
      text(title[n],49,65,42,white,'left','Barlow',800,604);
      text(n===0?'INPUT SAMA':n===1?'CHUO-DORI':'JALUR GUNUNG',839,33,17,muted,'right');
      text(n===0?'GIGI  2':n===1?'BELOK KIRI':'BELOK KANAN',839,65,22,white,'right');
      controls(out.g.keys);
    }
    const one=n=>n.toFixed(1).replace('.',',');
    function route(s,x){
      // Fixed equal scale for both cars. Each grid square measures 10 m.
      rect(x,506,209,138,9,'#0e1b30');
      ct.save();ct.beginPath();ct.roundRect(x,506,209,138,9);ct.clip();
      const project=(u,v)=>[x+18+2.86*u,626-v*2.86];
      for(let i=0;i<=6;i++)line(...project(i*10,0),...project(i*10,40),'#345169');
      for(let j=0;j<=4;j++)line(...project(0,j*10),...project(60,j*10),'#345169');
      if(s.path.length){
        ct.beginPath();
        s.path.forEach(([u,v],i)=>i?ct.lineTo(...project(u,v)):ct.moveTo(...project(u,v)));
        ct.strokeStyle=s.col;ct.lineCap=ct.lineJoin='round';ct.lineWidth=3.8;ct.stroke();
        const [u,v]=project(...s.path.at(-1));
        ring(...project(0,0),4.5,white);
        if(s.done){ct.setLineDash([4,4]);line(u,v,u,626,s.col,1.5);ct.setLineDash([])}
        ct.translate(u,v);ct.rotate(s.course);
        ct.beginPath();ct.moveTo(0,-10);ct.lineTo(7,8);ct.lineTo(0,5);ct.lineTo(-7,8);ct.closePath();
        ct.fillStyle=s.col;ct.fill();ct.lineWidth=1.5;ct.strokeStyle=white;ct.stroke();
      }
      ct.restore();
    }
    function split(f){
      ct.fillStyle=back;ct.fillRect(0,0,1280,720);
      header(0);
      for(const [i,s] of sims.entries()){
        const {c,g,col}=s,x=i?653:30;
        rect(x,105,597,3,1,col);
        text(i?'2.3    TAJAM':'2.2    STREET',x,131,24,col);
        const t=(s.tick-list[0].entry)/360;
        const stage=s.done?'180°  •  '+fmt(t)+' dtk':t>0?'ARAH LAJU    '+Math.round(s.delta)+'°':'MENUJU TITIK MASUK';
        text(stage,x+597,131,19,s.done?col:muted,'right');
        if(!s.drawn||quick)g.renderScene(1/30,f===0||quick);
        ct.save();ct.beginPath();ct.roundRect(x,152,597,335,10);ct.clip();
        if(s.drawn)ct.drawImage(s.freeze,x,152,597,335);
        else{
          ct.drawImage(s.view,x,152,597,335);
          if(s.done){
            const last=document.createElement('canvas');last.width=597;last.height=335;
            last.getContext('2d').drawImage(s.view,0,0,597,335);s.freeze=last;s.drawn=true;
          }
        }
        const panel=ct.createLinearGradient(0,395,0,487);
        panel.addColorStop(0,'#02071600');panel.addColorStop(1,'#040917e0');
        ct.fillStyle=panel;ct.fillRect(x,395,597,94);
        text(one(c.kmh)+' km/jam',x+17,463,23,white);
        text('SELIP    '+Math.round(Math.abs(c.slideAngle)*180/pi)+'°',x+579,463,22,white,'right');
        ct.restore();
        route(s,x);
        text('SELIP PUNCAK',x+236,535,18,muted);
        text(s.peak?one(s.peak)+'°':'–',x+234,591,45,white,'left','Barlow',800);
        line(x+377,530,x+377,620,'#496282');
        text(s.done?'LEBAR PUTAR':'JARAK SAMPING',x+402,535,18,muted);
        text(t>0?one(s.width)+' m':'–',x+400,590,51,col,'left','Barlow',800);
      }
      line(30,659,1250,659,'#35516d');
      const done=sims.every(s=>s.done);
      const note=done?'Dengan kemudi Tajam, lebar putar berkurang '+Math.round(100*(1-out.width/sims[0].width))+'%.':
        'Setiap tayangan berhenti saat arah laju berubah 180°. Satu kotak mewakili 10 meter.';
      text(note,30,686,19,done?cyan:white,'left','Jakarta',700,1080);
      text('DERMAGA AOBA',1250,686,18,muted,'right');
    }
    function full(n,f){
      const {c,g}=out,s=g.run,d=s.drift,slip=Math.abs(c.slideAngle/pi*180);
      g.renderScene(1/30,f===0||quick);
      ct.drawImage(out.view,0,0,1280,720);
      ct.fillStyle=shadow;ct.fillRect(0,0,1280,138);
      ct.fillStyle=bottom;ct.fillRect(0,515,1280,205);
      header(n);
      if(n===1){
        const t=out.tick-list[1].entry;
        const cue=t<0?'Masuk di gigi dua':t<list[1].hold?'Gas, belok kiri, dan tahan Spasi':
          t<list[1].hold+169?'Lepas Spasi dan balas setir':'Luruskan mobil di Akari';
        text('SUDUT SELIP',32,617,20,cyan);text(Math.round(slip)+'°',30,662,46,white,'left','Barlow',800);
        text('POIN DRIFT',206,617,20,cyan);text(Math.round(d.score+d.pending)+' PT',204,662,44,white,'left','Barlow',800);
        text(cue,682,654,24,white,'center','Jakarta',750,488);
        text('GIGI',1024,617,20,muted,'center');text(String(c.gear),1024,662,45,cyan,'center','Barlow',800);
        line(1074,609,1074,682,'#67829b');
        text('KM/JAM',1246,617,20,muted,'right');text(String(Math.round(c.kmh)),1247,660,56,white,'right','Barlow',800);
        return;
      }
      const run=s,t=s.elapsed;
      const pts=run.course.points;
      const project=(x,y)=>[25+(x-54)*1.38,680-(y-374)*1.38];
      rect(27,488,183,200,14,'#060c19db');
      ct.save();ct.beginPath();ct.roundRect(27,488,183,200,14);ct.clip();
      ct.beginPath();for(const [index,q] of pts.entries())index?ct.lineTo(...project(...q)):ct.moveTo(...project(...q));
      ct.lineJoin=ct.lineCap='round';ct.lineWidth=25;ct.strokeStyle='#24334e';ct.stroke();
      ct.lineWidth=2.6;ct.strokeStyle=cyan;ct.stroke();
      for(let i=2;i<=4;i++){
        const [x,y]=project(...run.course.gates[i]);
        ring(x,y,5.5,white);
        text(String(i+1),x+(i===3?22:0),y+(i===3?0:i===4?20:-19),20,white,'center');
      }
      const [px,py]=project(c.x,c.y);
      ct.translate(px,py);ct.rotate(c.a);
      ct.beginPath();ct.moveTo(0,-14);ct.lineTo(9.4,9);ct.lineTo(0,6);ct.lineTo(-9.4,9);ct.closePath();
      ct.strokeStyle=white;ct.lineWidth=2;ct.fillStyle=pink;ct.fill();ct.stroke();ct.restore();
      const phase=t<=14.4?0:t<=15.2?1:t<=17.55?2:t<=19.15?3:t<=21.55?4:5;
      const cue=['Dekati gerbang 3 di gigi dua','Rem sambil mulai belok kanan','Tahan gas, D, dan Spasi','Lepas D dan Spasi, tetap gas','Arahkan lagi ke kanan','Ikuti arah jalan keluar'][phase];
      const sub=['Lihat posisi mobil di peta kecil','S mengurangi kecepatan sebelum drift','Lewati gerbang 4 sambil meluncur','Tunggu sampai ban kembali mencengkeram','Ikuti lengkung jalan menuju gerbang 5','Pilih waktu lepas sesuai laju mobil'][phase];
      text(['MENDEKATI TIKUNGAN','MASUK TIKUNGAN','DRIFT KANAN','SESUDAH GERBANG 4','KELUAR TIKUNGAN','MENUJU TIKUNGAN S'][phase],237,585,20,phase===2?orange:cyan);
      text(cue,235,627,38,white,'left','Barlow',800,563);
      text(sub,237,672,18,'#d5e0f0','left','Jakarta',600,559);
      text('SUDUT SELIP',905,609,18,muted,'center');
      text(Math.round(slip)+'°',905,654,46,slip>=10?orange:white,'center','Barlow',800);
      line(982,601,982,679,'#7392b9');
      text('GIGI',1043,609,18,muted,'center');text(String(c.gear),1043,654,46,cyan,'center','Barlow',800);
      line(1106,601,1106,679,'#7392b9');
      text('KM/JAM',1246,609,18,muted,'right');text(String(Math.round(c.kmh)),1247,650,56,white,'right','Barlow',800);
    }
    for(const [n,q] of list.entries()){
      const live=n===0?sims:[out];
      for(const s of live){
        const {g}=s;
        g.player=g.run.player=g.run.city.player=structuredClone(s.initial);
        g.start(q.mode,q.start);
        Object.assign(s,{tick:0,cursor:0,entry:null,path:[],done:false,drawn:false,width:0,course:0,delta:0,peak:0});
      }
      for(let f=0;f<count[n];f++){
        const target=(n===2?17*360:q.entry-360)+(f+1)*12;
        for(const s of live)advance(s,q,target);
        if(quick&&![[14,58,112,172,239],[5,65,110,145,179],[21,65,123,182,248]][n].includes(f))continue;
        if(movie){
          // Fade the engine down while both comparisons are paused on screen.
          const level=n===0&&sims[0].done?Math.max(.11,(232-f)/32):1;
          audio.update(out.c,{...out.g.settings,volume:out.g.settings.volume*level},true,1/30);
          if(frames>=702)audio.master.gain.setTargetAtTime(Math.max(0,(717-frames)*.04),frames/30,.035);
        }
        if(n===0)split(f);else full(n,f);
        rect(0,715,1280*(n===0?f+1:n===1?f+271:f+451)/720,5,0,cyan);
        if(movie)await movie.picture();
        else stills.push([n,f,canvas.toDataURL('image/jpeg',.94)]);
        frames++;
        if(!quick&&frames%120===0)console.log('Frame '+frames+' / 720');
      }
      report.push(live.map(s=>({entry:s.entry,width:s.width,delta:s.delta,peak:s.peak,seconds:(s.tick-q.entry)/360,
        hits:s.g.run.touches,angle:degrees(s.c.a),score:s.g.run.drift.score,sliding:s.g.run.drift.total,
        gate:s.g.run.gate,elapsed:s.g.run.elapsed})));
    }
    const clip=window.clip=movie?await movie.finish():null;
    return {report,bytes:clip?.size,frames,stills};
  },{list:[turn,slide,haru],quick});
  assert.deepEqual(errors,[]);
  console.log('Results',JSON.stringify(report));
  if(quick)for(const [n,f,url] of stills)writeFileSync('qa/sharp-frame-'+n+'-'+f+'.jpg',Buffer.from(url.split(',')[1],'base64'));
  for(const shot of report)for(const car of shot)assert.equal(car.hits,0);
  const [[base,tight],[atJunction],[pass]]=report;
  assert.equal(base.entry,tight.entry);assert.ok(Math.abs(base.entry-70)<.05);
  assert.ok([base,tight].every(v=>v.delta>=180&&v.delta<180.25));
  assert.ok(tight.width<base.width*.63&&tight.peak>base.peak+17&&tight.seconds<base.seconds-1);
  assert.ok(Math.abs(atJunction.angle+90)<.5&&atJunction.score>1200);
  assert.ok(pass.gate===5&&pass.score>1050&&pass.peak>36);
  if(!quick){
    assert.equal(frames,720);
    const chunks=[];
    for(let i=0;i<bytes;i+=1048576){
      const raw=await p.evaluate(i=>new Promise(resolve=>{
        const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);
        reader.readAsDataURL(window.clip.slice(i,i+1048576));
      }),i);
      chunks.push(Buffer.from(raw,'base64'));
    }
    writeFileSync('Yoru Drive - Drift Tajam 2.3.mp4',Buffer.concat(chunks));
    console.log('MP4',frames,bytes);
  }
}finally{await b.close()}
