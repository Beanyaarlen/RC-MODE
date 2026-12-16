import {Car, STEP, rad} from '../src/physics.js';
import {World} from '../src/world.js';
import {Session} from '../src/session.js';
import {cityMap} from '../map.mjs';

const city=new World(cityMap());
export function fixture(speed=80,side=1,roadModel='street') {
  const c=new Car();
  const [entry,hold,distance]=(roadModel==='ac25'?{
    60:[1417,924,31.46],
    70:[1624,1054,41.28],
    80:[1833,1181,52.28]
  }:roadModel==='ac'?{
    60:[1396,927,31.76],
    70:[1603,1061,41.94],
    80:[1811,1183,52.83]
  }:roadModel==='street'?{
    60:[1389,903,31.76],
    70:[1602,1026,41.64],
    80:[1819,1145,52.39]
  }:roadModel==='street21'?{
    60:[1404,946,33.39],
    70:[1620,1085,44.50],
    80:[1811,1200,54.97]
  }:{
    60:[1404,1080,34.4],
    70:[1620,1235,49],
    80:[1811,1379,62.8]
  })[speed];
  c.roadModel=roadModel;
  // Accelerate from rest in first, then second. Determine the start line
  // from distance travelled so that the wheel trajectories are never edited.
  for(let i=0;i<entry;i++){
    if(i===1080)c.shift(2);
    c.step(STEP,{gas:1});
  }
  return {speed,side,roadModel,entry,hold,distance,start:[29.34,-100-distance-c.y,0]};
}
export function corner(profile,scenario) {
  const {start,side,entry,hold}=scenario;
  const s=new Session(city);
  Object.assign(s.options,{keyboard:profile,roadModel:scenario.roadModel,traffic:false});
  s.start('free',start);
  const c=s.car;
  let entryY,entrySpeed,delay,metres,slip=0;
  for(let i=0;i<entry+hold+900;i++){
    if(i===1080)c.shift(2);
    if(i===entry){entryY=c.y;entrySpeed=c.kmh}
    s.step({gas:1,steer:i>=entry&&i<entry+hold?side:0});
    if(!s.touches)slip=Math.max(slip,Math.abs(c.beta/rad));
    if(i>=entry&&!delay && side*Math.atan2(c.vx,c.vy)>=2*rad){
      delay=(i+1-entry)*STEP;metres=c.y-entryY;
    }
  }
  return {profile,side,entrySpeed,delay,metres,slip,heading:c.a/rad,exitX:c.x,exitY:c.y,touches:s.touches};
}
if(process.argv[1]?.endsWith('corners.mjs')){
  const rows=[];
  for(let side of [-1,1])for(let speed of [60,70,80]){
    for(let profile of ['classic','responsive']){
      const r=corner(profile,fixture(speed,side,'ac25'));
      rows.push({profile,side,kmh:+r.entrySpeed.toFixed(2),msTo2Deg:Math.round(r.delay*1000),
        metresTo2Deg:+r.metres.toFixed(2),peakSlip:+r.slip.toFixed(1),exitHeading:+r.heading.toFixed(1),touches:r.touches});
    }
  }
  console.table(rows);
}
