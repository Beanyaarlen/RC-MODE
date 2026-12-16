import * as T from 'three';
import {inTunnel} from './world.js';
import {batch,basic,box,color,group,mesh,plaque,sprite,texture,canvas,rng} from './art.js';
import {CitySigns,gpsArrows} from './street-art.js';
import {Vehicle} from './vehicle.js';
import {Motorists} from './motorists.js';
import {angle,clamp,mix,rad} from './physics.js';

export class Traces {
  constructor(scene){
    const n=1550;
    const g=new T.BufferGeometry();
    this.data=new Float32Array(12*n);this.alpha=new Float32Array(4*n);
    const p=new T.BufferAttribute(this.data,3),a=new T.BufferAttribute(this.alpha,1);
    p.setUsage(T.DynamicDrawUsage);a.setUsage(T.DynamicDrawUsage);
    g.setAttribute('position',p);g.setAttribute('alpha',a);
    let idx=[];
    for(let j=0;j<n;j++){let i=j*4;idx.push(i,i+1,i+2,i+2,i+1,i+3)}
    g.setIndex(idx);this.n=n;this.i=0;this.g=g;this.prev=[null,null];
    const mat=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,
      vertexShader:`attribute float alpha;varying float a;void main(){a=alpha;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying float a;void main(){gl_FragColor=vec4(.002,.004,.01,.6*a);}`});
    this.obj=mesh(scene,g,mat);this.obj.frustumCulled=false;this.obj.renderOrder=1;
  }
  reset(){this.alpha.fill(0);this.prev=[null,null];this.g.attributes.alpha.needsUpdate=true}
  update(c){
    let dx=Math.cos(c.a),dy=-Math.sin(c.a);
    for(let i=0;i<2;i++){
      const w=c.wheels[i+2];
      const x=c.x+dx*w.x-dy*w.y,y=c.y+dy*w.x+dx*w.y;
      const nx=dx*.119,ny=dy*.119;
      const cur=[x-nx,.021,-y+ny,x+nx,.021,-y-ny];
      const last=this.prev[i],d=last?Math.hypot(cur[0]-last[0],cur[2]-last[2]):0;
      if(last && d<.178)continue;
      if(last && d<4 && w.skid>.16 && c.speed>2.5){
        this.data.set(last,this.i*12);this.data.set(cur,this.i*12+6);
        this.alpha.fill(w.skid,this.i*4,this.i*4+4);
        this.i=(this.i+1)%this.n;this.g.attributes.position.needsUpdate=true;this.g.attributes.alpha.needsUpdate=true;
      }
      this.prev[i]=cur;
    }
  }
}
function smokeMap(){
  const r=rng(839);
  return texture(canvas(128,128,c=>{
    for(let j=0;j<145;j++){
      const a=r()*Math.PI*2,d=r()**.65*41,x=64+d*Math.cos(a),y=64+d*Math.sin(a),radius=10+r()*15;
      const g=c.createRadialGradient(x,y,1,x,y,radius);
      g.addColorStop(0,'rgba(207,219,250,.23)');g.addColorStop(1,'rgba(208,222,252,0)');
      c.fillStyle=g;c.fillRect(0,0,128,128);
    }
  }));
}
export class Vapour {
  constructor(scene){
    this.cloud=group(scene);this.pool=[];this.i=0;this.delay=0;
    const map=smokeMap();
    for(let i=0;i<62;i++){
      const o=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false}));
      o.visible=false;this.cloud.add(o);
      this.pool.push({o,life:0});
    }
  }
  reset(){for(const f of this.pool){f.life=0;f.o.visible=false}}
  update(c,dt) {
    const sx=Math.cos(c.a),sy=-Math.sin(c.a);
    const intensity=clamp((Math.abs(c.slideAngle)*1.7+Math.abs(c.rearSpin)*.7)*clamp(c.speed/9));
    this.delay-=dt;
    if(this.delay<=0){
      this.delay=.024;
      for(let i of [-1,1]){
        if(intensity<.17 && c.kmh<67)continue;
        const f=this.pool[this.i++%this.pool.length],a=f.o;
        f.life=1;f.strength=intensity;
        a.position.set(c.x+i*.758*sx+1.63*sy,.112,-c.y-i*.758*sy+1.63*sx);
        a.material.rotation=Math.random()*6.28;
        f.vx=c.vx*.17+Math.random()-.5;
        f.vz=-c.vy*.17+Math.random()-.5;
      }
    }
    for(const f of this.pool){
      if(f.life<=0)continue;
      const o=f.o;
      f.life=Math.max(0,f.life-dt*(2.63-1.38*f.strength));
      o.visible=f.life>.025;
      o.position.x+=f.vx*dt;o.position.z+=f.vz*dt;o.position.y+=dt*(.37+.45*f.strength);
      o.scale.setScalar(.51+(1-f.life)*(1.91+1.6*f.strength));
      o.material.opacity=f.life*(.071+f.strength*.31);
      o.material.rotation+=dt*.3;
    }
  }
}
function drizzle(scene) {
  const count=1000,pts=[],ends=[],rand=rng(901);
  for(let i=0;i<count;i++){
    let a=rand()*44,b=rand()*18,c=rand()*44;
    pts.push(a,b,c,a,b,c);ends.push(0,1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('endPoint',new T.Float32BufferAttribute(ends,1));
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{tick:{value:0},motion:{value:new T.Vector3()}},
    vertexShader:`
      attribute float endPoint;uniform float tick;uniform vec3 motion;
      varying float alpha;
      void main(){
        vec3 extent=vec3(44.,18.,44.);
        vec3 p=mod(position+vec3(tick*1.15,-tick*12.,tick*.18)-cameraPosition+extent*.5,extent)-extent*.5;
        p+=(vec3(.016,-.185,.0)-motion*.009)*endPoint;
        float d=length(p);
        alpha=.127*(1.-smoothstep(9.,21.,d))*smoothstep(1.7,4.,d)*smoothstep(-cameraPosition.y,.2,p.y);
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*p,1.);
      }`,
    fragmentShader:`varying float alpha;void main(){gl_FragColor=vec4(.55,.7,1.,alpha);}`});
  const o=new T.LineSegments(g,m);o.frustumCulled=false;scene.add(o);return o;
}
function beacon(root,glow,final){
  const b=group(root),hex=final?'#ffc45a':'#35eeff',lit=basic(hex,2.3);
  const glass=basic(hex,1.32,{transparent:true,opacity:.24,side:T.DoubleSide,depthWrite:false});
  box(b,lit,0,.05,0,28,.064,.36);
  box(b,glass,0,.036,0,28,.02,2);
  for(let s of [-1,1]){
    box(b,lit,13.5*s,2.34,0,.12,4.64,.11);
    box(b,glass,13.5*s,2.61,0,.54,5.22,.57);
    sprite(b,glow,hex,13.5*s,2.3,0,4.5,12,.91);
    box(b,lit,s*13.22,4.69,0,.68,.13,.1);
  }
  if(final){
    const white=basic('#fff7e4',1.65),black=basic('#130d27');
    for(let j=0;j<2;j++)for(let i=0;i<28;i++)box(b,(j+i)%2?white:black,i-13.5,5.5+.62*j,0,1,.623,.091);
  }
  batch(b);return b;
}
function ghostMesh(scene,model){
  const mat=basic('#49f5ff',1.43,{transparent:true,opacity:.36,depthWrite:false,side:T.FrontSide});
  const parent=group(scene),geos=[];
  const glass=model.mat.glass,paint=model.mat.paint;
  for(const root of [model.body,model.spoiler])for(const child of root.children){
    if(child.isMesh&&(child.material===glass||child.material===paint))mesh(parent,child.geometry.clone(),mat);
  }
  for(let x of [-.78,.78])for(let z of [-1.19,1.41]){
    let w=mesh(parent,new T.CylinderGeometry(.323,.323,.19,16),mat,x,.323,z);w.rotation.z=Math.PI/2;
  }
  batch(parent);parent.visible=false;return parent;
}
export class Effects {
  constructor(view){
    this.view=view;
    const root=this.root=group(view.scene);
    this.traffic=new Motorists(root);this.traces=new Traces(root);this.smoke=new Vapour(root);this.rain=drizzle(root);
    this.signs=new CitySigns(root,view.world);
    this.racers=[];view.opponents=group(root);
    const cones=this.cones=group(root);
    const amber=basic('#ff4b21',1.65),stripe=basic('#fffcdf',1.65),foot=basic('#17243a',.92);
    for(const pos of [-1,1]){
      const o=group(cones,7.8*pos,0,0);
      box(o,foot,0,.066,0,.65,.12,.65);
      mesh(o,new T.ConeGeometry(.28,.93,16),amber,0,.572,0);
      mesh(o,new T.CylinderGeometry(.13,.18,.16,16),stripe,0,.56,0);
    }
    batch(cones);
    this.gates=[beacon(root,view.assets.glow,false),beacon(root,view.assets.glow,true)];
    this.ghost=ghostMesh(root,view.model);
    this.ghostLamps=group(this.ghost);
    const lamp=basic('#ff2649',3.5,{transparent:true,depthWrite:false});
    for(const x of [-.62,-.37,.37,.62])
      mesh(this.ghostLamps,new T.CircleGeometry(.11,16),lamp,x,.72,2.32);
    batch(this.ghostLamps);
    this.markers=group(root);
    const mat=basic('#28e4ff',1.45,{transparent:true,opacity:.82,depthWrite:false});
    for(const s of [-1,1])box(this.markers,mat,s*.536,.047,0,.324,.043,1.58).rotation.y=s*.82;
    batch(this.markers);
    this.arrows=Array.from({length:9},()=>{const a=this.markers.clone();root.add(a);return a});
    this.markers.visible=false;
    this.time=0;
  }
  reset(){
    this.traces.reset();this.smoke.reset();
  }
  update(session,dt,visible,photo=false) {
    const c=session.car;
    this.time+=dt;
    this.traffic.update(session,visible);
    this.signs.update(session,visible,this.time,photo);
    for(const model of this.racers)model.root.visible=false;
    if(visible&&session.lead){
      let model=this.racers[0];
      if(!model){
        model=this.racers[0]=new Vehicle(this.view.opponents,this.view.assets,this.view.cubeRT.texture);
        model.refresh({paint:1,rim:2,wing:true});
      }
      model.root.visible=true;model.update(session.lead.car);
    }
    if(visible)for(const rival of session.rivals){
      if(rival.finish||Math.hypot(c.x-rival.car.x,c.y-rival.car.y)>225)continue;
      let car=this.racers[rival.index];
      if(!car){
        car=this.racers[rival.index]=new Vehicle(this.view.opponents,this.view.assets,this.view.cubeRT.texture);
        car.refresh({paint:rival.index?3:1,rim:rival.index?1:2,wing:true});
      }
      car.root.visible=true;car.update(rival.car,false,true,false,this.time);
    }
    this.rain.visible=session.options.rain && !session.options.reduced && !inTunnel(c.x,c.y);
    this.rain.material.uniforms.tick.value=this.time;
    this.rain.material.uniforms.motion.value.set(c.vx,0,-c.vy);
    this.traces.obj.visible=visible;this.smoke.cloud.visible=visible;
    if(visible&&dt>0){this.traces.update(c);this.smoke.update(c,dt)}
    for(const g of this.gates)g.visible=false;
    for(const a of this.arrows)a.visible=false;
    this.ghost.visible=false;
    this.cones.visible=false;
    if(!visible||photo)return;
    if(!session.checkpoint){
      if(session.city.gps)gpsArrows(this.arrows,session.city.gps.path);
      return;
    }
    const [x,y,a,turn]=session.checkpoint;
    const final=!session.scored&&session.gate===session.course.gates.length-1;
    const b=this.gates[final?1:0];b.visible=true;b.position.set(x,0,-y);b.rotation.y=-a;
    b.scale.x=(session.course.radius??session.course.halfWidth??13.5)/13.5;
    if(session.id==='gym'){
      this.cones.visible=true;this.cones.position.set(x,0,-y);this.cones.rotation.y=-a;
    }
    const ghost=session.ghostPose();
    if(ghost){
      const d=Math.hypot(ghost[0]-c.x,ghost[1]-c.y);
      this.ghost.visible=d>3.25&&d<200;
      this.ghost.position.set(ghost[0],0,-ghost[1]);this.ghost.rotation.y=-ghost[2];
      const opacity=clamp((d-3.25)/5);
      this.ghost.children[0].material.opacity=.25*opacity;
      this.ghostLamps.visible=session.ghostBraking;
      this.ghostLamps.children[0].material.opacity=.95*opacity;
    }
    // Place the racing line on the sampled road centre, including the curved routes.
    const pts=session.course.points;
    let index=0,best=Infinity;
    for(let i=0;i<pts.length;i++){
      const d=Math.hypot(pts[i][0]-x,pts[i][1]-y);
      if(d<best){best=d;index=i}
    }
    const prev=session.course.gates[session.gate-1]||session.course.start;
    const dx=x-prev[0],dy=y-prev[1],len=Math.hypot(dx,dy);
    const straight=session.id==='zones'||best>2||index===0||Math.hypot(pts[index][0]-pts[index-1][0],pts[index][1]-pts[index-1][1])>16;
    for(let i=0;i<this.arrows.length;i++){
      const arrow=this.arrows[i];
      const dist=i*12+5;
      if(dist>=len+3||len<.001)continue;
      let px=x-dx*dist/len,py=y-dy*dist/len,aa=Math.atan2(dx,dy);
      if(!straight){
        // Roads are sampled at different spacings. Walk the actual arc
        // length so every arrow stays on the centre of a tight bend.
        let remaining=dist;
        for(let k=index;k>0;k--){
          const p=pts[k-1],q=pts[k],ex=q[0]-p[0],ey=q[1]-p[1];
          const span=Math.hypot(ex,ey);
          if(remaining>span){remaining-=span;continue}
          px=q[0]-ex*remaining/span;py=q[1]-ey*remaining/span;
          aa=Math.atan2(ex,ey);
          break;
        }
      }
      if(i===0 && Math.abs(turn)>.5)aa+=turn*.68;
      arrow.visible=true;arrow.position.set(px,.012,-py);arrow.rotation.y=-aa;
    }
  }
}
