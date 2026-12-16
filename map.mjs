import geom from 'polygon-clipping';
import {CatmullRomCurve3,Vector3} from 'three';

const xs=[-352,-160,32,224,416],ys=[-300,-100,100,300];
const round=n=>Math.round(n*1000)/1000, pt=(x,y)=>[round(x),round(y)];
// A symmetric steering ramp at each end of a bend. The chord is held
// fixed, so adjacent straights meet at the requested position and tangent.
function bend(azimuth,turn,radius,n=Math.max(8,Math.ceil(Math.abs(turn)*radius/4.2))){
  const ramp=.16,points=[];
  const phase=t=>t<ramp?t*t/(2*ramp):t>1-ramp?1-ramp-(1-t)**2/(2*ramp):t-ramp/2;
  let x=0,y=0;
  for(let i=0;i<n;i++){
    const a=azimuth+turn*phase((i+.5)/n)/(1-ramp);
    x+=Math.sin(a);y+=Math.cos(a);points.push([x,y]);
  }
  const k=2*radius*Math.sin(Math.abs(turn)/2)/Math.hypot(x,y);
  return points.map(([a,b])=>[a*k,b*k]);
}

// North of Hibiki. The two ends are road graph nodes on Kita East and
// Bay Loop. Bearings are clockwise from north, radii and distances in m.
function haruPass(){
  const deg=Math.PI/180;
  let x=224,y=300,a=0;
  const points=[[x,y]];
  function straight(distance){
    x+=Math.sin(a)*distance;y+=Math.cos(a)*distance;
    points.push(pt(x,y));
  }
  function turn(degrees,radius){
    const arc=bend(a,degrees*deg,radius);
    for(const [dx,dy] of arc)points.push(pt(x+dx,y+dy));
    x+=arc.at(-1)[0];y+=arc.at(-1)[1];a+=degrees*deg;
  }
  straight(43);turn(-90,49);
  straight(30);turn(180,51);
  straight(16);turn(45,74);
  straight(50);turn(-45,74);
  turn(-130,53);
  const exitRadius=62;
  straight((x-286-exitRadius*(1-Math.cos(a)))/-Math.sin(a));
  turn(40,exitRadius);
  straight(610-y);
  return points;
}

export function cityMap() {
  const shapes=[],roads=[],nodes=[],lines=[];
  function shape(points) { shapes.push([[...points,points[0]]]); }
  function circle(x,y,r,n=24) {shape(Array.from({length:n},(_,i)=>pt(x+r*Math.cos(i*2*Math.PI/n),y+r*Math.sin(i*2*Math.PI/n))))}
  function road(name,path,width,curved=false,closed=false){
    let points=path;
    if(curved) {
      const curve=new CatmullRomCurve3(path.map(([x,y])=>new Vector3(x,y,0)),closed);
      points=curve.getSpacedPoints(Math.ceil(curve.getLength()/6)).map(p=>pt(p.x,p.y));
      if (closed) points.pop();
    }
    const r=width/2;
    const offset=(i,d)=>{
      const [x,y]=points[i],count=points.length;
      const [a,b]=points[i===0?(closed?count-1:0):i-1], [c,e]=points[i===count-1?(closed?0:i):i+1];
      const s=d/Math.hypot(c-a,e-b);
      return pt(x-(e-b)*s,y+(c-a)*s);
    };
    const sides=[-1,1].map(s=>points.map((p,i)=>offset(i,s*r)));
    if(closed){
      const area=p=>Math.abs(p.reduce((v,[x,y],i)=>v+x*p[(i+1)%p.length][1]-y*p[(i+1)%p.length][0],0));
      sides.sort((a,b)=>area(b)-area(a));
      shapes.push(sides.map(edge=>[...edge,edge[0]]));
      points.push(points[0]);
    } else shape(sides[0].concat(sides[1].reverse()));
    roads.push({name,points,r});
  }
  const vWidth=x=>x===32?36:30, hWidth=y=>Math.abs(y)===100?32:30;
  xs.forEach((x,i)=>road(['Kita West','Sakura','Chuo-dori','Hibiki','Port Line'][i],[[x,-300],[x,300]],vWidth(x)));
  ys.forEach((y,i)=>road(['Kaigan','Akari','Ginza Lane','Kita East'][i],[[-352,y],[416,y]],hWidth(y)));
  const ring=[
    [32,593],[286,610],[450,564],[583,475],[715,411],[790,285],[775,100],[734,-57],[759,-224],[702,-386],[535,-494],[311,-508],
    [123,-593],[-86,-612],[-276,-524],[-450,-538],[-601,-455],[-707,-277],[-697,-100],[-743,70],[-695,228],[-549,320],[-497,468],[-356,580],[-158,618]
  ];
  road('Bay Loop',ring,32,true,true);
  const connections=[
    ['Kita Tunnel',[[32,300],[32,417],[9,498],[32,593]]],
    ['Nishi Link',[[-352,-100],[-441,-100],[-521,-176],[-593,-181],[-642,-117],[-697,-100]]],
    ['Yume Link',[[-352,300],[-437,300],[-549,320]]],
    ['South Line',[[-160,-300],[-160,-390],[-87,-479],[-86,-612]]],
    ['Terminal 3',[[224,-300],[224,-371],[291,-436],[311,-508]]],
    ['East Line',[[416,100],[615,100],[775,100]]],
    ['Pier 6',[[416,-100],[606,-100],[670,-78],[734,-57]]],
    ['Mizu Pass',[[-352,-300],[-401,-317],[-454,-400],[-528,-398],[-601,-455]]],
    ['Sora Link',[[416,300],[452,379],[544,405],[583,475]]]
  ];
  for(const [name,points] of connections) {
    road(name,points,28,true);
    for(const p of [points[0],points.at(-1)]) {circle(...p,23.5,32); nodes.push([...p,24])}
  }
  const pass=haruPass();
  road('Haru Pass',pass,24);
  for(const p of [pass[0],pass.at(-1)]){circle(...p,22,36);nodes.push([...p,23])}
  for(const x of xs) for(const y of ys) {
    const w=vWidth(x)/2, h=hWidth(y)/2;
    const radius=x===32?18:Math.abs(y)===100?16:13;
    const corner=bend(-Math.PI/2,Math.PI/2,radius,14);
    circle(x,y,Math.max(w,h),32);
    for(const sx of [-1,1]) for(const sy of [-1,1]){
      if ((x===xs[0]&&sx<0)||(x===xs.at(-1)&&sx>0)||(y===ys[0]&&sy<0)||(y===ys.at(-1)&&sy>0))continue;
      const pts=[[x,y],[x+sx*(w+radius+1),y]];
      pts.push(pt(x+sx*(w+radius),y+sy*h));
      for(const [dx,dy] of corner)pts.push(pt(x+sx*(w+radius+dx),y+sy*(h+dy)));
      pts.push([x,y+sy*(h+radius+1)]);shape(pts);
    }
    nodes.push([x,y,Math.max(w,h)+6]);
  }
  // Paved waterfront area for figure-eights. Open to the city and ring via two roads.
  shape([[454,-114],[646,-114],[646,114],[454,114]]);
  const union=geom.union(...shapes);
  if(union.length!==1) throw Error('Jaringan jalan terputus');
  const contours=union[0].map(r=>r.map(([x,y])=>pt(x,y)).filter((p,i,a)=>!i||Math.hypot(p[0]-a[i-1][0],p[1]-a[i-1][1])>.002));
  return {xs,ys,roads,contours,nodes,ring};
}
if(process.argv[1]?.endsWith('map.mjs')){
  const c=cityMap();
  console.log(c.roads.map(r=>[r.name,r.points.length]),c.contours.map(p=>p.length));
  console.log(c.contours.map(p=>p.slice(0,3)));
}
