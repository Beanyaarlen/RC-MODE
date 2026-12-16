import {Vector3} from 'three';
import {group} from '../art.js';
import {Car,RADIUS} from '../physics.js';
import {Vehicle} from '../vehicle.js';
import {Traces,Vapour} from '../effects.js';
import {Motion,colors} from './shared.js';
import {points} from '../session.js';

function driver(view){
  const root=group(view.opponents),car=new Car();
  const model=new Vehicle(root,view.assets,view.cubeRT.texture);
  const traces=new Traces(root),smoke=new Vapour(root);
  root.visible=false;
  return {root,car,model,traces,smoke};
}

export class Fleet {
  constructor(game){
    this.game=game;this.cars=[];this.motion=new Map();this.point=new Vector3();
  }
  clear(){
    for(const v of this.cars){
      v.root.visible=false;v.id=null;
      v.traces.reset();v.smoke.reset();
    }
    this.motion.clear();
  }
  receive(id,{players,now}){
    for(const [n] of this.motion)if(!players.some(p=>p.id===n))this.motion.delete(n);
    for(const p of players){
      if(p.id===id)continue;
      if(!this.motion.has(p.id))this.motion.set(p.id,new Motion());
      this.motion.get(p.id).push(p,now);
    }
  }
  render(dt,t,others){
    const g=this.game;
    for(const v of this.cars)v.root.visible=false;
    for(const [i,p] of others.entries()){
      const d=this.motion.get(p.id)?.sample(t-82);
      if(!d)continue;
      const distance=Math.hypot(g.car.x-d.x,g.car.y-d.y);
      // Keep the chase camera clear when a non-contact car overlaps ours.
      if(distance>300||distance<2.18)continue;
      const v=this.cars[i]??=driver(g.view);
      if(v.id!==p.id||v.rev!==p.rev){
        v.id=p.id;v.rev=p.rev;v.model.refresh(p.car);
        v.car.reset(d.x,d.y,d.a);v.traces.reset();v.smoke.reset();
      }
      const c=v.car;
      c.x=d.x;c.y=d.y;c.a=d.a;c.setVelocity(d.vx,d.vy);
      c.r=d.r;c.gear=d.gear;c.steer=d.steer;c.brake=+(!!(d.flags&4));
      c.nitroFlow=+(!!(d.flags&8));c.bodyMotion.roll=d.roll;c.bodyMotion.pitch=d.pitch;
      const paused=(d.flags&32)||p.idle;
      for(const [i,w] of c.wheels.entries()){
        w.steer=i<2?d.steer:0;
        if(!paused)w.rotation+=dt*(c.u/RADIUS+(i>=2?18*d.skid:0));
        w.skid=paused?0:d.skid;
      }
      v.root.visible=true;v.model.update(c,false,!!(d.flags&1),!!(d.flags&2),t/1000);
      if(dt>0){
        v.traces.update(c);
        if(distance<105&&!g.settings.reduced){
          v.smoke.update({x:d.x,y:d.y,vx:d.vx,vy:d.vy,a:d.a,speed:paused?0:c.speed,kmh:paused?0:c.kmh,
            slideAngle:d.slide,rearSpin:d.skid*.48},dt);
        }else v.smoke.reset();
      }
    }
  }
  markers(h,scale,others){
    const g=this.game;
    for(const p of others){
      const dx=p.pose.x-g.car.x,dy=p.pose.y-g.car.y;
      const range=Math.hypot(dx,dy)*scale,d=Math.max(23,Math.min(94,range));
      h.c.save();h.c.rotate(Math.atan2(dx,dy)-g.car.a);h.c.translate(0,-d);
      if(range<=94)h.c.rotate(p.pose.a-Math.atan2(dx,dy));
      const vertices=[[-6,6],[0,-9],[6,6],[0,3]];
      h.path(vertices,'#03091d',3.5);h.path(vertices,colors[p.slot],1,true);h.c.restore();
    }
  }
  labels(h,others){
    const g=this.game,cam=g.view.camera,placed=[];
    for(const [i,player] of others.entries()){
      const v=this.cars[i];
      if(!v?.root.visible||player.id!==v.id)continue;
      const p=this.point.set(v.car.x,2.04,-v.car.y),distance=p.distanceTo(cam.position);
      if(distance>106||distance<3)continue;
      p.project(cam);
      if(p.z< -1||p.z>1||Math.abs(p.x)>.95||Math.abs(p.y)>.84)continue;
      const x=(1+p.x)*h.w/2;
      let y=(1-p.y)*h.h/2-15;
      const status=player.idle?'…':player.pose.flags&32?'II':player.pose.flags&16?'+'+points(player.pose.chain):'';
      const text=player.name+(status?'   '+status:'');
      h.c.font='700 18px Raj';
      const w=Math.min(214,h.c.measureText(text).width+40);
      for(const q of placed)if(Math.abs(q.x-x)<(w+q.w)*.5&&Math.abs(q.y-y)<32)y=q.y-33;
      placed.push({x,y,w});
      h.rect(x-w/2,y-15,w,29,6,'#060d20de');
      h.rect(x-w/2+9,y-6,4,11,2,colors[player.slot]);
      h.text(text,x+4,y,'700 18px Raj','#f6faff','center',w-25);
    }
  }
}
