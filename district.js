import * as T from 'three';
import {rng,color,mesh} from './art.js';
import {makeAtlas,vSigns,hSigns} from './signs.js';
import {isCore,isPad} from './world.js';
import {landmarks} from './landmarks.js';

const fogRGB=color('#253354');
const vert=`
attribute float tile;
attribute vec3 pigment;
varying vec2 uv0;
varying float panel;
varying vec3 shade;
varying float dist;
varying vec3 wp;
void main(){
  uv0=uv;panel=tile;shade=pigment;wp=position;
  vec4 mv=modelViewMatrix*vec4(position,1.);
  dist=length(mv.xyz);
  gl_Position=projectionMatrix*mv;
}`;
const frag=`
varying vec2 uv0;
varying float panel;
varying vec3 shade;
varying float dist;
varying vec3 wp;
uniform sampler2D atlas;
uniform sampler2D wall;
uniform vec3 fogRGB;
void main(){
  vec3 color=shade;
  if(panel>-.5){
    float t=floor(panel+.5);
    vec2 cell=vec2(mod(t,8.),7.-floor(t/8.));
    vec2 xy=panel<15.5?fract(uv0):clamp(uv0,0.,1.);
    vec2 uv=(cell+.014+.972*xy)/8.;
    vec2 gx=dFdx(uv0)*.121,gy=dFdy(uv0)*.121;
    vec3 mapped=textureGrad(atlas,uv,gx,gy).rgb;
    color*=mapped;
    if(panel<15.5){
      color+=vec3(.012,.01,.035)*(1.-smoothstep(3.,25.,wp.y));
      color*=.84+.16*sin(wp.x*.59+wp.z*.47+wp.y*.023);
    }
  } else if(panel < -1.5){
    color*=vec3(.52)+texture2D(wall,uv0).rgb*1.7;
  }
  float fog=1.-exp(-max(0.,dist-23.)*.00295);
  fog+=.88*smoothstep(335.,620.,dist);
  gl_FragColor=vec4(mix(color,fogRGB,clamp(fog,0.,1.)),1.);
}`;
class Block {
  constructor(){
    this.positions=[];this.uv=[];this.rgb=[];this.tiles=[];this.indices=[];
    this.lights=[];
  }
  quad(pts,tile,tint,u=1,v=1) {
    let k=this.tiles.length;
    for(const [x,y,z] of pts){
      this.positions.push(x,z,-y);this.rgb.push(tint.r,tint.g,tint.b);this.tiles.push(tile);
    }
    this.uv.push(0,0,u,0,u,v,0,v);
    this.indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  panel(x,y,nx,ny,w,b,h,t=-1,c=white,u=1,v=1) {
    const dx=-ny*w*.5,dy=nx*w*.5;
    this.quad([[x-dx,y-dy,b],[x+dx,y+dy,b],[x+dx,y+dy,b+h],[x-dx,y-dy,b+h]],t,c,u,v);
  }
  flat(x,y,w,d,z,c,t=-1,u=1,v=1){
    this.quad([[x-w/2,y-d/2,z],[x+w/2,y-d/2,z],[x+w/2,y+d/2,z],[x-w/2,y+d/2,z]],t,c,u,v);
  }
  box(x,y,z,w,d,h,c,t=-1,u=1,v=1){
    for(let i of [-1,1]){
      this.panel(x+i*w*.5,y,i,0,d,z,h,t,c,u,v);
      this.panel(x,y+i*d*.5,0,i,w,z,h,t,c,u,v);
    }
    this.flat(x,y,w,d,z+h,c);
  }
  light(x,y,z,w,c,h=w) {this.lights.push([x,z,-y,w,h,c])}
  render(root,mat,lightsMat){
    if(this.positions.length){
      const geo=new T.BufferGeometry();
      const attribute=(name,arr,n)=>geo.setAttribute(name,new T.Float32BufferAttribute(arr,n));
      attribute('position',this.positions,3);attribute('uv',this.uv,2);attribute('pigment',this.rgb,3);attribute('tile',this.tiles,1);
      geo.setIndex(this.indices);geo.computeBoundingSphere();
      mesh(root,geo,mat);
    }
    if(!this.lights.length)return;
    const geo=new T.BufferGeometry(),positions=[],uv=[],sizes=[],colors=[],idx=[];
    for(let [x,y,z,w,h,c] of this.lights){
      let k=positions.length/3;
      for(let i=0;i<4;i++){positions.push(x,y,z);colors.push(c.r,c.g,c.b);sizes.push(w,h)}
      uv.push(0,0,1,0,1,1,0,1);idx.push(k,k+1,k+2,k,k+2,k+3);
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('dimensions',new T.Float32BufferAttribute(sizes,2));geo.setAttribute('pigment',new T.Float32BufferAttribute(colors,3));
    geo.setIndex(idx);geo.computeBoundingSphere();geo.boundingSphere.radius+=10;
    mesh(root,geo,lightsMat);
  }
}
const white=color('#ffffff'),charcoal=color('#111727'),concrete=color('#515778'),steel=color('#344162'),dark=color('#0a1021');
const lightsMat=()=>new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
  vertexShader:`
    attribute vec3 pigment;attribute vec2 dimensions;varying vec3 shade;varying vec2 vUv;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      float d=length(p.xyz);
      shade=pigment*(1.-smoothstep(25.,290.,d));vUv=uv;
      p.xy+=(uv-.5)*dimensions*min(2.,1.+d*.004);
      gl_Position=projectionMatrix*p;
    }`,fragmentShader:`
    varying vec3 shade;varying vec2 vUv;
    void main(){
      float r=length(vUv-.5)*2.;
      float v=pow(max(0.,1.-r),3.)/(1.+6.*r);
      gl_FragColor=vec4(shade*v,1.);
    }`});
export function sky(parent) {
  const s=mesh(parent,new T.SphereGeometry(910,36,22),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{fogRGB:{value:fogRGB}},
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=clip.xyww;
      }`,
    fragmentShader:`
      varying vec3 ray;uniform vec3 fogRGB;
      float hash(vec2 p){return fract(sin(dot(p,vec2(45.23,18.81)))*43758.54);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
      void main(){
        vec3 n=normalize(ray);
        float y=max(0.,n.y);
        vec3 c=mix(fogRGB*1.43,vec3(.006,.008,.039),smoothstep(0.,.68,y));
        c+=vec3(.075,.01,.056)*pow(max(0.,dot(n,normalize(vec3(.6,.083,-.8)))),5.);
        vec2 uv=n.xz/(.17+y);
        float cloud=noise(uv*3.)*.57+noise(uv*7.)*.25+noise(uv*14.)*.12+noise(uv*29.)*.06;
        c=mix(c,c*vec3(1.75,1.4,1.54),smoothstep(.32,.84,cloud)*smoothstep(.0,.32,y));
        float m=length(n-normalize(vec3(-.35,.31,-1.)));
        c+=vec3(.72,.87,1.)*(1.65*(1.-smoothstep(.033,.035,m))+.19*exp(-m*12.));
        float star=hash(floor(uv*370.));
        if(star>.9982)c+=.16*smoothstep(.12,.6,y)*(1.-cloud);
        gl_FragColor=vec4(c,1.);
      }`
  }));
  s.frustumCulled=false;s.renderOrder=-1;
}
export function district(scene,world,assets) {
  const rand=rng(91153),pick=n=>Math.floor(rand()*n);
  const atlas=makeAtlas();
  const mat=new T.ShaderMaterial({uniforms:{atlas:{value:atlas},wall:{value:assets.wall},fogRGB:{value:fogRGB}},vertexShader:vert,fragmentShader:frag,side:T.DoubleSide});
  const glow=lightsMat();
  const blocks=new Map();
  function zone(x,y,detail=false){
    const k=Math.floor(x/107)+128*Math.floor(y/107)+(detail?40000:0);
    if(!blocks.has(k))blocks.set(k,new Block());
    return blocks.get(k);
  }

  function facade(x,y,nx,ny,w,height){
    const b=zone(x,y),d=zone(x,y,true),t=pick(8),sign=pick(16);
    const p=(offset,z)=>[x-ny*offset+nx*z,y+nx*offset+ny*z];
    const face=(o,z,w,y,h,k,c=white)=>d.panel(...p(o,z),nx,ny,w,y,h,k,c);
    const neon=color(hSigns[sign][2],1.25);
    const bar=rand()*3;
    const bays=Math.round(w/5.15),bw=w/bays;
    for(let j=0;j<bays;j++){
      const o=(j+.5)*bw-w*.5;
      const kind=j===Math.floor(bays/2)?1:(sign===2?4:sign===1||sign===11?0:sign===0?3:sign===12?6:t);
      face(o,.09,bw-.15,.26,3.11,48+kind,color('#e4e7ff',.74+rand()*.44));
      face(o-.46*bw,.18,.14,.25,3.23,-1,steel);
      if(kind===0){
        for(const dd of [-.34,.34]){
          d.box(...p(o+bw*dd,.64),2.21,.32,.32,.55,color('#ff482c',2.24));
          d.box(...p(o+bw*dd,.64),2.76,.06,.06,.67,steel);
          d.light(...p(o+bw*dd,.9),2.47,2.62,color('#ff6027',.8));
        }
      }
    }
    const setback=.32+(sign%3)*.29;
    const lintel=sign%4===2?color('#383954'):charcoal;
    d.box(...p(0,setback*.48),3.35,nx?setback:w,ny?setback:w,1.41,lintel);
    face(0,setback+.015,w,3.43,.061,-1,neon);
    face(0,setback+.015,w,4.53,.061,-1,neon);
    for(let side of [-1,1]){
      face(w*.346*side,setback+.014,w*.25,4.07,.04,-1,neon);
      face(w*.346*side,setback+.014,w*.25,3.94,.04,-1,neon);
    }
    face(0,setback+.072,Math.min(w*.43,7.2),3.43,1.18,32+sign,color('#ffffff',1.76));
    d.light(...p(.0,setback+.18),3.9,w*.87,neon.clone().multiplyScalar(.22),4);
    for(let j=0;j<bays;j++){
      const o=(j+.5)*bw-w*.5;
      const awning=sign%3===0?color('#201c39'):color('#131528');
      d.box(...p(o,.86),3.18,nx?1.71:bw-.09,ny?1.71:bw-.09,.17,awning);
      face(o,1.74,bw-.11,3.19,.039,-1,neon);
      if(sign%4===1)for(let k=-3;k<=3;k++)face(o+k*bw/7,1.745,.117,3.07,.277,-1,neon);
      if(j%2===0){
        const a=p(o,1.39);
        d.flat(...a,nx?.117:2.3,ny?.117:2.3,3.17,color('#f8ecfe',1.35));
      }
    }
    if(rand()<.87){
      const gap=5+pick(4),floors=Math.floor((Math.min(height,34)-5)/gap);
      for(let i=0;i<floors;i++){
        let z=5+gap*i;
        face(0,.068,w,z,.197,-1,concrete);
        face(0,.15,w,z-.14,.16,-1,dark);
        if(i===0&&rand()<.54)face(0,.17,w,z+.03,.056,-1,neon);
      }
    }
    for(let k=0;k<(w>19?2:1);k++){
      const id=pick(16),col=color(vSigns[id][1],.82);
      const offset=(k?1:-1)*(w*.5-1.24);
      const ww=1.42+rand()*.77,hh=Math.min(height-6,6.8+rand()*6.4);
      const low=5.2+rand()*1.4;
      if(rand()<.59){
        const [sx,sy]=p(offset,1.68);
        b.box(sx,sy,low,ny?.28:ww,ny?ww:.28,hh,charcoal);
        for(let s of [-1,1])b.panel(sx-ny*s*.15,sy+nx*s*.15,-ny*s,nx*s,ww,low,hh,16+id,color('#ffffff',2.15));
        for(let j of [.15,.87])d.box(...p(offset,.59),low+hh*j,nx?1.3:.14,nx?.14:1.3,.11,steel);
        d.light(...p(offset,1.92),low+hh*.5,ww*5,col.clone().multiplyScalar(.37),hh*1.8);
      }else{
        b.panel(...p(offset,.42),nx,ny,ww,low,hh,16+id,color('#ffffff',1.82));
        d.light(...p(offset,.58),low+hh*.51,ww*4,col.clone().multiplyScalar(.24),hh*1.5);
      }
    }
    if(height>26&&rand()<.53){
      const hh=Math.min(w*.67,17);
      const variant=pick(4);
      b.panel(...p(0,.53),nx,ny,w*.71,9.8,hh,56+(variant+(nx===1?1:0))%4,color('#ffffff',1.26));
      b.panel(...p(0,.41),nx,ny,w*.73,9.56,hh+.52,-1,dark);
    }
    if(bar>1.83){
      let o=w*.5-1.6;
      d.box(...p(o,.71),.244,nx?1.24:1.72,nx?1.72:1.24,2.36,color('#752f42'));
      face(o,1.35,1.47,1.15,1.3,pick(8)%2?52:55,color('#ffffff',2.1));
      face(o,1.35,1.01,.53,.29,-1,dark);face(o+.53,1.38,.21,.81,.12,-1,neon);
    }
    if(rand()<.48){
      for(let i=0;i<2;i++){
        const o=-w*.5+i*2.4+2;
        d.box(...p(o,.43),5.73,nx?.88:1.7,ny?.88:1.7,1.13,concrete);
        for(let j=0;j<7;j++)face(o,.89,1.4,5.9+.11*j,.044,-1,charcoal);
      }
    }
  }
  function building(x,y,w,d,h,t,nx=0,ny=0){
    const b=zone(x,y);
    const lit=.68+rand()*.65;
    for(let i of [-1,1]){
      b.panel(x+i*w*.5,y,i,0,d,0,h,t,color(i>0?'#eef2ff':'#ccd9ff',lit),d/13,h/13.5);
      b.panel(x,y+i*d*.5,0,i,w,0,h,t,color(i>0?'#f4e8f5':'#bcd4ff',lit),w/13,h/13.5);
    }
    b.flat(x,y,w,d,h,steel);
    if(h>32){
      b.box(x,y,h,w*.57,d*.58,3.3,charcoal);
      const col=color(rand()<.65?'#ff2149':'#57dfff',1.4);
      if(rand()<.58){
        b.panel(x,y-d*.5-.06,0,-1,w,h-.29,.16,-1,col);
        b.panel(x+w*.5+.06,y,1,0,d,h-.29,.16,-1,col);
      }
      if(rand()<.61){
        b.box(x,y,h+3,.25,.25,h*.13,steel);b.light(x,y,h*1.13+3,4,color('#ff2449',1.46));
        b.box(x,y,h*1.13+2.8,.31,.31,.43,color('#ff1b33',2));
      }
    }
    if(nx||ny)facade(x+nx*w*.5,y+ny*d*.5,nx,ny,nx?d:w,h);
  }
  const {xs,ys}=world;
  for(let i=0;i<xs.length-1;i++)for(let j=0;j<ys.length-1;j++){
    const west=xs[i]+(xs[i]===32?18:15),east=xs[i+1]-(xs[i+1]===32?18:15);
    const south=ys[j]+(Math.abs(ys[j])===100?16:15),north=ys[j+1]-(Math.abs(ys[j+1])===100?16:15);
    const x=(west+east)*.5,y=(south+north)*.5,w=east-west,d=north-south;
    for(const s of [-1,1]){
      const vertW=(d-20)/6,horW=(w-54)/5;
      for(let k=0;k<6;k++){
        let dw=15+rand()*9,offset=6.4+rand()*1.5;
        building(x+s*(w*.5-dw*.5-offset),south+10+vertW*(k+.5),dw,vertW-.78,13+rand()**1.43*58,pick(16),s,0);
      }
      for(let k=0;k<5;k++){
        let dw=13+rand()*9;
        building(west+27+horW*(k+.5),y+s*(d*.5-dw*.5-6.94),horW-.57,dw,15+rand()**1.6*52,pick(16),0,s);
      }
    }
    for(let k of [-1,1])for(let v of [-1,1]){
      building(x+k*27,y+v*29,36+rand()*11,29+rand()*19,45+rand()*99,pick(16));
    }
    zone(x,y).flat(x,y,w-17,d-17,.171,steel,-2,27,28);
  }
  for(let i=0;i<390;i++){
    let x=rand()*2080-1040,y=rand()*1760-880;
    if(isCore(x,y)||(x>415&&x<680&&Math.abs(y)<161))continue;
    if(y< -420 && x> -380 && x<430)continue;
    const spot=world.nearestRoad(x,y);
    if(spot.d<47) continue;
    building(x,y,18+rand()*22,18+rand()*23,14+rand()**1.8*126,pick(16));
  }
  for(let s of [-1,1]){
    for(let i=0;i<24;i++){
      const x=s<0?-386:450,y=-284+i*24;
      if(world.nearestRoad(x,y).d<32||x>415&&Math.abs(y)<161) continue;
      building(x,y,19,22.5,14+rand()*47,pick(16),-s,0);
    }
    for(let i=0;i<30;i++){
      const x=-328+i*25,y=336*s;
      if(world.nearestRoad(x,y).d<34)continue;
      building(x,y,23.7,21,18+rand()*37,pick(16),0,-s);
    }
  }
  const lampPost=(x,y,nx,ny,z=8.6)=>{
    const b=zone(x,y,true);
    const col=color(nx>0||ny>0?'#a2e7ff':'#ffcab0',2.5);
    b.box(x,y,.1,.155,.155,z,steel);
    b.box(x,y,.14,.277,.28,1.29,charcoal);
    b.box(x+nx*1.61,y+ny*1.61,z,nx?3.4:.118,ny?3.4:.118,.116,steel);
    b.box(x+nx*3.06,y+ny*3.06,z-.041,nx?1.22:.45,ny?1.22:.45,.122,charcoal);
    b.flat(x+nx*3.06,y+ny*3.06,nx?1.14:.4,ny?1.14:.4,z-.119,col);
    b.light(x+nx*3.06,y+ny*3.06,z-.27,6,col.clone().multiplyScalar(.69));
    b.light(x+nx*3.06,y+ny*3.06,z-.35,7.3,col.clone().multiplyScalar(.41),.51);
  };
  for(const x of xs){
    const rw=x===32?18:15;
    for(let y=-260;y<300;y+=40){
      if(Math.abs(y%100)===0)continue;
      for(const s of [-1,1])lampPost(x+s*(rw+1.1),y,-s,0);
    }
  }
  for(const y of ys){
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      const x=xs[i]+37+j*39;
      for(const s of [-1,1])lampPost(x,y+s*(Math.abs(y)===100?17.1:16.1),0,-s);
    }
  }

  for(const x of xs)for(const y of ys)for(const s of [-1,1]){
    const rx=x===32?18:15,ry=Math.abs(y)===100?16:15;
    // Signal posts sit behind the widened inner kerbs.
    const setback=x===32?6:Math.abs(y)===100?5.5:5;
    const bx=x+s*(rx+setback),by=y+s*(ry+setback);
    if(!isCore(bx,by)||world.nearestRoad(bx,by).d<17)continue;
    const b=zone(x,y,true);
    b.box(bx,by,0,.16,.16,6.1,steel);
    b.box(bx-4*s,by,5.86,8.2,.14,.138,steel);
    b.box(bx-7*s,by,5.28,1.93,.51,.694,dark);
    for(let k=-1;k<=1;k++){
      const col=k===s?color('#39f8d7',2.3):color('#392739');
      b.panel(bx-7*s+k*.551,by-s*.267,0,-s,.39,5.45,.39,-1,col);
      if(k===s)b.light(bx-7*s+k*.551,by-s*.37,5.641,2.46,col.clone().multiplyScalar(.5));
    }
    b.panel(bx-3*s,by-s*.1,0,-s,3.5,5.16,.703,32+pick(16),white);
  }
  // The exterior of each polygon is to the right of its directed edges.
  let since=0,post=0;
  for(const s of world.edges){
    const {ax,ay,bx,by,rx,ry,len}=s;
    const isCity=s.type==='city',practice=s.type==='pad';
    const d=zone((ax+bx)*.5,(ay+by)*.5,true);
    const row=(p,h,depth)=>[p[0]+rx*depth,p[1]+ry*depth,h];
    const a=[ax,ay],b=[bx,by];
    const rect=(h,z,tint,tile=-1,depth=0)=>d.quad([row(a,h,depth),row(b,h,depth),row(b,z,depth),row(a,z,depth)],tile,tint,len/4,1);
    if(isCity){
      rect(-.04,.19,color('#7682a0'),-2);
      d.quad([row(a,.189,0),row(b,.189,0),row(b,.189,10),row(a,.189,10)],-2,color('#404864'),len/4,2.5);
      rect(.128,.155,color('#a8a3b6'),-1,-.002);
      if(len>16){
        for(let j=2;j<len-1;j+=4){
          const x=ax+s.dx*j/len+rx*.64,y=ay+s.dy*j/len+ry*.64;
          d.box(x,y,.19,.128,.128,.77,steel);
          d.box(x,y,.84,.131,.131,.058,color('#f1b579',1.1));
        }
        for(const h of [.63,.97])rect(h-.047,h,steel,-1,.64);
      }
    }else{
      rect(-.06,.59,color('#6e7392'),-2);rect(.48,.556,color('#d5ddeb'),-1,-.014);
      rect(.7,.78,steel,-1,.027);rect(.83,.887,color('#8093b3'),-1,.04);
      d.quad([row(a,.589,0),row(b,.589,0),row(b,.589,.38),row(a,.589,.38)],-1,concrete);
      for(let j=post;j<len;j+=5.7){
        const x=ax+s.dx*j/len+rx*.076,y=ay+s.dy*j/len+ry*.076;
        d.box(x,y,.585,.11,.11,.353,steel);d.box(x-rx*.13,y-ry*.13,.72,.09,.09,.15,color('#ff6b35',1.9));
      }
      post=(5.7-(len-post)%5.7)%5.7;
      since+=len;
      if(since>38&&!practice&&!(ay>343&&ay<556&&ax>-8&&ax<55)){
        const x=ax+rx*.76,y=ay+ry*.76;
        lampPost(x,y,Math.abs(rx)>.7?-Math.sign(rx):0,Math.abs(rx)<=.7?-Math.sign(ry):0,8.2);
        since=0;
      }
    }
  }
  function overhead(x,y,axis,width,tile){
    const b=zone(x,y),dx=axis?0:1,dy=axis?1:0;
    for(let s of [-1,1]){
      const a=x+s*(width+1.46)*dx,z=y+s*(width+1.46)*dy;
      b.box(a,z,.19,.268,.268,8.6,steel);
      b.box(a,z,.15,.45,.45,1.286,concrete);
      b.panel(x+s*dx*6.3,y+s*dy*6.3,dy,-dx,9.25,6.42,3.62,(s>0?tile:60),color('#ffffff',1.34));
      b.panel(x+s*dx*6.3-dy*.183,y+s*dy*6.3+dx*.183,-dy,dx,9.26,6.42,3.62,s>0?60:tile,white);
    }
    for(let h of [7.06,8.64])b.box(x-dy*.085,y+dx*.085,h,axis?.16:width*2+3,axis?width*2+3:.16,.175,steel);
  }
  overhead(32,-161,false,18,61);overhead(32,216,false,18,62);overhead(-160,-32,false,15,61);
  overhead(347,100,true,16,63);overhead(319,-100,true,16,62);overhead(-238,-300,true,15,61);
  overhead(-252,300,true,15,60);
  for(let y of [-47,238]){
    const b=zone(0,y);
    b.box(0,y,9.2,910,10.5,1.5,concrete,-2,155,1);
    b.flat(0,y,910,10.5,9.18,charcoal);
    for(let s of [-1,1]){
      b.box(0,y+s*5.31,10.3,910,.29,.5,steel);
      b.box(0,y+s*5.48,10.57,910,.068,.087,color('#faa976',1.78));
      b.box(0,y+s*5.18,11,910,.12,.15,concrete);
    }
    for(let x of xs)for(let s of [-1,1]){
      let px=x+24*s;
      let d=zone(px,y);
      d.box(px,y,.1,2.6,4.2,9.18,concrete,-2,1,3);
      d.box(px,y,7.97,4.8,8.5,1.35,concrete,-2,2,1);
      d.light(px-s*1.77,y,8,8,color('#ffb879',.74));
    }
  }
  // Stacked containers and floodlights around the practice apron.
  // Leave the southeast opening clear where Pier 6 crosses the apron.
  for(let s of [-1,1])for(let k=s>0?1:0;k<7;k++){
    const x=s>0?652:448,y=k*23-70;
    const b=zone(x,y);
    if(s>0)for(let j=0;j<1+pick(3);j++){
      const c=color(['#b63643','#285891','#226774','#b26428'][pick(4)],.76);
      b.box(x,y,3.14*j,4,19.5,3.1,c,-2,4,1);
      for(let f=-9;f<=9;f++)b.box(x-2.05,y+f,3.14*j,.11,.13,3,c);
      b.panel(x-2.16,y,-1,0,7.5,3.14*j+.7,1.67,33+pick(13),white);
    }
    if(k%2===0){
      b.box(x-s*1.5,y,0,.365,.365,18.5,steel);
      b.box(x-s*1.5,y,17.4,1.01,5.33,1.33,charcoal);
      b.panel(x-s*2.06,y,-s,0,4.86,17.55,1.04,-1,color('#ceedff',4));
      b.light(x-s*2.16,y,18,15,color('#93cbff',1.35));
    }
  }
  for(const [x,y,k] of [[190,545,1],[-352,-436,.74],[564,268,.67]]){
    const b=zone(x,y),lamp=color('#ffc4ac',2),neon=color('#ff3e5b',2.45);
    for(let s of [-1,1])for(let axis=0;axis<2;axis++){
      for(let j=0;j<28;j++){
        const w=n=>3.3+29*Math.pow(1-n/28,2.6);
        const p=(j,t)=>axis?[x+s*w(j),y+t*w(j),j*5.3*k]:[x+t*w(j),y+s*w(j),j*5.3*k];
        const beam=(a,z,d,col)=>b.quad([a,z,[z[0]+d,z[1]+d,z[2]],[a[0]+d,a[1]+d,a[2]]],-1,col);
        const tone=j%6<4?neon:lamp;
        beam(p(j,-1),p(j+1,-1),1.3,tone);beam(p(j,-1),p(j+1,1),.46,tone);
        beam(p(j,1),p(j+1,-1),.42,tone);
      }
    }
    for(const h of [78,128]){b.box(x,y,h*k,19,19,6*k,charcoal);b.box(x,y,(h+2)*k,19.3,19.3,1.8*k,lamp)}
    for(let i=0;i<12;i++)b.box(x,y,(148+i*3)*k,2.55-.13*i,2.55-.13*i,3.1*k,i%2?lamp:neon);
    b.light(x,y,185*k,27,neon);
  }
  landmarks(zone,world);
  for(const [key,b] of blocks) {
    const start=scene.children.length;
    b.render(scene,mat,glow);
    for(let i=start;i<scene.children.length;i++)scene.children[i].userData.limit=key>20000?194:560;
  }
  const train=new Block();
  for(let i=0;i<5;i++){
    const x=i*19.45;
    train.box(x,0,0,19.18,3.4,3.16,concrete);
    for(let s of [-1,1]){
      train.panel(x,s*1.71,0,s,19,.57,.16,-1,color('#47bce8',1.4));
      for(let j=-4;j<=4;j++)train.panel(x+j*2.05,s*1.72,0,s,1.44,1.03,1.26,-1,color('#bee3ff',.48+rand()*.38));
    }
  }
  const rail=new T.Group();scene.add(rail);train.render(rail,mat,glow);
  return {update(x,y,t) {
    rail.position.set(t*18%825-448,11.1,47);
    for(const obj of scene.children){
      const d=obj.userData.limit;
      if(d){const s=obj.geometry.boundingSphere;obj.visible=(s.center.x-x)**2+(s.center.z+y)**2<(s.radius+d)**2}
    }
  }};
}
