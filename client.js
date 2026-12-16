import {capture,trim,nickname,validPin,protocol,tracks,stepMs} from './shared.js';
import {Nearby} from './nearby.js';
import {isPad} from '../world.js';
import {Fleet} from './fleet.js';
import {joinPage,roomPage,updateRoom,scoreboard} from './ui.js';
import {chooseCar,vehicleOptions} from '../garage.js';
import {editions} from '../variants.js';
import {timeString} from '../session.js';

const errors={
  pin:'PIN salah. Minta PIN 6 angka dari host.',
  name:'Nama sudah dipakai. Pilih nama lain.',
  full:'Room penuh. Maksimal 4 pemain.',
  profile:'Cek nama dan mobil yang kamu pilih.',
  limit:'Terlalu banyak percobaan. Coba kembali setelah 30 detik.',
  version:'Versi berbeda. Muat ulang halaman dari tautan host.',
  offline:'Host terputus. Cek Wi-Fi dan pastikan jendela server masih terbuka.'
};
const el=id=>document.getElementById(id);

export class Lan {
  constructor(g){
    this.game=g;this.fleet=new Fleet(g);this.nearby=new Nearby(g);this.socket=null;this.world=null;
    this.hosted=location.protocol==='http:'&&!!document.querySelector('meta[name="yoru-lan"][content="1"]');
    this.edition=g.settings.edition;this.name='';this.pin='';this.error='';
    this.id=0;this.others=[];this.link='';this.waiting=false;this.ping=0;this.offset=0;
    if(this.hosted){
      const token=new URLSearchParams(location.hash.slice(1)).get('join');
      if(validPin(token)){
        this.pin=token;
        // The invitation is transient. Do not include it in a later share
        // of the address bar, or store it in the game profile.
        history.replaceState(null,'',location.pathname);
      }
      try{this.name=nickname(localStorage.getItem('yoru.lan.name'))}catch{}
    }
  }
  selection(){
    const g=this.game;
    return this.edition===g.settings.edition?g.settings:vehicleOptions(this.edition,g.parked[this.edition]);
  }
  screen(){
    const page=this.game.page;
    if(page==='lan')return joinPage(this);
    if(page==='pause'&&this.world)return roomPage(this);
  }
  input(target){
    if(target.id==='lan-name')this.name=target.value;
    if(target.id==='lan-pin'){
      target.value=target.value.replace(/\D/g,'').slice(0,6);this.pin=target.value;
    }
    if(target.id==='lan-pin'||target.id==='lan-name')this.message('');
  }
  menuKey(e,cmd){
    if(this.game.page==='lan'&&this.hosted&&e.target.tagName==='INPUT'){
      if(e.code==='Enter'||e.code==='NumpadEnter'){e.preventDefault();this.game.action('lan:join')}
      else if(e.code==='Escape'){e.preventDefault();this.game.back()}
      return true;
    }
    if(this.world&&this.game.page==='pause'&&(cmd==='map'||e.code.startsWith('Arrow'))){
      if(cmd==='map'){e.preventDefault();this.game.back();return true}
      const buttons=[...document.querySelectorAll('.lan-room button:not(:disabled)')];
      const dir=['ArrowUp','ArrowLeft'].includes(e.code)?-1:1;
      const i=buttons.indexOf(document.activeElement);
      e.preventDefault();buttons[i<0?0:(i+dir+buttons.length)%buttons.length]?.focus();return true;
    }
    return false;
  }
  action(op,a,b){
    if(op!=='lan')return false;
    const g=this.game;
    if(!a){
      this.edition=g.settings.edition;this.error='';g.goto('lan');return true;
    }
    if(a==='join')this.connect();
    if(a==='car'&&!this.waiting&&Object.hasOwn(editions,b)){
      this.edition=b;g.view.model.refresh(this.selection());g.drawNeeded=true;
      if(g.frozen)g.renderScene(0,true);
      for(const btn of document.querySelectorAll('.lan-trim button'))
        btn.setAttribute('aria-pressed',String(btn.dataset.action==='lan:car:'+b));
      el('lan-model').textContent=editions[b].description;
    }
    if(!this.world)return true;
    if(a==='leave')this.leave();
    if(a==='copy')this.copy();
    if(a==='track')this.send({type:'track',value:b});
    if(a==='dock'){this.send({type:'dock'});g.goto('play',true)}
    if(a==='ready'){g.goto('play',true);this.ready()}
    if(a==='resume')g.goto('play',true);
    return true;
  }
  drive(action){
    if(action==='interact'){this.ready();return true}
    if(action==='traffic'){this.game.notice('Lalu lintas kota dinonaktifkan saat main bareng.');return true}
    if(action==='recover'&&this.race.phase==='free'&&isPad(this.game.car.x,this.game.car.y)){
      this.send({type:'dock'});return true;
    }
    if(action==='recover'&&this.game.run.course){
      if(this.race.phase==='run')this.send({type:'recover'});
      return true;
    }
    if(action==='boost'&&this.game.car.state.nitro<=0){
      this.game.notice('Nitro habis. Kembali ke dermaga lewat Esc.');return true;
    }
    return false;
  }
  get now(){return performance.now()+this.offset}
  get race(){return this.world?.race}
  get track(){return tracks[this.race.track]}
  get myResult(){return this.race?.order.find(d=>d.id===this.id)}
  get racing(){return !!this.myResult&&!this.myResult.out&&this.myResult.finish===null&&['count','run'].includes(this.race.phase)}
  ready(){
    if(!this.world)return;
    if(this.race.phase!=='free')return this.game.notice('Tunggu balapan selesai.');
    this.send({type:'ready',value:!this.me.ready,n:this.race.n,track:this.race.track});
  }
  async copy(){
    const field=el('lan-invite');
    if(!field)return;
    try{
      if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(this.link);
      else{
        field.select();
        if(!document.execCommand('copy'))throw Error();
      }
      this.game.notice('Tautan undangan disalin.','good');
    }catch{
      field.focus();field.select();this.game.notice('Tekan Ctrl+C untuk menyalin tautan.');
    }
  }
  message(text){
    this.error=text;
    if(el('lan-error'))el('lan-error').textContent=text;
  }
  send(msg){
    const s=this.socket;
    if(s?.readyState===WebSocket.OPEN&&s.bufferedAmount<16384)s.send(JSON.stringify(msg));
  }
  connect(){
    if(this.socket||!this.hosted||this.game.page!=='lan')return;
    this.name=nickname(el('lan-name')?.value);
    this.pin=el('lan-pin')?.value||'';
    if(!this.name){
      el('lan-name').focus();return this.message('Isi nama, maksimal 14 huruf atau angka. Spasi, titik, garis dan garis bawah boleh.');
    }
    if(!validPin(this.pin)){
      el('lan-pin').focus();return this.message('Masukkan 6 angka dari jendela server.');
    }
    this.waiting=true;this.error='';this.game.renderMenu();
    let socket;
    try{socket=this.socket=new WebSocket('ws://'+location.host+'/room')}
    catch{return this.leave(errors.offline)}
    this.seen=performance.now();this.sentPing=0;
    socket.onopen=()=>{
      if(this.socket!==socket)return;
      this.send({type:'join',protocol,name:this.name,pin:this.pin,car:trim(this.selection())});
    };
    socket.onmessage=e=>{
      if(this.socket!==socket)return;
      const packet=JSON.parse(e.data);
      this.seen=performance.now();
      if(packet.type==='error')return this.leave(errors[packet.error]||errors.offline);
      if(packet.type==='welcome'){
        this.id=packet.id;this.link=packet.link;this.offset=packet.now-this.seen;
        this.ping=0;this.send({type:'ping',t:this.seen});
      }
      if(packet.type==='pong'){
        const lag=this.seen-packet.t;
        if(lag>=0&&lag<500){
          const adjustment=packet.now+lag*.5-this.seen;
          this.offset=this.ping?this.offset*.75+adjustment*.25:adjustment;
          this.ping=Math.max(1,Math.round(lag));
        }
      }
      if(packet.type==='world')this.receive(packet);
    };
    socket.onclose=()=>{if(this.socket===socket)this.leave(errors.offline)};
    socket.onerror=()=>{if(this.socket===socket)this.leave(errors.offline)};
    this.timer=setInterval(()=>{
      if(this.socket!==socket)return;
      const now=performance.now();
      if(now-this.seen>8000)return this.leave(errors.offline);
      if(!this.world)return;
      if(now-this.sentPing>2300){this.sentPing=now;this.send({type:'ping',t:now})}
      const g=this.game;
      this.send({type:'pose',n:this.race.n,rev:this.me.rev,pose:capture(g.run,g.settings,g.page!=='play')});
    },stepMs);
  }
  cancel(){
    if(this.waiting&&!this.world)this.shutdown();
  }
  shutdown(){
    clearInterval(this.timer);
    const socket=this.socket;
    this.socket=null;this.id=0;this.waiting=false;this.world=this.me=null;this.others=[];
    this.game.run.lan=null;this.fleet.clear();this.nearby.clear();socket?.close();
  }
  leave(error=''){
    const g=this.game,wasIn=!!this.world;
    this.shutdown();this.error=error;
    if(wasIn){g.goto('home',true);g.goto('lan')}
    else if(g.page==='lan')g.renderMenu();
    if(error===errors.pin)el('lan-pin')?.select();
  }
  receive(world){
    const me=world.players.find(p=>p.id===this.id);
    if(!me)return;
    const g=this.game,s=g.run,prev=this.world,old=this.me;
    this.world=world;this.me=me;this.others=world.players.filter(p=>p!==me);
    this.fleet.receive(this.id,world);this.nearby.update(this.others);
    const r=this.race,newGrid=prev&&r.n!==prev.race.n;
    if(!prev){
      this.waiting=false;
      try{localStorage.setItem('yoru.lan.name',this.name)}catch{}
      chooseCar(g,this.edition);g.apply();
      s.lan=this;
    }
    if(!prev||old.rev!==me.rev){
      const where=[me.pose.x,me.pose.y,me.pose.a];
      const score=prev?s.drift.score:0;
      if(!prev||newGrid||!this.racing){
        s.start('lan',where);s.drift.score=score;
      }else{
        s.car.reset(...where);s.controls={};s.drift.reset();
        g.notice('Kembali ke gerbang  ·  +3 detik','warn');
      }
      g.view.oldMode=null;g.view.yaw=s.car.a;g.view.speed=0;g.effects.reset();g.drawNeeded=true;
      g.inputTime=performance.now();g.acc=0;
      this.count=null;
      if(!prev||newGrid&&g.page==='pause')g.goto('play',true);
      if(!prev)g.notice('Dermaga Aoba  ·  Esc untuk undang teman','good',3);
      else if(!this.racing)g.notice('Kembali ke dermaga  ·  Mobil siap lagi','good');
    }
    s.course=this.racing?this.track:null;
    s.gate=this.racing?this.myResult.gate:0;
    s.timed=this.racing;
    this.syncClock();
    if(prev){
      const before=prev.race,oldResult=before.order.find(d=>d.id===this.id);
      if(newGrid){el('toast').hidden=true;g.audio.cue('count')}
      else if(before.phase==='count'&&r.phase==='free')g.notice('Start dibatalkan. Tunggu teman bergabung.');
      else if(before.track!==r.track)g.notice('Rute berubah  ·  '+this.track.title+'  ·  Konfirmasi ulang');
      else if(this.myResult?.finish!=null&&oldResult?.finish===null){
        g.audio.cue('finish');g.notice('Finis  ·  '+timeString(this.myResult.finish/1000),'good',2.5);
      }else if(this.racing&&this.myResult.gate>0&&oldResult?.gate!==this.myResult.gate)g.audio.cue('gate');
      else if(me.ready!==old.ready)g.notice(me.ready?'Siap balap  ·  Menunggu teman':'Kesiapan dibatalkan');
      else{
        const joined=world.players.find(p=>!prev.players.some(q=>p.id===q.id));
        const left=prev.players.find(p=>!world.players.some(q=>p.id===q.id));
        if(joined||left)g.notice(joined?joined.name+' masuk kota':left.name+' keluar dari room');
      }
    }
    if(g.page==='pause')updateRoom(this);
  }
  syncClock(){
    const s=this.game.run,r=this.race;
    if(!this.racing){s.go=s.countdown=0;this.count=null;return}
    const left=(r.start-this.now)*.001;
    s.countdown=Math.min(3,Math.max(0,left));
    s.go=left<=0?Math.max(0,.8+left):0;
    const n=Math.min(3,Math.ceil(s.countdown));
    if(n!==this.count&&this.count!==null)this.game.audio.cue(n?'count':'go');
    this.count=n;
  }
  beforeStep(dt){
    if(!this.racing)return dt;
    this.syncClock();
    if(!this.game.run.countdown)dt=Math.min(dt,Math.max(0,(this.now-this.race.start)/1000));
    return dt;
  }
  render(dt){this.fleet.render(dt,this.now,this.others)}
  nametags(h){this.fleet.labels(h,this.others)}
  markers(h,scale){this.fleet.markers(h,scale,this.others)}
  scoreboard(h,x){scoreboard(this,h,x)}
}
