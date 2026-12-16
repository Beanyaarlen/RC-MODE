// Recorded keyboard changes, one unit = 0.4 s after the starting signal.
// An empty string coasts. The plus sign is the single upshift to second.
// Used to bake the optional ghost. No steering script runs in the game.
import {cityMap} from '../map.mjs';
import {World} from '../src/world.js';
import {Session} from '../src/session.js';
import {keyInput,mapping} from '../src/controls.js';

export const haruKeys=[
  [0,'W'],[8,'W+'],[20,''],[21,'S'],[22,'SA'],[25,'A'],[27,'W'],[28,'WA'],[30,'W'],
  [36,'SD'],[40,'D'],[42,'WD'],[45,'W'],[46,'WD'],[47,'W'],[48,'WD'],[49,'D'],
  [52,'WD'],[53,'W'],[56,'WD'],[57,'W'],[58,'WD'],[59,'SD'],[61,''],[62,'W'],
  [63,'WD'],[64,'W'],[68,'SA'],[71,'A'],[72,'WA'],[73,'W'],[74,'WA'],[75,'W'],
  [76,'SA'],[79,'W'],[80,'WA'],[86,'W'],[88,'WA'],[89,'W'],[94,'D'],[95,'SD'],
  [98,'WD'],[99,'W'],[101,'WA']
].map(([i,keys])=>({tick:i*144,shift:keys.includes('+'),
  codes:[...keys.replace('+','')].map(key=>'Key'+key)}));

// A second manual recording using A-Chassis. The times are in fixed
// physics ticks and include the single second-gear shift.
const acTicks=[
  0,1201,2854,2974,3167,3584,3895,4022,4340,5162,5767,
  6023,6514,6616,6768,6912,7113,7445,7658,8055,8213,8347,
  8511,8787,8916,9071,9249,9771,10230,10362,10522,10646,10830,
  10951,11340,11462,12400,12664,12841,13536,13663,14116,14276,14544
];
export const acHaruKeys=haruKeys.map((event,i)=>({...event,tick:acTicks[i]}));

// 2.5 ghost. Only the timestamps of real key state changes differ.
// No position, speed or heading is injected into the simulation.
const dynamicTicks=[
  0,1203,2863,2989,3166,3572,3909,4003,4324,5153,5722,
  6003,6493,6620,6777,6893,7124,7434,7656,8066,8206,8345,
  8524,8811,8905,9071,9228,9782,10224,10360,10512,10648,10847,
  10951,11331,11446,12396,12674,12838,13554,13664,14116,14276,14544
];
export const dynamicHaruKeys=haruKeys.map((event,i)=>({...event,tick:dynamicTicks[i]}));

// Alternative input replay for the hairpin. These raw events are used by
// the tests and the slow-motion video only. The race still uses haruKeys.
export function haruSlide(entry=15.5,hold=2.4,release=1,keys=haruKeys){
  const exit=entry+hold;
  const turn=exit+release;
  const start=keys.filter(e=>e.tick<entry*360);
  for(const [sec,keys] of [[entry,'WDH'],[exit,'W'],[turn,'WD'],[turn+2.4,'W'],[22.4,'WD'],[22.8,'W']]){
    start.push({tick:Math.round(sec*360),codes:[...keys].map(k=>k==='H'?'Space':'Key'+k)});
  }
  return start;
}

export function driveHaru(inspect,keys=haruKeys,until=60,world=new World(cityMap()),roadModel='street'){
  const s=new Session(world);
  s.options.roadModel=roadModel;
  s.start('haru');
  const lookup=mapping(s.options);
  let next=0,input={};
  for(let tick=-1080;tick<until*360&&!s.ended;tick++){
    if(tick===keys[next]?.tick){
      const e=keys[next++];
      if(e.shift)s.shift(s.car.gear+1);
      input=keyInput(new Set(e.codes),lookup);
    }
    s.step(input);
    inspect?.(s,tick);
  }
  return s;
}
