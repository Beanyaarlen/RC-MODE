import {angle,clamp} from './physics.js';
import {dist,dir,isPad} from './world.js';

const networks=new WeakMap();
export function network(world){
  if(!networks.has(world))networks.set(world,new StreetGraph(world));
  return networks.get(world);
}
export class StreetGraph {
  constructor(world){
    this.nodes=[];this.edges=[];
    // Street centre lines have exact junctions in the core. The coast is
    // sampled every ~6 metres, so snap connector ends within half a sample.
    const bins=new Map(),key=(x,y)=>x+y*8192;
    const node=point=>{
      const [x,y]=point,u=Math.floor(x/4),v=Math.floor(y/4);
      for(let i=u-1;i<=u+1;i++)for(let j=v-1;j<=v+1;j++){
        const bin=bins.get(key(i,j));
        if(bin)for(const n of bin)if(dist(n.p,point)<3.32)return n;
      }
      const n={p:[x,y],links:[],id:this.nodes.length};this.nodes.push(n);
      const k=key(u,v);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(n);return n;
    };
    const connect=(a,b)=>{
      if(a===b||a.links.some(([n])=>n===b))return;
      const len=dist(a.p,b.p);
      a.links.push([b,len]);b.links.push([a,len]);
      this.edges.push({a,b,len,dx:b.p[0]-a.p[0],dy:b.p[1]-a.p[1]});
    };
    const chain=points=>{
      let last=node(points[0]);
      for(let i=1;i<points.length;i++){
        const p=points[i-1],q=points[i],count=Math.ceil(dist(p,q)/12);
        for(let j=1;j<=count;j++){
          const next=node([p[0]+(q[0]-p[0])*j/count,p[1]+(q[1]-p[1])*j/count]);
          connect(last,next);last=next;
        }
      }
    };
    for(const r of world.roads){
      if(r.points.length!==2)chain(r.points);
      else if(r.points[0][0]===r.points[1][0])chain(world.ys.map(y=>[r.points[0][0],y]));
      else chain(world.xs.map(x=>[x,r.points[0][1]]));
    }
    for(const x of [462,520,584,636]){
      const end=y=>world.nearestRoad(x,y).s.road.points.reduce((p,q)=>dist(q,[x,y])<dist(p,[x,y])?q:p);
      chain([end(-100),[x,-62],[x,0],[x,62],end(100)]);
    }
    for(const y of [-62,0,62])chain([462,520,584,636].map(x=>[x,y]));
  }
  nearest(point){
    let best=Infinity,out;
    for(const e of this.edges){
      const {a,dx,dy,len}=e,x=point[0]-a.p[0],y=point[1]-a.p[1];
      if(x*x+y*y>best*2+len*len*2)continue;
      const t=clamp((x*dx+y*dy)/(len*len));
      const d=(x-dx*t)**2+(y-dy*t)**2;
      if(d<best){best=d;out={e,p:[a.p[0]+dx*t,a.p[1]+dy*t],d:Math.sqrt(d),t}}
    }
    return out;
  }
  destination(point){
    const target=this.nearest(point);
    const cost=new Float64Array(this.nodes.length).fill(Infinity),next=[],open=[];
    const enqueue=(n,d,to)=>{
      if(d>=cost[n.id])return;
      cost[n.id]=d;next[n.id]=to;open.push([n,d]);
    };
    for(const n of [target.e.a,target.e.b])enqueue(n,dist(target.p,n.p),null);
    while(open.length){
      let best=0;
      for(let j=1;j<open.length;j++)if(open[j][1]<open[best][1])best=j;
      const [n,d]=open[best];open[best]=open.at(-1);open.pop();
      if(d>cost[n.id])continue;
      for(const [m,w] of n.links)enqueue(m,d+w,n);
    }
    return {point,target,cost,next};
  }
  route(from,plan){
    const {point,target,cost,next}=plan,near=this.nearest(from);
    if((isPad(...point)&&isPad(...from))||near.e===target.e||dist(from,point)<20)
      return [from,point];
    let {a,b}=near.e;
    let n=cost[a.id]+dist(a.p,near.p)<cost[b.id]+dist(b.p,near.p)?a:b;
    const path=[from,near.p];
    while(n){path.push(n.p);n=next[n.id]}
    path.push(target.p,point);
    return path.filter((p,i)=>i===0||i===path.length-1||dist(p,path[i-1])>.2);
  }
}
export function instructions(path,heading){
  const distances=[0];let turn=null;
  for(let i=1;i<path.length;i++)distances.push(distances.at(-1)+dist(path[i],path[i-1]));
  const distance=distances.at(-1);
  let j=1;
  while(j<path.length-1&&distances[j]<28)j++;
  const bearing=angle(dir(path[0],path[j])-heading);
  if(Math.abs(bearing)>2.32&&distance>32)turn={text:'Putar balik',meters:0,side:2};
  for(let i=2;i<path.length-1&&!turn;i++){
    let a=i-1,b=i+1;
    while(a>1&&distances[i]-distances[a]<16)a--;
    while(b<path.length-1&&distances[b]-distances[i]<16)b++;
    const bend=angle(dir(path[i],path[b])-dir(path[a],path[i]));
    if(distances[i]>4&&Math.abs(bend)>.82&&distances[i]<distance-6)
      turn={text:bend>0?'Belok kanan':'Belok kiri',meters:distances[i],side:Math.sign(bend)};
  }
  return {distance,bearing,turn};
}
export const meters=n=>n>=1000?(n/1000).toFixed(2).replace('.',',')+' km':Math.round(n)+' m';
