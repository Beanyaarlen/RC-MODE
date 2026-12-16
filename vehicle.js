import * as T from 'three';
import {clamp,mix,rad,RADIUS,LF,LR,TRACK} from './physics.js';
import {color,basic,group,mesh,box,cylinder,tube,grid,plaque,sprite,canvas,texture,batch,label,fontJP} from './art.js';

export const PAINTS=[
  ['Mutiara','#e5e7f2'],['Merah Bara','#e72944'],['Biru Aoi','#275fd2'],['Kuning Madu','#ffb128'],
  ['Hijau Nami','#0bafad'],['Ungu Senja','#8736c7'],['Grafit','#373d52'],['Hitam Sumi','#171926']
];

function finish(env,cube,tint,metal,gloss,base=1) {
  return new T.ShaderMaterial({side:T.DoubleSide,uniforms:{
    backdrop:{value:env},localSky:{value:cube},tint:{value:color(tint)},metal:{value:metal},gloss:{value:gloss},base:{value:base}
  },vertexShader:`
    varying vec3 wPos, wNorm;
    void main(){
      wPos=(modelMatrix*vec4(position,1.)).xyz;
      wNorm=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
      gl_Position=projectionMatrix*viewMatrix*vec4(wPos,1.);
    }`,
  fragmentShader:`
    uniform sampler2D backdrop;
    uniform samplerCube localSky;
    uniform float metal,gloss,base;
    uniform vec3 tint;
    varying vec3 wPos,wNorm;
    void main(){
      vec3 N=normalize(wNorm),V=normalize(cameraPosition-wPos);
      if(dot(N,V)<0.)N=-N;
      vec3 R=reflect(-V,N);
      float fres=pow(1.-clamp(dot(V,N),0.,1.),3.);
      vec3 local=textureCube(localSky,R,1.7-gloss*1.7).rgb;
      vec2 uv=vec2(atan(R.z,R.x)*.159155+.5,asin(clamp(R.y,-1.,1.))*.31831+.5);
      vec3 hdr=texture2D(backdrop,uv).rgb;
      vec3 env=local*.87+min(hdr,vec3(3.))*.125;
      env+=vec3(.12,.23,.5)*pow(max(0.,R.y),1.4);
      float low=smoothstep(-.32,.28,R.y);
      env*=.24+.76*low;
      vec3 light=vec3(.125,.155,.225);
      light+=max(0.,dot(N,normalize(vec3(-.34,1.,-.4))))*vec3(.37,.55,.84);
      light+=max(0.,dot(N,normalize(vec3(.92,.35,.29))))*vec3(.54,.108,.29);
      light+=max(0.,dot(N,normalize(vec3(-.97,.19,.21))))*vec3(.024,.30,.47);
      light+=vec3(.07,.08,.19)*sin(vec3(.32,.17,.21)*(wPos.x+wPos.z));
      float height=smoothstep(.02,.62,wPos.y);
      float horizon=pow(max(0.,1.-abs(R.y-.24)),22.);
      vec3 stripes=(vec3(.08,.34,.7)*pow(max(-R.x,0.),3.)+vec3(.82,.08,.19)*pow(max(R.x,0.),4.))*horizon;
      float sun=pow(max(0.,dot(R,normalize(vec3(-.49,.84,.22)))),64.);
      float rim=pow(max(0.,dot(R,normalize(vec3(.8,.42,-.2)))),95.);
      vec3 spec=env+(stripes*.8+vec3(.54,.82,1.)*sun+vec3(1.,.21,.31)*rim)*1.6;
      float reflectance=metal+(.95-metal)*fres;
      vec3 col=tint*light*base*(.98-fres*.5)+spec*reflectance*gloss;
      col*=.38+.62*height;
      gl_FragColor=vec4(col,1.);
    }`
  });
}

function tailLamp(){
  const tex=texture(canvas(256,256,(c,w,h)=>{
    const g=c.createRadialGradient(128,128,0,128,128,128);
    for(const [p,col] of [[0,'#940019'],[.43,'#68000c'],[.57,'#dd0312'],[.62,'#ff5537'],[.74,'#ff301f'],[.82,'#f40921'],[.91,'#7d0017'],[1,'#300008']])g.addColorStop(p,col);
    c.fillStyle=g;c.fillRect(0,0,w,h);
    c.translate(128,128);
    for(let i=0;i<56;i++){
      c.rotate(Math.PI/28);c.fillStyle='rgba(255,160,127,.62)';c.fillRect(-2,79,4,18);
      c.fillStyle='rgba(255,48,45,.24)';c.fillRect(-2,10,4,57);
    }
    for(let i=1;i<20;i++){
      c.beginPath();c.arc(0,0,6*i,0,Math.PI*2);c.strokeStyle='rgba(81,0,19,.44)';c.lineWidth=1;c.stroke();
    }
  }));
  return basic('#ffffff',2.8,{map:tex});
}
function numberPlate(){
  return basic('#ffffff',1.12,{map:texture(canvas(480,242,(c,w,h)=>{
    c.fillStyle='#e3e7e8';c.fillRect(0,0,w,h);
    c.strokeStyle='#939bab';c.lineWidth=8;c.strokeRect(5,5,w-10,h-10);
    c.fillStyle='#143734';c.textAlign='center';
    c.font='900 53px '+fontJP;c.fillText('青葉  ３３０',241,70);
    c.font='900 55px '+fontJP;c.fillText('よ',55,174);
    c.font='700 153px Raj';c.fillText('19-96',264,213,349);
    for(const x of [79,401]){c.fillStyle='#686777';c.beginPath();c.arc(x,44,8,0,Math.PI*2);c.fill()}
  }))});
}
function wheel(parent,mats,side,style){
  const {rubber,dark,metal,rim,chrome,red}=mats;
  const hub=group(parent),tire=group(hub);
  const profile=[
    [.197,.126],[.245,.128],[.278,.122],[.303,.113],[.314,.096],[.318,.069],[.318,-.069],[.313,-.099],[.287,-.12],[.256,-.125],[.2,-.125],[.197,.126]
  ];
  const tireMesh=mesh(tire,new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),52),rubber);
  tireMesh.rotation.z=side*Math.PI/2;
  function ring(p,x,r,t,m,count=48) {
    const o=mesh(p,new T.TorusGeometry(r,t,6,count),m,x*side,0,0);o.rotation.y=Math.PI/2;return o;
  }
  for(let i of [-.065,-.024,.024,.065])ring(tire,i,.317,.0018,dark);
  ring(tire,.124,.274,.0023,dark);ring(tire,.121,.285,.0017,dark);
  cylinder(tire,dark,0,0,0,.224,.16);
  cylinder(tire,metal,side*.077,0,0,.181,.017);
  cylinder(tire,dark,side*.086,0,0,.084,.026);
  ring(tire,.115,.224,.012,chrome);ring(tire,.111,.212,.009,rim);
  ring(tire,.103,.199,.011,rim);
  ring(tire,.088,.175,.003,metal);
  cylinder(tire,rim,side*.111,0,0,.071,.047);
  cylinder(tire,dark,side*.141,0,0,.039,.014);
  cylinder(tire,chrome,side*.151,0,0,.021,.004);
  const count=style===0?6:style===1?10:5;
  for(let j=0;j<count;j++){
    const p=group(tire);p.rotation.x=Math.PI*2*j/count;
    const spoke=box(p,rim,side*.124,.133,0,.03,.171,style===1?.019:.042,.004);
    spoke.rotation.z=side*.11;spoke.rotation.x=.09;
    if(style===2){let t=box(p,rim,side*.12,.143,-.026,.024,.144,.017,.003);t.rotation.x=-.24}
  }
  for(let i=0;i<5;i++){
    const a=i*Math.PI*.4;
    cylinder(tire,chrome,side*.137,.052*Math.cos(a),.052*Math.sin(a),.009,.018,'x',6);
  }
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    cylinder(tire,dark,side*.087,.155*Math.cos(a),.155*Math.sin(a),.004,.003,'x',6);
  }
  batch(tire);
  box(hub,red,side*.083,.025,.138,.047,.145,.052,.012).rotation.x=.16;
  return {hub,tire};
}
function bodywork(root,m) {
  const {paint,glass,trim,dark,carbon,rubber}=m;
  // Sections run from the front bumper to the tail. The floor of each side
  // wall is trimmed along the arch, preserving the wheel opening at full lock.
  const sections=[
    [-2.2,.721,.647],[-2.176,.785,.665],[-2.107,.835,.687],[-2.02,.856,.705],
    [-1.82,.88,.738],[-1.65,.892,.762],[-1.2,.904,.792],[-.88,.881,.817],[-.65,.869,.832],[-.24,.867,.85],
    [.36,.863,.868],[.76,.874,.891],[1,.906,.902],[1.4,.923,.92],[1.79,.914,.921],[1.99,.893,.916],[2.16,.86,.90],[2.22,.807,.886],[2.238,.775,.878]
  ];
  function sec(z) {
    let i=1;while(i<sections.length-1&&sections[i][0]<z)i++;
    let a=sections[i-1],b=sections[i],t=clamp((z-a[0])/(b[0]-a[0]));
    return [mix(a[1],b[1],t),mix(a[2],b[2],t)];
  }
  const zs=sections.map(s=>s[0]);
  for(const a of [-LF,LR]){
    for(let i=0;i<=40;i++)zs.push(a+.366*Math.cos(i*Math.PI/40));
    zs.push(a-.378,a+.378);
  }
  zs.sort((a,b)=>a-b);
  for(const s of [-1,1]){
    const skin=[],walls=[],inner=[],hood=[];
    for(const z of zs) {
      const [w,h]=sec(z);
      const d=Math.min(Math.abs(z+LF),Math.abs(z-LR));
      const arch=d<=.36601;
      const bottom=arch?.319+Math.sqrt(Math.max(0,.366**2-d*d)):.129;
      const flare=Math.exp(-d*d/.112)*.035;
      const edge=h-.062;
      const upper=Math.max(bottom+.029,edge);
      const bottomW=w+(arch?.04:-.022);
      const row=[[s*(w-.12),h+.005,z],[s*(w-.062),h-.004,z],[s*(w-.016),h-.018,z],[s*(w+.003+flare*.4),edge+.017,z],[s*(w+.013+flare*.72),upper,z]];
      skin.push(row);
      walls.push([row.at(-1),[s*(w+.016+flare*.76),mix(upper,bottom,.12),z],[s*(w+.013+flare*.95),mix(upper,bottom,.31),z],[s*(w+.009+flare),mix(upper,bottom,.54),z],[s*(w+flare*.94),mix(upper,bottom,.82),z],[s*bottomW,bottom,z]]);
      inner.push([[s*bottomW,bottom,z],[s*(bottomW-.15),bottom-.004,z]]);
      hood.push([[0,h+.032,z],[s*.28,h+.029,z],[s*(w-.215),h+.016,z],row[0]]);
    }
    grid(root,paint,skin);grid(root,paint,walls);grid(root,paint,hood);grid(root,dark,inner);
    for(const wheelZ of [-LF,LR]){
      const pts=[];
      for(let k=0;k<=28;k++){
        let a=k*Math.PI/28,z=wheelZ-.366*Math.cos(a);
        pts.push([s*(sec(z)[0]+.037),.319+.366*Math.sin(a),z]);
      }
      tube(root,paint,pts,.014,7,false);
      tube(root,dark,pts.map(([x,y,z])=>[x-.009*s,y-.011,z]),.008,5,false);
    }
    box(root,paint,s*.86,.167,.105,.113,.119,1.805,.03);
    box(root,carbon,s*.88,.106,.103,.12,.029,1.818,.008);
    // Shoulder crease, side moulding, door gaps, pulls, repeater and mirrors.
    const crease=zs.filter(z=>z>-.8&&z<1.05).map(z=>[s*(sec(z)[0]+.016),.46+z*.012,z]);
    tube(root,trim,crease,.0045,5,false);
    tube(root,trim,[[-.62,.832],[-.68,.737],[-.682,.52],[-.672,.29],[-.63,.215],[.556,.215],[.744,.301],[.802,.625],[.804,.874]].map(([z,y])=>[s*(sec(z)[0]+.014),y,z]),.0036,5,false);
    box(root,dark,s*.883,.739,.603,.017,.043,.151,.007);
    box(root,paint,s*.896,.754,.601,.014,.021,.133,.006);
    box(root,m.amber,s*.899,.653,-.718,.017,.041,.094,.008);
    const edge=zs.filter(z=>z<-.815).map(z=>[s*(sec(z)[0]-.12),sec(z)[1]+.007,z]);
    tube(root,trim,edge,.004,5,false);
    tube(root,paint,[ [s*.37,.715,-2.025],[s*.438,.765,-1.738],[s*.492,.829,-1.23],[s*.514,.851,-.83] ],.009);
    tube(root,trim,[[s*.772,.877,-.49],[s*.898,.91,-.52],[s*.95,.948,-.532]],.028);
    const mirror=box(root,paint,s*.967,.962,-.53,.201,.096,.157,.046);mirror.rotation.y=s*.22;
    box(root,trim,s*.969,.961,-.46,.177,.08,.028,.012).rotation.y=s*.2;
    box(root,glass,s*.969,.961,-.447,.159,.064,.017,.008).rotation.y=s*.2;
  }
  box(root,dark,0,.21,.06,1.41,.226,4.119,.065);
  for(const [z,sgn] of [[-2.2,-1],[2.238,1]]){
    let [w,h]=sec(z);
    const coords=[-1,-.98,-.87,-.68,-.39,0,.39,.68,.87,.98,1];
    const rows=[[.134,w-.03,-.045],[.18,w,-.01],[.264,w+.018,.002],[.429,w+.014,.005],[.5,w+.01,-.016],[h-.048,w+.012,-.003],[h-.011,w-.015,0],[h+.01,w-.115,0]];
    grid(root,paint,rows.map(([y,width,d])=>coords.map(t=>[width*t,y+(y>h-.04?.02*(1-t*t):0),z+sgn*(d-.023*t*t)])));
  }
}
function cabin(root,m){
  const {paint,glass,trim,dark}=m;
  const data=[
    [-.884,.851,.757],[-.792,.928,.734],[-.635,1.029,.71],[-.44,1.155,.675],[-.222,1.278,.643],[-.097,1.313,.637],
    [.162,1.337,.633],[.472,1.333,.632],[.675,1.302,.639],[.765,1.279,.644],[.945,1.19,.677],[1.213,1.035,.738],[1.465,.944,.79]
  ];
  function base(z){return .842+(z+.9)*.04}
  const rows=data.map(([z,h,w])=>[-1,-.964,-.88,-.64,-.3,0,.3,.64,.88,.964,1].map(t=>[w*t,h-.038*Math.pow(Math.abs(t),2.5),z+.033*t*t]));
  grid(root,glass,rows.slice(0,6));grid(root,paint,rows.slice(5,10));grid(root,glass,rows.slice(9));
  for(const i of [0,5,9,12])tube(root,trim,rows[i],i===9?.014:.011,8);
  for(const s of [-1,1]){
    const edge=data.map(([z,h,w])=>[s*w,h-.038,z+.033]);
    const bottom=data.map(([z,h,w])=>[s*(.806+.022*z),base(z),z+.018]);
    const side=edge.map((p,i)=>[p,bottom[i]]);
    grid(root,glass,side.slice(0,11));grid(root,paint,side.slice(10));
    tube(root,trim,bottom,.015,7);
    tube(root,trim,edge,.029,8);
    tube(root,paint,edge.map(([x,y,z])=>[x,y+.014,z]),.024,8);
    tube(root,dark,[[s*.654,1.285,.425],[s*.821,.89,.527]],.031,6);
    tube(root,trim,[[s*.66,1.285,.455],[s*.826,.89,.555]],.009,6);
    tube(root,dark,[[s*.678,1.149,.97],[s*.835,.927,1.018]],.021);
    const cEdge=[[s*.651,1.256,.781],[s*.679,1.158,.989],[s*.726,1.03,1.217],[s*.791,.934,1.464]];
    const cLow=[[s*.796,1.001,.984],[s*.822,.927,1.051],[s*.834,.926,1.29],[s*.835,.916,1.523]];
    grid(root,paint,cEdge.map((p,i)=>[p,cLow[i]]));
    tube(root,trim,[cEdge[0],cLow[0],cLow[1]],.011);
  }
  // Rear glass heating elements.
  for(let i=1;i<9;i++){
    let f=i/9,k=9+Math.floor(f*3),a=f*3%1;
    tube(root,m.defrost,rows[k].slice(1,-1).map((p,j)=>p.map((v,d)=>mix(v,rows[k+1][j+1][d],a)+(d===2?.002:0))),.0015,4,false);
  }
  tube(root,trim,[[.62,1.035,1.231],[.603,1.221,1.339],[.57,1.612,1.49]],.005);
  box(root,dark,.61,1.058,1.222,.047,.035,.061,.012);
}
function bumpers(root,m,lights){
  const {paint,trim,carbon,metal,chrome,rubber,dark,glass}=m;
  box(root,paint,0,.397,2.115,1.772,.359,.28,.078);
  box(root,carbon,0,.179,2.09,1.805,.131,.349,.045);
  box(root,paint,0,.293,2.169,1.788,.196,.231,.037);
  box(root,trim,0,.491,2.218,1.68,.04,.079,.017);
  box(root,paint,0,.552,2.223,1.691,.083,.105,.024);
  box(root,carbon,0,.715,2.212,1.641,.251,.124,.055);
  box(root,trim,0,.384,2.278,.62,.244,.043,.017);
  box(root,dark,0,.38,2.302,.483,.243,.018,.006);
  plaque(root,m.plate,0,.385,2.313,.433,.218);
  plaque(root,label('K A Z E','#dbe9ff',null,512,80),0,.735,2.278,.274,.043);
  plaque(root,label('R6   TWIN CAM','#f6f6f7',null,512,80),-.557,.56,2.282,.205,.033);
  cylinder(root,chrome,0,.83,2.279,.024,.008,'z',4);
  for(const s of [-1,1]){
    box(root,dark,s*.484,.717,2.254,.569,.229,.067,.031);
    for(let j=0;j<2;j++){
      const x=s*(j?.365:.616),r=j?.088:.102;
      cylinder(root,trim,x,.72,2.285,r+.012,.03,'z');
      cylinder(root,m.lens,x,.72,2.302,r+.006,.016,'z');
      const lamp=mesh(root,new T.CircleGeometry(r,48),lights.tail,x,.72,2.313);
      lamp.rotation.z=.1;
      lights.sprites.push(sprite(root,lights.glow,'#ff0526',x,.721,2.345,r*9,r*8,1.16));
    }
    box(root,m.reverse,s*.216,.679,2.279,.089,.051,.016,.008);
    box(root,m.lens,s*.861,.705,2.115,.037,.086,.163,.016);
    box(root,m.indicator,s*.702,.324,2.283,.217,.036,.018,.008);
    lights.blink.push(sprite(root,lights.glow,'#ff850b',s*.702,.324,2.319,1.1,.65,3));
    box(root,dark,s*.65,.217,2.252,.287,.088,.048,.021);
    for(let i=0;i<4;i++)box(root,trim,s*(.563+i*.052),.213,2.281,.013,.071,.009);
    // Front bumper, headlamp clusters and projector details.
    box(root,glass,s*.548,.576,-2.185,.533,.138,.077,.029).rotation.y=-s*.13;
    for(let i=0;i<2;i++){
      const x=s*(.4+i*.149);
      cylinder(root,chrome,x,.58,-2.248,.061,.049,'z');
      cylinder(root,m.head,x,.58,-2.277,.047,.015,'z');
    }
    box(root,m.head,s*.526,.633,-2.272,.436,.013,.011,.005);
    box(root,m.amber,s*.775,.559,-2.176,.094,.103,.088,.02);
    box(root,dark,s*.706,.296,-2.195,.24,.157,.086,.018);
    box(root,metal,s*.706,.302,-2.24,.141,.034,.013,.005);
    box(root,paint,s*.824,.204,-2.04,.114,.167,.321,.035);
    lights.front.push(sprite(root,lights.glow,'#96ccff',s*.502,.59,-2.32,1.2,.51,1.37));
  }
  box(root,dark,0,.557,-2.208,.49,.128,.056,.024);
  box(root,dark,0,.302,-2.19,1.069,.241,.081,.035);
  for(let i=0;i<7;i++)box(root,metal,0,.216+i*.029,-2.235,.94,.008,.013);
  box(root,paint,0,.179,-2.135,1.682,.104,.201,.028);
  box(root,carbon,0,.11,-2.157,1.773,.046,.236,.014);
  plaque(root,m.plate,-.562,.302,-2.257,.327,.166,Math.PI);
  for(let i=-2;i<3;i++)box(root,carbon,i*.155,.117,2.089,.019,.096,.394);
  for(let i=0;i<2;i++){
    const x=-.656+i*.148;
    cylinder(root,metal,x,.171,2.244,.074,.297,'z');
    cylinder(root,chrome,x,.171,2.384,.077,.038,'z');
    cylinder(root,dark,x,.171,2.404,.063,.012,'z');
    lights.jet.push(sprite(root,lights.glow,'#479cff',x,.171,2.52,.9,.7,4.2));
    lights.jet.push(sprite(root,lights.glow,'#f6ebff',x,.17,2.45,.33,.29,4));
  }
  box(root,lights.brake,0,.959,1.587,.405,.023,.039,.009);
  box(root,m.plateLED,0,.511,2.302,.195,.014,.03);
}
function spoiler(root,m){
  for(const s of [-1,1]){
    const x=s*.661;
    const a=box(root,m.paint,x,1.005,1.964,.071,.227,.143,.019);
    a.rotation.x=.28;
    box(root,m.trim,x,.926,1.938,.124,.025,.231,.011);
    const edge=box(root,m.paint,s*.844,1.124,2.021,.034,.124,.323,.014);
    edge.rotation.x=-.11;
  }
  const blade=box(root,m.paint,0,1.119,2.016,1.71,.053,.245,.025);
  blade.rotation.x=-.12;
  box(root,m.carbon,0,1.154,2.13,1.69,.018,.028,.008);
}
function interior(root,m){
  const {dark,trim,carbon,metal,rubber}=m;
  for(let s of [-1,1]){
    box(root,trim,s*.392,.732,.464,.435,.633,.132,.051).rotation.x=.17;
    box(root,carbon,s*.392,1.043,.515,.253,.176,.129,.037).rotation.x=.17;
    box(root,m.red,s*.392,.959,.431,.14,.023,.019);
  }
  box(root,rubber,0,.646,-.651,1.65,.59,.62,.035);
  box(root,dark,0,.948,-.629,1.51,.048,.39,.022);
  box(root,trim,.37,1.017,-.481,.504,.091,.244,.031);
  box(root,dark,.37,.976,-.358,.439,.133,.039,.016);
  box(root,metal,.011,.872,-.381,.242,.132,.057,.009);
  box(root,dark,.011,.872,-.341,.225,.115,.034,.005);
  for(let i=-4;i<5;i++)box(root,trim,.011,.872+i*.011,-.32,.201,.005,.006);
  for(let s of [-1,1]){
    tube(root,trim,[[s*.744,.934,-.787],[s*.642,1.28,-.108]],.037);
    box(root,rubber,s*.76,.802,-.037,.141,.109,1.232,.026);
  }
  tube(root,trim,[[.012,1.523,-.48],[.012,1.278,-.466]],.012);
  box(root,dark,.012,1.254,-.463,.212,.07,.027,.013);
  box(root,trim,.963,.958,-.463,.191,.096,.074,.023).rotation.y=.21;
  plaque(root,m.mirror,.963,.958,-.414,.15,.061,-.16);
  plaque(root,m.mirror,.012,1.254,-.44,.201,.057);
  batch(root);
  const column=group(root,.378,.773,-.257);column.rotation.x=-.22;
  const steering=group(column);
  mesh(steering,new T.TorusGeometry(.162,.016,10,52),rubber);
  cylinder(steering,trim,0,0,0,.064,.057,'z');
  cylinder(steering,metal,0,0,.031,.036,.006,'z');
  for(let i of [0,Math.PI,-Math.PI/2]){
    const p=group(steering);p.rotation.z=i;
    box(p,trim,.102,0,0,.108,.034,.019,.005);
  }
  box(steering,m.red,0,.162,0,.014,.03,.031,.004);batch(steering);
  const display=canvas(512,128),tex=texture(display);
  plaque(root,basic('#ffffff',.79,{map:tex}),.37,.989,-.332,.295,.084);
  return {steering,display,tex};
}
// Fixed body trim and optional wings are batched once per variant. Switching
// cars only swaps visibility, including on a temporary delivery vehicle.
function aero(root,m,id){
  const gt=id==='gt';
  const parts=group(root),wing=group(root);
  if(id==='base')spoiler(wing,m);
  if(gt){
    // Two swept pylons support the high GT airfoil.
    for(const s of [-1,1]){
      const x=s*.506;
      box(wing,m.carbon,x,.948,1.974,.123,.033,.212,.012);
      box(wing,m.carbon,x,1.102,2.037,.037,.352,.103,.009).rotation.x=.42;
      box(wing,m.metal,x+s*.021,1.113,2.04,.006,.245,.032,.002).rotation.x=.42;
      box(wing,m.paint,s*.902,1.269,2.083,.025,.155,.339,.012).rotation.x=-.16;
      box(wing,m.carbon,s*.917,1.26,2.097,.009,.098,.303,.004).rotation.x=-.16;
      box(parts,m.carbon,s*.895,.13,.12,.106,.053,1.77,.018);
      box(parts,m.paint,s*.928,.165,.133,.026,.044,1.767,.012);
      box(parts,m.carbon,s*.89,.128,-2.085,.069,.091,.36,.024);
    }
    box(wing,m.carbon,0,1.264,2.074,1.813,.052,.254,.026).rotation.x=-.16;
    box(wing,m.paint,0,1.298,2.188,1.807,.022,.045,.009).rotation.x=-.18;
    box(parts,m.carbon,0,.091,-2.201,1.82,.036,.272,.014);
  }else if(id==='rs'){
    // The kick-up follows the crown and taper of the trunk lid.
    const section=(y,z,w)=>[-1,-.92,-.78,-.35,0,.35,.78,.92,1].map(t=>[t*w,
      y-.035*t*t-.015*t**8,z-.038*t*t]);
    grid(wing,m.paint,[section(.934,1.91,.838),section(.961,2.007,.858),
      section(1.023,2.189,.87),section(1.044,2.248,.863),section(1.017,2.243,.863),
      section(.919,2.226,.827),section(.894,2.191,.82)]);
    tube(wing,m.carbon,section(1.045,2.25,.864),.012,8);
    for(const s of [-1,1]){
      box(parts,m.carbon,s*.918,.185,.113,.023,.071,1.75,.008);
      box(parts,m.carbon,s*.90,.123,.113,.111,.042,1.822,.014);
      for(let i=0;i<3;i++){
        box(parts,m.paint,s*.932,.187,-.6+i*.073,.009,.075,.031,.004).rotation.x=.46;
      }
      box(parts,m.carbon,s*.69,.125,-2.212,.44,.046,.247,.017);
      box(parts,m.carbon,s*.831,.146,2.111,.143,.072,.323,.013);
    }
  }
  const tag=gt?'GT':id==='rs'?'RS':'S / 6';
  plaque(parts,label(tag,gt?'#9bdcff':id==='rs'?'#fff4ae':'#ff384a',null,256,84),.659,.559,2.282,.098,.033);
  batch(parts);batch(wing);
  return {parts,wing};
}

export class Vehicle {
  constructor(scene,assets,cube) {
    this.root=group(scene);this.suspension=group(this.root);this.body=group(this.suspension);
    const shader=(...a)=>finish(assets.env,cube,...a);
    this.mat={
      paint:shader(PAINTS[0][1],.27,.91,.79),glass:shader('#0c1730',.46,.92,.32),
      trim:shader('#1f2434',.1,.46),mirror:basic('#becbf1',1.25),carbon:shader('#101421',.18,.58),
      rubber:shader('#20222a',.032,.24),dark:basic('#090b14',1,{side:T.DoubleSide}),
      metal:shader('#676878',.32,.66),rim:shader('#b7bbc8',.48,.78),
      chrome:shader('#bbbfd2',.79,1),red:shader('#d21d33',.21,.46),
      defrost:basic('#344055',.62),lens:basic('#7d0718',.82),amber:basic('#ffc35d',1.7),
      indicator:basic('#851125'),head:basic('#daeeff',5),plate:numberPlate(),plateLED:basic('#d1edff',3),reverse:basic('#a3aabd',.41)
    };
    this.lights={tail:tailLamp(),brake:basic('#a40011'),sprites:[],front:[],blink:[],jet:[],glow:assets.glow};
    bodywork(this.body,this.mat);cabin(this.body,this.mat);bumpers(this.body,this.mat,this.lights);
    batch(this.body);
    this.trims=Object.fromEntries(['base','gt','rs'].map(id=>[id,aero(this.suspension,this.mat,id)]));
    this.spoiler=this.trims.base.wing;
    this.inside=group(this.suspension);this.cabin=interior(this.inside,this.mat);
    this.wheels=[];
    this.refresh({paint:0,rim:0,wing:true});
  }
  refresh(opts) {
    this.mat.paint.uniforms.tint.value.set(PAINTS[opts.paint][1]);
    const trim=this.trims[opts.edition]||this.trims.base;
    for(const kit of Object.values(this.trims)){
      kit.parts.visible=kit===trim;
      kit.wing.visible=kit===trim&&opts.wing;
    }
    this.spoiler=trim.wing;
    if(this.wheelStyle===opts.rim)return;
    for(let w of this.wheels){
      w.hub.traverse(m=>m.geometry?.dispose());w.hub.removeFromParent();
    }
    this.wheelStyle=opts.rim;
    this.mat.rim.uniforms.tint.value.set(['#b5b8c9','#ede5d6','#b88445'][opts.rim]);
    this.wheels=[0,1,2,3].map(i=>wheel(this.root,this.mat,i%2?1:-1,opts.rim));
  }
  update(car,cockpit=false,lamps=true,hazards=false,t=0){
    const blink=hazards&&(t%.86)<.42;
    this.mat.head.color.set('#daeeff').multiplyScalar(lamps?5:.12);
    this.mat.amber.color.set('#ffab34').multiplyScalar(blink?5.5:lamps?1.28:.19);
    this.mat.indicator.color.set(blink?'#ff9617':'#7d0718').multiplyScalar(blink?5:.82);
    for(const sp of this.lights.front)sp.visible=lamps;
    for(const sp of this.lights.blink)sp.visible=blink;
    for(const sp of this.lights.jet){sp.visible=car.nitroFlow>.01;sp.material.opacity=car.nitroFlow*(.88+.12*Math.cos(t*57))}
    const body=car.activeSuspension?car.bodyMotion:null;
    this.suspension.position.y=car.spec.h-.475-(body?.heave||0);
    this.root.position.set(car.x,0,-car.y);this.root.rotation.y=-car.a;
    this.suspension.rotation.z=body?body.roll:clamp(car.ay*.0047*car.spec.rollScale,-.053,.053);
    this.suspension.rotation.x=body?body.pitch:clamp(car.ax*.0033*car.spec.rollScale,-.037,.024);
    for(let i=0;i<4;i++){
      const w=car.wheels[i],obj=this.wheels[i];
      obj.hub.position.set(w.x,RADIUS,-w.y);
      obj.hub.rotation.z=-(i%2?1:-1)*(body?w.camber:i<2?car.spec.front.camber:car.spec.rear.camber)*rad;
      obj.hub.rotation.y=-w.steer;obj.tire.rotation.x=-w.rotation;
    }
    this.mat.glass.visible=!cockpit;
    this.mat.paint.visible=!cockpit;
    this.inside.visible=cockpit;
    const brake=car.brake>.05||car.hand>.15;
    this.lights.tail.color.setScalar(brake?6.65:lamps?2.65:.24);
    this.lights.brake.color.set(brake?'#ff172c':'#490817').multiplyScalar(brake?4:.4);
    this.mat.reverse.color.setScalar(car.gear===-1?3:.17);
    for(let lamp of this.lights.sprites)lamp.material.opacity=brake?1.44:lamps?.68:.06;
    if(cockpit){
      this.cabin.steering.rotation.z=-car.steer*9;
      const c=this.cabin.display.getContext('2d');c.fillStyle='#050a11';c.fillRect(0,0,512,128);
      c.fillStyle='#ddf6ff';c.font='700 81px Raj';c.fillText(String(Math.round(car.kmh)).padStart(3,'0'),15,99);
      c.fillStyle='#ff385f';c.fillText(car.gear>0?car.gear:car.gear===-1?'R':'N',424,99);
      c.font='700 23px Raj';c.fillStyle='#86b4cf';c.fillText('KM/J',49,120);c.fillText('RPM',269,120);c.fillText(car.transmission==='auto'?'AT':'MT',431,120);
      for(let j=0;j<25;j++){c.fillStyle=car.rpm>j*310?j>=21?'#ff2952':'#36e2fb':'#193040';c.fillRect(16+j*19,5,16,18)}
      c.font='700 62px Raj';c.fillStyle=car.rpm>6800?'#ff4864':'#ddf6ff';c.fillText(Math.round(car.rpm),221,94);
      this.cabin.tex.needsUpdate=true;
    }
  }
}
