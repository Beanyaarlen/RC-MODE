// Deterministic drives. Units are 360 Hz physics ticks, never wall-clock frames.
// A full steering request plus Space runs continuously through the entry.
// W stays down through the correction and the exit. No speed/pose edits.
import {freeStart} from '../src/session.js';

const oldJunctions=[
  // approach ticks, full steering ticks, initial Y, nominal entry km/h
  [870,401,-120.88,37],[1060,597,-135.16,46],[1250,670,-146.77,53],
  [1404,749,-159.72,60],[1620,830,-178.59,71],[1811,909,-197.74,80],
  [2020,1009,-221.28,90],[2155,1058,freeStart[1],96],[2320,1128,-255.36,100]
];

// Re-measured approach and steering durations for rolling starts with
// Street 2.2. The 95 km/h case still starts at the live free-roam spawn.
export const junctions22=[
  [871,396,-121.21,37],[1052,604,-135.18,46],[1238,682,-146.94,53],
  [1389,753,-159.30,60],[1623,835,-179.31,71],[1819,913,-198.73,80],
  [2042,1016,-223.40,90],[2149,1064,freeStart[1],95],[2323,1129,-255.44,100]
];

// Street 2.3. The spawn drive stays in second until the corner exit.
export const junctions=[
  [871,448,-122.69,37],[1052,512,-133.82,46],[1238,518,-143.43,53],
  [1389,568,-153.80,60],[1623,659,-173.59,71],[1819,724,-192.49,80],
  [2042,817,-216.18,90],[2221,887,freeStart[1],98],[2323,934,-246.15,100]
];

// A-Chassis uses the same road, keys and real spawn for the 99 km/h run.
export const acJunctions=[
  [871,405,-121.34,36],[1052,407,-131.56,45],[1238,463,-141.5,52],
  [1389,513,-151.82,60],[1623,598,-171.39,71],[1819,668,-189.93,80],
  [2042,762,-214.21,91],[2234,842,freeStart[1],99],[2323,881,-244.94,101]
];

// 2.5 includes distinct upshift time, boost recovery and body dynamics.
export const dynamicJunctions=[
  [860,399,-120.77,36],[1043,387,-130.99,45],[1253,461,-141.8,52],
  [1417,513,-152.99,60],[1645,599,-172.03,71],[1833,669,-189.9,80],
  [2065,768,-215.01,91],[2248,848,freeStart[1],99],[2365,889,-246.86,101]
];

export function heldTurn(index,side,overlap=0,model='street'){
  const table=model==='ac25'?dynamicJunctions:model==='ac'?acJunctions:model==='street21'?oldJunctions:model==='street22'?junctions22:junctions;
  const [entry,hold,y,speed]=table[index];
  const first=side<0?'KeyA':'KeyD',opposite=side<0?'KeyD':'KeyA';
  const correction=entry+hold;
  const events=[{i:0,down:['KeyW']}];
  const shifts=index===7?[1080]:[1080,2160,3060];
  for(const i of shifts)if(i<entry)events.push({i,shift:true});
  events.push({i:entry,down:[first,'Space']},
    {i:correction,up:['Space'],down:[opposite]},
    {i:correction+overlap,up:[first]},
    {i:correction+169,up:[opposite]});
  return {name:(model==='ac25'?'A-Chassis 2.5 ':model==='ac'?'A-Chassis ':'Street ')+speed+' km/h',speed,entry,hold,start:[freeStart[0],y,0],
    side,first,opposite,events,correction,end:correction+969,continuous:true};
}
