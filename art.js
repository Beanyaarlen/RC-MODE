import * as T from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export function rng(seed=63) {
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
}
export function canvas(w,h,draw) {
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const ctx=c.getContext('2d');draw?.(ctx,w,h);
  return c;
}
export function texture(canvas,wrap=false) {
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  if(wrap)map.wrapS=map.wrapT=T.RepeatWrapping;
  return map;
}
export function glowMap() {
  return texture(canvas(128,128,c=>{
    let g=c.createRadialGradient(64,64,0,64,64,64);
    for(let [p,a] of [[0,1],[.025,.88],[.09,.46],[.21,.22],[.49,.065],[.76,.019],[1,0]]) g.addColorStop(p,'rgba(255,255,255,'+a+')');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  }));
}
function decode(s){
  const a=atob(s),b=new Uint8Array(a.length);
  for(let i=0;i<a.length;i++) b[i]=a.charCodeAt(i);
  return b.buffer;
}
export async function loadAssets(data){
  const textures=new T.TextureLoader();
  async function jpg(name,color=true){
    const t=await textures.loadAsync('data:image/jpeg;base64,'+data[name]);
    t.wrapS=t.wrapT=T.RepeatWrapping;
    if(color)t.colorSpace=T.SRGBColorSpace;
    t.anisotropy=4;
    return t;
  }
  const fonts=Promise.all([
    document.fonts.load('800 40px Jakarta'),
    document.fonts.load('italic 800 40px Barlow'),
    document.fonts.load('700 40px Raj'),
    ...data.jp.map(async ([glyphs,str])=>{
      const unicodeRange=[...glyphs].map(ch=>'U+'+ch.codePointAt(0).toString(16)).join(',');
      const font=new FontFace('Nihon',decode(str),{weight:'900',unicodeRange});
      await font.load();document.fonts.add(font);
    })
  ]);
  const [asphalt,normal,wall]=await Promise.all([jpg('asphalt'),jpg('normal',false),jpg('wall'),fonts]);
  const hdr=new RGBELoader().parse(decode(data.environment));
  const env=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type);
  env.minFilter=env.magFilter=T.LinearFilter;env.generateMipmaps=false;
  env.wrapS=T.RepeatWrapping;env.flipY=true;env.needsUpdate=true;
  return {asphalt,normal,wall,env,glow:glowMap()};
}
export const color=(hex,light=1)=>new T.Color(hex).multiplyScalar(light);
export const basic=(hex,brightness=1,extra={})=>new T.MeshBasicMaterial({color:color(hex,brightness),...extra});
export const group=(parent,x=0,y=0,z=0)=>{
  const o=new T.Group();parent.add(o);o.position.set(x,y,z);return o;
};
export function mesh(parent,geo,mat,x=0,y=0,z=0){
  const obj=new T.Mesh(geo,mat);parent.add(obj);obj.position.set(x,y,z);return obj;
}
export function box(parent,mat,x,y,z,w,h,l,r=0) {
  return mesh(parent,r?new RoundedBoxGeometry(w,h,l,2,r):new T.BoxGeometry(w,h,l),mat,x,y,z);
}
export function cylinder(parent,mat,x,y,z,r,h,axis='x',count=40,r2=r) {
  let obj=mesh(parent,new T.CylinderGeometry(r,r2,h,count),mat,x,y,z);
  if(axis==='x')obj.rotation.z=-Math.PI/2;
  if(axis==='z')obj.rotation.x=Math.PI/2;
  return obj;
}
export function tube(parent,mat,pts,r,n=6,curved=true,loop=false) {
  const points=pts.map(p=>new T.Vector3(...p));
  const path=points.length===2?new T.LineCurve3(...points):new T.CatmullRomCurve3(points,loop);
  return mesh(parent,new T.TubeGeometry(path,points.length===2?1:Math.max(5,(points.length-1)*(curved?4:1)),r,n,loop),mat);
}
export function grid(parent,mat,rows) {
  const geo=new T.BufferGeometry(),pos=[],uv=[],indices=[];
  let n=rows[0].length;
  for(let j=0;j<rows.length;j++)for(let i=0;i<n;i++){
    pos.push(...rows[j][i]);uv.push(i/(n-1),1-j/(rows.length-1));
    if(i&&j){const t=j*n+i;indices.push(t-n-1,t-1,t,t-n-1,t,t-n)}
  }
  geo.setIndex(indices);
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
  return mesh(parent,geo,mat);
}
export function plaque(parent,mat,x,y,z,w,h,turn=0) {
  const o=mesh(parent,new T.PlaneGeometry(w,h),mat,x,y,z);o.rotation.y=turn;return o;
}
export function sprite(parent,tex,col,x,y,z,width,height=width,intensity=1) {
  const material=new T.SpriteMaterial({map:tex,color:color(col,intensity),blending:T.AdditiveBlending,transparent:true,depthWrite:false,fog:false});
  const lamp=new T.Sprite(material);parent.add(lamp);lamp.position.set(x,y,z);lamp.scale.set(width,height,1);return lamp;
}
// Flatten static meshes by material to keep the draw count independent of detail.
export function batch(root){
  root.updateWorldMatrix(true,true);
  const inv=root.matrixWorld.clone().invert(),groups=new Map(),remove=[];
  root.traverse(o=>{
    if(!o.isMesh || o.userData.dynamic || Array.isArray(o.material))return;
    if(!groups.has(o.material))groups.set(o.material,[]);
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));
    groups.get(o.material).push(g);remove.push(o);
  });
  for(const o of remove){o.removeFromParent();o.geometry.dispose()}
  for(const [mat,arr] of groups){
    const merged=mergeGeometries(arr);
    mesh(root,merged,mat);
    for(const g of arr)g.dispose();
  }
}
export const fontJP='"Nihon","Yu Gothic","Meiryo",sans-serif';
export function label(text,fg,bg,w=512,h=128,family='Raj',weight='700'){
  const tex=texture(canvas(w,h,c=>{
    if(bg){c.fillStyle=bg;c.fillRect(0,0,w,h)}
    c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';c.font=weight+' '+h*.84+'px '+family;
    c.fillText(text,w/2,h*.55,w*.94);
  }));
  return basic('#ffffff',1,{map:tex,transparent:!bg,depthWrite:!!bg});
}
