import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {fixture,corner} from './corners.mjs';
import {brakeFirst,sequence,replay} from './drift.mjs';
const lesson=process.argv.includes('--lesson');
const drifting=lesson||process.argv.includes('--drift');

// Feed two independent game instances the same physical key states for
// every 1/360 s step. The comparison graphic does not control the motion.
const scenarios=lesson?[
 sequence(brakeFirst[1],-1,{entry:1980,lead:.82,turn:4.07})
]:drifting?[
 sequence(brakeFirst[0],-1,{center:[32,-100]}),
 sequence(brakeFirst[2],1,{center:[-160,-100]})
]:[fixture(80,1,'yoru2'),fixture(60,-1,'yoru2')];
const profiles=['classic','responsive'];
const b=await chromium.launch({channel:'chrome',headless:true,args:[
  '--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling',
  '--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'
]});
try{
 const viewport=lesson?{width:1280,height:588}:drifting?{width:768,height:432}:{width:960,height:540};
 const p=await b.newPage({offline:true,viewport});
 p.on('pageerror',e=>console.error(e.stack));
 p.on('console',e=>{if(e.type()==='error')console.log(e.text().slice(0,780))});
 await p.addInitScript({path:resolve('tests/movie.js')});
 await p.goto(pathToFileURL(resolve('qa/test.html')).href+'#freeze',{timeout:120000});
 await p.waitForFunction(()=>window.ready,null,{timeout:50000});
 if(!lesson)await p.evaluate(src=>{
   const f=document.createElement('iframe');
   f.style.cssText='position:absolute;left:0;top:0;width:100vw;height:100vh;border:0;z-index:1000';
   f.id='other-game';f.srcdoc=src;document.body.append(f);
 },readFileSync('qa/test.html','utf8'));
 if(!lesson)await p.waitForFunction(()=>document.getElementById('other-game').contentWindow?.game?.ready,null,{timeout:50000});
 const stats=await p.evaluate(async ({scenarios,profiles,drifting,lesson})=>{
   const windows=lesson?[window]:[window,document.getElementById('other-game').contentWindow];
   const sims=windows.map((win,i)=>{
     const g=win.game;g.frozen=true;win.cancelAnimationFrame(g.frameId);
     Object.assign(g.settings,{roadModel:'yoru2',quality:'high',traffic:false,cam:'chase',transmission:'manual',hints:false,keyboard:drifting?'responsive':profiles[i],driftAssist:!drifting||lesson||i===1,assist:'sport',preset:'street',cornerAssist:true,paint:0,reduced:false,telemetry:false,mute:false});
     g.apply();
     const asphalt=new Path2D();
     if(drifting&&!lesson)for(const b of g.world.contours){
       asphalt.moveTo(b[0][0],-b[0][1]);
       for(const pt of b)asphalt.lineTo(pt[0],-pt[1]);
       asphalt.closePath();
     }
     return {g,c:g.car,asphalt,view:win.document.getElementById('view'),dash:win.document.getElementById('dash')};
   });
   const player=sims.at(-1);
   let mode=0,scenario,frames=0,origin=0,report=[];
   const enter=n=>{
     mode=n;scenario=scenarios[n];
     for(const s of sims){
       s.g.start('free',scenario.start);
       s.route=new Path2D();s.route.moveTo(s.c.x,-s.c.y);s.hit=null;s.cursor=0;
       s.tile=null;s.delay=0;s.metres=0;s.peak=0;s.tick=0;
       s.g.keys.add('KeyW');s.g.renderScene(.016,true);
     }
   };
   function advance(s,goal){
     const {g,c}=s,{entry,side,hold}=scenario;
     while(s.tick<goal){
       const i=s.tick++;
       if(i===entry){s.entryY=c.y;s.entrySpeed=c.kmh}
       if(drifting){
         while(scenario.events[s.cursor]?.i===i){
           const ev=scenario.events[s.cursor++];
           if(ev.shift)g.driveKey('KeyE');
           for(const k of ev.up||[])g.keys.delete(k);
           for(const k of ev.down||[])g.keys.add(k);
         }
       }else{
         if(i===1080)g.driveKey('KeyE');
         if(i===entry)g.keys.add(side>0?'KeyD':'KeyA');
         if(i===entry+hold)g.keys.delete(side>0?'KeyD':'KeyA');
       }
       g.run.step(g.input());
       if(drifting){
         if(c.contact&&!s.hit)s.hit=[c.x,c.y];
         if(i%9===0)s.route.lineTo(c.x,-c.y);
       }
       if(!g.run.touches)s.peak=Math.max(s.peak,Math.abs(c.beta*180/Math.PI));
       if(i>=entry&&!s.delay&&side*Math.atan2(c.vx,c.vy)>=Math.PI/90){
         s.delay=(i+1-entry)/360;s.metres=c.y-s.entryY;
       }
     }
   }
   enter(0);
   const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=720;
   const ct=canvas.getContext('2d',{alpha:false});ct.imageSmoothingQuality='high';
   const pink='#ff4972',white='#f7faff',muted='#a6b9d8',blue='#55eeff',warm='#ffc774';
   function text(s,x,y,font,color=white,align='left'){
     ct.fillStyle=color;ct.font=font;ct.textAlign=align;ct.textBaseline='middle';ct.fillText(s,x,y);
   }
   function box(x,y,w,h,col,r=0){
     ct.beginPath();ct.roundRect(x,y,w,h,r);ct.fillStyle=col;ct.fill();
   }
   const decimal=n=>n.toFixed(2).replace('.',',');

   function turnTile(x,s,accent){
     const {c}=s, [cx,cy]=scenario.center;
     // Rasterise the city once. Project the live route in the same coordinates.
     const rot=scenario.start[2], k=scenario.speed>90?.58:.68;
     function project(ctx){
       ctx.translate(64-scenario.side*12,32);ctx.scale(k,k);ctx.rotate(-rot);ctx.translate(-cx,cy);
     }
     if(!s.tile){
       s.tile=document.createElement('canvas');s.tile.width=128;s.tile.height=94;
       const bg=s.tile.getContext('2d');
       bg.fillStyle='#081021';bg.fillRect(0,0,128,94);project(bg);
       bg.fillStyle='#273856';bg.fill(s.asphalt,'evenodd');
       bg.strokeStyle='#5e708e';bg.lineWidth=1/k;bg.stroke(s.asphalt);
     }
     ct.save();ct.translate(x+10,494);ct.beginPath();ct.roundRect(0,0,128,94,6);ct.clip();
     ct.drawImage(s.tile,0,0);project(ct);
     ct.strokeStyle=accent;ct.lineWidth=3.1/k;ct.lineJoin='round';ct.lineCap='round';
     ct.stroke(s.route);
     if(s.hit){
       ct.fillStyle=warm;ct.beginPath();ct.arc(s.hit[0],-s.hit[1],5/k,0,Math.PI*2);ct.fill();
     }
     ct.translate(c.x,-c.y);ct.rotate(c.a);
     ct.beginPath();ct.moveTo(0,-8/k);ct.lineTo(5/k,6/k);ct.lineTo(0,4/k);ct.lineTo(-5/k,6/k);ct.closePath();
     ct.fillStyle=white;ct.fill();ct.restore();
   }
   function driftBand(x,s,accent){
     turnTile(x,s,accent);
     const {g,c}=s;
     const normalise=v=>Math.atan2(Math.sin(v),Math.cos(v))*180/Math.PI;
     const direction=scenario.side*normalise(Math.atan2(c.vx,c.vy)-scenario.start[2]);
     const sideslip=Math.abs(c.beta)*180/Math.PI;
     const result=s.hit?'Benturan':g.run.drift.score?g.run.drift.score.toLocaleString('id-ID')+' PT':
       g.run.drift.pending>1?'+'+Math.round(g.run.drift.pending).toLocaleString('id-ID'):'—';
     text('ARAH GERAK',x+161,516,'700 17px Raj',muted);
     text('SELIP',x+318,516,'700 17px Raj',muted);
     text('POIN DRIFT',x+438,516,'700 17px Raj',muted);
     text(Math.round(direction)+'°',x+161,556,'italic 800 38px Barlow',accent);
     text(Math.round(sideslip)+'°',x+318,556,'italic 800 38px Barlow',white);
     text(result,x+438,556,'italic 800 33px Barlow',s.hit?warm:white);
   }
   function showKeys(tick){
     const held=player.g.keys;
     let left=24;
     const keys=['W','A','S','D','SPASI'];
     if(lesson)keys.push('E');
     for(const key of keys){
       const wide=key==='SPASI',keyWidth=wide?100:52;
       const down=key==='E'?tick>=1080&&tick<1140:held.has(wide?'Space':'Key'+key);
       const col=key==='S'?pink:wide?warm:blue;
       box(left,631,keyWidth,52,down?col:'#1e2a40',6);
       text(key,left+keyWidth/2,659,wide?'700 24px Raj':'700 29px Raj',down?'#07162a':muted,'center');
       left+=keyWidth+9;
     }
   }
   function driftKeys(tick){
     const {first,opposite,entry,correction,counter}=scenario;
     const turn=first.slice(-1),other=opposite.slice(-1);
     const held=player.g.keys, active=held.has('Key'+other);
     showKeys(tick);
     const phase=tick<entry?0:held.has('KeyS')?1:held.has('Space')?2:tick<correction?3:active?4:5;
     const label=['ANCANG-ANCANG','REM KAKI','REM TANGAN','SAAT MELUNCUR','KOREKSI','KELUAR TIKUNGAN'][phase];
     const line=[
       'Kedua mobil menerima input yang sama. S mengurangi kecepatan sebelum belokan.',
       'S memperlambat mobil.',
       'Spasi mengerem roda belakang.',
       turn+' mengarahkan mobil. Gas menjaga roda belakang tetap berputar saat meluncur.',
       other+' meredam putaran mobil.',
       'Lihat jejak kedua mobil. Titik kuning menandai benturan pertama.'
     ][phase];
     text(label,404,643,'700 19px Raj',phase===1? pink:phase===2?warm:blue);
     text(line,404,670,'700 17px Jakarta',white);
     const t=(tick-entry)/360,d=counter+correction/360-entry/360;
     const p=Math.max(0,Math.min(1,(t+2.5)/(d+5.3-counter)));
     box(24,703,1232,3,'#1e2a40');box(24,703,p*1232,3,blue);
   }
   // A full-size drive from the default spawn. Only the playback clock slows
   // around the two brief corrections. All car updates still use 1/360 s.
   function demonstration(tick,dt){
     const {g,c,view,dash}=player,t=tick/360;
     const slow=t>=5.2&&t<6.5,catching=t>=9.3&&t<10.35;
     const held=g.keys;
     g.renderScene(dt*(slow?.25:catching?.35:1));
     ct.drawImage(view,0,0,1280,588);ct.drawImage(dash,0,0,1280,588);
     box(0,588,1280,132,'#060c19');
     showKeys(tick);
     const line=t<2.6?['JELAJAH KOTA','Jalanan   /   Sport   /   Manual   /   Lalu lintas nonaktif']:
       t<4.4?['GIGI 2','Tombol E menaikkan gigi.']:
       t<5.5?['MENDEKATI AKARI','Perhatikan kecepatan dan jarak menuju persimpangan.']:
       held.has('KeyS')?['REM KAKI','S mengurangi kecepatan sebelum berbelok.',pink]:
       held.has('Space')?['REM TANGAN','Spasi mengerem roda belakang.',warm]:
       t<7.8?['MASUK TIKUNGAN','Gas kembali ke roda belakang setelah Spasi dilepas.']:
       tick<=scenario.correction?['DRIFT KIRI','Lihat arah hidung mobil dan jalur keluar.']:
       held.has('KeyD')?['KOREKSI KE KANAN','D meredam putaran ke kiri.']:
       !g.run.drift.score?['KEMBALI LURUS','Saat mobil sejajar, kemudi kembali ke tengah.']:
       ['AKARI',g.run.drift.score+' poin drift   /   '+g.run.touches+' benturan'];
     text(line[0],474,637,'700 22px Raj',line[2]||blue);
     text(line[1],474,668,'700 19px Jakarta',white);
     text(slow?'0,25×':catching?'0,35×':'1×',1255,636,'700 23px Raj',slow||catching?warm:muted,'right');
     text('SELIP  '+Math.round(Math.abs(c.beta)*180/Math.PI)+'°',1255,670,'700 22px Raj',white,'right');
     box(24,703,1232,3,'#1e2a40');box(24,703,1232*Math.min(1,tick/scenario.end),3,blue);
   }
   function compose(ticks,dt){
     if(lesson)return demonstration(ticks,dt);
     const {side,speed,entry,hold}=scenario;
     box(0,0,1280,720,'#060c19');
     for(let i=0;i<3;i++){
       ct.save();ct.translate(33+i*14,35);ct.transform(1,0,-.43,1,0,0);
       box(0,0,9,22,'#ff2a5c');ct.restore();
     }
     text('YORU DRIVE',83,45,'italic 800 35px Barlow');
     box(248,31,1,27,'#445571');
     text(drifting?'UJI DRIFT':'UJI KEMUDI',272,47,'700 23px Raj',muted);
     text('0'+(mode+1)+'   /   02',858,47,'700 21px Raj',muted,'right');
     text(side===1?'BELOK KANAN':'BELOK KIRI',1071,45,'italic 800 29px Barlow',white,'right');
     box(1096,25,159,42,'#15233d',7);
     text(speed+' KM/J',1176,48,'700 26px Raj',blue,'center');
     box(24,86,1232,1,'#233450');
     for(let i=0;i<2;i++){
       const x=24+i*624,s=sims[i],g=s.g,accent=i?blue:pink;
       text(drifting?(i?'YORU DRIVE 1.2':'YORU DRIVE 1.1'):(i?'RESPONSIF':'KLASIK'),x,115,'italic 800 32px Barlow',accent);
       text(drifting?(i?'Bantuan drift':'Setelan lama'):(i?'Setelan baru':'Versi awal'),x+608,117,'700 16px Jakarta',muted,'right');
       g.renderScene(dt);
       ct.drawImage(s.view,x,143,608,342);ct.drawImage(s.dash,x,143,608,342);
       box(x,140,608,3,accent);
       box(x,485,608,112,'#111d33',0);
       if(drifting){driftBand(x,s,accent);continue}
       text('WAKTU',x+21,512,'700 18px Raj',muted);
       text('JARAK TEMPUH',x+223,512,'700 18px Raj',muted);
       text('BENTURAN',x+452,512,'700 18px Raj',muted);
       text(s.delay?Math.round(s.delay*1000)+' ms':'—',x+21,554,'italic 800 39px Barlow',accent);
       text(s.delay?decimal(s.metres)+' m':'—',x+223,554,'italic 800 39px Barlow',white);
       text(String(g.run.touches),x+452,554,'italic 800 39px Barlow',g.run.touches?warm:white);
     }
     if(drifting)return driftKeys(ticks);
     const turn=ticks>=entry&&ticks<entry+hold;
     const keys=[['W',true],['A',turn&&side<0],['S',false],['D',turn&&side>0],['E',ticks>=1080&&ticks<1160]];
     for(let i=0;i<keys.length;i++){
       const [key,down]=keys[i],x=24+i*64;
       box(x,631,54,52,down?blue:'#1e2a40',7);
       text(key,x+27,659,'700 30px Raj',down?'#07162a':muted,'center');
     }
     text('Tombol sama di kedua mobil',365,658,'700 17px Jakarta',white);
     box(656,632,1,50,'#2a3854');
     text('Waktu dan jarak dihitung sejak tombol belok ditekan',685,644,'600 17px Jakarta',muted);
     text('sampai arah gerak berubah 2°.',685,671,'600 17px Jakarta',muted);
   }
   const audio=player.g.audio;
   const initial=q=>lesson?0:drifting?q.entry-900:648;
   const finish=q=>drifting?q.end:q.entry+q.hold+810;
   const total=scenarios.reduce((n,q)=>n+(finish(q)-initial(q))/360,lesson?5.85:0);
   const movie=window.createMovie(canvas,audio,total,windows.at(-1));
   for(const s of sims)advance(s,initial(scenario));
   const dt=1/30;
   for(;frames<=Math.ceil(total*30)+2;frames++){
     const t=frames*dt;
     const playTime=lesson?(t<5.2?t:t<10.4?5.2+(t-5.2)*.25:t<13.2?t-3.9:
       t<16.2?9.3+(t-13.2)*.35:t-5.85):t-origin;
     let ticks=initial(scenario)+Math.round(playTime*360);
     if(ticks>=finish(scenario)){
       for(const s of sims)advance(s,finish(scenario));
       report.push(sims.map(s=>({x:s.c.x,y:s.c.y,points:s.g.run.drift.score,speed:s.entrySpeed,
         delay:s.delay,metres:s.metres,touches:s.g.run.touches,slip:s.peak,heading:s.c.a/Math.PI*180})));
       if(mode===scenarios.length-1)break;
       origin+=(finish(scenario)-initial(scenario))/360;
       enter(mode+1);ticks=initial(scenario)+Math.round((t-origin)*360);
     }
     for(const s of sims)advance(s,ticks);
     audio.update(player.c,player.g.settings,true,dt);
     if(total-t<.36)audio.master.gain.setTargetAtTime(Math.max(0,(total-t-.08)*1.8),t,.035);
     compose(ticks,dt);
     await movie.picture();
   }
   const file=window.clip=await movie.finish();
   return {report,frames,bytes:file.size};
 },{scenarios,profiles,drifting,lesson});
 console.log('Comparison',stats.frames,stats.bytes);
 assert.equal(stats.report.length,scenarios.length);
 stats.report.forEach((pair,i)=>pair.forEach((sample,j)=>{
   if(drifting){
     const expected=replay(scenarios[i],lesson||j===1,{roadModel:'yoru2'});
     for(const name of ['speed','x','y','points'])assert.ok(Math.abs(sample[name]-expected[name])<1e-5,name);
     assert.equal(sample.touches,expected.hits);
     console.log('Drift',i,j,sample.speed,sample.touches,sample.points);
     return;
   }
   const r=corner(profiles[j],scenarios[i]);
   for(const k of ['delay','metres','touches'])assert.ok(Math.abs(sample[k]-r[k])<1e-5,k);
   console.log(profiles[j],sample.speed,sample.delay,sample.metres,sample.touches);
 }));
 const data=[];
 for(let start=0;start<stats.bytes;start+=1048576){
   const chunk=await p.evaluate(start=>new Promise(r=>{
     const f=new FileReader();f.onload=()=>r(f.result.split(',')[1]);f.readAsDataURL(window.clip.slice(start,start+1048576));
   }),start);
   data.push(Buffer.from(chunk,'base64'));
 }
 writeFileSync(lesson?'Yoru Drive - Belokan Pertama.mp4':drifting?'Yoru Drive - Uji Drift.mp4':'Yoru Drive - Uji Kemudi.mp4',Buffer.concat(data));
}finally{await b.close()}
