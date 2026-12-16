import {hasAC} from './a-chassis.js';
import {Car,STEP,presets,clamp,angle,rad,approach} from './physics.js';
import {dist,dir} from './world.js';
import {usage} from './chassis.js';

export function crosses(course,gate,car){
  const [x,y,a,turn]=course.gates[gate];
  const dx=car.x-x,dy=car.y-y;
  if(course.radius)return dx*dx+dy*dy<=course.radius**2;
  if(Math.abs(turn)>.5)return dx*dx+dy*dy<=22**2;
  const along=dx*Math.sin(a)+dy*Math.cos(a),across=dx*Math.cos(a)-dy*Math.sin(a);
  return Math.abs(along)<(course.id==='drag'?.08:3.2)&&Math.abs(across)<(course.halfWidth??(course.id==='drag'?13.8:18.2));
}

// The pilot calculates a speed envelope by looking ahead for curvature.
// It can only control the same steering rack, brake and accelerator as a
// human. A rival's car has its own clutch, wheel inertia and shifting model.
export class Pilot {
  constructor(track,max=42){
    const line=this.line=[];
    let distance=0;
    for(let i=1;i<track.length;i++){
      const a=track[i-1],b=track[i],step=dist(a,b),n=Math.ceil(step/2);
      for(let k=0;k<n;k++){
        line.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n,dir(a,b),distance]);
        distance+=step/n;
      }
    }
    line.push([...track.at(-1),line.at(-1)[2],distance]);
    this.idx=0;
    this.target=line.map((p,i)=>{
      let speed=max;
      for(let j=i;j<Math.min(i+103,line.length-1);j++){
        const turn=Math.abs(angle(line[j+1][2]-line[Math.max(0,j-1)][2]));
        if(turn<.003)continue;
        const cornerSpeed=turn>.5?8.5:Math.sqrt(6.45*(line[j+1][3]-line[Math.max(0,j-1)][3])/turn);
        speed=Math.min(speed,Math.sqrt(cornerSpeed**2+12.8*Math.max(0,line[j][3]-p[3]-9)));
      }
      return speed;
    });
  }
  control(c,lane=0,traffic=Infinity){
    const {line,target}=this,pos=[c.x,c.y];
    let idx=this.idx;
    for(let j=idx;j<Math.min(line.length,idx+12);j++)if(dist(pos,line[j])<dist(pos,line[idx]))idx=j;
    this.idx=idx;
    const ahead=Math.round(5+c.speed*.214);
    const aim=line[Math.min(idx+ahead,line.length-1)];
    const look=[aim[0]+lane*Math.cos(aim[2]),aim[1]-lane*Math.sin(aim[2])];
    const err=angle(dir(pos,look)-c.a-c.beta*.35);
    const capacity=.032+c.tune.angle*rad/(1+(Math.abs(c.u)/8.4)**1.88);
    const steering=clamp(Math.atan2(5.2*Math.sin(err),Math.max(5,dist(pos,look)))/capacity,-1,1);
    const goal=Math.min(target[idx],traffic);
    return {gas:clamp((goal-c.speed)*.55+.17,0,1-Math.abs(steering)*.56),
      brake:clamp((c.speed-goal)*.42),steer:steering,analog:true};
  }
}
const level={relaxed:[.84,.8,.66],normal:[1,.96,.32],hard:[1.12,1.08,.11]};
const speeds={drag:62,duel:27,circuit:31,elite:34};
export class Racer {
  constructor(course,name,index,difficulty='normal'){
    this.course=course;this.name=name;this.index=index;
    const [speed,power,delay]=level[difficulty]||level.normal;
    this.pilot=new Pilot(course.points,speeds[course.id]*speed*(index?.93:1));
    this.delay=delay+index*.24;this.gate=0;this.finish=0;this.next=0;this.stopped=0;
    this.side=index===0?1:-1;
    this.lane=4.25*this.side;
    this.car=new Car({...presets.street,power:100*power*(index?.955:1)},'auto','sport');
    const [x,y,a]=course.start;
    this.car.reset(x+this.lane*Math.cos(a),y-this.lane*Math.sin(a),a);
  }
  get distance(){
    const p=this.course.gates[this.gate];
    return p?Math.hypot(p[0]-this.car.x,p[1]-this.car.y):0;
  }
  step(s){
    if(this.finish||s.elapsed<this.delay)return;
    const c=this.car;
    if(this.next--<=0){
      let lane=(this.course.id==='drag'?4.25:2.93)*this.side,cap=Infinity;
      const avoid=m=>{
        const x=m.x-c.x,y=m.y-c.y;
        if(Math.abs(x)>26||Math.abs(y)>26)return;
        const side=x*Math.cos(c.a)-y*Math.sin(c.a),ahead=x*Math.sin(c.a)+y*Math.cos(c.a);
        if(ahead>0&&ahead<22&&Math.abs(side)<3.8&&Math.abs(angle(c.a-m.a))<1.35){
          const line=this.pilot.line[this.pilot.idx];
          const off=(m.x-line[0])*Math.cos(line[2])-(m.y-line[1])*Math.sin(line[2]);
          // A car holding the centre of a bend can straddle successive
          // path segments. Stay on one passing side until there is room.
          const pass=Math.abs(off)<2.4?this.side:-Math.sign(off);
          lane=4.2*pass;
          const look=this.pilot.line[Math.min(this.pilot.idx+12,this.pilot.line.length-1)];
          const tight=Math.abs(angle(look[2]-line[2]))>.72;
          if(ahead<11&&(tight||Math.abs(side)<2.8)){
            const pace=tight?Math.min(this.pilot.target[this.pilot.idx],m.speed):m.speed;
            cap=Math.min(cap,Math.max(1.8,pace+(ahead-7)*1.25));
          }
        }
      };
      if(this.course.id!=='drag'){
        avoid(s.car);
        for(const rival of s.rivals)if(rival!==this&&!rival.finish)avoid(rival.car);
      }
      this.lane=approach(this.lane,lane,.11);
      this.input=this.pilot.control(c,this.lane,cap);this.next=8;
    }
    c.step(STEP,this.input);s.world.collide(c);
    if(crosses(this.course,this.gate,c)){
      if(++this.gate===this.course.gates.length)this.finish=s.elapsed;
    }
    this.stopped=c.kmh<3?this.stopped+STEP:0;
    if(this.stopped>3&&!this.finish){
      const line=this.pilot.line[this.pilot.idx];
      c.reset(...line);this.stopped=0;
    }
  }
}
// Symmetric contact impulses. No change in a rival's pace based on who leads.
export function contact(a,b){
  const dx=a.x-b.x,dy=a.y-b.y;
  if(Math.abs(dx)>4.7||Math.abs(dy)>4.7)return 0;
  let reach=0,nx=0,ny=0;
  const sx=Math.sin(a.a),sy=Math.cos(a.a),tx=Math.sin(b.a),ty=Math.cos(b.a);
  for(const arm of [-1.22,0,1.22]){
    const x=dx+sx*arm,y=dy+sy*arm;
    const offset=clamp(x*tx+y*ty,-1.22,1.22);
    const qx=x-tx*offset,qy=y-ty*offset,d=Math.hypot(qx,qy);
    if(1.78-d>reach&&d>.00001){reach=1.78-d;nx=qx/d;ny=qy/d}
  }
  if(!reach)return 0;
  a.x+=nx*reach/2;a.y+=ny*reach/2;b.x-=nx*reach/2;b.y-=ny*reach/2;
  const approach=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
  if(approach<=0)return 0;
  const impulse=1.09*approach/(1/a.spec.mass+1/b.spec.mass);
  a.setVelocity(a.vx+nx*impulse/a.spec.mass,a.vy+ny*impulse/a.spec.mass);
  b.setVelocity(b.vx-nx*impulse/b.spec.mass,b.vy-ny*impulse/b.spec.mass);
  if(approach>1.85&&!a.hitTimer){a.hitTimer=.27;return approach}
  return 0;
}

// A non-contact pace car demonstrates a left entry and alternating drifts.
// Its decisions use speed and course heading, never the player's keys.
export class Lead {
  constructor(){
    this.car=new Car(presets.drift);
    this.car.reset(551,-70,0);
    this.turnAt=0;this.switches=0;this.ticks=0;this.dir=-1;
    this.distance=7;this.paired=false;this.seconds=0;this.points=0;
  }
  step(s){
    const c=this.car,t=s.elapsed;
    if(t>=3&&c.gear===1)c.shift(2);
    if(!this.turnAt&&c.kmh>=56)this.turnAt=t;
    const course=angle(c.a+c.beta);
    // The R6 completes its first tight arc sooner on the A-Chassis tune.
    // Change direction on a clear exit and let the rear settle before
    // applying the lever again. Avoid spending another circle on one side.
    const ac=hasAC(c);
    if(this.turnAt&&t-this.turnAt>(ac?6.5:10)&&this.dir*course>-.12&&Math.abs(course)<.46){
      this.turnAt=t;this.dir*=-1;this.switches++;
    }
    const slide=t-this.turnAt-(this.switches?(ac?.90:.75):0);
    c.step(STEP,{gas:1,steer:this.turnAt?this.dir:0,hand:this.turnAt&&slide>=0&&slide<.21?1:0});
    s.world.collide(c);
    if(++this.ticks%6===0)usage(c,c.state,STEP*6);
    const player=s.car,dx=player.x-c.x,dy=player.y-c.y;
    this.distance=Math.hypot(dx,dy);
    const along=dx*Math.sin(course)+dy*Math.cos(course);
    const delta=Math.abs(angle(c.a-player.a));
    this.paired=this.distance<27&&this.distance>2.55&&along<4&&delta<1.04&&
      Math.abs(c.beta)>.17&&c.beta*player.beta>0&&s.drift.sliding&&!player.hitTimer;
    if(this.paired){
      const proximity=clamp(1-Math.abs(this.distance-6)/21);
      this.points+=STEP*(85+148*proximity)*(1-.48*delta)*(1+s.quality*.23);
      this.seconds+=STEP;
      s.player.tandem+=STEP;

    }
  }
}
