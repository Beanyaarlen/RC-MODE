import {canvas,texture,rng,fontJP} from './art.js';
// A single texture atlas for the city's procedurally drawn facade and sign art.
export const vSigns=[
 ['カラオケ','#ff0b61','ION'],['東京珈琲','#f6aa4c','ROAST'],['ゲーム','#12c8ff','PLAY'],['青葉書店','#fff2cd','BOOKS'],
 ['ネオン街','#b766ff','NEON'],['夜の市場','#fa355a','YORU'],['寿司','#ffa135','SUSHI'],['レコード','#35ebff','VINYL'],
 ['ラーメン','#ff5330','NO. 7'],['青葉電気','#36aaff','VOLT'],['高速道路','#50e5b5','BAY'],['音楽館','#ff36b4','BEAT'],
 ['たこ焼き','#ffb84f','OPEN'],['ホテル','#b090fa','LUNA'],['モーター','#ff3355','MAX'],['青葉駅','#29e6ff','AOBA']
];
export const hSigns=[
 ['NIGHTWAVE','深夜放送','#11c9ff'],['星ラーメン','HOSHI','#ff4938'],['AOBA MART','青葉市場','#70edc2'],['極速','MOTOR CLUB','#ff315c'],
 ['K I S A R A','音楽','#ae6cff'],['ホテル月','LUNA','#ff36b5'],['TOUGE','自動車','#ffbc46'],['喫茶店','KISSA','#f4d197'],
 ['P','駐車場','#238eff'],['YAMATO','大和電気','#ffa73e'],['SORA','空の旅','#69e1ff'],['寿司 銀','SUSHI','#ff4131'],
 ['ARK / 96','ゲームセンター','#ff135f'],['NISHI','西口駅','#85eaff'],['タイヤ','PIT LANE','#daed62'],['星空','HOSHIZORA','#c49aff']
];
export function makeAtlas(){
  const rand=rng(483);
  const size=2048,w=256;
  const a=canvas(size,size,c=>{
    function cell(i,draw){
      c.save();c.translate(i%8*w,Math.floor(i/8)*w);
      c.beginPath();c.rect(0,0,w,w);c.clip();draw();c.restore();
    }
    const fill=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
    function text(t,x,y,size,col,max=242,f='Raj',weight='700'){
      c.fillStyle=col;c.font=weight+' '+size+'px '+f;c.textAlign='center';c.textBaseline='middle';c.fillText(t,x,y,max);
    }
    function line(pts,col,width,close=false){
      c.beginPath();for(let p of pts)c.lineTo(...p);
      if(close){c.closePath();c.fillStyle=col;c.fill()}else{c.strokeStyle=col;c.lineWidth=width;c.stroke()}
    }
    // Each tile has four floors and four window bays. A few offices stay lit.
    for(let k=0;k<16;k++)cell(k,()=>{
      const night=['#17223c','#1e2a49','#232943','#172841','#242538','#162139','#0e1831','#19243c'];
      const tint=['#8ecbf3','#8f9fd9','#e0b894','#7bc7e3','#6e9df1','#9ea0d3','#d9b889','#82bcda'][k%8];
      fill(0,0,w,w,night[k%8]);
      for(let j=0;j<4;j++)for(let i=0;i<4;i++){
        let x=i*64,y=j*64,lit=rand()<(k%5===0?.52:.27);
        if(k%3===0){fill(x,y,64,10,'#0f192b');fill(x,y+10,64,1,'#495268')}
        if(k%4===1){fill(x,y,3,64,'#354462');fill(x+3,y,4,64,'#0d142d')}
        let off=k%3===0?2:k%3===1?10:5;
        let h=k%2===0?39:49, top=y+(64-h)*.5;
        fill(x+off-2,top-2,64-off*2+4,h+5,'#0a1220');
        fill(x+off,top,64-off*2,h,lit?tint:rand()<.28?'#152342':'#0c1327');
        if(lit){
          let g=c.createLinearGradient(0,top,0,top+h);
          g.addColorStop(0,'rgba(25,26,66,.08)');g.addColorStop(1,'rgba(25,26,66,.75)');
          fill(x+off,top,64-off*2,h,g);
          fill(x+off+3,top+3,21+rand()*12,2,'#e3f5ff');
          if(rand()>.4)fill(x+off+rand()*10,top+26,13+rand()*20,h-26,'#192039');
          if(rand()>.6) for(let k=0;k<13;k++)fill(x+off,top+3*k,64-off*2,1,'#48517d');
          fill(x+off,top,64-off*2,h,'rgba(12,20,48,'+(rand()*.58)+')');
        }
        fill(x+31,top,2,h,'#11182c');fill(x+off,top+h-2,64-off*2,1,'#43506b');
      }
    });
    for(let i=0;i<16;i++)cell(16+i,()=>{
      const [word,col,sub]=vSigns[i];
      const light=i%4===3;
      fill(0,0,w,w,'#151427');fill(11,3,w-22,w-6,light?col:'#120c22');
      if(!light){c.strokeStyle=col;c.lineWidth=3;c.strokeRect(19,6,218,244)}
      for(let j=0;j<word.length;j++){
        c.save();c.translate(128,22+(j+.5)*199/word.length);c.scale(3.5,1);
        c.shadowColor=col;c.shadowBlur=light?0:11;
        text(word[j],0,0,185/word.length,light?'#15122a':col,53,fontJP,'900');
        c.restore();
      }
      c.save();c.translate(128,235);c.scale(3,1);text(sub,0,0,19,light?'#14142a':'white',69);c.restore();
    });
    for(let i=0;i<16;i++)cell(32+i,()=>{
      const [title,sub,col]=hSigns[i];
      fill(0,0,w,w,'#121226');
      c.strokeStyle=col;c.lineWidth=6;c.strokeRect(7,9,242,238);
      fill(15,20,227,5,col);fill(15,228,227,5,col);
      c.save();c.translate(128,106);c.scale(1,1.69);
      c.shadowColor=col;c.shadowBlur=12;
      text(title,0,0,i===8?100:65,col,224,/^[A-Z]/.test(title)?'Raj':fontJP,'900');c.restore();
      text(sub,128,194,41,'#edf8ff',194,/^[A-Z]/.test(sub)?'Raj':fontJP,'900');
    });
    for(let k=0;k<8;k++)cell(48+k,()=>{
      const [brand,sub,col]=hSigns[[1,0,6,4,2,3,12,7][k]];
      fill(0,0,w,w,'#10142b');
      const back=['#94594a','#316d97','#a06832','#654c97','#6c9e8d','#9d4157','#83234a','#996c48'][k];
      if(k===0){
        const g=c.createLinearGradient(0,10,0,236);
        g.addColorStop(0,'#261122');g.addColorStop(.4,'#ffac52');g.addColorStop(1,'#462332');
        fill(6,0,244,252,g);
        for(let i=0;i<22;i++)fill(i*12,0,4,256,'#240f19');
        for(let i=0;i<5;i++)fill(0,i*58,256,6,'#532725');
        for(let i=0;i<5;i++){
          fill(4+i*50,0,47,90,'#ac1227');
          text('味の市場屋'[i],27+i*50,45,39,'#ffefcd',41,fontJP,'900');
        }
        fill(0,184,256,72,'#241321');
        for(let i=0;i<14;i++)fill(i*19,183,4,75,'#632231');
        fill(0,241,256,6,'#b74928');return;
      }
      if(k===1){
        const g=c.createLinearGradient(0,0,256,216);
        g.addColorStop(0,'#233861');g.addColorStop(.26,'#0b0d1f');g.addColorStop(.49,'#233f62');g.addColorStop(1,'#100f26');
        fill(0,0,w,w,g);
        for(let j of [1,2,3]){fill(j*63,0,4,256,'#101729');fill(j*63+4,1,1,255,'#5c7a9b')}
        fill(8,190,239,2,'#376685');fill(3,2,250,3,'#71f7ff');
        fill(119,122,4,36,'#cee2ff');fill(134,122,4,36,'#cee2ff');
        fill(3,24,250,8,'#1e2642');text('ENTRANCE',128,59,21,'#8ec5e5',87);return;
      }
      if(k===2){
        for(let i=0;i<35;i++){
          const t=48+Math.round(22*Math.cos(i*.061+.35));
          fill(0,i*7,256,7,'rgb('+t+','+(t+3)+','+(t+18)+')');
          fill(0,i*7,256,2,'#17182a');fill(0,i*7+3,256,1,'#555877');
        }
        fill(0,20,256,3,'#e4612b');fill(0,224,256,4,'#e4612b');
        text('06',128,133,73,'#ffaf5a',140);
        text('GARAGE',128,78,23,'#e3e3ef',148);return;
      }
      if(k===3||k===5){
        const fg=k===3?'#27dfff':'#ff336d';
        fill(0,0,w,w,'#0b1121');
        for(let i=0;i<3;i++){
          let x=8+i*83;
          fill(x,12,73,202,'#1f263a');fill(x+4,17,66,194,'#0f1225');
          const grad=c.createLinearGradient(0,42,0,203);
          grad.addColorStop(0,'#31135f');grad.addColorStop(1,fg);fill(x+6,44,60,159,grad);
          c.save();c.translate(x+37,98);c.scale(.54,1);
          c.beginPath();c.arc(0,0,34,0,Math.PI*2);c.fillStyle=i===1?'#fbc6a7':fg;c.fill();c.restore();
          line([[x+6,132],[x+38,88],[x+47,114],[x+65,107],[x+65,169],[x+6,169]],'#1c1243',1,true);
          text(['銀','光','速'][i],x+37,155,42,'#fff',49,fontJP,'900');
          fill(x+12,188,48,1,'#fff');fill(x+11,27,49,3,fg);
        }
        fill(0,234,256,4,fg);return;
      }
      if(k===6){
        fill(3,40,250,160,'#0d1430');
        for(let i=0;i<10;i++){
          fill(12+23*i,26,20,2,'#ff265d');fill(12+23*i,227,20,2,'#ff265d');
          fill(12+23*i,48,7,127,'#271631');
        }
        for(let i=0;i<3;i++){
          let x=i*78+13;
          fill(x,84,70,128,'#1a223f');
          fill(x+4,84,62,8,'#ff1f55');fill(x+7,105,56,48,'#29a6c0');
          for(let j=0;j<4;j++)fill(x+8+j*13,127-j*4,11,14,'#443268');
          fill(x+8,160,48,4,'#f47378');fill(x+7,181,56,30,'#0c1224');
        }
        return;
      }
      for(let j=0;j<4;j++){
        const x=j*64;
        fill(x+2,12,59,235,back);
        for(let b=0;b<3;b++){
          let y=59+b*51;
          fill(x+4,y,54,11,'#10182c');
          for(let i=0;i<10;i++){
            const h=7+rand()*19;
            fill(x+4+i*5.3,y-h,4,h,[col,'#ebdbbd','#282b42','#e0b982','#45578b'][Math.floor(rand()*5)]);
          }
        }
        fill(x+6,22,52,5,'#f7f4ea');fill(x+1,181,62,60,'#20233e');fill(x+6,188,49,38,back);
        fill(x,2,4,248,'#0a1221');fill(x+11,15,16,229,'#14173545');
      }
      fill(0,3,w,8,col);fill(0,242,w,12,'#15172b');
      if(k%2===0){fill(61,63,133,42,'#141327');text(brand,128,84,32,col,116,/^[A-Z]/.test(brand)?'Raj':fontJP,'900')}
    });
    for(let k=0;k<4;k++)cell(56+k,()=>{
      const palette=[['#210d35','#ff2159','#ffd6af'],['#0a1534','#11cfe7','#fff4d4'],['#300e37','#ff8937','#ffda6d'],['#171136','#9865ff','#f589fc']][k];
      const [bg,fg,hi]=palette;
      fill(0,0,w,w,bg);
      let g=c.createLinearGradient(0,29,0,182);g.addColorStop(0,hi);g.addColorStop(1,fg);
      c.beginPath();c.arc(150,106,82,0,Math.PI*2);c.fillStyle=g;c.fill();
      for(let i=0;i<8;i++)fill(0,102+i*11,w,1+i*.82,bg);
      const peaks=[[0,142],[37,99],[76,119],[119,63],[178,126],[204,106],[256,153],[256,256],[0,256]];
      line(peaks,bg,0,true);line(peaks.slice(0,7),fg,2);
      line([[78,118],[119,63],[149,98],[119,87],[122,97],[111,89],[87,114],[90,103]],hi,0,true);
      for(let i=0;i<8;i++)line([[0,145+i*4],[102,122+i*3],[250,139+i*6]],fg,1);
      text(['深夜','青葉','夜走','光速'][k],57,53,49,hi,92,fontJP,'900');
      text(['AKARI','AOBA','NIGHT','SORA'][k],126,196,76,hi,228);
      text(['SOUND  •  97.2 FM','PORT OF TOMORROW','DRIVE  /  1996','S K Y  L I N E'][k],128,234,20,fg,214);
    });
    for(let k=0;k<4;k++)cell(60+k,()=>{
      fill(0,0,w,w,k===3?'#1066a4':'#076456');
      c.strokeStyle='#ecffff';c.lineWidth=5;c.strokeRect(6,6,244,244);
      text(['市街地','湾岸線','青葉港','練習場'][k],126,78,72,'white',213,fontJP,'900');
      text(['CHUO','BAY LOOP','AOBA PORT','DRIFT PARK'][k],128,143,39,'white',224);
      line([[128,226],[128,176],[111,196],[128,176],[145,196]],'white',7);
    });
  });
  return texture(a);
}
