// Offline Haru Pass example recorded with the normal game input handler.
import {chromium} from 'playwright-core';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {haruSlide} from './haru.mjs';
const quick=process.argv.includes('--stills');
const events=haruSlide();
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
  const {report,bytes,frames,stills}=await p.evaluate(async ({events,quick})=>{
    const g=window.game,c=g.car,view=document.getElementById('view');
    g.frozen=true;cancelAnimationFrame(g.frameId);
    Object.assign(g.settings,{roadModel:'street22',quality:'high',rain:true,traffic:false,cam:'chase',
      transmission:'manual',hints:false,hideHud:true,keyboard:'responsive',assist:'sport',driftAssist:true,
      cornerAssist:true,paint:0,volume:.65,reduced:false,telemetry:false,mute:false});
    g.apply();
    const initial=structuredClone(g.player);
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
    const audio=g.audio,movie=quick?null:window.createMovie(canvas,audio,26,window,8200000);
    const stills=[],report=[];
    let frames=0;
    const shadow=ct.createLinearGradient(0,0,0,138);
    shadow.addColorStop(0,'#060b19f8');shadow.addColorStop(1,'#060b1900');
    const bottom=ct.createLinearGradient(0,515,0,720);
    bottom.addColorStop(0,'#060b1900');bottom.addColorStop(.46,'#060b19a6');bottom.addColorStop(1,'#060b19f9');
    const ring=(x,y,r,col)=>{ct.beginPath();ct.arc(x,y,r,0,pi*2);ct.fillStyle=col;ct.fill()};
    function controls(held){
      for(const [i,key] of ['W','A','S','D','SPASI'].entries()){
        const on=held.has(i===4?'Space':'Key'+key),x=882+i*63,w=i===4?114:54;
        rect(x,40,w,46,7,on?(i===4||i===2?orange:cyan):'#21314a');
        text(key,x+w/2,64,25,on?navy:'#b5c4da','center');
      }
    }
    function draw(t,slow){
      const run=g.run,slip=Math.abs(c.slideAngle/pi*180);
      ct.drawImage(view,0,0,1280,720);
      ct.fillStyle=shadow;ct.fillRect(0,0,1280,138);
      ct.fillStyle=bottom;ct.fillRect(0,515,1280,205);
      rect(30,21,5,63,2,cyan);
      text('YORU DRIVE   /   STREET  2.2     •     HARU PASS',51,29,18,cyan);
      text('Drift di tikungan 180°',49,65,43,white,'left','Barlow',800,610);
      text(slow?'GERAK LAMBAT   0,5×':'WAKTU NYATA',838,61,21,slow?orange:white,'right');
      controls(g.keys);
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
      const phase=t<=14.4?0:t<=15.5?1:t<=17.9?2:t<=18.9?3:t<=21.3?4:5;
      const cue=['Dekati gerbang 3 di gigi dua','Rem sambil mulai belok kanan','Tahan gas, D, dan Spasi','Lepas D dan Spasi, tetap gas','Arahkan lagi ke kanan','Ikuti arah jalan keluar'][phase];
      const sub=['Lihat posisi mobil di peta kecil','Di sini mobil melambat ke 85 km/jam','Lewati gerbang 4 sambil meluncur','Tunggu sampai ban kembali mencengkeram','Ikuti lengkung jalan menuju gerbang 5','Pilih waktu lepas sesuai laju mobil'][phase];
      text(['MENDEKATI TIKUNGAN','MASUK TIKUNGAN','DRIFT KANAN','SESUDAH GERBANG 4','KELUAR TIKUNGAN','MENUJU TIKUNGAN S'][phase],237,585,20,phase===2?orange:cyan);
      text(cue,235,627,38,white,'left','Barlow',800,563);
      text(sub,237,672,18,'#d5e0f0','left','Jakarta',600,559);
      text('SUDUT SELIP',905,609,18,muted,'center');
      text(Math.round(slip)+'°',905,654,46,slip>=10?orange:white,'center','Barlow',800);
      line(982,601,982,679,'#7392b9');
      text('GIGI',1043,609,18,muted,'center');text(String(c.gear),1043,654,46,cyan,'center','Barlow',800);
      line(1106,601,1106,679,'#7392b9');
      text('KM/JAM',1246,609,18,muted,'right');text(String(Math.round(c.kmh)),1247,650,56,white,'right','Barlow',800);
      rect(0,715,1280*(frames+1)/780,5,0,cyan);
    }
    for(const slow of [false,true]){
      g.player=g.run.player=g.run.city.player=structuredClone(initial);
      g.start('haru');
      let i=-1080,cursor=0,entry=0,maxDist=0,peakSlip=0;
      const first=slow?14:13,n=slow?480:300,step=slow?6:12;
      for(let f=0;f<n;f++){
        const target=first*360+(f+1)*step;
        while(i<target){
          if(events[cursor]?.tick===i){
            const e=events[cursor++];
            g.keys.clear();for(const key of e.codes)g.keys.add(key);
            if(e.shift)g.driveKey('ShiftRight');
            if(i===5580)entry=c.kmh;
          }
          g.run.step(g.input());
          if(i>=13*360&&i%12===0)maxDist=Math.max(maxDist,g.world.nearestRoad(c.x,c.y).d);
          peakSlip=Math.max(peakSlip,Math.abs(c.slideAngle/pi*180));i++;
        }
        if(quick&&![20,60,98,122,154,201,270,329,399,471].includes(f))continue;
        g.renderScene(step/360,f===0||quick);
        if(movie){
          audio.update(c,g.settings,true,1/30);
          if(frames>=765)audio.master.gain.setTargetAtTime(Math.max(0,(777-frames)*.044),frames/30,.035);
        }
        draw(i/360,slow);
        if(movie)await movie.picture();else stills.push([slow?1:0,f,canvas.toDataURL('image/jpeg',.94)]);
        frames++;
      }
      report.push({entry,peakSlip,maxDist,gate:g.run.gate,hits:g.run.touches,slide:g.run.drift.total,score:g.run.drift.score});
    }
    const clip=window.clip=movie?await movie.finish():null;
    return {report,bytes:clip?.size,frames,stills};
  },{events,quick});
  assert.deepEqual(errors,[]);
  console.log('Results',JSON.stringify(report));
  if(quick)for(const [n,f,url] of stills)writeFileSync('qa/curve-frame-'+n+'-'+f+'.jpg',Buffer.from(url.split(',')[1],'base64'));
  for(const r of report)assert.ok(!r.hits&&r.gate===5&&r.slide>2.4&&r.maxDist<3.5&&r.score>700&&r.peakSlip<23&&Math.abs(r.entry-85)<.2);
  if(!quick){
    assert.equal(frames,780);
    const chunks=[];
    for(let i=0;i<bytes;i+=1048576){
      const raw=await p.evaluate(i=>new Promise(resolve=>{
        const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);
        reader.readAsDataURL(window.clip.slice(i,i+1048576));
      }),i);
      chunks.push(Buffer.from(raw,'base64'));
    }
    writeFileSync('Yoru Drive - Drift Haru Pass 2.2.mp4',Buffer.concat(chunks));
    console.log('MP4',frames,bytes);
  }
}finally{await b.close()}
