import {clamp,rad,angle} from './physics.js';
export const center=[32,-236,0], pad=[522,-62,0];
export const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const dir=(a,b)=>Math.atan2(b[0]-a[0],b[1]-a[1]);
export const isCore=(x,y)=> x>=-369&&x<=433&&Math.abs(y)<=317;
export const isPad=(x,y)=> x>=453.95&&x<=646.05&&Math.abs(y)<=114.05;
export const inTunnel=(x,y)=>y>348 && y<548 && x>-8 && x<54;
export function segment(ax,ay,bx,by){
  const dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy);
  return {ax,ay,bx,by,dx,dy,len,rx:dy/len,ry:-dx/len,angle:Math.atan2(dx,dy)};
}
export function nearest(s,x,y) {
  const t=clamp(((x-s.ax)*s.dx+(y-s.ay)*s.dy)/(s.len*s.len));
  const px=s.ax+t*s.dx,py=s.ay+t*s.dy;
  return {x:px,y:py,t,d:Math.hypot(px-x,py-y),s};
}
export class World {
  constructor(data){
    Object.assign(this,data);
    this.grid=new Map(); this.edges=[]; this.lanes=[];
    this.length=0;
    for(const pts of this.contours) {
      for(let i=1;i<pts.length;i++){
        const a=pts[i-1],b=pts[i];
        if(dist(a,b)<.001)continue;
        let s=segment(...a,...b);
        const x=(a[0]+b[0])*.5,y=(a[1]+b[1])*.5;
        s.type=isCore(x,y)?'city':isPad(x,y)?'pad':'ring';
        this.edges.push(s);
        const key=(x,y)=>Math.floor(x/24)+128*Math.floor(y/24);
        for(let j=Math.floor((Math.min(a[0],b[0])-6)/24); j<=Math.floor((Math.max(a[0],b[0])+6)/24);j++){
          for(let k=Math.floor((Math.min(a[1],b[1])-6)/24); k<=Math.floor((Math.max(a[1],b[1])+6)/24);k++){
            const index=j+128*k;
            if(!this.grid.has(index))this.grid.set(index,[]);
            this.grid.get(index).push(s);
          }
        }
      }
    }
    for(const road of this.roads){
      road.segs=[];
      for(let i=1;i<road.points.length;i++){
        let s=segment(...road.points[i-1],...road.points[i]);
        s.road=road;this.length+=s.len;
        road.segs.push(s);this.lanes.push(s);
      }
    }
  }
  nearestRoad(x,y){
    let min=Infinity,found;
    for(const s of this.lanes){
      if(Math.abs(x-s.ax)>min+s.len||Math.abs(y-s.ay)>min+s.len)continue;
      const t=clamp(((x-s.ax)*s.dx+(y-s.ay)*s.dy)/(s.len*s.len));
      const d=Math.hypot(x-s.ax-t*s.dx,y-s.ay-t*s.dy);
      if(d<min){min=d;found=s}
    }
    return nearest(found,x,y);
  }
  district(x,y){
    if(isPad(x,y))return 'Dermaga Aoba';
    let {s}=this.nearestRoad(x,y);
    if(s.road.name==='Bay Loop')return y< -500 && x<270 && x> -65?'Jembatan Nami':y< -355?'Teluk Selatan':y>345?'Bukit Kita':x<0?'Nishi Bay':'Aoba Bay';
    return s.road.name;
  }
  recover(car){
    if(isPad(car.x,car.y))return pad;
    let {s,x,y}=this.nearestRoad(car.x,car.y);
    const a=s.angle+(Math.abs(angle(s.angle-car.a))>Math.PI/2?Math.PI:0);
    return [x-Math.cos(a)*3.7,y+Math.sin(a)*3.7,a];
  }
  // Trace the chase camera to the nearest boundary. On a sidewalk the
  // camera may clear a guardrail but must stay in front of the store fronts.
  cameraRoom(x,y,vx,vy,range) {
    const half=range*.5;
    const edges=this.grid.get(Math.floor((x+vx*half)/24)+128*Math.floor((y+vy*half)/24));
    if(!edges)return range;
    const inside=inTunnel(x,y);
    for(const e of edges){
      const det=vx*e.dy-vy*e.dx;
      if(Math.abs(det)<1e-6)continue;
      const ax=e.ax-x,ay=e.ay-y;
      const d=(ax*e.dy-ay*e.dx)/det;
      if(d<0||d>range+.42)continue;
      const k=(ax*vy-ay*vx)/det;
      if(k<0||k>1)continue;
      const canopy=inside||inTunnel(x+vx*d,y+vy*d);
      const reach=canopy?-.36:e.type==='city'?3.68:2.15;
      range=Math.min(range,Math.max(1.02,d+reach));
    }
    return range;
  }
  // A rounded rectangle approximated by three circles. Resolve contact at the
  // impact point, preserving tangential momentum and applying a yaw impulse.
  collide(car){
    const edges=this.grid.get(Math.floor(car.x/24)+128*Math.floor(car.y/24));
    car.contact=false;
    if(!edges)return 0;
    let hit=0;
    const sin=Math.sin(car.a),cos=Math.cos(car.a);
    for(const f of [1.24,-1.24,0]){
      const x=car.x+sin*f,y=car.y+cos*f;
      let maxPen=0,nx=0,ny=0;
      for(const s of edges) {
        const t=clamp(((x-s.ax)*s.dx+(y-s.ay)*s.dy)/(s.len*s.len));
        const dx=x-s.ax-t*s.dx,dy=y-s.ay-t*s.dy,d2=dx*dx+dy*dy;
        if(d2>.98*.98)continue;
        const d=Math.sqrt(d2);
        if(d>0 && .98-d>maxPen){maxPen=.98-d;nx=dx/d;ny=dy/d}
      }
      if(maxPen>0) {
        car.contact=true;
        car.x+=maxPen*nx;car.y+=maxPen*ny;
        const vx=car.vx,vy=car.vy;
        const arm=(nx*cos-ny*sin)*f;
        const vn=vx*nx+vy*ny+arm*car.r;
        if(vn>=0)continue;
        const j=-vn*(Math.abs(vn)>2?1.18:1)/(1+arm*arm*.65);
        const drag=clamp((-ny*vx+nx*vy)*.28,-.19*j,.19*j);
        car.setVelocity(vx+nx*j+ny*drag,vy+ny*j-nx*drag);
        car.r=clamp(car.r+arm*.65*j,-1.9,1.9);
        hit=Math.max(hit,-vn);
      }
    }
    if(hit>1.75 && car.hitTimer<=0) {car.hit=hit;car.hitTimer=.26;return hit}
    return 0;
  }
}
export function makeCourses(world){
  const ring=world.roads.find(r=>r.name==='Bay Loop').points;
  const start=ring.reduce((best,p,i)=>dist(p,[775,100])<dist(ring[best],[775,100])?i:best,0);
  const outer=ring.slice(start,-1).concat(ring.slice(0,start+1));
  function gates(points,interval){
    let acc=0,out=[];
    for(let i=1;i<points.length;i++){
      const p=points[i-1],q=points[i],a=dir(p,q),l=dist(p,q);
      const turn=i<points.length-1?angle(dir(q,points[i+1])-a):0;
      if(l>interval){
        const count=Math.floor(l/interval);
        for(let j=1;j<=count;j++){
          const t=j/(count+1);
          out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,a,0]);
        }
        acc=0;
      } else acc+=l;
      if(Math.abs(turn)>39*rad || acc>=interval || i===points.length-1){
        out.push([q[0],q[1],a,turn]);acc=0;
      }
    }
    return out;
  }
  function course(id,title,info,points,interval,goal,halfWidth) {
    const start=[...points[0],dir(points[0],points[1])];
    return {id,title,info,points,start,goal,halfWidth,gates:gates(points,interval),length:points.slice(1).reduce((s,q,i)=>s+dist(q,points[i]),0)};
  }
  const lap=[[224,-221],[224,100],[-160,100],[-160,-300],[224,-300],[224,-221]];
  const eight=Array.from({length:41},(_,i)=>{
    const right=i<20?-1:1,a=i*Math.PI/10;
    return [550+right*42*(1-Math.cos(a)),49*Math.sin(a)];
  });
  const slalom=[[476,35],[490,75],[527,70],[559,38],[599,68],[623,31],[586,-3],[622,-48],[588,-77],[550,-40],[513,-69],[479,-43],[499,2]];
  const gym=course('gym','Slalom Aoba','Lewati semua gerbang sempit sesuai urutan',slalom,1000,45);
  gym.gates=slalom.slice(1).map((p,i)=>{
    const a=dir(slalom[i],p);
    return [...p,a,i+2<slalom.length?angle(dir(p,slalom[i+2])-a):0];
  });
  gym.radius=7.8;
  const zones=course('zones','Lintasan Delapan','75 detik. Poin hanya dihitung saat drift melewati zona aktif.',eight,1000,0);
  zones.gates=eight.slice(1).flatMap((p,i)=>(i+1)%5===0?[[...p,dir(eight[i],p),0]]:[]);
  zones.radius=15;
  const circuit=course('circuit','Sirkuit Hibiki','Dua putaran di jantung kota',lap.concat(lap.slice(1)),105,157);
  circuit.gates.splice((circuit.gates.length-1)/2,0,[...lap[0],0,0]);
  circuit.lapGates=circuit.gates.length/2;
  return [
    course('sprint','Sprint Akari','Tikungan kota dan trek lurus',[[32,-243],[32,100],[416,100],[416,-300],[-160,-300],[-160,-100],[32,-100],[32,232]],148,121),
    course('bay','Lingkar Teluk','Satu putaran di jalan pesisir',outer,99,168),
    course('touge','Nishi Run','Tikungan S dan jalan sempit',world.roads.find(r=>r.name==='Nishi Link').points.slice().reverse().concat([[-160,-100],[-160,-300],[-352,-300]],world.roads.find(r=>r.name==='Mizu Pass').points.slice(1)),85,105),
    course('haru','Haru Pass','Putar balik 180° dan tikungan S menuju Bay Loop',
      [[224,186],...world.roads.find(r=>r.name==='Haru Pass').points],68,47,11.4),
    gym,zones,
    course('drag','Kaigan 402','402 meter dari posisi diam', [[-312,-300],[90.336,-300]],120,14.6),
    course('duel','Tantangan Nishi','Duel dari Nishi Link ke Kita West',[[-405,-100],[-352,-100],[-160,-100],[-160,-300],[-352,-300]],92,52),
    circuit,
    course('elite','Mahkota Teluk','Perebutan gelar di pesisir Aoba',outer.slice().reverse(),98,164)
  ];
}
