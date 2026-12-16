import {at,pose,trim,tracks,grid,dock,nickname,crossing,capacity,protocol,angleDelta} from './shared.js';

// The host owns room membership, the clock, start positions, checkpoint
// sequence, finish times and tandem intervals. Each PC drives its own car.
export class Room {
  constructor(){
    this.people=new Map();this.serial=0;this.last=0;this.best=0;
    this.race={n:0,track:'kaigan',phase:'free',start:0,until:0,order:[]};
  }
  get leader(){return this.people.keys().next().value}
  join(data,now){
    if(data.protocol!==protocol)return {error:'version'};
    if(this.people.size>=capacity)return {error:'full'};
    const name=nickname(data.name),car=trim(data.car);
    if(!name||!car)return {error:'profile'};
    const players=[...this.people.values()];
    if(players.some(p=>p.name.toLowerCase()===name.toLowerCase()))return {error:'name'};
    let slot=0;
    while(players.some(p=>p.slot===slot))slot++;
    const id=++this.serial;
    this.people.set(id,{id,name,car,slot,ready:false,rev:0,pose:at(dock(slot)),t:now,
      resetAt:-Infinity,pair:0,chain:0,best:0,allowed:5});
    return {id};
  }
  leave(id,now){
    if(!this.people.delete(id))return;
    const r=this.race,driver=r.order.find(d=>d.id===id);
    if(driver&&driver.finish===null)driver.out=true;
    if(!this.people.size){
      this.race={n:r.n+1,track:'kaigan',phase:'free',start:0,until:0,order:[]};
      this.best=0;
    }else if(r.phase==='count'&&r.order.filter(d=>!d.out).length<2){
      this.race={...r,phase:'free',order:[],start:0,until:0};
    }else this.progress(now);
  }
  reset(p,where,now){
    p.pose={...at(where),score:p.pose.score};p.rev++;p.t=now;p.resetAt=now;
    p.pair=p.chain=0;p.allowed=5;
  }
  launch(now){
    const r=this.race,track=tracks[r.track],order=[];
    for(const p of this.people.values()){
      const lane=grid(track,order.length,this.people.size),gate=track.gates[0];
      order.push({id:p.id,name:p.name,slot:p.slot,lane,gate:0,penalty:0,finish:null,out:false,
        dist:Math.round(Math.hypot(gate[0]-lane[0],gate[1]-lane[1]))});
      this.reset(p,lane,now);p.ready=false;
    }
    const start=now+3200;
    this.race={n:r.n+1,phase:'count',track:r.track,start,until:start+track.limit,order};
  }
  progress(now){
    const r=this.race;
    if(r.phase==='count'&&now>=r.start)r.phase='run';
    if(r.phase==='run'&&(now>=r.until||r.order.every(d=>d.out||d.finish!==null))){
      for(const d of r.order)if(d.finish===null)d.out=true;
      r.phase='result';r.until=now+9500;
    }
    if(r.phase==='result'&&now>=r.until){
      r.phase='free';r.start=r.until=0;
    }
  }
  handle(id,msg,now){
    const p=this.people.get(id);
    if(!p||!msg)return;
    this.progress(now);
    const r=this.race,track=tracks[r.track];
    const driver=r.order.find(d=>d.id===id);
    const competing=driver&&!driver.out&&driver.finish===null&&(r.phase==='count'||r.phase==='run');
    if(msg.type==='track'&&id===this.leader&&r.phase==='free'&&typeof msg.value==='string'&&
      Object.hasOwn(tracks,msg.value)&&msg.value!==r.track){
      for(const q of this.people.values())q.ready=false;
      r.track=msg.value;r.order=[];
    }
    if(msg.type==='ready'&&r.phase==='free'&&msg.track===r.track&&msg.n===r.n){
      p.ready=msg.value===true;
      if(this.people.size>=2&&[...this.people.values()].every(q=>q.ready))this.launch(now);
      return;
    }
    if(msg.type==='dock'&&r.phase==='free'&&now-p.resetAt>700){
      p.ready=false;this.reset(p,dock(p.slot),now);return;
    }
    if(msg.type==='recover'&&competing&&r.phase==='run'&&now-p.resetAt>800){
      const gate=track.gates[driver.gate-1];
      driver.penalty+=3000;
      this.reset(p,gate?[gate[0],gate[1],gate[2]+gate[3]]:driver.lane,now);
      return;
    }
    if(msg.type!=='pose'||msg.rev!==p.rev||msg.n!==r.n)return;
    const next=pose(msg.pose);
    if(!next)return;
    const prev=p.pose;
    if(competing){
      if(r.phase==='count')return;
      // Bound travel using host time. Allow short bursts after LAN jitter
      // while preventing a single packet from jumping to the finish.
      const dt=Math.max(0,now-Math.max(p.t,r.start));
      const available=Math.min(60,p.allowed+dt*.14);
      const moved=Math.hypot(next.x-prev.x,next.y-prev.y);
      if(moved>available+.2){
        this.reset(p,[prev.x,prev.y,prev.a],now);return;
      }
      p.allowed=Math.min(9,Math.max(0,available-moved));
      const f=crossing(prev,next,track.gates[driver.gate],track.halfWidth);
      if(f!==null){
        driver.gate++;
        if(driver.gate===track.gates.length){
          driver.finish=Math.max(1,Math.round(now-(1-f)*dt-r.start+driver.penalty));
          r.until=Math.min(r.until,now+25000);
        }
      }
      const g=track.gates[driver.gate];
      driver.dist=g?Math.round(Math.hypot(next.x-g[0],next.y-g[1])):0;
    }
    p.pose=next;p.t=now;
    this.progress(now);
  }
  pairs(now){
    const dt=Math.min(125,Math.max(0,now-this.last));this.last=now;
    const people=[...this.people.values()];
    const sliding=p=>now-p.t<350&&(p.pose.flags&48)===16&&Math.abs(p.pose.slide)>.13&&
      Math.hypot(p.pose.vx,p.pose.vy)>5;
    // Match the nearest compatible driver once. Both see the same time.
    const candidates=[];
    for(const p of people)if(sliding(p))for(const q of people){
      if(q.id<=p.id||!sliding(q))continue;
      const a=p.pose,b=q.pose,d=Math.hypot(a.x-b.x,a.y-b.y);
      if(d>=2.55&&d<=27&&a.slide*b.slide>0&&Math.abs(angleDelta(a.a,b.a))<1.04)
        candidates.push({p,q,d});
    }
    const matched=new Set();
    for(const {p,q} of candidates.sort((a,b)=>a.d-b.d)){
      if(matched.has(p)||matched.has(q))continue;
      matched.add(p);matched.add(q);
      const chain=p.pair===q.id&&q.pair===p.id?p.chain+dt:0;
      p.chain=q.chain=chain;p.pair=q.id;q.pair=p.id;
      p.best=Math.max(p.best,chain);q.best=Math.max(q.best,chain);
      this.best=Math.max(this.best,chain);
    }
    for(const p of people)if(!matched.has(p))p.pair=p.chain=0;
  }
  snapshot(now){
    this.progress(now);this.pairs(now);
    const players=Array.from(this.people.values(),({id,name,car,slot,pose,ready,rev,pair,chain,best,t})=>
      ({id,name,car,slot,pose,ready,rev,pair,chain,best,idle:now-t>1500&&this.race.phase!=='count'}));
    return {type:'world',now,leader:this.leader,players,race:this.race,best:this.best};
  }
}
