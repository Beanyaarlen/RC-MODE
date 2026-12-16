import {color} from './art.js';

const steel=color('#3d5077'),base=color('#1b2846'),iron=color('#121c32'),stone=color('#8696b8');
const white=color('#ebf7ff',1.96),amber=color('#ffb365',2.1),red=color('#ff2749',2.86);
const cyan=color('#4dd1ff',2.26),rose=color('#ff416e',2.32),teal=color('#50fadb',2.18);
const litSteel=color('#9dbbde',1.12),warmSteel=color('#b984a4',1.14);

// Coordinates in this module are [east, north, height] in metres.
const offset=(a,u,b,v)=>{
  return [a[0]+u[0]*b[0]+v[0]*b[1],a[1]+u[1]*b[0]+v[1]*b[1],a[2]+u[2]*b[0]+v[2]*b[1]];
};
function beam(block,a,b,width,c,depth=width){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
  const d=Math.hypot(dx,dy),l=Math.hypot(d,dz);
  if(l<.001)return;
  const x=d>.001?dy/d:1,y=d>.001?-dx/d:0;
  const u=[x*width*.5,y*width*.5,0],v=[y*dz/l*depth*.5,-x*dz/l*depth*.5,d/l*depth*.5];
  const corners=[[1,1],[-1,1],[-1,-1],[1,-1]];
  const left=corners.map(sign=>offset(a,u,sign,v)),right=corners.map(sign=>offset(b,u,sign,v));
  for(let j=0;j<4;j++){
    const k=(j+1)%4;
    block.quad([left[j],right[j],right[k],left[k]],-1,c);
  }
  if(width>.44){block.quad(left,-1,c);block.quad(right,-1,c)}
}
function ribbon(b,frame,i,start,end,c,tile=-1,us=1,vs=1){
  b.quad([frame(i,...start),frame(i+1,...start),frame(i+1,...end),frame(i,...end)],tile,c,us,vs);
}
function along(road) {
  return (i,side,z,advance=0)=>{
    const j=Math.floor(i),f=i-j,s=road.segs[j],q=road.segs[j-1]||s,r=road.segs[j+1]||s;
    const x=s.rx+q.rx*(1-f)+r.rx*f,y=s.ry+q.ry*(1-f)+r.ry*f,len=Math.hypot(x,y);
    return [s.ax+f*s.dx+(x*side-y*advance)/len,s.ay+f*s.dy+(y*side+x*advance)/len,z];
  };
}
function bridge(zone,road){
  const p=along(road);
  // A pair of cable-stayed pylons hugs the outside of the curved carriageway.
  for(const i of [360,385]){
    const b=zone(...p(i,0,0).slice(0,2));
    for(const side of [-1,1]){
      const q=(off,z,forward=0)=>p(i,off*side,z,forward);
      beam(b,q(20,0),q(20,7),5.2,stone,5.5);
      for(const s of [-1,1]){
        beam(b,q(20,1.3,s*2.79),q(20,6.63,s*2.79),.44,rose);
        beam(b,q(18.01,1.3,s*2.79),q(18.01,6.63,s*2.79),.2,white);
      }
      beam(b,q(20,1),q(16.5,60),2.65,litSteel,3.18);
      beam(b,q(16.5,59.8),q(16.5,61.2),2.82,steel,3.36);
      for(let s of [-1,1]){
        beam(b,q(20,6,1.61*s),q(16.5,59.7,1.61*s),.29,rose);
        beam(b,q(19.02,6,1.61*s),q(15.52,59.7,1.61*s),.16,white);
      }
      b.light(...q(16.5,62),13,red);
      beam(b,q(16.5,61),q(16.5,62),.5,red);
      for(let s of [-1,1])for(let k=1;k<=11;k++){
        const anchor=i+s*(1.01*k+.6);
        const a=p(anchor,17.48*side,1.09);
        const top=q(16.64,28+2.69*k,1.52*s);
        beam(b,a,top,k===11?.24:.14,k===11?white:k%2?cyan:litSteel);
        beam(b,p(anchor,17.48*side,0),p(anchor,17.48*side,2.1),.51,iron);
        b.light(...a,3.1,cyan);
      }
    }
    for(let h of [14.9,53.75,57.6]){
      const s=h>20?16.46:19.2;
      beam(b,p(i,-s,h),p(i,s,h),2.66,litSteel,2.18);
      for(let sign of [-1,1]){
        beam(b,p(i,-s,h-.77,sign*1.39),p(i,s,h-.77,sign*1.39),.18,h>20?white:cyan);
        if(h<20){
          for(let x of [-12,-5,5,12]){
            const a=p(i,x,13.71,sign*.92);
            b.light(...a,7.65,cyan);
            beam(b,p(i,x-1,13.71,sign*.92),p(i,x+1,13.71,sign*.92),.27,white);
          }
        }
      }
    }
    for(let x=-15;x<15;x+=3){
      beam(b,p(i,x,54),p(i,x+3,57.6),.28,steel);
      beam(b,p(i,x,57.6),p(i,x+3,54),.28,steel);
    }
  }
  for(let i=342;i<400;i++){
    const b=zone(...p(i,0,0).slice(0,2));
    for(let s of [-1,1]){
      ribbon(b,p,i,[s*16,.03],[s*18,.03],steel);
      ribbon(b,p,i,[s*17.9,.04],[s*17.9,1.28],base,-2,2,1);
      ribbon(b,p,i,[s*17.84,1.07],[s*17.84,1.23],i%4?cyan:white);
      if(i%2===0){
        const q=p(i,s*17.61,1.28);
        b.light(...q,3.96,color('#3dccff',.87));
        beam(b,q,p(i,s*17.61,1.78),.13,white);
      }
    }
  }
}

function tunnel(zone,road) {
  const p=along(road);
  const trim=color('#c2c5ca'),roof=color('#1b2132'),wall=color('#545774');
  for(let i=8;i<42;i++){
    const b=zone(...p(i,0,0).slice(0,2));
    const bar=(x,y,z,s,c)=>ribbon(b,p,i,[x,y],[z,s],c);
    ribbon(b,p,i,[-11.48,9.16],[11.48,9.16],roof,-2,2,5);
    bar(-.94,9.11,.94,9.11,iron);
    for(let s of [-1,1]){
      const face=(x,z,a,h,c)=>bar(x*s,z,a*s,h,c);
      ribbon(b,p,i,[14.41*s,0],[14.41*s,5.25],wall,-2,2,1.55);
      ribbon(b,p,i,[14.41*s,5.25],[11.48*s,9.16],steel,-2,2,1.4);
      face(14.36,.42,14.36,1.38,iron);
      face(14.34,1.23,14.34,1.42,amber);
      face(14.34,2.84,14.34,3.24,s>0?rose:cyan);
      face(14.31,3.37,14.31,3.48,white);
      face(14.34,4.67,14.34,5.24,base);
      face(13.43,6.33,13.22,6.63,s>0?rose:cyan);
      face(11.44,9.08,10.85,9.08,iron);
      face(9.65,9.08,8.61,9.08,base);
      for(let x of [3.4,9.02]){
        beam(b,p(i+.11,x*s,9.03),p(i+.93,x*s,9.03),.48,iron,.16);
        beam(b,p(i+.14,x*s,8.92),p(i+.88,x*s,8.92),.32,i%4?white:amber,.09);
        b.light(...p(i+.48,x*s,8.79),3.87,color('#ffe0c9',.53));
      }
      if(i%2===0){
        const rib=(x,h,y,z,w,c)=>beam(b,p(i,s*x,h),p(i,s*y,z),w,c);
        rib(14.24,.15,14.24,5.2,.24,base);
        rib(14.24,5.2,11.37,9.03,.23,base);
        rib(11.4,9.03,0,9.03,.2,base);
        rib(14.09,1.9,14.09,2.46,.123,trim);
      }
      if(i%7===3){
        const j=i+.37;
        const q=(x,h,f)=>p(j,x*s,h,f);
        beam(b,q(14.02,.7),q(14.02,2.6),.91,iron,.43);
        beam(b,q(13.79,1.05),q(13.79,2.27),.72,color('#dd3953'),.11);
        beam(b,q(13.79,2.31),q(13.79,2.47),.66,white,.14);
        b.light(...q(13.51,2.3),3.31,red);
      }
    }
  }
  for(let [i,sgn] of [[8,-1],[42,1]]){
    const b=zone(...p(i,0,0).slice(0,2));
    const post=(x,h,z,d,th,c,w,off=0)=>beam(b,p(i,x,h,off*sgn),p(i,z,d,off*sgn),th,c,w);
    post(-18.6,10.4,18.6,10.4,2.66,stone,2.56);
    post(-18.6,10,18.6,10,.19,teal,.16,1.36);
    for(let s of [-1,1]){
      post(s*16.3,.0,s*16.3,10.11,3.75,concreteTone,2.56);
      post(s*15.83,5.33,s*11.88,10,2.22,stone,2.57);
      post(s*14.3,.77,s*14.3,5.25,.21,amber,.19,1.34);
      post(s*14.3,5.25,s*11.26,9.14,.21,amber,.19,1.34);
    }
    for(let x of [-10,-5,0,5,10]){
      post(x-.82,8.54,x+.82,8.54,.72,iron,1.13,.75);
      post(x-.42,8.58,x,8.21,.12,teal,.1,1.16);
      post(x+.42,8.58,x,8.21,.12,teal,.1,1.16);
      b.light(...p(i,x,8.54,sgn*1.37),3.8,color('#43eecc',1.19));
    }
  }
}
const concreteTone=color('#64708c');
// Two-sided reflectors stand beyond the outer barrier. Their points face
// the inside of the bend, so they also read correctly in the reverse direction.
function haruBoards(zone,road){
  const get=along(road),lit=color('#ffb033',2.58),dark=color('#131829');
  let gap=Infinity;
  for(let i=1;i<road.segs.length-1;i++){
    const s=road.segs[i],prev=road.segs[i-1],turn=prev.rx*s.ry-prev.ry*s.rx;
    gap+=s.len;
    if(Math.abs(turn)<.048||gap<14)continue;
    gap=0;
    const sign=-Math.sign(turn),outer=-sign*(road.r+1.2);
    const [x,y]=get(i,outer,0),b=zone(x,y,true);
    const dx=s.rx*sign,dy=s.ry*sign;
    beam(b,[x,y,0],[x,y,3.03],.105,steel);
    const p=(u,v,d=0)=>[x+dx*u-dy*d,y+dy*u+dx*d,2.14+v];
    for(const side of [-1,1]){
      const layer=(d,...uv)=>b.quad(uv.map(([u,v])=>p(u,v,side*d)),-1,d===.072?dark:lit);
      layer(.06,[-.79,-.98],[.79,-.98],[.79,.98],[-.79,.98]);
      layer(.072,[-.74,-.93],[.74,-.93],[.74,.93],[-.74,.93]);
      for(const h of [-1,1])layer(.085,[.63,0],[.04,0],[-.61,h*.79],[-.03,h*.79]);
    }
    b.light(x,y,2.14,2.65,color('#ff922e',.74));
  }
}
export function landmarks(zone,world){
  haruBoards(zone,world.roads.find(r=>r.name==='Haru Pass'));
  bridge(zone,world.roads.find(r=>r.name==='Bay Loop'));
  harbor(zone);
  tunnel(zone,world.roads.find(r=>r.name==='Kita Tunnel'));
}


// Cargo berths and the illuminated observation wheel sit beyond the bridge.
function harbor(zone) {
  const lattice=color('#ae566a',1.3),dock=color('#293551');
  for(let i=0;i<5;i++){
    const x=40+i*73,y=-804-i%2*12;
    const b=zone(x,y);
    b.box(x,-834,-.2,74,116,3.27,base);
    b.box(x,-775.7,2.66,74,.63,.31,amber);
    for(let s of [-1,1]){
      const q=(f,z)=>[x+s*8,y+f,z];
      beam(b,q(-8,3),q(0,59),1.86,lattice);
      beam(b,q(12,3),q(0,36),1.53,steel);
      beam(b,q(-22,37),q(42,37),1.35,lattice);
      beam(b,q(-23,37),q(0,58),.37,litSteel);
      beam(b,q(39,37),q(0,58),.37,litSteel);
      beam(b,q(14,37),q(14,18),.24,iron);
      beam(b,q(0,59),q(0,60.5),.78,red);
      b.light(...q(0,60),11,red);
      b.light(...q(42,37),13,amber);
    }
    b.box(x,y,34.42,20,12,3.21,concreteTone);
    b.box(x,y+5.98,34.6,19,.28,1.02,amber);
    b.box(x,y+14,15.28,16.43,4,3,steel);
    b.box(x,y+40,36.4,17,1.3,1.23,trimSteel);
    for(let j=0;j<5;j++){
      const px=x+26-j*13,ht=4*(1+(i*7+j)%3);
      b.box(px,-782,3,12.62,4,ht,j%2?steel:dock,-2,2,2);
      b.light(px,-775.53,4.6,9,amber);
    }
  }
  const x=-241,y=-679;
  const b=zone(x,y);
  b.box(x,y,-.2,112,179,4.8,dock);
  b.box(x+56,y,3.3,1,177,1,cyan);
  b.box(x,y+89.7,3.3,112,1,.77,white);
  for(let i=0;i<8;i++){
    const py=y-72+i*20;
    b.box(x+34,py,4.6,18,19.82,6+(i%3)*2.3,steel,-2,3,2);
    b.panel(x+43.11,py,1,0,18.7,6.31,3.22,32+(i*3)%16,white);
    b.light(x+56.77,py,4.25,11,white);
  }
  const centre=[x,y,63],n=48;
  const wheel=(i,d,q=0)=>[x+q,y+Math.cos(i*2*Math.PI/n)*d,63+Math.sin(i*2*Math.PI/n)*d];
  for(let s of [-1,1])for(let f of [-1,1]){
    beam(b,[x+s*10,y+f*28,4],[x+s*5,y,63],1.59,litSteel);
    beam(b,[x+s*10,y+f*26,4],[x+s*5,y,63],.43,cyan);
  }
  for(let j=0;j<n;j++){
    const c=[amber,rose,color('#ba79ff',2),cyan,teal,white][Math.floor(j/8)];
    for(const s of [-1,1]){
      beam(b,wheel(j,54,s*3),wheel(j+1,54,s*3),.61,c);
      beam(b,wheel(j,50,s*3),wheel(j+1,50,s*3),.42,white);
      beam(b,wheel(j,50,s*3),wheel(j+1,54,s*3),.34,litSteel);
    }
    if(j%2===0){
      beam(b,centre,wheel(j,51),.28,c);
      const [a,v,h]=wheel(j,54);
      b.box(a,v,h-3.31,4.16,2.8,3.33,base);
      b.box(a,v,h-2.7,4.26,2.86,1.61,c);
      b.light(a+3.3,v,h-1.82,10,c);
    }
    beam(b,wheel(j,10),wheel(j+1,10),.81,rose);
  }
  beam(b,[x-6,y,63],[x+6,y,63],5.5,white);
}
const trimSteel=color('#c2c5ca');

