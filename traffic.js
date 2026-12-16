import {clamp,approach,angle} from './physics.js';
import {dist,dir} from './world.js';

// Two independent urban loops and a coastal route, each with two directions.
function rounded(x0,y0,x1,y1,clockwise) {
  const a=[],margin=clockwise?6.72:-6.72;
  const radius=19+margin;
  const centres=[[x0+19,y1-19],[x1-19,y1-19],[x1-19,y0+19],[x0+19,y0+19]];
  for(let j=0;j<4;j++){
    for(let step=0;step<=18;step++) {
      const theta=(-1+j+step/18)*Math.PI*.5;
      a.push([centres[j][0]+Math.sin(theta)*radius,centres[j][1]+Math.cos(theta)*radius]);
    }
  }
  if(!clockwise)a.reverse();
  return a;
}
function coast(world,clockwise){
  const a=world.roads.find(road=>road.name==='Bay Loop').points.slice(0,-1);
  if(!clockwise)a.reverse();
  return a.map((p,i)=>{
    const heading=dir(a[(i+a.length-1)%a.length],a[(i+1)%a.length]);
    return [p[0]-Math.cos(heading)*6.85,p[1]+Math.sin(heading)*6.85];
  });
}
function course(points){
  let length=0;
  const path=points.map((p,i)=>{
    const q=points[(i+1)%points.length];
    const l=dist(p,q),a=dir(p,q),s={p,q,l,a,start:length,dx:q[0]-p[0],dy:q[1]-p[1]};
    length+=l;return s;
  });
  return {path,length};
}
function spawn(line,distance,speed,type) {
  const item={line,distance,speed,cursor:0,type,preferred:speed,blocked:false,visible:true};
  update(item);return item;
}
function update(m) {
  const {path,length}=m.line;
  if(m.distance>=length){m.distance%=length;m.cursor=0}
  while(m.cursor<path.length-1&&m.distance>=path[m.cursor+1].start)m.cursor++;
  const s=path[m.cursor],len=m.distance-s.start,t=len/s.l;
  m.x=s.p[0]+s.dx*t;m.y=s.p[1]+s.dy*t;
  const j=m.cursor;
  const last=path[(j+path.length-1)%path.length],next=path[(j+1)%path.length];
  const amt=Math.min(1.8,s.l*.5);
  m.a=s.a+.5*(angle(last.a-s.a)*clamp(1-len/amt)+angle(next.a-s.a)*clamp(1-(s.l-len)/amt));
  m.sin=Math.sin(m.a);m.cos=Math.cos(m.a);
}
export class Traffic {
  constructor(world){
    this.loops=[];
    for(const cw of [true,false]){
      this.loops.push([course(rounded(32,-300,416,300,cw)),10,11.1]);
      this.loops.push([course(rounded(-352,-100,-160,100,cw)),4,9.4]);
      this.loops.push([course(coast(world,cw)),16,21.8]);
    }
    this.cars=[];this.enabled=false;
  }
  reset(c,enabled){
    this.enabled=enabled;this.cars=[];this.time=0;
    if(!enabled)return;
    this.loops.forEach(([line,count,speed],i)=>{
      for(let j=0;j<count;j++){
        const d=(j+.36+(i*.083))*line.length/count;
        const other=spawn(line,d,speed,(j*3+2*i)%5);
        if(Math.hypot(c.x-other.x,c.y-other.y)<11)continue;
        this.cars.push(other);
      }
    });
  }
  step(c,dt){
    if(!this.enabled)return 0;
    this.time+=dt;
    if(this.time<1/90-1e-8)return 0;
    const delta=this.time;this.time=0;
    let impulse=0;
    for(let i=0;i<this.cars.length;i++){
      const m=this.cars[i];
      const next=this.cars[i+1];
      const road=m.line.path[m.cursor];
      const turn=Math.abs(angle(road.a-m.line.path[(m.cursor+1)%m.line.path.length].a));
      let goal=m.preferred;
      if(goal<15 && (road.l<4||(turn>.012&&road.start+road.l-m.distance<10)))goal*=.76;
      const dx=c.x-m.x,dy=c.y-m.y,forward=dx*m.sin+dy*m.cos,across=dx*m.cos-dy*m.sin;
      // Yield to the player without changing lanes or entering the practice pad.
      if(forward>0&&forward<65){
        const v=c.vx*m.sin+c.vy*m.cos;
        const lateral=c.vx*m.cos-c.vy*m.sin;
        if(Math.abs(across)<2.4){
          goal=Math.min(goal,Math.max(0,(forward-7)*.77+Math.min(v*.42,0)));
        }else if(Math.abs(lateral)>4&&Math.abs(v)<.75*Math.abs(lateral)){
          // Anticipate cross traffic before the player enters this lane.
          // Respect normal braking limits. Both vehicles can still collide.
          const time=-across/lateral;
          const crossing=forward+v*time;
          if(time>0&&time<1.8&&Math.abs(crossing-m.preferred*time)<5.5)
            goal=Math.min(goal,Math.max(0,(crossing-5.5)/(time+.3)));
        }
      }
      const lead=next?.line===m.line?next:this.cars.find(q=>q.line===m.line);
      if(lead && lead!==m){
        const gap=(lead.distance-m.distance+m.line.length)%m.line.length;
        goal=Math.min(goal,Math.max(0,(gap-7)*1.08));
      }
      m.blocked=goal<m.speed-1;
      m.speed=approach(m.speed,goal,(m.speed>goal?8.6:2.8)*delta);
      m.distance+=m.speed*delta;update(m);
      if(Math.abs(forward)>5.2||Math.abs(across)>4.3)continue;
      let penetration=0,nx=0,ny=0;
      const sin=Math.sin(c.a),cos=Math.cos(c.a);
      for(let k of [-1.22,0,1.22]){
        const a=c.x+k*sin-m.x,b=c.y+k*cos-m.y;
        const along=clamp(a*m.sin+b*m.cos,-1.25,1.25);
        const px=a-along*m.sin,py=b-along*m.cos,d=Math.hypot(px,py);
        if(d<1.84 && d>.000001 && 1.84-d>penetration){
          penetration=1.84-d;nx=px/d;ny=py/d;
        }
      }
      if(penetration>0){
        c.x+=nx*penetration;c.y+=ny*penetration;
        const relative=(c.vx-m.sin*m.speed)*nx+(c.vy-m.cos*m.speed)*ny;
        if(relative<0){
          c.setVelocity(c.vx-1.07*relative*nx,c.vy-1.07*relative*ny);
          c.r*=.58;
          if(forward>0)m.speed*=.14;
          impulse=Math.max(impulse,-relative);
        }
      }
    }
    if(impulse>1.65&&c.hitTimer<=0){c.hitTimer=.28;c.hit=impulse;return impulse}
    return 0;
  }
}
