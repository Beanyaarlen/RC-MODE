// Versioned wire format. Only numeric car state and a small public profile
// travel over the local socket. Inputs, profile saves and audio stay local.
export const protocol=1,capacity=4,stepMs=50;
export const colors=['#55efff','#ffbd54','#e997ff','#8effa7'];
export const dock=slot=>[550+(slot%2?1:-1)*2.05,-60+5.7*slot,0];
export const validPin=value=>typeof value==='string'&&/^\d{6}$/.test(value);
export function nickname(raw){
  if(typeof raw!=='string'||raw.length>50)return '';
  const value=raw.trim().replace(/ +/g,' ');
  return /^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,13}$/u.test(value)?value:'';
}
export function trim(data){
  if(!data||!['base','gt','rs'].includes(data.edition))return null;
  const {edition,paint,rim,wing}=data;
  if(!Number.isInteger(paint)||paint<0||paint>7||!Number.isInteger(rim)||rim<0||rim>2||typeof wing!=='boolean')return null;
  return {edition,paint,rim,wing};
}

const east=Math.PI/2;
export const tracks={
  kaigan:{
    id:'kaigan',title:'Kaigan 402',detail:'402 m · Lurus',limit:75000,halfWidth:13.5,
    points:[[-312,-300],[90.336,-300]],start:[-312,-300,east],
    gates:[[-212,-300,east,0],[-112,-300,east,0],[-12,-300,east,0],[90.336,-300,east,0]]
  },
  akari:{
    id:'akari',title:'Sprint Akari',detail:'940 m · 2 tikungan',limit:150000,halfWidth:14,
    points:[[32,-243],[32,100],[416,100],[416,-113]],start:[32,-243,0],
    gates:[[32,-125,0,0],[32,-8,0,0],[32,100,0,east],[160,100,east,0],[288,100,east,0],
      [416,100,east,east],[416,-6,Math.PI,0],[416,-113,Math.PI,0]]
  }
};
export function grid(track,index,total){
  const [x,y,a]=track.start,side=(index-(total-1)/2)*3.85;
  return [x+side*Math.cos(a),y-side*Math.sin(a),a];
}
// A crossing at 200 km/h can fall between two packets. Sweep the full
// segment through each timing line, or through a disc for a right turn.
export function crossing(from,to,[x,y,a,turn],width){
  const dx=to.x-from.x,dy=to.y-from.y,ox=x-from.x,oy=y-from.y;
  const sine=Math.sin(a),cosine=Math.cos(a);
  if(turn){
    const len=dx*dx+dy*dy;
    const u=len?Math.min(1,Math.max(0,(ox*dx+oy*dy)/len)):0;
    return Math.hypot(ox-u*dx,oy-u*dy)<=21?u:null;
  }
  const dist=ox*sine+oy*cosine,step=dx*sine+dy*cosine;
  if(step<=0||dist<-.001||dist>step+.001)return null;
  const u=Math.min(1,Math.max(0,dist/step));
  return Math.abs((ox-u*dx)*cosine-(oy-u*dy)*sine)<=width?u:null;
}
export function standing(order){
  return order.slice().sort((a,b)=>{
    if(a.finish!==null||b.finish!==null)return (a.finish??Infinity)-(b.finish??Infinity);
    return Number(a.out)-Number(b.out)||b.gate-a.gate||a.dist-b.dist;
  });
}

export function at([x,y,a]){
  return {x,y,a,vx:0,vy:0,r:0,steer:0,slide:0,skid:0,roll:0,pitch:0,gear:1,rpm:900,gas:0,flags:1,score:0,chain:0};
}
const precision=(x,f=1000)=>Math.round(x*f)/f;
export function capture(run,options,paused){
  const c=run.car,d=run.drift,b=c.activeSuspension?c.bodyMotion:null;
  const flags=+!!options.lamp+2*!!options.hazards+4*(c.brake>.05||c.hand>.15||paused)+
    8*(c.nitroFlow>.01)+16*(d.sliding&&!paused)+32*paused+64*!!(c.horn&&!paused);
  return {x:precision(c.x,100),y:precision(c.y,100),a:precision(c.a,10000),
    vx:paused?0:precision(c.vx,100),vy:paused?0:precision(c.vy,100),r:paused?0:precision(c.r),
    steer:precision(c.steer),slide:paused?0:precision(c.slideAngle),
    skid:paused?0:precision(Math.max(c.wheels[2].skid||0,c.wheels[3].skid||0),100),
    roll:precision(b?.roll||0),pitch:precision(b?.pitch||0),gear:c.gear,flags,rpm:c.stalled?0:Math.round(c.rpm),gas:precision(c.throttle,100),
    score:Math.min(999999999,Math.round(d.score)),chain:Math.min(99999999,Math.round(d.pending))};
}
const limits={x:1100,y:900,a:3.15,vx:180,vy:180,r:24,steer:1.6,slide:3.2,skid:2,roll:.6,pitch:.6,gear:7,flags:127,rpm:32000,gas:2,score:999999999,chain:99999999};
export function pose(value){
  if(!value||typeof value!=='object')return null;
  const safe={};
  for(const [k,max] of Object.entries(limits)){
    if(!Number.isFinite(value[k])||Math.abs(value[k])>max)return null;
    safe[k]=value[k];
  }
  const {flags,gear,score,chain}=safe;
  if(!Number.isInteger(flags)||flags<0||!Number.isInteger(gear)||gear< -1||safe.gas<0||safe.rpm<0||safe.skid<0||score<0||chain<0)return null;
  return safe;
}
export const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

// Draw a little behind the newest packet, then coast for at most two ticks.
// Never blend through buildings after recovery, a new grid, or a slot change.
export class Motion {
  constructor(){this.samples=[]}
  push(player,t){
    const p=player.pose,prev=this.samples.at(-1);
    if(prev&&prev.t>=t)return;
    if(!prev||this.id!==player.id||this.rev!==player.rev||t-prev.t>400||
      Math.hypot(p.x-prev.p.x,p.y-prev.p.y)>Math.max(14,(t-prev.t)*.17))this.samples=[];
    this.id=player.id;this.rev=player.rev;
    this.samples.push({p,t});
    if(this.samples.length>10)this.samples.shift();
  }
  sample(t){
    const a=this.samples;
    if(!a.length)return null;
    let i=0;
    while(i+1<a.length&&t>=a[i+1].t)i++;
    const u=a[i],v=a[i+1],p={...u.p};
    if(t<=u.t)return p;
    if(v){
      const f=(t-u.t)/(v.t-u.t);
      for(const k of ['x','y','vx','vy','r','steer','slide','skid','roll','pitch'])p[k]+=f*(v.p[k]-p[k]);
      p.a+=f*angleDelta(p.a,v.p.a);
    }else{
      const dt=Math.min(.10,(t-u.t)*.001);
      p.x+=dt*p.vx;p.y+=dt*p.vy;p.a+=dt*p.r;
    }
    return p;
  }
}
