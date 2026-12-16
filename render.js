import * as T from 'three';
import {sky,district} from './district.js';
import {inTunnel} from './world.js';
import {ground,marks} from './road.js';
import {Vehicle} from './vehicle.js';
import {clamp,damp,angle,mix} from './physics.js';
import {mesh,group} from './art.js';

const passVertex=`varying vec2 tex;void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const brightShader=`
varying vec2 tex;
uniform sampler2D picture;
uniform vec2 px;
void main(){
  vec3 c=vec3(.0);
  for(int x=0;x<2;x++)for(int y=0;y<2;y++){
    vec3 src=texture2D(picture,tex+(vec2(float(x),float(y))-.5)*px*2.).rgb;
    float l=max(max(src.r,src.g),src.b);
    c+=src*smoothstep(.36,1.2,l);
  }
  gl_FragColor=vec4(c*.25,1.);
}`;
const spreadShader=`
varying vec2 tex;
uniform sampler2D picture;
uniform vec2 stepUV;
void main(){
  vec3 a=texture2D(picture,tex).rgb*.227027;
  vec2 r=stepUV*1.384615;
  a+=(texture2D(picture,tex-r).rgb+texture2D(picture,tex+r).rgb)*.316216;
  r=stepUV*3.230769;
  a+=(texture2D(picture,tex-r).rgb+texture2D(picture,tex+r).rgb)*.070270;
  gl_FragColor=vec4(a,1.);
}`;
const finalShader=`
varying vec2 tex;
uniform sampler2D picture,bloom,halo;
uniform float speed,exposure;
uniform vec2 px;
void main(){
  vec2 uv=tex-.5;
  float d=dot(uv,uv);
  vec2 chroma=uv*d*.0029;
  vec3 c=texture2D(picture,tex).rgb;
  c.r=texture2D(picture,tex+chroma).r;
  c.b=texture2D(picture,tex-chroma).b;
  if(speed>.01&&d>.04){
    vec2 a=uv*speed*max(0.,d-.04)*.009;
    c=(c*2.+texture2D(picture,tex-a).rgb+texture2D(picture,tex-a*2.).rgb+texture2D(picture,tex-a*3.).rgb)*.2;
  }
  c+=texture2D(bloom,tex).rgb*.43+texture2D(halo,tex).rgb*.61;
  c*=exposure*(1.-.86*d);
  c=max(vec3(0.),c-.0024);
  c=c*(1.+.13*c)/(1.+c*.81);
  c=pow(max(vec3(0.),c),vec3(.475));
  c=mix(vec3(dot(c,vec3(.23,.66,.11))),c,1.12);
  c+=vec3(.009,.011,.026);
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
  c+=(grain-.5)*.013;
  gl_FragColor=vec4(c,1.);
}`;
export class View {
  constructor(canvas,world,assets) {
    const renderer=this.r=new T.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
    renderer.info.autoReset=false;
    this.world=world;this.assets=assets;
    this.scene=new T.Scene();this.scene.background=new T.Color('#152037');
    this.scene.fog=new T.FogExp2('#253354',.00386);
    this.camera=new T.PerspectiveCamera(50,1,.065,770);this.camera.rotation.order='YXZ';
    this.refCamera=new T.PerspectiveCamera();
    this.worldArt=group(this.scene);sky(this.worldArt);
    this.city=district(this.worldArt,world,assets);
    const type=renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType;
    const target=(depthBuffer=true)=>new T.WebGLRenderTarget(1,1,{type,depthBuffer,generateMipmaps:false});
    this.mirror=target();this.screen=target();this.glare=target(false);this.swap=target(false);
    this.halo=target(false);this.swap2=target(false);
    this.cubeRT=new T.WebGLCubeRenderTarget(256,{type,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
    this.probe=new T.CubeCamera(.4,472,this.cubeRT);
    this.probeOrigin=new T.Vector3(-999,-999,-999);
    this.floor=ground(this.scene,assets,this.mirror,world);
    this.lines=marks(this.scene,world);
    this.model=new Vehicle(this.scene,assets,this.cubeRT.texture);
    this.rearRT=target();this.rearRT.setSize(416,128);
    this.rearRT.texture.repeat.x=-1;this.rearRT.texture.offset.x=1;
    this.model.mat.mirror.map=this.rearRT.texture;
    this.rearCamera=new T.PerspectiveCamera(29,3.25,.15,420);
    this.postScene=new T.Scene();this.ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
    const pass=(fragmentShader,uniforms)=>new T.ShaderMaterial({vertexShader:passVertex,fragmentShader,uniforms,depthTest:false,depthWrite:false});
    const common={picture:{value:this.screen.texture},px:{value:new T.Vector2()}};
    this.bright=pass(brightShader,common);
    this.spread=pass(spreadShader,{picture:{value:null},stepUV:{value:new T.Vector2()}});
    this.final=pass(finalShader,{...common,bloom:{value:this.glare.texture},halo:{value:this.halo.texture},speed:{value:0},exposure:{value:1.24}});
    this.full=mesh(this.postScene,new T.PlaneGeometry(2,2),this.final);this.full.frustumCulled=false;
    this.yaw=0;this.time=0;this.frame=0;this.dragAngle=0;this.rear=false;
    this.accent=new T.Vector3();this.focus=new T.Vector3();this.speed=0;
    this.checkResize('high');
  }
  checkResize(quality,scale=1) {
    const w=innerWidth,h=innerHeight;
    if(this.w===w && this.h===h && quality===this.quality && Math.abs(this.scale-scale)<.01)return;
    this.quality=quality;this.scale=scale;this.w=w;this.h=h;this.r.setSize(w,h,false);
    const max=quality==='low'?960:quality==='medium'?1440:2190;
    const factor=Math.min(max/w,(quality==='high'?Math.min(1.32,Math.max(1,devicePixelRatio)):1))*scale;
    const W=Math.max(320,Math.round(w*factor)),H=Math.max(180,Math.round(h*factor));
    const rf=quality==='high'?.68:quality==='medium'?.46:.33;
    this.screen.setSize(W,H);this.mirror.setSize(Math.round(W*rf),Math.round(H*rf));
    for(const b of [this.glare,this.swap])b.setSize(W>>2,H>>2);
    for(const b of [this.halo,this.swap2])b.setSize(W>>3,H>>3);
    this.bright.uniforms.px.value.set(1/W,1/H);
    this.floor.u.blur.value=quality==='low'?0:1;
    const samples=quality==='high'&&this.r.capabilities.maxSamples>=4?4:0;
    if(this.screen.samples!==samples){this.screen.dispose();this.screen.samples=samples}
  }
  setCamera(car,mode,dt,reset=false) {
    const {w,h,camera:c}=this,a=w/h;
    const home=mode==='home'||mode==='garage';
    const still=reset||this.oldMode!==mode;
    this.oldMode=mode;
    c.clearViewOffset();c.aspect=a;c.up.set(0,1,0);c.near=mode==='cockpit'?.035:.066;
    const x=car.x,z=-car.y;
    const speed=clamp(car.speed/57);
    this.speed=damp(this.speed,speed,6,dt);
    if(mode==='photo'){
      const p=this.photo,theta=car.a+p.yaw,dx=Math.sin(theta),dz=Math.cos(theta);
      const d=this.world.cameraRoom(x,-z,-dx,-dz,p.d);
      c.position.set(x-dx*d,p.h,z+dz*d);
      c.fov=p.fov;c.lookAt(x,.69,z);this.yaw=car.a;
    }else if(home){
      const garage=mode==='garage';
      const theta=car.a+(garage?-.89:.643)+this.dragAngle+(this.reduced?0:Math.sin(this.time*.145)*.058);
      // Leave the entire body and rear wing clear of the tuning controls.
      const edge=garage?clamp(this.panelEdge||.37,.27,.56):0;
      const frame=garage?Math.max(1,.646/(.974-edge)):1;
      const distance=(garage?7.36:7.52)*Math.max(1,1.75*frame/a);
      const height=(garage?1.55:1.33)+(this.reduced?0:.088*Math.sin(this.time*.231));
      c.position.set(x-Math.sin(theta)*distance,height,z+Math.cos(theta)*distance);
      c.fov=33.2;c.lookAt(x,.68,z);
      c.setViewOffset(w,h,-w*(a<1.08?.0:garage?edge*.5+.016:.151),-h*(a<1.08?-.15:.071),w,h);
      this.yaw=car.a;
    }else{
      const lookBack=this.rear||car.gear===-1 && car.u<-1.6 && mode!=='cockpit';
      const cockpit=mode==='cockpit',bonnet=mode==='hood';
      const target=car.a+(this.look||0)+(!lookBack&&car.u>0?clamp(car.slideAngle,-.83,.83)*.70:0)+(lookBack?Math.PI:0);
      this.yaw=still||this.wasRear!==lookBack?target:this.yaw+angle(target-this.yaw)*(1-Math.exp(-dt*9.5));
      this.wasRear=lookBack;
      if((cockpit||bonnet)&&!lookBack){
        const cs=Math.cos(car.a),sn=Math.sin(car.a);
        const offset=cockpit?.378:0,ahead=cockpit?-.085:1.06;
        const y=(cockpit?1.166:1.02)+car.ax*.001;
        c.position.set(x+cs*offset+sn*ahead,y,z+sn*offset-cs*ahead);
        c.fov=(cockpit?74:67)+speed*5;
        c.rotation.set((cockpit?-.096:-.087)+car.ax*.002,-car.a-(this.look||0)-clamp(car.slideAngle,-.65,.65)*.34,car.ay*.0033,'YXZ');
      }else{
        const far=mode==='far';
        const normal=(far?8.84:6.89)+speed*.52;
        const sin=Math.sin(this.yaw),cos=Math.cos(this.yaw);
        const room=this.world.cameraRoom(x,-z,-sin,-cos,normal);
        const d=this.chaseDistance=still||!this.chaseDistance?room:Math.min(room,damp(this.chaseDistance,room,6,dt));
        const close=clamp(1-(d-1.73)/(normal-1.73));
        const height=mix((far?3.42:2.39)+speed*.25,5.88,close);
        const shake=this.reduced?0:clamp(car.hit/20)*car.hitTimer;
        c.position.set(x-sin*d,height+Math.sin(this.time*87)*shake,z+cos*d);
        const look=mix(4.5,-.27,close);
        c.lookAt(x+sin*look,mix(1.41+speed*.22,.48,close),z-cos*look);
        c.fov=(far?57.5:55.5)+(this.reduced?0:7.5*this.speed+car.nitroFlow*3.2)+18*close;
      }
    }
    c.updateProjectionMatrix();c.updateMatrixWorld();
    this.final.uniforms.speed.value=this.reduced||home||mode==='photo'?0:clamp((car.kmh-72)/118+car.nitroFlow*.36);
  }
  draw(car,mode='home',dt=1/60,reset=false) {
    const r=this.r,c=this.camera,s=this.scene;
    this.frame++;this.time+=dt;
    r.info.reset();
    this.setCamera(car,mode,dt,reset);
    this.city.update(car.x,car.y,this.time);
    const cockpit=mode==='cockpit'&&!this.rear;
    this.model.update(car,cockpit,this.lamps!==false,this.hazards,this.time);
    const u=this.floor.u;
    u.car.value.set(car.x,-car.y,Math.sin(car.a),-Math.cos(car.a));
    u.lightLevel.value=this.lamps===false?0:1;
    u.stopLamp.value=car.brake>.1||car.hand>.1?1:0;u.tick.value=this.time;
    const origin=this.model.root.position;
    this.floor.floor.visible=this.lines.visible=false;
    const covered=inTunnel(car.x,car.y);
    if(this.covered!==covered||origin.distanceToSquared(this.probeOrigin)>3600){
      this.covered=covered;
      this.probeOrigin.copy(origin);this.probe.position.copy(origin);this.probe.position.y=1.34;
      this.model.root.visible=false;
      if(this.opponents)this.opponents.visible=false;
      this.probe.update(r,s);
      if(this.opponents)this.opponents.visible=true;
      this.model.root.visible=true;
    }
    // A second camera below the road captures actual lights and car bodywork.
    const rc=this.refCamera;
    rc.copy(c);rc.position.y=-c.position.y;
    const dir=c.getWorldDirection(this.focus);dir.y*=-1;
    rc.up.set(0,-1,0);rc.lookAt(dir.add(rc.position));rc.updateMatrixWorld();
    u.reflection.value.multiplyMatrices(rc.projectionMatrix,rc.matrixWorldInverse);
    r.setRenderTarget(this.mirror);r.render(s,rc);
    this.floor.floor.visible=this.lines.visible=true;
    if(cockpit){
      const mirror=this.rearCamera;
      mirror.position.set(car.x-2.18*Math.sin(car.a),1.25,-car.y+2.18*Math.cos(car.a));
      mirror.lookAt(car.x-15*Math.sin(car.a),1.18,-car.y+15*Math.cos(car.a));
      this.model.root.visible=false;u.wet.value=.04;
      r.setRenderTarget(this.rearRT);r.render(s,mirror);
      this.model.root.visible=true;u.wet.value=1;
    }
    r.setRenderTarget(this.screen);r.render(s,c);
    const pass=(shader,target)=>{
      this.full.material=shader;r.setRenderTarget(target);r.render(this.postScene,this.ortho);
    };
    pass(this.bright,this.glare);
    const blur=(src,swap,dest,x,y)=>{
      const u=this.spread.uniforms;u.picture.value=src.texture;
      u.stepUV.value.set(x/src.width,0);pass(this.spread,swap);
      u.picture.value=swap.texture;u.stepUV.value.set(0,y/swap.height);pass(this.spread,dest);
    };
    blur(this.glare,this.swap,this.glare,1.11,.87);
    blur(this.glare,this.swap2,this.halo,3.25,1.63);
    pass(this.final,null);
  }
}
