// Encode real offline sessions. Only the playback clock changes for the two
// split-screen shots. Every measurement comes from the tyre and body state.
import {chromium} from 'playwright-core';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {heldTurn} from './handbrake.mjs';
import {haruKeys} from './haru.mjs';
const quick=process.argv.includes('--stills');
const launch={mode:'practice',events:[{i:0,down:['KeyW','KeyA']}]};
const turn={mode:'free',entry:1620,change:1814,events:[
  {i:0,down:['KeyW']},{i:1080,shift:true},{i:1620,down:['KeyA']},
  {i:1814,up:['KeyA'],down:['KeyD']}
]};
const slide={...heldTurn(7,-1,0,'street22'),mode:'free'};
const haru={mode:'haru',events:haruKeys.map(({tick,shift,codes})=>({i:tick+1080,shift,up:['KeyW','KeyA','KeyS','KeyD'],down:codes}))};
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
    const bearing=a=>Math.abs(a)<.5?'0°':Math.round(Math.abs(a))+'° '+(a<0?'kiri':'kanan');
    const back=ct.createLinearGradient(0,0,1280,720);
    back.addColorStop(0,'#141b35');back.addColorStop(.45,navy);back.addColorStop(1,'#0b2130');
    const shade=ct.createLinearGradient(0,426,0,522);
    shade.addColorStop(0,'#060c1900');shade.addColorStop(1,'#060c19e5');
    const sims=windows.map((win,i)=>{
      const g=win.game;g.frozen=true;win.cancelAnimationFrame(g.frameId);
      Object.assign(g.settings,{roadModel:i?'street22':'street21',quality:'high',rain:true,traffic:false,cam:'chase',
        transmission:'manual',hints:false,hideHud:true,keyboard:'responsive',assist:'sport',driftAssist:true,
        cornerAssist:true,paint:0,volume:.65,reduced:false,telemetry:false,mute:false});
      g.apply();
      return {g,c:g.car,view:win.document.getElementById('view'),initial:structuredClone(g.player),col:i?cyan:pink};
    });
    const audio=sims[1].g.audio;
    const movie=quick?null:window.createMovie(canvas,audio,60,windows[1],7600000);
    const stills=[],report=[],count=[180,180,195,1245];
    const title=['Mulai gas sambil belok','Pindah dari kiri ke kanan','Drift di simpang Akari','Haru Pass'];
    const shadow=ct.createLinearGradient(0,0,0,138);
    shadow.addColorStop(0,'#060b19f8');shadow.addColorStop(1,'#060b1900');
    const bottom=ct.createLinearGradient(0,515,0,720);
    bottom.addColorStop(0,'#060b1900');bottom.addColorStop(1,'#060b19f9');
    const ring=(x,y,r,col)=>{ct.beginPath();ct.arc(x,y,r,0,pi*2);ct.fillStyle=col;ct.fill()};
    const out=sims[1];
    let frames=0;
    function advance(s,q,tick){
      const {c,g}=s;
      while(s.tick<tick&&!g.run.ended){
        const i=s.tick++;
        if(i===q.entry)s.entry=c.kmh;
        if(i===q.change)s.course=Math.atan2(c.vx,c.vy);
        while(q.events[s.cursor]?.i===i){
          const e=q.events[s.cursor++];
          for(const k of e.up||[])g.keys.delete(k);
          for(const k of e.down||[])g.keys.add(k);
          if(e.shift)g.driveKey('ShiftRight');
        }
        g.run.step(g.input());
        if(q.mode==='practice'){
          s.excess+=Math.max(0,(c.wheels[2].spin+c.wheels[3].spin)*.159-c.u)/360;
          if(i%3===0)s.path.push([c.x-s.startX,c.y-s.startY]);
        }
        if(i>=q.change){
          s.rot=degrees(Math.atan2(c.vx,c.vy)-s.course);
          if(!s.delay&&s.rot>=2)s.delay=(i+1-q.change)/360;
        }
        if(i%2===0&&i>=q.entry)s.plot.push([i,Math.atan2(c.vx,c.vy)/pi*180]);
      }
    }
    function controls(held){
      for(const [i,key] of ['W','A','S','D','SPASI'].entries()){
        const on=held.has(i===4?'Space':'Key'+key),x=882+i*63,w=i===4?114:54;
        rect(x,40,w,46,7,on?(i===4||i===2?orange:cyan):'#21314a');
        text(key,x+w/2,64,25,on?navy:'#b5c4da','center');
      }
    }
    function trace(s,x,n){
      const y=536,w=155,h=104;
      rect(x,y,w,h,9,'#0d1629');ct.save();ct.beginPath();ct.roundRect(x,y,w,h,9);ct.clip();
      for(let j=x+10;j<x+w;j+=22)line(j,y,j,y+h,'#20324a');
      for(let j=y+9;j<y+h;j+=22)line(x,j,x+w,j,'#20324a');
      const pts=n===0?s.path.map(([u,v])=>[x+127+u*6.25,y+63-v*6.25]):
        s.plot.map(([i,d])=>[x+9+(i-1620)*.217,y+48-d*2.5]);
      if(n===1){
        line(x+51,y,x+51,y+h,'#ffce7c90',1.7);
        line(x,y+48,x+w,y+48,'#7698bb66');
      }
      if(pts.length){
        ct.beginPath();for(let j=0;j<pts.length;j++)j?ct.lineTo(...pts[j]):ct.moveTo(...pts[j]);
        ct.lineWidth=3.25;ct.lineCap='round';ct.lineJoin='round';ct.strokeStyle=s.col;ct.stroke();
        ring(...pts[0],3,'#becfe7');ring(...pts.at(-1),4.8,s.col);ring(...pts.at(-1),2,white);
      }
      ct.restore();
    }
    function header(n,rate){
      rect(30,21,5,63,2,cyan);
      text('YORU DRIVE   /   '+(n<2?'UJI KEMUDI':'STREET 2.2')+'     0'+(n+1)+'  /  04',51,29,18,cyan);
      text(title[n],49,65,43,white,'left','Barlow',800,610);
      if(n<2){
        const clock=n===0?out.tick/360:(out.tick-1814)/360;
        text(rate<1?'GERAK LAMBAT   '+fmt(rate)+'×':'WAKTU NYATA',842,30,17,rate<1?orange:muted,'right');
        text(clock<0?'MASUK  71 KM/JAM':fmt(clock)+' dtk',842,68,clock<0?23:32,white,'right');
      }else{
        text(n===2?'GIGI 2    /    95 KM/JAM':'UJI WAKTU    /    893 M',838,62,20,muted,'right');
      }
      controls(out.g.keys);
    }
    function comparison(n,f,step){
      ct.fillStyle=back;ct.fillRect(0,0,1280,720);
      header(n,step/12);
      for(const [i,s] of sims.entries()){
        const {g,c,col}=s,x=i?653:30;
        rect(x,106,597,3,1,col);
        text(i?'STREET  2.2':'STREET  2.1',x,132,25,col);
        text(n?'CHUO-DORI':'DERMAGA AOBA',x+597,132,17,muted,'right');
        g.renderScene(step/360,f===0||quick);
        ct.save();ct.beginPath();ct.roundRect(x,154,597,367,10);ct.clip();
        const w=s.view.height*597/367;
        ct.drawImage(s.view,(s.view.width-w)*.5,0,w,s.view.height,x,154,597,367);
        ct.fillStyle=shade;ct.fillRect(x,426,597,98);
        text(c.kmh.toFixed(1).replace('.',',')+' km/jam',x+18,494,25,white);
        text('GIGI  '+c.gear,x+579,494,20,white,'right');
        ct.restore();
        trace(s,x,n);
        const left=x+179,right=x+382;
        text(n?'ARAH LAJU':'SUDUT RODA',left,563,17,muted);
        text(bearing(n?degrees(Math.atan2(c.vx,c.vy)):degrees(c.steer)),left,607,32,white);
        line(x+358,547,x+358,626,'#344964');
        text(n?'WAKTU BERBELOK 2°':'SELIP RODA BELAKANG',right,563,17,muted);
        text(n?(s.delay?Math.round(s.delay*1000)+' ms':'—'):fmt(s.excess)+' m',right,605,42,col);
      }
      line(30,655,1250,655,'#33506b');
      const note=n?'W tetap ditekan. Waktu dihitung dari penekanan D sampai arah laju bergeser 2° ke kanan.':
        'Jarak selip adalah selisih antara jarak putaran ban belakang dan jarak tempuh mobil.';
      text(note,30,683,19,white,'left','Jakarta',650,1115);
      text('AOBA CITY',1250,683,19,muted,'right');
    }
    function full(n,f){
      const {c,g}=out,s=g.run,race=n===3;
      g.renderScene(1/30,f===0||quick);
      ct.drawImage(out.view,0,0,1280,720);
      ct.fillStyle=shadow;ct.fillRect(0,0,1280,138);
      ct.fillStyle=bottom;ct.fillRect(0,515,1280,205);
      header(n,1);
      const d=s.drift,slip=Math.round(Math.abs(c.slideAngle/pi*180));
      const speed=Math.round(c.kmh);
      const t=out.tick-list[2].entry;
      // The local line and the dot use the exact course and car positions.
      if(race){
        const pts=s.course.points;
        const p=(x,y)=>[28+(x-59)*.48,686-(y-179)*.48];
        rect(27,462,171,227,14,'#060c19be');
        ct.beginPath();for(const [index,q] of pts.entries())index?ct.lineTo(...p(...q)):ct.moveTo(...p(...q));
        ct.lineJoin=ct.lineCap='round';ct.lineWidth=7;ct.strokeStyle='#566d90';ct.stroke();
        ct.lineWidth=2.1;ct.strokeStyle=cyan;ct.stroke();
        for(const gate of s.course.gates)ring(...p(...gate),3.2,white);
        ring(...p(c.x,c.y),7.4,pink);ring(...p(c.x,c.y),3.4,white);
        text(s.ended?'FINIS    /    '+s.result.medal.toUpperCase():'GERBANG    '+Math.min(s.gate+1,11)+' / 11',223,617,22,cyan);
        text(fmt(s.elapsed)+' dtk',221,662,45,white,'left','Barlow',800);
        const k=s.gate;
        const cue=s.ended?'11 gerbang tanpa benturan':s.countdown?'Hibiki':out.g.keys.has('Space')?'Rem tangan':
          f>98&&f<151?'Gigi 2  ·  Shift kanan':k<=1?'Hibiki':k<=2?'Belok kiri 90°':
          k<=5?'Putar balik 180°':k<=7?'Tikungan S':k<=9?'Tikungan kiri':'Keluar ke Bay Loop';
        text(cue,666,654,25,white,'center','Jakarta',750,450);
      }else{
        text('SUDUT SELIP',32,617,20,cyan);text(slip+'°',30,662,46,white,'left','Barlow',800);
        text('POIN DRIFT',206,617,20,cyan);text(Math.round(d.score+d.pending)+' PT',204,662,44,white,'left','Barlow',800);
        const cue=t<0?'Masuk di gigi dua':t<list[2].hold?'Gas, belok kiri, dan tahan Spasi':
          t<list[2].hold+169?'Lepas Spasi dan balas setir':'Mobil kembali lurus di Akari';
        text(cue,682,654,24,white,'center','Jakarta',750,488);
      }
      text('GIGI',1024,617,20,muted,'center');text(String(c.gear),1024,662,45,cyan,'center','Barlow',800);
      line(1074,609,1074,682,'#67829b');
      text('KM/JAM',1246,617,20,muted,'right');text(String(speed),1247,660,56,white,'right','Barlow',800);
    }
    for(const [n,q] of list.entries()){
      const live=n<2?sims:[out];
      for(const s of live){
        const {g,c}=s;
        g.player=g.run.player=g.run.city.player=structuredClone(s.initial);
        g.start(q.mode,q.start);
        Object.assign(s,{tick:0,cursor:0,startX:c.x,startY:c.y,entry:null,path:[],plot:[],
          excess:0,delay:0,rot:0,course:null});
      }
      for(let f=0;f<count[n];f++){
        const step=n===0&&f>=60?6:n===1&&f>=36?3:12;
        const target=n===0?Math.min(f+1,60)*12+Math.max(f-59,0)*6:
          n===1?q.change+(f-35)*step:n===2?q.entry-252+(f+1)*12:972+(f+1)*12;
        for(const s of live)advance(s,q,target);
        if(quick&&![[40,140,179],[19,75,112,172],[6,55,120,190],[15,130,282,444,495,591,756,900,1110,1242]][n].includes(f))continue;
        if(movie){
          audio.update(out.c,out.g.settings,true,1/30);
          if(frames>=1782)audio.master.gain.setTargetAtTime(Math.max(0,(1797-frames)*.04),frames/30,.035);
        }
        if(n<2)comparison(n,f,step);else full(n,f);
        rect(0,715,1280*list.slice(0,n).reduce((sum,_,i)=>sum+count[i],f+1)/1800,5,0,cyan);
        if(movie)await movie.picture();
        else stills.push([n,f,canvas.toDataURL('image/jpeg',.94)]);
        frames++;
        if(!quick&&frames%300===0)console.log('Frame '+frames+' of 1800');
      }
      report.push(live.map(s=>({entry:s.entry,tread:s.excess,time:s.delay,hits:s.g.run.touches,angle:s.c.a/pi*180,
        score:s.g.run.drift.score,sliding:s.g.run.drift.total,gate:s.g.run.gate,elapsed:s.g.run.elapsed})));
    }
    const clip=window.clip=movie?await movie.finish():null;
    return {report,bytes:clip?.size,frames,stills};
  },{list:[launch,turn,slide,haru],quick});
  assert.deepEqual(errors,[]);
  console.log('Results',JSON.stringify(report));
  if(quick)for(const [n,f,url] of stills)writeFileSync('qa/grip-frame-'+n+'-'+f+'.jpg',Buffer.from(url.split(',')[1],'base64'));
  for(const shot of report)for(const car of shot)assert.equal(car.hits,0);
  const [[oldStart,newStart],[oldDir,newDir],[apex],[race]]=report;
  assert.ok(oldStart.tread>4&&newStart.tread<.5&&newStart.sliding===0);
  assert.ok(Math.abs(oldDir.entry-newDir.entry)<.1&&newDir.time<.30&&oldDir.time>.37);
  assert.ok(Math.abs(apex.angle+90)<1&&apex.score>900);
  assert.ok(race.gate===11&&Math.abs(race.elapsed-40.528)<.01);
  if(!quick){
    assert.equal(frames,1800);
    const chunks=[];
    for(let i=0;i<bytes;i+=1048576){
      const raw=await p.evaluate(i=>new Promise(resolve=>{
        const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);
        reader.readAsDataURL(window.clip.slice(i,i+1048576));
      }),i);
      chunks.push(Buffer.from(raw,'base64'));
    }
    writeFileSync('Yoru Drive - Traksi dan Haru Pass 2.2.mp4',Buffer.concat(chunks));
    console.log('MP4',frames,bytes);
  }
}finally{await b.close()}
