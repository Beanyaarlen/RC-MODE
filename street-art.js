import * as T from 'three';
import {basic,group,box,mesh,plaque,batch,canvas,texture,label,tube} from './art.js';
import {destinations,available,pointIcon,colors} from './city.js';
import {outline} from './icons.js';
import {clamp} from './physics.js';
import {dist} from './world.js';

const badgeMaps=new Map();
function emblem(d,ink){
  const id=pointIcon(d)+ink;
  if(badgeMaps.has(id))return badgeMaps.get(id);
  const t=texture(canvas(200,236,c=>{
    c.lineJoin='round';c.lineCap='round';c.fillStyle='#060d23';c.strokeStyle=ink;
    c.beginPath();c.roundRect(18,12,164,152,36);c.lineWidth=10;c.fill();c.stroke();
    c.beginPath();c.moveTo(62,191);c.lineTo(100,218);c.lineTo(138,191);c.lineWidth=12;c.stroke();
    c.save();c.translate(44,31);c.scale(4.68,4.68);
    c.strokeStyle='#f4ffff';c.lineWidth=1.9;
    // Same original stroke artwork used in the map and the world.
    for(const [,path] of outline(pointIcon(d)).matchAll(/<path d="([^"]+)"/g))c.stroke(new Path2D(path));
    if(d.target){c.beginPath();c.arc(12,14,8,0,2*Math.PI);c.stroke()}
    if(d.group==='custom'){c.beginPath();c.arc(12,10,2.8,0,2*Math.PI);c.stroke()}
    c.restore();
  }));
  badgeMaps.set(id,t);return t;
}
function groundRing(root,ink){
  const r=group(root),lit=basic(ink,2.2,{transparent:true,opacity:.81,depthWrite:false});
  const haze=basic(ink,.92,{transparent:true,opacity:.13,depthWrite:false});
  mesh(r,new T.RingGeometry(3.15,3.7,56),haze,0,.052,0).rotation.x=-Math.PI/2;
  for(let i=0;i<6;i++){
    const geo=new T.RingGeometry(3.33,3.46,14,1,i*Math.PI/3,.79);
    mesh(r,geo,lit,0,.061,0).rotation.x=-Math.PI/2;
  }
  batch(r);return r;
}
function sign(root,d){
  const marker=group(root,d.pos[0],0,-d.pos[1]);
  const mat=new T.SpriteMaterial({map:emblem(d,d.color),depthWrite:false,fog:false,transparent:true});
  const sp=new T.Sprite(mat);marker.add(sp);sp.position.y=3.7;
  const ring=groundRing(marker,d.color);
  return {marker,sp,ring,d};
}
function station(scene,world,d){
  const {x,y,s}=world.nearestRoad(...d.pos);
  const facing=d.pos[2],side=Math.sign((d.pos[0]-x)*s.rx+(d.pos[1]-y)*s.ry)||1;
  const a=s.angle+(side<0?0:Math.PI);
  const root=group(scene,x+s.rx*side*(s.road.r+.84),0,-y-s.ry*side*(s.road.r+.84));
  root.rotation.y=-a;
  const white=basic('#9db3ce',.64),dark=basic('#1b2341',.74),ink=basic('#43f2d3',2.36);
  const letter=label('A O B A    /    F U E L','#f1fbff','#073843',768,112);
  for(const z of [-3.8,3.8]){
    box(root,dark,0,2.32,z,.46,4.6,.46);
    box(root,ink,.239,2.66,z,.022,2.6,.21);
    box(root,white,.14,.88,z,.81,1.74,.83);
    box(root,dark,.56,1.1,z,.04,.68,.75);
    box(root,ink,.59,1.21,z,.03,.25,.51);
    box(root,ink,.58,.32,z,.04,.11,.84);
    tube(root,dark,[[.44,1.31,z-.41],[.44,1.26,z-.68],[.46,.44,z-.83],[.45,.31,z-1.05],[.46,1.22,z-1.18],[.49,1.4,z-.55]],.044,6);
  }
  box(root,dark,1.12,4.73,0,5.45,.62,12.45);
  box(root,white,1.12,4.39,0,5.25,.12,12.27);
  for(let z of [-6.23,6.23]){
    box(root,ink,1.12,4.49,z,5.46,.11,.034);
    plaque(root,letter,1.14,4.82,z+Math.sign(z)*.029,3.99,.43,z>0?0:Math.PI);
  }
  box(root,ink,3.86,4.49,0,.03,.11,12.5);
  plaque(root,letter,3.871,4.82,0,3.99,.43,Math.PI/2);
  for(const z of [-3,3])box(root,ink,1.96,4.31,z,.34,.04,2.5);
  batch(root);return root;
}
export class CitySigns {
  constructor(root,world){
    this.layer=group(root);this.layer.visible=false;
    this.signs=destinations.map(d=>sign(this.layer,d));
    this.stations=destinations.filter(d=>d.fuel).map(d=>station(root,world,d));
    this.target=sign(this.layer,{group:'custom',color:colors.custom,pos:[0,0]});
  }
  update(s,visible,t,photo){
    const {city,car:c,options:o}=s,active=city.active;
    for(const pump of this.stations)pump.visible=Math.hypot(c.x-pump.position.x,-c.y-pump.position.z)<220;
    this.layer.visible=visible&&s.id==='free'&&!photo;
    if(!this.layer.visible)return;
    const tick=o.reduced?0:t;
    const draw=(item,d)=>{
      const {marker,sp,ring}=item,chosen=d===active;
      const distance=Math.hypot(d.pos[0]-c.x,d.pos[1]-c.y),far=chosen?240:105;
      marker.visible=distance<far&&(chosen||o.markers&&!city.job&&available(s.player,d));
      if(!marker.visible)return;
      const scale=clamp(distance*.037,1,4.4)*(chosen?1.14:1);
      sp.visible=distance>5;
      sp.scale.set(1.49*scale,1.76*scale,1);sp.position.y=1.63+scale*.91+.14*Math.sin(tick*2.3);
      sp.material.opacity=clamp((far-distance)/24)*(active&&!chosen?.53:1);
      ring.rotation.y=tick*.19;
      ring.scale.setScalar(d.target?2.42:chosen?1.26:.91);
    };
    for(const item of this.signs)draw(item,item.d);
    this.target.marker.visible=!!(active?.drop||active?.group==='custom');
    if(this.target.marker.visible){
      this.target.marker.position.set(active.pos[0],0,-active.pos[1]);
      draw(this.target,active);
    }
  }
}
export function gpsArrows(arrows,path){
  let item=0,covered=0,next=9;
  for(let i=1;i<path.length&&item<arrows.length;i++){
    const a=path[i-1],b=path[i],dx=b[0]-a[0],dy=b[1]-a[1],length=dist(a,b);
    if(length<=.001)continue;
    while(next<covered+length&&item<arrows.length){
      const obj=arrows[item++],k=(next-covered)/length;
      obj.position.set(a[0]+dx*k,.019,-a[1]-dy*k);obj.rotation.y=-Math.atan2(dx,dy);obj.visible=true;
      next+=12;
    }
    covered+=length;
  }
}
