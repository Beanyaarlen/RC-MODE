import {cityMap} from '../map.mjs';
import {World} from '../src/world.js';
import {Session, freeStart} from '../src/session.js';
import {angle,rad,STEP} from '../src/physics.js';
import {readSteer} from '../src/steering.js';

const world=new World(cityMap());
const ticks=seconds=>Math.round(seconds/STEP);
// Entry and key times are fixed, not triggered by a car's pose. Each pair
// starts from rest at the same point. Higher speeds need a longer approach.
export const approaches=[
  {name:'Chuo-dori',start:[29.34,-203.4,0],entry:1811,brake:.55,turn:3.20,speed:80},
  {name:'Jelajah',start:freeStart,entry:2070,brake:.55,turn:3.70,speed:92},
  {name:'Sakura',start:[-160,75,Math.PI],entry:2520,brake:1.75,turn:3.82,speed:108},
  {name:'Ginza',start:[32,-196,0],entry:3420,brake:2.70,turn:4.68,speed:136}
];

// Test fixtures only. The game reads pedals and steering axes independently.
// Move the steering input across the handbrake tap, including an entry
// where the throttle is already open before any steering is applied.
export const brakeFirst=[
  {...approaches[0],brake:.45,pull:.45,hand:.65,gas:.65,lead:.33,turn:3.34},
  {...approaches[1],brake:.50,pull:.50,hand:.70,gas:.70,lead:.50,turn:3.84},
  {...approaches[2],brake:1.10,pull:1.10,hand:1.30,gas:1.30,lead:1.22,turn:4.17},
  {...approaches[3],brake:1.55,pull:1.55,hand:1.75,gas:1.75,lead:1.82,turn:5.22}
];

// New start lines at the same intersections and fixed turn durations for
// Street. The original fixtures are kept for historical recordings.
export const streetBrakeFirst22=brakeFirst.map((a,i)=>({
  ...a,start:[[29.34,-196.73,0],[29.34,-223.17,0],[-160,69.09,Math.PI],[32,-186.83,0]][i],
  turn:[2.7694,2.9861,3.525,4.3528][i]
}));
export const streetOverlap22=approaches.map((a,i)=>({
  ...a,start:[[29.34,-191.67,0],[29.34,-219.9,0],[-160,62.5,Math.PI],[32,-180.17,0]][i],
  turn:[2.4972,2.7889,3.0361,3.7889][i]
}));
// Street 2.3 finishes on the same roads with a shorter steering input.
export const streetBrakeFirst=brakeFirst.map((a,i)=>({
  ...a,start:[[29.34,-190.69,0],[29.34,-217.61,0],[-160,64.52,Math.PI],[32,-183.76,0]][i],
  turn:[788,879,1077,1414][i]/360
}));
export const streetOverlap=approaches.map((a,i)=>({
  ...a,start:[[29.34,-187.64,0],[29.34,-216.06,0],[-160,62.29,Math.PI],[32,-180.16,0]][i],
  turn:[709,826,1037,1374][i]/360
}));
// The A-Chassis pedal ramps start and release independently. Match entry
// speed and aim for the centre line with separate or overlapping pedals.
export const acBrakeFirst=brakeFirst.map((a,i)=>({
  ...a,start:a.start.map((x,k)=>k===1?[-190.9,-219.82,72.28,-203.3][i]:x),
  turn:[789,905,1140,1561][i]/360
}));
export const acOverlap=approaches.map((a,i)=>({
  ...a,start:a.start.map((x,k)=>k===1?[-186.94,-215.98,63.51,-183.32][i]:x),
  turn:[702,826,1184,1549][i]/360
}));
// Match the same four entries with the 2.5 driveline. Each row is
// acceleration ticks, elapsed steering ticks and start position on the road.
function timed(rows,timing){
  return rows.map((a,i)=>{
    const [entry,duration,y]=timing[i];
    return {...a,entry,turn:duration/360,start:[a.start[0],y,a.start[2]]};
  });
}
export const dynamicBrakeFirst=timed(brakeFirst,[[1833,786,-191.45],[2086,905,-219.65],[2574,1148,76.01],[3485,1560,-206.66]]);
export const dynamicOverlap=timed(approaches,[[1833,698,-187.39],[2086,822,-215.55],[2574,1273,65.24],[3485,1693,-185.31]]);
export function sequence(approach,side=-1,changes={}){
  const a={lead:.10,counter:.5,...approach,side,...changes};
  const {entry,lead,brake,turn,counter,pull=0,hand=brake,gas=brake}=a;
  const first=a.side<0?'KeyA':'KeyD',opposite=a.side<0?'KeyD':'KeyA';
  const events=[{i:0,down:['KeyW']}];
  for(const i of [1080,2160,3060])if(i<entry)events.push({i,shift:true});
  events.push(
    {i:entry,up:['KeyW'],down:['KeyS']},
    {i:entry+ticks(brake),up:['KeyS']},
    {i:entry+ticks(pull),down:['Space']},
    {i:entry+ticks(hand),up:['Space']},
    {i:entry+ticks(gas),down:['KeyW']},
    {i:entry+ticks(lead),down:[first]},
    {i:entry+ticks(turn),down:[opposite]},
    {i:entry+ticks(turn+(a.overlap??0)),up:[first]},
    {i:entry+ticks(turn+counter),up:[opposite]}
  );
  return {...a,first,opposite,events:events.sort((a,b)=>a.i-b.i),
    correction:entry+ticks(turn),end:entry+ticks(turn+3.3)};
}

export function replay(scenario,enabled=true,options={}){
  const s=new Session(world);
  Object.assign(s.options,{traffic:false,driftAssist:enabled},options);
  const {start,side,entry,events,correction,end}=scenario;
  s.start('free',start);
  const c=s.car,held=new Set();
  let cursor=0,peak=0,spin=false,speed,slip,course,exit,yawTime,settled,contact=false;
  let slipAfter=0,heading=0,front=0,handSpeed,hitBeforeCorrection=false;
  const track=()=>side*angle(Math.atan2(c.vx,c.vy)-start[2])/rad;
  for(let i=0;i<end;i++){
    if(i===entry)speed=c.kmh;
    if(i===correction){
      hitBeforeCorrection=contact;
      course=track();slip=-side*c.beta/rad;heading=side*angle(c.a-start[2])/rad;
    }
    while(events[cursor]?.i===i){
      const e=events[cursor++];
      if(e.shift)c.shift(c.gear+1);
      if(e.down?.includes('Space'))handSpeed=c.kmh;
      for(const k of e.up||[])held.delete(k);
      for(const k of e.down||[])held.add(k);
    }
    const steer=readSteer(held,s.options.keyboard==='classic');
    s.step({steer,gas:+held.has('KeyW'),hand:+held.has('Space'),brake:+held.has('KeyS')});
    contact||=c.contact;
    if(!contact){
      peak=Math.max(peak,Math.abs(c.beta/rad));
      spin||=c.u<-.25||Math.abs(c.beta/rad)>69;
    }
    if(i>=correction){
      const t=(i+1-correction)*STEP;
      if(!yawTime&&side*c.r<=0)yawTime=t;
      if(!settled&&Math.abs(c.beta/rad)<4)settled=t;
      if(i<correction+ticks(.22))front=Math.max(front,-side*c.steer/rad);
      if(i===correction+ticks(1))slipAfter=Math.abs(c.beta/rad);
      if(i===correction+ticks(2))exit=track();
    }
  }
  return {speed,handSpeed,hitBeforeCorrection,heading,course,slip,peak,front,yawTime,settled,slipAfter,exit,
    end:track(),x:c.x,y:c.y,spin,contact,hits:s.touches,points:s.drift.score,duration:s.drift.longest};
}

if(process.argv[1]?.endsWith('drift.mjs')){
  const rows=[];
  const round=n=>Number.isFinite(n)?Number(n.toFixed(2)):'—';
  for(const approach of dynamicBrakeFirst)for(const side of [-1,1])for(const enabled of [false,true]){
    const r=replay(sequence(approach,side),enabled);
    const before=value=>r.hitBeforeCorrection?'hit':round(value);
    rows.push({name:approach.name,side,mode:enabled?'A-Chassis':'tanpa bantuan drift',kmh:round(r.speed),handKmh:round(r.handSpeed),
      nose:before(r.heading),travel:before(r.course),slip:before(r.slip),
      settle:r.contact||r.spin?'—':round(r.settled),exit:r.contact||r.spin?'—':round(r.end),
      contact:r.contact,spin:r.spin,points:r.points});
  }
  console.table(rows);
}
