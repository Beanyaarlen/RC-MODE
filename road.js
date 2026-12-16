import * as T from 'three';
import {color,mesh,canvas} from './art.js';
import {isPad,dist} from './world.js';
import {clamp} from './physics.js';
const groundVertex=`
varying vec3 wp;
varying vec4 reflUV;
uniform mat4 reflection;
void main(){
  wp=(modelMatrix*vec4(position,1.)).xyz;
  reflUV=reflection*vec4(wp,1.);
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`;
const groundFragment=`
varying vec3 wp;
varying vec4 reflUV;
uniform sampler2D mirror;
uniform sampler2D asphalt;
uniform sampler2D normalTex;
uniform sampler2D shore;
uniform vec4 car;
uniform float stopLamp,wet,lightLevel;
uniform float blur;
uniform vec2 res;
uniform float tick;
float square(float x){return x*x;}
void main(){
  vec2 p=wp.xz;
  vec2 uv=p*.221;
  vec3 toEye=cameraPosition-wp;
  float range=length(toEye);
  vec3 V=toEye/range;
  vec3 albedo=texture2D(asphalt,uv).rgb;
  vec3 n1=texture2D(normalTex,uv*.77).rgb*2.-1.;
  vec3 n2=texture2D(normalTex,p*.049).rgb*2.-1.;
  float wetPatch=texture2D(asphalt,p*.018).r;
  float gloss=smoothstep(.065,.32,wetPatch*1.33);
  vec2 wiggle=n1.xy*.037+n2.xy*.0081;
  float d=length(p-car.xy);
  vec2 front=car.zw;
  vec2 rel=p-car.xy;
  float along=dot(rel,front);
  float across=dot(rel,vec2(-front.y,front.x));
  float headlights=lightLevel*(1.-smoothstep(0.,48.,along))*smoothstep(1.83,5.4,along)
    *(1.-smoothstep(.035,.255,abs(abs(across)-.79)/max(.01,along+1.3)));
  float tails=exp(-abs(along+2.64)*1.33-abs(abs(across)-.59)*2.2);
  vec2 ruv=.5+.5*reflUV.xy/reflUV.w;
  float fade=1.-smoothstep(28.,95.,range);
  vec2 distortion=wiggle*vec2(.48,1.7)*(1.46-.97*gloss)*(.38+fade);
  ruv+=distortion;
  vec3 reflection=texture2D(mirror,ruv).rgb;
  if(blur>.5){
    vec2 smear=vec2(.0018,.006)*(1.36-gloss);
    reflection=(reflection*2.+texture2D(mirror,ruv+smear).rgb+texture2D(mirror,ruv-smear).rgb
      +texture2D(mirror,ruv+smear*2.7).rgb+texture2D(mirror,ruv-smear*2.7).rgb)/6.;
  }
  float bay=0.;
  if(p.y>418. && abs(p.x)<437.){
    float pavement=texture2D(shore,vec2((p.x+512.)/1024.,(p.y-400.)/640.)).r;
    bay=(1.-smoothstep(.08,.57,pavement))*smoothstep(418.,438.,p.y)*(1.-smoothstep(384.,436.,abs(p.x)));
    if(bay>.02){
      vec2 wind=vec2(tick*.021,tick*.047);
      vec2 waves=texture2D(normalTex,p*vec2(.053,.094)+wind).rg-.5;
      waves+=texture2D(normalTex,p*vec2(.087,.139)-wind*.54).rg-.5;
      vec2 rv=ruv+waves*vec2(.038,.28);
      vec3 ripples=texture2D(mirror,rv).rgb;
      ripples+=texture2D(mirror,rv+vec2(0.,.012)).rgb;
      reflection=mix(reflection,.83*ripples+vec3(.003,.018,.035),bay);
      albedo*=1.-.94*bay;
    }
  }
  float facing=clamp(V.y+wiggle.y,0.,1.);
  float fres=pow(1.-facing,3.);
  vec2 tiles=mod(p+vec2(16.,0.),vec2(48.,40.))-vec2(24.,20.);
  float pool=exp(-dot(tiles,tiles)*.008);
  vec3 ambient=vec3(.115,.153,.23)+vec3(.11,.112,.15)*pool;
  vec3 base=albedo*(ambient+headlights*vec3(.92,1.31,1.67));
  base+=vec3(.39,.003,.012)*tails*(.06+.94*lightLevel+2.75*stopLamp)*(.47+1.7*albedo.r);
  base+=vec3(.014,.061,.12)*headlights;
  float reflectivity=(.095+.46*fres)*(.54+.55*gloss)*wet;
  vec3 c=base+reflection*reflectivity;
  float shadow=1.-smoothstep(.0,.67,length(max(abs(vec2(across,along)) - vec2(.815,1.96),vec2(0.))));
  c*=1.-shadow*.84;
  float fog=1.-exp(-max(0.,range-25.)*.004);
  c=mix(c,vec3(.018,.033,.081),fog);
  gl_FragColor=vec4(c,1.);
}`;
export function ground(scene,assets,mirror,world){
  const shore=new T.CanvasTexture(canvas(1024,640,ctx=>{
    ctx.translate(512,-400);
    ctx.fillStyle='#fff';ctx.strokeStyle='#fff';ctx.lineWidth=4;
    ctx.beginPath();
    for(const path of world.contours){
      for(let i=0;i<path.length;i++)ctx[i?'lineTo':'moveTo'](path[i][0],-path[i][1]);
      ctx.closePath();
    }
    ctx.fill('evenodd');ctx.stroke();
  }));
  shore.flipY=false;
  const u={
    shore:{value:shore},
    mirror:{value:mirror.texture},asphalt:{value:assets.asphalt},normalTex:{value:assets.normal},
    reflection:{value:new T.Matrix4()},car:{value:new T.Vector4()},stopLamp:{value:0},lightLevel:{value:1},wet:{value:1},
    blur:{value:1},res:{value:new T.Vector2()},tick:{value:0}
  };
  const floor=mesh(scene,new T.PlaneGeometry(3400,3400),new T.ShaderMaterial({uniforms:u,vertexShader:groundVertex,fragmentShader:groundFragment}));
  floor.rotation.x=-Math.PI/2;
  floor.renderOrder=-2;
  return {floor,u};
}
export function marks(scene,world){
  const pts=[],cols=[],idx=[];
  const line=color('#c8d5e5',.62),yellow=color('#ffb546',.89),stop=color('#edf7ff',.76),mint=color('#26dfff',1.35),red=color('#ff4873',1.32);
  function polygon(c,...p){
    let i=pts.length/3;
    for(const [x,y] of p){pts.push(x,.013,-y);cols.push(c.r,c.g,c.b)}
    idx.push(i,i+1,i+2,i,i+2,i+3);
  }
  function stripe(x,y,a,b,w,c=line){
    const d=Math.hypot(b-y,a-x),dx=(b-y)*w/(2*d),dy=-(a-x)*w/(2*d);
    if(d<.01)return;
    polygon(c,[x-dx,y-dy],[a-dx,b-dy],[a+dx,b+dy],[x+dx,y+dy]);
  }
  for(const s of world.edges){
    stripe(s.ax-s.rx*.73,s.ay-s.ry*.73,s.bx-s.rx*.73,s.by-s.ry*.73,.16);
  }
  for(const road of world.roads) {
    let acc=0;
    const segs=road.segs,first=road.points[0],last=road.points.at(-1);
    const closed=first[0]===last[0]&&first[1]===last[1];
    // Share a tangent at each join. This keeps the lane paint continuous
    // on the outside of a bend where individually offset strips leave gaps.
    const joins=road.points.map((_,i)=>{
      const a=segs[i-1]||(closed?segs.at(-1):segs[0]);
      const b=segs[i]||(closed?segs[0]:segs.at(-1));
      const k=1/Math.max(.5,1+a.rx*b.rx+a.ry*b.ry);
      return [(a.rx+b.rx)*k,(a.ry+b.ry)*k];
    });
    for(const [index,s] of segs.entries()) {
      const n=Math.ceil(s.len/6),a=joins[index],b=joins[index+1];
      const offset=(d,t)=>[s.ax+s.dx*t+(a[0]+(b[0]-a[0])*t)*d,
        s.ay+s.dy*t+(a[1]+(b[1]-a[1])*t)*d];
      for(let i=0;i<n;i++){
        const [x,y]=offset(0,(i+.5)/n);acc++;
        if(isPad(x,y)||world.nodes.some(([a,b,r])=>(x-a)**2+(y-b)**2<(r+3)**2))continue;
        for(let sign of [-1,1]) {
          const stroke=(d,w,c,t=1)=>stripe(...offset(d*sign,i/n),...offset(d*sign,(i+t)/n),w,c);
          stroke(.16,.115,yellow);
          if(acc%2===0){
            const lanes=road.r<13?2:3;
            for(let j=1;j<lanes;j++)stroke((road.r-2.4)*j/lanes,.153,line,.78);
          }
          stroke(road.r-2.4,.101,line);
        }
      }
    }
  }
  for(const x of world.xs)for(const y of world.ys){
    for(let s of [-1,1])for(let axis of [0,1]){
      const len=axis?(Math.abs(y)===100?16:15):(x===32?18:15);
      const p=(a,b)=>[x+s*(axis?b:a),y+s*(axis?-a:b)];
      const q=p(0,39);
      if(world.nearestRoad(...q).d>5)continue;
      const offset=axis?(x===32?19.4:16.8):Math.abs(y)===100?17.8:16.8;
      for(let k=-len+1;k<len;k+=1.12)stripe(...p(k,offset),...p(k,offset+4.13),.54,line);
      stripe(...p(.45,offset+6),...p(len-1,offset+6),.41,stop);
      for(const j of [.142,.43,.72]){
        const lane=j*len,start=offset+18;
        stripe(...p(lane,start),...p(lane,start-4.5),.32,line);
        for(let side of [-1,1])stripe(...p(lane,start-4.5),...p(lane+side*.8,start-2.45),.32,line);
      }
    }
  }
  for(let s of [-1,1])for(const r of [23,32,41]){
    const c=r===32?mint:r===23?yellow:line;
    const pt=i=>[550+s*41+r*Math.cos(i*Math.PI/64),r*Math.sin(i*Math.PI/64)];
    for(let i=0;i<128;i++)if(r!==32||i%3)stripe(...pt(i),...pt(i+1),r===32?.33:.21,c);
  }
  for(let s of [-1,1]){
    stripe(487,71*s,610,71*s,.31,red);
    for(let j=0;j<16;j++)stripe(484+j*8,74*s,488+j*8,80*s,.47,line);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));geo.setIndex(idx);
  const material=new T.ShaderMaterial({
    vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec3 col; varying vec3 wp;
      void main(){col=color;wp=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 col; varying vec3 wp;
      void main(){float d=length(wp-cameraPosition);
      gl_FragColor=vec4(col,.45*(1.-smoothstep(28.,138.,d)));}`
  });
  return mesh(scene,geo,material);
}
