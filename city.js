import {clamp,rad} from './physics.js';
import {dist} from './world.js';
import {network,instructions} from './navigation.js';
import {properties,events,progress,reward,claimBonuses,dayKey} from './career.js';

export const categories={service:'Layanan',jobs:'Kurir',race:'Balapan',speed:'Radar',collect:'Koleksi'};
export const colors={service:'#5ef1d5',jobs:'#ffcf62',race:'#ff4b79',speed:'#a3b8ff',collect:'#f9a7ff',custom:'#72deff'};
const at=(id,group,name,pos,extra={})=>({id,group,name,pos,color:colors[group],...extra});
export const destinations=[
  at('fuel0','service','SPBU Chuo',[20,-150,0],{fuel:true}),
  at('fuel1','service','SPBU Kita',[-252,290,-Math.PI/2],{fuel:true}),
  at('fuel2','service','SPBU Pelabuhan',[426,-11,Math.PI],{fuel:true}),
  at('fuel3','service','SPBU Nami',[123,-593,-1.92],{fuel:true}),
  ...Object.entries(properties).map(([id,h])=>at(id,'service',h.name,id==='home'?[21,-274,0]:h.at,{property:true})),
  at('job0','jobs','Paket suku cadang',[92,-90,Math.PI/2],{end:[573,100],to:'Dermaga Aoba',limit:58,pay:610}),
  at('job1','jobs','Kiriman kopi',[-160,8,0],{end:[10,507],to:'Terowongan Kita',limit:67,pay:870}),
  at('job2','jobs','Kamera film',[606,-100,-Math.PI/2],{end:[-693,-101],to:'Nishi Bay',limit:88,pay:1030}),
  at('job3','jobs','Paket ekspres',[-352,-217,0],{end:[714,412],to:'Mercusuar Sora',limit:133,pay:1540}),
  at('job4','jobs','Antar Kaze · Standar',[224,-45,0],{end:[-246,300],to:'Kita East',limit:83,pay:950,loan:'street',paint:3}),
  at('job5','jobs','Antar Kaze · Drift',[-352,24,Math.PI],{end:[603,-66],to:'Gudang Aoba',limit:98,pay:1260,loan:'drift',paint:5}),
  at('radar0','speed','Radar Chuo',[32,174,0],{target:110}),
  at('radar1','speed','Radar Kaigan',[350,-300,Math.PI/2],{target:135}),
  at('radar2','speed','Radar Nami',[-86,-612,-Math.PI/2],{target:145}),
  ...[[-160,254],[32,417],[-521,-176],[-450,-538],[291,-436],[615,32],[790,285],[-497,468]].map((p,i)=>
    at('stamp'+i,'collect','Stempel '+['Sakura','Kita','Nishi','Nami','Terminal','Aoba','Teluk','Bukit'][i],p)),
  ...Object.entries({sprint:[44,-196],bay:[775,100],touge:[-697,-100],haru:[224,186],drift:[522,-62],gym:[476,35],tandem:[561,-45],
    zones:[557,36],drag:[-312,-300],duel:[-405,-100],circuit:[224,-221],elite:[286,610]}).map(([event,p])=>
    at('race_'+event,'race',events[event].name,p,{event}))
];
export const locations=Object.fromEntries(destinations.map(d=>[d.id,d]));
export function customPoint(world,x,y){
  const p=world.nearestRoad(x,y);
  return at('pin','custom','Tanda peta',[p.x,p.y,p.s.angle]);
}
export function available(p,d){return d.group!=='collect'||!p.stamps[d.id]}
export function pointIcon(d){
  return d.fuel?'fuel':d.property?'garage':d.group==='jobs'?'package':d.group==='race'?'flag':
    d.group==='collect'?'star':d.group==='speed'?'timer':'map';
}
export function interaction(p,d){
  if(d.fuel)return 'Isi bensin & servis';
  if(d.property)return p.homes[d.id]?'Buka garasi':'Lihat properti';
  if(d.group==='jobs')return d.loan?'Ambil mobil':'Ambil paket';
  if(d.event)return 'Buka balapan';
  return '';
}
export class City {
  constructor(s){
    this.run=s;this.player=s.player;this.graph=network(s.world);
    this.reset();
  }
  reset(){
    this.delay=0;this.trafficDelay=0;this.near=null;this.active=null;this.gps=null;this.job=null;
    this.inside=new Set();this.passMap=new WeakMap();this.passTimer=0;this.streak=0;
    this.noCrash=0;this.velocityTime=0;this.fastMeters=0;this.clock=0;this.mark=0;
    this.recent=null;this.focus=null;this.indicator=0;
  }
  route(dest){
    if(this.job&&!dest?.drop)return;
    this.active=dest;this.gps=null;
    if(dest){
      this.plan=this.graph.destination(dest.pos);
      this.navigate();
    }
  }
  navigate(){
    if(!this.active)return;
    const c=this.run.car;
    const path=this.graph.route([c.x,c.y],this.plan);
    this.gps={path,...instructions(path,c.a)};
  }
  begin(place){
    if(!place?.end||this.job||this.run.id!=='free')return false;
    const c=this.run.car;
    if(c.speed>2.8||dist([c.x,c.y],place.pos)>22)return false;
    this.job={place,health:100,time:place.limit};
    if(place.loan)this.run.changeCar(true);
    this.near=null;
    this.route(at('drop','jobs',place.to,place.end,{drop:true}));
    this.run.emit({type:'city',text:(place.loan?'Kaze titipan':'Paket diambil')+'  ·  '+place.to});
    return true;
  }
  cancel(){
    const loan=this.job?.place.loan;
    this.job=null;this.route(null);
    if(loan)this.run.changeCar(false);
  }
  finishJob(success){
    if(!this.job)return;
    const {place,health,time}=this.job,p=this.player;
    this.cancel();
    if(!success){this.run.emit({type:'city',bad:true,text:time<=0?'Waktu kirim habis':place.loan?'Mobil titipan rusak':'Paket rusak'});return}
    const score=Math.round(place.pay*(.42+.58*health/100)*(1+time/place.limit*.2));
    const elapsed=Math.max(1,Math.round(100*(place.limit-time)));
    p.courier[place.id]=Math.min(p.courier[place.id]||Infinity,elapsed);
    progress(p,'delivery',1);
    if(place.loan&&health===100)p.fleet++;
    this.bonus('Terkirim · kondisi '+Math.round(health)+'%',score,190);
  }
  bonus(text,cash,xp){
    const p=this.player;reward(p,cash,xp);
    const awards=claimBonuses(p);
    this.recent={text,cash,clock:this.clock,awards};
    this.run.emit({type:'city',text,cash,xp,awards});
  }
  nearby(){
    const p=this.player,c=this.run.car,pos=[c.x,c.y];
    this.near=null;this.focus=null;
    if(this.active)this.navigate();
    if(this.job){
      if(dist(pos,this.active.pos)<15&&c.kmh<12)this.finishJob(true);
      return;
    }
    let priority=1e5;
    for(const d of destinations){
      if(!available(p,d))continue;
      const dx=pos[0]-d.pos[0],dy=pos[1]-d.pos[1],r=Math.hypot(dx,dy);
      if(d.target){
        if(r>36)this.inside.delete(d.id);
        if(r<18&&!this.inside.has(d.id)&&c.speed>1){
          this.inside.add(d.id);
          const n=Math.floor(c.kmh),best=p.cameras[d.id]||0;
          if(n>=d.target&&n>best){
            p.cameras[d.id]=n;this.bonus(d.name+'  ·  '+n+' km/j',best?70:450,best?15:105);
          }else this.run.emit({type:'city',text:d.name+'  ·  '+n+' / '+d.target+' km/j',bad:n<d.target});
          if(d===this.active)this.route(null);
        }
      }else if(d.group==='collect'){
        if(r<10){
          p.stamps[d.id]=1;
          this.bonus(d.name+'  ·  '+Object.keys(p.stamps).length+'/8',180,60);
          if(d===this.active)this.route(null);
        }
      }else if(r<=22&&r-(d===this.active?20:0)<priority){
        priority=r-(d===this.active?20:0);this.focus=d;
        this.near=c.speed<=2.8?d:null;
      }
    }
    if(this.active?.group==='custom'&&dist(pos,this.active.pos)<15){
      this.route(null);this.run.emit({type:'city',text:'Sampai di tujuan'});
    }
  }
  overtake(c){
    const p=this.player;
    for(const m of this.run.traffic.cars){
      const x=c.x-m.x,y=c.y-m.y;
      if(Math.abs(x)>35||Math.abs(y)>35){this.passMap.delete(m);continue}
      const f=x*m.sin+y*m.cos,side=Math.abs(x*m.cos-y*m.sin);
      const same=c.vx*m.sin+c.vy*m.cos>m.speed+2.5;
      if(c.hitTimer||!same||side>9||c.kmh<48){this.passMap.delete(m);continue}
      if(f< -4)this.passMap.set(m,1);
      if(Math.abs(f)<2.3&&side>1.88&&this.passMap.get(m)===1)this.passMap.set(m,side<3.65?3:2);
      if(f>4.5&&this.passMap.get(m)>=2){
        const close=this.passMap.get(m)===3;this.passMap.delete(m);
        this.streak=this.passTimer>0?Math.min(5,this.streak+1):1;this.passTimer=6;
        progress(p,'passes',1);this.bonus((close?'Salip rapat':'Menyalip')+'  ×'+this.streak,(close?32:17)*this.streak,8);
      }
    }
  }
  tick(dt,impact){
    const s=this.run,c=s.car,p=this.player,d=c.speed*dt;
    this.clock+=dt;this.passTimer=Math.max(0,this.passTimer-dt);
    if(impact>2){this.streak=0;this.passTimer=0;this.noCrash=0;this.fastMeters=0}
    if(this.job){
      const job=this.job;job.time-=dt;
      if(impact>2)job.health=Math.max(0,job.health-(impact-2)*(job.place.loan?5:3.5));
      if(job.time<=0||job.health<=0)this.finishJob(false);
    }
    const factor=clamp((c.kmh-80)/170);
    this.indicator=clamp(this.indicator+dt*(factor>0&&!c.contact?2:-.625));
    if(c.u>0&&factor>0)this.fastMeters+=d*factor*this.indicator;
    if(this.fastMeters>=180){
      this.fastMeters-=180;this.bonus('Kecepatan tinggi',44,14);
    }
    if(!c.contact)this.noCrash+=d;
    if(this.noCrash>=1000){
      this.noCrash-=1000;p.cleanKm++;this.bonus('1 km tanpa benturan',70,25);
    }
    this.trafficDelay-=dt;this.delay-=dt;
    if(this.trafficDelay<=0){this.trafficDelay=.04;this.overtake(c)}
    if(this.delay<=0){this.delay=.115;this.nearby()}
    if(this.clock-this.mark>=30){
      this.mark=this.clock;
      const date=dayKey();if(p.daily.date!==date)p.daily={date,paid:{}};
    }
    this.progressCheck=(this.progressCheck||0)+dt;
    if(this.progressCheck>1){
      this.progressCheck=0;
      const awards=claimBonuses(p);
      if(awards.length)this.run.emit({type:'city',text:awards[0][0],cash:awards[0][1],awards:awards.slice(1)});
    }
  }
}
