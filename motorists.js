import * as T from 'three';
import {canvas,texture,basic,box,cylinder,grid,plaque,group,mesh,batch,color} from './art.js';

// Small, original background vehicles. All five versions share geometry and
// draw in instanced groups, including their road shadows and lamp spill.
function body(style){
  const shell=new T.Group();
  const tint=style==='cab'?'#ffb63a':style==='van'?'#c4cde3':'#50739b';
  const materials={
    paint:basic(tint,.64,{side:T.DoubleSide}),
    glass:basic('#182744',.85,{side:T.DoubleSide}),
    rubber:basic('#0c1120'),steel:basic('#8393ac',.6),
    red:basic('#ff0c27',2.75),head:basic('#c5ebff',3.45),
    amber:basic('#ffa633',1.79),neutral:basic('#444862',.75)
  };
  const {paint,glass,rubber,steel,red,head,amber,neutral}=materials;
  const van=style==='van',cab=style==='cab',w=van?.88:.854,l=van?2.14:2.16;
  const h=van?1.86:1.38;
  const roof=van?1.94:.83;
  box(shell,rubber,0,.348,0,w*1.85,.272,l*1.92);
  box(shell,paint,0,.601,0,w*2,.54,2*l,.089);
  box(shell,steel,0,.389,0,w*2+.02,.077,l*2+.055);
  box(shell,rubber,0,.318,0,w*2,.073,l*2+.055);
  box(shell,paint,0,.859,0,w*1.95,.092,l*1.91);
  grid(shell,glass,[
    [[-w*.938,.88,-1.04],[w*.938,.88,-1.04]],
    [[-w*.769,h,-.36],[w*.769,h,-.36]],
    [[-w*.81,h,roof],[w*.81,h,roof]],
    [[-w*.94,.882,van?2.08:1.57],[w*.94,.882,van?2.08:1.57]]
  ]);
  box(shell,paint,0,h+.012,(roof-.36)*.5,w*1.63,.068,roof+.39);
  if(cab){box(shell,amber,0,h+.115,.238,.43,.137,.209);box(shell,head,0,h+.115,.241,.2,.097,.225)}
  for(const s of [-1,1]){
    grid(shell,glass,[
      [[s*w*.938,.88,-1.04],[s*w*.94,.88,van?2.08:1.57]],
      [[s*w*.77,h,-.36],[s*w*.81,h,roof]]
    ]);
    box(shell,paint,s*w*.89,(h+.864)*.5,.26,.068,h-.839,.099);
    box(shell,rubber,s*(w+.094),.927,-.638,.2,.109,.16);
    if(cab)box(shell,rubber,s*w,.699,0,.038,.13,l*1.87);
    box(shell,red,s*.581,.733,l+.024,.41,.118,.049);
    box(shell,amber,s*.811,.721,l+.02,.062,.113,.03);
    box(shell,head,s*.551,.693,-l-.021,.509,.133,.049);
    box(shell,rubber,s*.551,.446,-l-.014,.34,.119,.055);
    for(let z of [-1.29,1.31]){
      cylinder(shell,rubber,s*(w-.078),.321,z,.32,.231,'x',12);
      cylinder(shell,steel,s*(w+.041),.32,z,.201,.02,'x',10);
      cylinder(shell,neutral,s*(w+.056),.32,z,.143,.016,'x',8);
    }
  }
  box(shell,neutral,0,.692,-l-.017,.53,.149,.061);
  box(shell,steel,0,.554,l+.04,.36,.158,.023);
  if(van)box(shell,paint,0,1.215,1.92,1.55,.64,.045);
  batch(shell);
  return {shell,materials};
}
function lightPool(){
  return texture(canvas(256,512,c=>{
    function aura(x,y,sx,sy,col){
      c.save();c.translate(x,y);c.scale(sx,sy);const g=c.createRadialGradient(0,0,.1,0,0,1);
      g.addColorStop(0,col);g.addColorStop(1,'rgba(0,0,0,0)');
      c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
    }
    for(const i of [-1,1]){aura(128+i*26,256,42,85,'#ff183bc7');aura(128+i*27,78,76,180,'#a2c7f478')}
    aura(128,193,96,108,'#000119f8');
  }));
}
export class Motorists {
  constructor(scene){
    this.root=group(scene);
    this.fleet=[];
    const lit=basic('#fff',1,{map:lightPool(),transparent:true,depthWrite:false});
    for(let i=0;i<3;i++){
      const {shell,materials}=body(['cab','van','sedan'][i]);
      const instances=[];
      const projected=mesh(shell,new T.PlaneGeometry(6,17),lit,0,.028,-2.1);
      projected.rotation.x=-Math.PI/2;projected.updateMatrix();projected.geometry.applyMatrix4(projected.matrix);
      for(let obj of shell.children){
        if(!obj.geometry)continue;
        if(obj.material===materials.paint) obj.material.color.setScalar(.61);
        const m=new T.InstancedMesh(obj.geometry,obj.material,62);
        m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);this.root.add(m);instances.push(m);
      }
      this.fleet.push({instances,materials});
    }
    this.model=new T.Matrix4();
    this.tints=['#ffc534','#e3e4ed','#aa3241','#427dc2','#879397'].map(t=>color(t));
    this.stopped=color('#ffffff',2.6);
    this.rolling=color('#ffffff');
  }
  update(session,active){
    const s=session.traffic,c=session.car;
    this.root.visible=active&&s.enabled;
    if(!this.root.visible)return;
    const counts=[0,0,0];
    for(let other of s.cars){
      if((other.x-c.x)**2+(other.y-c.y)**2>245**2)continue;
      const slot=Math.min(other.type,2),j=counts[slot]++,fleet=this.fleet[slot];
      const transform=this.model.makeRotationY(-other.a).setPosition(other.x,0,-other.y);
      for(const m of fleet.instances){
        m.setMatrixAt(j,transform);
        if(m.material===fleet.materials.paint)m.setColorAt(j,this.tints[other.type]);
        if(m.material===fleet.materials.red)m.setColorAt(j,other.blocked?this.stopped:this.rolling);
      }
    }
    for(let i=0;i<3;i++)for(let m of this.fleet[i].instances){
      m.count=counts[i];m.visible=counts[i]>0;
      m.instanceMatrix.needsUpdate=true;
      if(m.instanceColor)m.instanceColor.needsUpdate=true;
    }
  }
}
