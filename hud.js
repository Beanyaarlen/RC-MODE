import {hasAC,acBoostBar} from './a-chassis.js';
import {rad,clamp,angle,gearName} from './physics.js';
import {timeString,points,sessions} from './session.js';
import {destinations,interaction,available} from './city.js';
import {assistedHandbrake,isSharp} from './road-control.js';
import {label,mapping} from './controls.js';
import {tank,tankSeconds} from './chassis.js';
import {level} from './career.js';
import {meters} from './navigation.js';
const dec=(n,d=1)=>n.toFixed(d).replace('.',',');
function hints(o){
  const lookup=mapping(o);
  const k=name=>label(o,name);
  return {
    clutch:lookup.KeyZ==='clutch'?'Z':k('clutch'),
    up:lookup.KeyE==='up'?'E':k('up'),down:lookup.KeyQ==='down'?'Q':k('down'),
    map:k('map'),hand:k('hand'),help:k('help'),reverse:k('reverse'),start:k('engine'),
    gas:k('gas'),brake:k('brake'),left:k('left'),right:k('right'),enter:k('interact')
  };
}

const white='#f5faff',soft='#c0cfe8',ice='#53ecff',pink='#ff315e',gold='#ffcb70',ink='rgba(4,9,23,.82)';
const TAU=Math.PI*2;
const lessons=[
  ['Naikkan kecepatan','Tekan W hingga 32 km/jam.'],
  ['Masuk gigi dua','Tekan E, lalu naikkan kecepatan ke 60–70 km/jam.'],
  ['Mulai drift','Belok di 60–70 km/jam. Ketuk Spasi untuk melepas traksi belakang.'],
  ['Pertahankan selip','Atur gas dan arah untuk menjaga selip selama 1 detik.'],
  ['Seimbangkan mobil','Lepas tombol belok dan jaga mobil lurus selama 1,2 detik.'],
  ['Latihan selesai','Lanjutkan latihan atau pilih Balapan dari menu utama.']
];
export class HUD {
  constructor(canvas,world){
    this.canvas=canvas;this.c=canvas.getContext('2d');this.world=world;
    this.paths=world.roads.map(road=>{
      const p=new Path2D();
      road.points.forEach(([x,y],i)=>i?p.lineTo(x,-y):p.moveTo(x,-y));
      return p;
    });
    this.tracks=new Map();this.zone='';this.zoneTime=0;this.zoneX=-999;this.zoneY=-999;
  }
  size(){
    if(this.rawWidth===innerWidth && this.rawHeight===innerHeight && this.ratio===devicePixelRatio)return;
    this.rawWidth=innerWidth;this.rawHeight=innerHeight;this.ratio=devicePixelRatio;
    const f=Math.min(2,devicePixelRatio);
    this.canvas.width=Math.round(innerWidth*f);this.canvas.height=Math.round(innerHeight*f);
    const scale=Math.min(innerHeight/900,innerWidth/1240);
    this.w=innerWidth/scale;this.h=innerHeight/scale;
    this.c.setTransform(f*scale,0,0,f*scale,0,0);
  }
  text(t,x,y,font='700 18px Raj',col=white,align='left',max=1200){
    const c=this.c;c.fillStyle=col;c.font=font;c.textAlign=align;c.textBaseline='middle';c.fillText(t,x,y,max);
  }
  rect(x,y,w,h,r=0,col=ink){
    const c=this.c;c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  }
  arc(x,y,r,a,b,width,col) {
    const c=this.c;c.beginPath();c.arc(x,y,r,a,b);c.strokeStyle=col;c.lineWidth=width;c.stroke();
  }
  path(pts,col,width=2,fill=false){
    const c=this.c;c.beginPath();
    for(let [x,y] of pts)c.lineTo(x,y);
    if(fill){c.closePath();c.fillStyle=col;c.fill()}
    else{c.strokeStyle=col;c.lineWidth=width;c.stroke()}
  }
  badge(x,y){
    for(let i=0;i<3;i++){
      this.path([[x+10*i,y+15],[x+10*i+8,y],[x+10*i+14,y],[x+10*i+6,y+15]],pink,0,true);
    }
  }
  vignette(){
    const c=this.c,w=this.w,h=this.h;
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#020719a8');g.addColorStop(.2,'#02071800');g.addColorStop(.67,'#02071800');g.addColorStop(1,'#010411aa');
    c.fillStyle=g;c.fillRect(0,0,w,h);
  }
  speedometer(s) {
    const c=this.c,car=s.car;
    const size=s.options.cam==='cockpit'?.72:1;
    const cx=this.w-178*size,cy=this.h-180*size;
    c.save();c.translate(cx,cy);c.scale(size,size);
    const g=c.createRadialGradient(0,0,16,0,0,160);
    g.addColorStop(0,'#020818ca');g.addColorStop(.64,'#03091bc4');g.addColorStop(.9,'#02071a36');g.addColorStop(1,'#04081500');
    this.rect(-166,-166,332,332,166,g);
    const start=141*rad,span=258*rad;
    const rpm=car.rpm;
    const alert=rpm>6920&&car.gear>0&&car.gear<car.spec.last&&s.options.transmission!=='auto';
    this.arc(0,0,132,start,start+span,1,'#d8eaff70');
    const st=car.state,low=st.fuel<4;
    for(const [side,v,col] of [[-1,st.fuel/tank,low?pink:'#69edbd'],[1,st.nitro/(s.city.job?.place.loan?6:tankSeconds(s.player)),car.nitroFlow>0?white:'#6eaeff']]){
      const edge=-Math.PI/2+.035*side;
      this.arc(0,0,141,Math.min(edge,edge+side*2.15),Math.max(edge,edge+side*2.15),5,'#8dadd540');
      if(v>0)this.arc(0,0,141,Math.min(edge,edge+side*2.15*v),Math.max(edge,edge+side*2.15*v),5,col);
      this.text(side<0?dec(st.fuel)+' L':'N₂O '+dec(st.nitro),side*111,93,'700 16px Raj',col,'center');
    }
    if(s.options.tc==='off'||s.options.tc==='auto'&&car.assist==='raw')this.text('TC OFF',-41,-18,'700 12px Raj',gold,'right');
    this.arc(0,0,115,start,start+span,16,'#5c759450');
    for(let i=0;i<64;i++){
      const a=start+span*i/64,v=i/64*8000,lit=rpm>v;
      const col=lit?(v>=6625?pink:ice):v>=6750?'#ff315e9a':'#e0eeff36';
      this.arc(0,0,116,a+.005,a+span/64-.006,12,col);
      if(i%2===0){
        this.arc(0,0,128,a,a+.009,i%8===0?8:3,v>=6750?pink:soft);
      }
      if(i%8===0)this.text(i/8,Math.cos(a)*96,Math.sin(a)*96,'700 17px Raj',v>=6750?'#ff6a86':soft,'center');
    }
    const a=start+span*clamp(rpm/8000);
    c.save();c.rotate(a);this.path([[99,0],[135,-3],[135,3]],white,1,true);c.restore();
    this.text('RPM  × 1000',0,-62,'700 12px Raj',soft,'center');
    const gear=gearName(car.gear);
    this.rect(-26,-46,52,39,7,alert?pink:'#faffff19');
    this.text(gear,0,-26,'italic 800 36px Barlow',alert?white:ice,'center');
    this.text(car.transmission==='auto'?'AT':car.transmission==='manual'?'MT':'MT+',39,-18,'700 13px Raj',soft,'left');
    this.text(String(Math.round(car.kmh)).padStart(3,'0'),-1,34,'italic 800 80px Barlow',white,'center');
    this.text('K M / J',0,81,'700 16px Raj',soft,'center');
    if(alert&&car.hand<.2){
      this.rect(-91,-187,182,29,6,pink);this.text(((s.options.transmission==='clutch'?this.key.clutch+' + ':'')+this.key.up+'   NAIK GIGI').toUpperCase(),0,-172,'800 14px Jakarta',white,'center',168);
    }else if(car.abs||car.assistCut>.2||car.cornerCut>.2||car.driftCut>.2||car.hand>.2){
      const hint=car.hand>.2?'REM TANGAN':car.abs?'ABS':'TRAKSI';
      this.text(hint,0,-164,'700 17px Raj',gold,'center');
    }
    for(let [i,v,col,lab] of [[0,1-car.coupling,soft,'KOP'],[1,car.brake,pink,'REM'],[2,car.gas,ice,'GAS']]){
      const x=-117+i*80;
      this.rect(x,110,72,5,2,'#afc9ea4d');
      if(v>.005)this.rect(x,110,72*clamp(v),5,2,col);
      this.text(lab,x+36,130,'700 14px Raj',v>.2?col:soft,'center');
    }
    c.restore();
  }
  minimap(s){
    const c=this.c,car=s.car,r=107,scale=s.trace?1.28:clamp(.68-car.speed*.0052,.34,.68);
    c.save();c.translate(151,this.h-157);
    this.arc(0,0,r+3,0,TAU,2,'#f3f7ff84');this.arc(0,0,r+7,4.37,5.055,3,ice);
    c.beginPath();c.arc(0,0,r,0,TAU);c.fillStyle='#050c1bd9';c.fill();c.clip();
    c.save();c.rotate(-car.a);c.scale(scale,scale);c.translate(-car.x,car.y);
    c.lineCap='round';c.lineJoin='round';
    c.lineWidth=1/scale;c.strokeStyle='#97bfff13';
    const k=Math.floor(car.x/56),v=Math.floor(-car.y/56);
    for(let i=-6;i<=6;i++){
      c.beginPath();c.moveTo((k+i)*56,-car.y-400);c.lineTo((k+i)*56,-car.y+400);c.moveTo(car.x-400,(v+i)*56);c.lineTo(car.x+400,(v+i)*56);c.stroke();
    }
    for(let [w,col] of [[31,'#627998ce'],[20,'#344867']]){
      c.lineWidth=w;c.strokeStyle=col;
      for(const path of this.paths)c.stroke(path);
    }
    this.rect(454,-114,192,228,3,'#334c67');
    if(s.id==='free'){
      const city=s.city;
      if(city.gps){
        c.beginPath();
        for(const [x,y] of city.gps.path)c.lineTo(x,-y);
        c.strokeStyle='#69eeff';c.lineWidth=5/scale;c.stroke();
      }
      if(s.options.markers&&!city.job)for(const d of destinations){
        if(!available(s.player,d)||d===city.active)continue;
        const [x,y]=d.pos;
        if(Math.hypot(x-car.x,y-car.y)*scale>105)continue;
        this.arc(x,-y,4/scale,0,TAU,5/scale,'#040c20');this.arc(x,-y,2.2/scale,0,TAU,4.4/scale,d.color);
      }
      if(city.active){
        const [x,y]=city.active.pos;
        this.arc(x,-y,9/scale,0,TAU,2.6/scale,white);
        this.arc(x,-y,4/scale,0,TAU,7/scale,city.active.color);
      }
    }
    if(s.lead)this.arc(s.lead.car.x,-s.lead.car.y,5/scale,0,TAU,7/scale,gold);
    for(const r of s.rivals)if(!r.finish)this.arc(r.car.x,-r.car.y,4/scale,0,TAU,7/scale,r.index?gold:pink);
    if(s.traffic.enabled)for(const m of s.traffic.cars){
      if(Math.abs(m.x-car.x)>340||Math.abs(m.y-car.y)>340)continue;
      this.rect(m.x-2.6/scale,-m.y-2.6/scale,5.2/scale,5.2/scale,2.4/scale,'#f2ce85');
    }
    for(let i of [-1,1])this.arc(550+41*i,0,32,0,TAU,2,'#a7dfff80');
    if(s.trace){
      const {line,turn}=s.trace;
      if(line.length>1){
        c.beginPath();
        for(const [x,y] of line)c.lineTo(x,-y);
        c.lineTo(car.x,-car.y);c.lineWidth=5/scale;c.strokeStyle='#061120a8';c.stroke();
        c.lineWidth=2.5/scale;c.strokeStyle=ice;c.stroke();
      }
      if(turn){
        this.arc(turn.x,-turn.y,4/scale,0,TAU,3/scale,'#0a1732');
        this.arc(turn.x,-turn.y,3/scale,0,TAU,3/scale,gold);
      }
    }
    if(s.course){
      if(!this.tracks.has(s.course.id)){
        const p=new Path2D();s.course.points.forEach(([x,y],i)=>i?p.lineTo(x,-y):p.moveTo(x,-y));
        this.tracks.set(s.course.id,p);
      }
      c.strokeStyle='#3fedff';c.lineWidth=6/scale;c.stroke(this.tracks.get(s.course.id));
      if(s.checkpoint){
        const [x,y]=s.checkpoint;
        this.arc(x,-y,8/scale,0,TAU,3/scale,white);
        this.arc(x,-y,5/scale,0,TAU,7/scale,pink);
      }
      const ghost=s.ghostPose();
      if(ghost)this.arc(ghost[0],-ghost[1],5/scale,0,TAU,6/scale,s.ghostBraking?pink:ice);
    }
    c.restore();
    const a=-Math.PI/2-car.a;
    this.text('N',Math.cos(a)*94,Math.sin(a)*94,'700 14px Raj',white,'center');
    if(s.checkpoint&&s.nextDistance*scale>98){
      c.save();c.rotate(s.bearing);this.path([[-8,-93],[0,-106],[8,-93]],pink,1,true);c.restore();
    }
    s.lan?.markers(this,scale);
    if(s.trace&&car.kmh>=5){
      // The pink marker follows the body. The cyan pointer follows motion.
      c.save();c.rotate(Math.atan2(car.vx,car.vy)-car.a);
      this.path([[-6,-24],[0,-33],[6,-24]],'#081126',6);
      this.path([[-6,-24],[0,-33],[6,-24]],ice,3);c.restore();
    }
    this.arc(0,0,17,0,TAU,5,'#ff315e37');
    this.path([[-10,10],[0,-15],[10,10],[0,6]],white,1,true);
    this.path([[-7,7],[0,-11],[7,7],[0,4]],pink,1,true);
    c.restore();
    const t=s.trace?.turn;
    if(t&&(t.done||s.options.telemetry)){
      const sweep=Math.min(180,Math.floor(Math.abs(t.sweep)/rad));
      const label=t.done?'PUTAR 180°    /    '+dec(t.width)+' m':'ARAH LAJU    /    '+sweep+'°';
      this.rect(42,this.h-42,218,33,7,ink);
      this.text(label,151,this.h-25,'700 18px Raj',t.done?gold:ice,'center');
    }else this.text(this.key.map.toUpperCase()+'   /   PETA',151,this.h-24,'700 15px Raj',soft,'center');
  }
  upper(s){
    const c=this.c,car=s.car;
    if(Math.hypot(this.zoneX-car.x,this.zoneY-car.y)>7){
      this.zone=this.world.district(car.x,car.y);this.zoneX=car.x;this.zoneY=car.y;
    }
    const x=43;
    const g=c.createRadialGradient(57,62,15,57,62,260);
    g.addColorStop(0,'#020615ba');g.addColorStop(.62,'#03081b63');g.addColorStop(1,'#03081b00');
    this.rect(0,0,326,327,0,g);
    this.badge(x,40);
    if(s.lan)s.lan.scoreboard(this,x);
    else{
    this.text(sessions[s.id].toUpperCase(),x+45,49,'700 20px Raj',white);
    this.text(s.timed?timeString(s.clock):this.zone.toUpperCase(),x,88,'italic 800 40px Barlow',white);
    if(s.scored){
      this.text(points(s.displayScore)+' PT',x,128,'700 31px Raj',ice);
      this.text('TARGET EMAS    '+points(s.event.levels[0])+' PT',x,156,'700 16px Raj',soft);
      this.text(s.id==='zones'?'ZONA   '+(s.gate+1)+' / 8    ·    '+s.clips+' BERHASIL':s.changes+' TRANSISI',x,179,'700 16px Raj',gold);
    }else if(s.course){
      if(s.rivals.length){
        this.text('POSISI   '+s.place+' / '+(1+s.rivals.length),x,130,'700 25px Raj',ice);
        this.text((s.event.laps?'LAP  '+s.lap+' / '+s.event.laps+'     ·     ':'')+(s.id==='drag'?Math.min(402,Math.floor(s.totalDistance))+' / 402 M':'GERBANG   '+Math.min(s.course.gates.length,s.gate+1)+' / '+s.course.gates.length),x,156,'700 17px Raj',soft);
        for(const r of s.rivals)this.text(r.name.toUpperCase()+'    '+(r.finish?timeString(r.finish):'G '+Math.min(s.course.gates.length,r.gate+1)),x,182+22*r.index,'700 17px Raj',r.index?gold:'#ff899f');
      }else{
        this.text('GERBANG  '+(s.gate+1)+' / '+s.course.gates.length,x,128,'700 20px Raj',ice);
        this.text('EMAS    '+timeString(s.course.goal),x,154,'700 17px Raj',soft);
        if(s.reference&&s.options.ghost){
          this.text((s.high?'REKOR    ':'RIVAL     ')+timeString(s.reference.score),x,177,'700 17px Raj',soft);
          if(s.ghostBraking)this.text('• REM',x+143,177,'700 17px Raj',pink);
        }
      }
    }else{
      this.text(dec(s.totalDistance/1000,2)+' KM    /    '+points(s.drift.score)+' PT',x,124,'700 18px Raj',soft);
      if(s.id==='free'){
        this.text('LV '+level(s.player.xp)+'     /     '+points(s.player.credits)+' CR',x,151,'700 20px Raj',ice);
        if(s.city.active&&s.city.gps)this.navigation(s);
        else if(s.city.passTimer>0)this.text('SALIP   ×'+s.city.streak,x,181,'700 20px Raj',gold);
      }else this.text('LATIHAN   /   TANPA BIAYA',x,151,'700 16px Raj',ice);
    }
    }
    if(s.lead&&!s.countdown){
      const lead=s.lead,col=lead.paired?ice:gold,x=this.w/2;
      this.rect(x-163,28,326,65,8,ink);
      this.text((lead.paired?'SEIRAMA':lead.distance>=27?'DEKATI PEMANDU':'IKUTI PEMANDU')+'    /    '+dec(lead.distance)+' M',x,48,'700 19px Raj',col,'center');
      this.text(lead.turnAt?(lead.dir>0?'Kanan':'Kiri')+'  ·  '+dec(lead.seconds)+' dtk searah':'Gigi 2  ·  Belok kiri di 56 km/j',x,74,'600 15px Jakarta',white,'center');
    }
    if(s.checkpoint){
      const cx=this.w/2,bearing=s.bearing,turn=s.checkpoint[3],d=s.nextDistance;
      const hint=Math.abs(bearing)>1.8?'PUTAR BALIK':s.scored?'ZONA '+(s.gate+1):s.gate===s.course.gates.length-1?'FINIS':Math.abs(turn)>.7?(turn>0?'KANAN':'KIRI'):'GERBANG';
      this.rect(cx-103,28,206,66,9,ink);
      c.save();c.translate(cx-66,61);
      if(Math.abs(turn)>.7 && Math.abs(bearing)<1.8) {
        c.scale(turn>0?1:-1,1);this.path([[-10,15],[-10,-6],[14,-6]],ice,4);
        this.path([[4,-17],[15,-6],[4,5]],ice,4);
      }else{
        c.rotate(bearing);this.path([[0,18],[0,-18]],ice,4);this.path([[-12,-5],[0,-18],[12,-5]],ice,4);
      }
      c.restore();
      this.text(hint,cx-29,49,'700 15px Raj',soft);
      this.text(Math.round(d)+' m',cx-29,75,'italic 800 29px Barlow',white);
    }
    if(s.id==='practice' && (s.lesson<5||s.lessonTime<5)){
      const x=this.w/2;
      const [title,body]=lessons[s.lesson];
      this.rect(x-277,29,554,78,10,ink);
      this.text(s.lesson<5?(s.lesson+1)+' / 5':'✓',x-244,53,'700 21px Raj',ice);
      this.text(title,x-176,53,'800 18px Jakarta',white);
      let tip=body;
      if(s.lesson===1&&s.options.transmission==='auto')tip='Terus gas sampai transmisi naik ke gigi 2.';
      if(s.lesson===1&&s.options.transmission==='clutch')tip='Tekan Shift + E, lalu lepas Shift perlahan sambil digas.';
      if(s.lesson===0&&s.options.transmission==='clutch')tip='Tahan Shift + E, lalu lepaskan Shift sambil gas.';
      if(!s.car.analogSteering){
        const hand=s.car.hand>.1,street=assistedHandbrake(s.car);
        if(s.lesson===2){
          if(street&&hand)tip=isSharp(s.car)?'Tahan Spasi sambil gas dan belok untuk drift lebih rapat.':'Tahan W dan belok dengan A atau D. Spasi boleh ditahan.';
          else if(hand)tip='Lepas Spasi. Arahkan mobil dengan A atau D dan atur gas.';
          else if(s.car.driftHold>0)tip='Arahkan mobil dengan A atau D dan atur gas dengan W.';
          else if(s.car.kmh>75)tip='Terlalu cepat? Gunakan S untuk mengurangi kecepatan.';
          else if(s.car.brake>.1)tip='Lepas S saat cukup pelan. Ketuk Spasi untuk memulai selip.';
          else if(street)tip='Belok sambil gas. Ketuk atau tahan Spasi untuk drift.';
        }
        if(s.lesson===3&&hand)tip=street?'Jaga gas dan arah belok sampai selip bertahan 1 detik.':'Lepas Spasi agar roda belakang bisa kembali menerima tenaga.';
        if(s.lesson===4&&s.drift.sliding){
          const correction=s.drift.counterDir>0?'D':'A';
          tip=!hand&&Math.abs(s.car.cs)>.025?'Setir dikoreksi otomatis. Tekan A atau D untuk mengambil alih.':
            hand?(street?'Lepas Spasi dan balas setir sebentar dengan '+correction+'.':'Lepas Spasi agar roda belakang bisa mencengkeram.'):
            'Koreksi sebentar dengan '+correction+'. Lepas '+correction+' saat mobil lurus.';
        }
      }
      tip=tip.replace(/\b(Shift|Spasi|[WEASD])\b/g,m=>({Shift:this.key.clutch,Spasi:this.key.hand,E:this.key.up,W:this.key.gas,S:this.key.brake,A:this.key.left,D:this.key.right})[m]);
      this.text(tip,x-245,84,'600 16px Jakarta',soft,'left',493);
      this.rect(x-260,103,520*s.lesson/5,3,1,ice);
    }
  }
  navigation(s){
    const {city}=s,gps=city.gps,turn=gps.turn,x=this.w/2,job=city.job;
    const soon=turn&&turn.meters<175;
    const col=city.active.color;
    this.rect(x-153,28,306,67,9,ink);
    const c=this.c;
    c.save();c.translate(x-120,61);
    if(soon&&Math.abs(turn.side)===1){
      c.scale(turn.side,1);this.path([[-10,15],[-10,-6],[14,-6]],col,4);this.path([[4,-17],[15,-6],[4,5]],col,4);
    }else{
      c.rotate(gps.bearing);this.path([[0,18],[0,-18]],col,4);this.path([[-12,-5],[0,-18],[12,-5]],col,4);
    }
    c.restore();
    this.text(city.active.name.toUpperCase(),x-84,49,'700 16px Raj',col,'left',146);
    this.text(meters(gps.distance),x+134,49,'700 16px Raj',soft,'right');
    const route=soon?turn.text+(turn.meters>0?'  ·  '+meters(turn.meters):''):gps.distance<21?'Tiba di tujuan':'Ikuti rute';
    this.text(route.toUpperCase(),x-84,74,'700 23px Raj',white,'left',205);
    if(job){
      this.text('KURIR    '+timeString(job.time),43,195,'700 22px Raj',job.time<12?pink:gold);
      this.text((job.place.loan?'KAZE    ':'PAKET    ')+Math.ceil(job.health)+'%',43,222,'700 18px Raj',white);
      this.rect(43,238,146,5,2,'#45638a');this.rect(43,238,146*job.health/100,5,2,gold);
    }
  }
  condition(s){
    const car=s.car,st=car.state,y=this.h-338;
    const warn=st.engineHealth<48||st.frontHealth<25||st.rearHealth<25;
    if(!warn&&!s.options.telemetry)return;
    this.rect(42,y,220,49,7,ink);
    for(const [i,name,k] of [[0,'DEPAN','frontHealth'],[1,'BLKG','rearHealth'],[2,'MESIN','engineHealth']]){
      const n=st[k],x=81+i*70;
      this.text(name,x,y+14,'700 13px Raj',soft,'center');
      this.text(Math.floor(n)+'%',x,y+34,'700 18px Raj',n<=25?pink:n<=48?gold:ice,'center');
    }
  }
  driftCue(car,d,x,y){
    if(car.analogSteering||!d.counterDir||!d.bankable)return;
    const braking=car.hand>.2&&car.gas>.12&&!assistedHandbrake(car);
    const countering=d.counterDir*car.steerInput>0;
    const level=Math.abs(car.slideAngle)<4*rad;
    if(!braking&&!d.sliding&&(!countering||d.grace<.45))return;
    if(!car.steerInput&&Math.abs(car.cs)>.025&&!level){
      this.rect(x-89,y-18,178,36,7,'rgba(5,12,26,.86)');
      this.text('KOREKSI OTOMATIS',x-78,y,'700 15px Raj',ice,'left',110);
      this.text(Math.round(Math.abs(car.cs)*100)+'%',x+77,y,'700 17px Raj',white,'right',42);
      return;
    }
    const key=(braking?this.key.hand:d.counterDir>0?this.key.right:this.key.left).toUpperCase();
    const message=braking||level?'LEPAS':countering?'KOREKSI':'UNTUK LURUS';
    const col=braking||level?gold:countering?ice:white;
    const width=clamp(key.length*9+13,28,80);
    this.rect(x-89,y-18,178,36,7,'rgba(5,12,26,.86)');
    this.text(message,x-width/2-2,y,'700 16px Raj',col,'center');
    this.rect(x+80-width,y-12,width,24,4,col);
    this.text(key,x+80-width/2,y,'700 17px Raj','#071225','center',width-5);
  }
  status(s){
    const c=this.c,car=s.car,d=s.drift,x=this.w/2;
    if(s.hold>0){
      this.text('PEMULIHAN   '+Math.ceil(s.hold),x,this.h*.34,'italic 800 44px Barlow',gold,'center');
    }
    if(s.countdown>0||s.go>0){
      const msg=s.countdown>0?Math.ceil(s.countdown):'GAS!';
      c.save();c.shadowColor='#ff16469c';c.shadowBlur=36;
      this.text(msg,x,this.h*.34,'italic 800 132px Barlow',white,'center');c.restore();
    }
    if(d.pending>1&&!s.lead){
      const y=(s.id==='practice'||s.course||s.city.gps)?155:89;
      this.rect(x-145,y-34,290,96,9,'rgba(5,12,26,.73)');
      this.text('DRIFT  '+Math.round(Math.abs(car.slideAngle)/rad)+'°',x-118,y-11,'700 19px Raj',ice);
      const zone=s.id==='zones';
      this.text(zone?'ZONA '+(s.gate+1):'×'+d.multiplier.toFixed(2),x+118,y-11,'700 21px Raj',gold,'right');
      this.text(zone?(s.clipPoints?'+'+points(s.clipPoints)+' PT':'MULAI SELIP'):'+'+points(d.pending),x,y+24,zone?'italic 800 32px Barlow':'italic 800 44px Barlow',white,'center');
      this.rect(x-125,y+54,250*d.grace/1.17,3,1,d.sliding?pink:ice);
      // In practice the driver needs to hold the slide before catching it.
      if(s.options.hints&&(s.id!=='practice'||s.lesson>=4))this.driftCue(car,d,x,y+86);
    }
    const hint=(t,col=white)=>{
      const w=Math.min(662,Math.max(271,t.length*8.17+52));
      this.rect(x-w/2,this.h-91,w,43,7,ink);
      this.text(t,x,this.h-69,'700 15px Jakarta',col,'center',w-28);
    };
    const k=this.key,city=s.city,loc=city.focus;
    const showKeys=s.options.hints&&!s.options.telemetry&&!s.timed&&!car.analogSteering&&
      (s.id==='practice'||s.controls.hand||s.controls.steer||d.pending);
    if(showKeys)this.keyStrip(s.controls,x,this.h-35);
    if(s.lead&&s.lead.paired)this.rect(x-105,87,210,4,1,ice);
    if(s.lan&&car.state.fuel<=0)hint('Bensin habis   ·   Esc lalu pilih Ke dermaga',gold);
    else if(car.state.fuel<=0)hint('Bensin habis   ·   '+k.map+'   Bantuan darurat',gold);
    else if(car.stalled)hint('Mesin mati   ·   Tahan '+k.clutch+', lalu tekan '+k.start,gold);
    else if(city.job&&city.gps?.distance<38)hint('Berhenti untuk menyelesaikan pengiriman',gold);
    else if(s.id==='free'&&loc&&(city.near||city.active===loc)&&!d.pending){
      const text=city.near?k.enter+'    '+interaction(s.player,loc):'Berhenti untuk berinteraksi';
      hint(loc.name+'   ·   '+text,loc.color);
    }else if(car.gear===0)hint(car.transmission==='clutch'?'Netral   ·   Tahan '+k.clutch+' + '+k.up+' untuk masuk gigi 1':'Netral   ·   '+k.up+' maju   ·   '+k.down+' mundur',gold);
    else if(car.gear===-1&&car.transmission==='auto'&&car.arcade)hint(k.brake+'   Mundur   ·   '+k.gas+'   Rem lalu maju',ice);
    else if(car.gear===-1)hint('Mundur   ·   Berhenti lalu tekan '+k.reverse+' untuk maju',ice);
    else if(car.kmh<14&&car.gear>2)hint('Turunkan gigi dengan '+k.down+' agar mesin bertenaga',gold);
    else if(!showKeys&&s.options.hints&&!s.timed&&!d.pending&&(s.elapsed<8||car.kmh<1)){
      hint([k.gas,k.left,k.brake,k.right].join(' ')+'   Kemudi     ·     '+(car.transmission==='auto'?'':k.down+' / '+k.up+'   Gigi     ·     ')+k.hand+'   Rem tangan     ·     '+k.help+'   Kontrol');
    }
  }
  keyStrip(controls,x,y,compact=false){
    const k=this.key,brake=controls.mouseHand?'KLIK KIRI':k.hand.toUpperCase();
    const keys=[[k.gas,controls.gas>0],[k.left,controls.steer<0],[k.brake,controls.brake>0],
      [k.right,controls.steer>0],[brake,controls.hand>0]];
    const gap=compact?5:6,h=compact?24:33;
    const widths=keys.map(([lab],i)=>compact?(i===4?54:27):Math.max(i===4?72:36,14+lab.length*10));
    const w=widths.reduce((sum,n)=>sum+n,4*gap);
    if(!compact)this.rect(x-w/2-8,y-h/2-7,w+16,h+14,9,ink);
    let left=x-w/2;
    for(let i=0;i<keys.length;i++){
      const [lab,on]=keys[i],width=widths[i];
      this.rect(left,y-h/2,width,h,5,on?(i===2||i===4?gold:ice):'#253148');
      this.text(lab,left+width/2,y,compact?'700 16px Raj':'700 20px Raj',on?'#071225':soft,'center',width-6);
      left+=width+gap;
    }
  }
  telemetry(car,controls){
    const c=this.c,x=this.w-260,y=107;
    const ac=hasAC(car),dynamic=car.activeSuspension;
    const extra=(ac?24:0)+(dynamic?120:0);
    this.rect(x,y,217,(car.analogSteering?240:276)+extra,11,ink);
    this.text('TELEMETRI',x+18,y+25,'700 18px Raj',white);
    this.text(Math.round(car.rpm)+' RPM',x+199,y+25,'700 16px Raj',ice,'right');
    for(let i=0;i<4;i++){
      const a=x+65+i%2*85,b=y+73+Math.floor(i/2)*54,w=car.wheels[i];
      if(dynamic){
        const bx=x+(i%2?189:23),fill=clamp(w.load/(car.spec.mass*9.81*.5));
        this.rect(bx,b-19,5,38,2,'#33445b');
        if(fill>0)this.rect(bx,b+19-38*fill,5,38*fill,2,fill>.85?gold:ice);
      }
      this.arc(a,b,22,0,TAU,1,'#61728f');
      this.arc(a,b,17,-Math.PI/2,-Math.PI/2+w.force*TAU,3,w.skid>.33?pink:ice);
      if(w.load)this.path([[a,b],[a+w.latForce/w.load*14,b-w.longForce/w.load*14]],white,3);
      this.text(Math.round(w.temp)+'°',a,b,'700 14px Raj',w.temp>103?pink:white,'center');
    }
    const vals=[['Kemudi',Math.round(car.steer/rad)+'°'],['Sudut selip',Math.round(-car.slideAngle/rad)+'°'],['G lateral',(car.ay/9.81).toFixed(2)]];
    if(ac){
      const amount=Math.round(Math.abs(car.cs)*100);
      const status=amount?(car.cs<0?'Kiri ':'Kanan ')+amount+'%':car.steerInput?'Manual':'0%';
      vals.push(['Balas otomatis',status]);
    }
    if(dynamic){
      vals.push(['Torsi mesin',Math.round(car.crankTorque)+' Nm'],
        ['Turbo',dec(acBoostBar(car.boost,car.spec.boost),2)+' bar'],
        ['Kopling terhubung',Math.round(100*car.coupling)+'%'],
        ['Bodi miring',dec(car.bodyMotion.roll/rad)+'°'],
        ['Beban depan',Math.round(100*(car.wheels[0].load+car.wheels[1].load)/Math.max(1,car.bodyMotion.load))+'%']);
    }
    vals.forEach(([t,v],i)=>{this.text(t,x+19,y+168+i*24,'600 14px Jakarta',soft);this.text(v,x+198,y+168+i*24,'700 18px Raj',white,'right')});
    if(!car.analogSteering)this.keyStrip(controls,x+109,y+249+extra,true);
  }
  draw(s){
    this.size();const c=this.c;
    if(this.bindings!==s.options.bindings){this.key=hints(s.options);this.bindings=s.options.bindings}
    c.clearRect(0,0,this.w,this.h);
    this.vignette();s.lan?.nametags(this);this.minimap(s);this.speedometer(s);this.upper(s);this.status(s);this.condition(s);
    if(s.options.telemetry)this.telemetry(s.car,s.controls);
  }
}
