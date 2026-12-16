import {acSetup,currentModel} from './a-chassis.js';
import {clamp} from './physics.js';
import {keyModes} from './steering.js';
import {cleanBindings,layouts} from './controls.js';
import {editionId,vehicleOptions,slotsFor,parkedCars} from './garage.js';
import {eventIds,career} from './career.js';
import {startingOptions} from './session.js';

export const saveKey='yoru.aoba.v1';
export {tuneFor} from './garage.js';
export function saveData(data){
  if(!data||typeof data!=='object'||!data.settings)return {};
  const o=data.settings,settings=startingOptions();
  for(const [k,v] of Object.entries(settings)){
    if(typeof v==='boolean'&&typeof o[k]==='boolean')settings[k]=o[k];
  }
  for(const [k,values] of Object.entries({
    keyboard:Object.keys(keyModes),transmission:['auto','manual','clutch'],cam:['chase','far','hood','cockpit'],
    assist:['sport','light','safe','raw'],quality:['auto','high','medium','low'],
    roadModel:[currentModel,'ac','street','street22','street21','yoru2'],layout:Object.keys(layouts),tc:['auto','on','off'],difficulty:['normal','relaxed','hard']
  }))if(values.includes(o[k]))settings[k]=o[k];
  for(const [k,max,min=0] of [['deadzone',35],['curve',225,70],['radioLevel',100],['radio',2]])
    if(Number.isInteger(o[k]))settings[k]=clamp(o[k],min,max);
  // Local tracks are object URLs scoped to the previous browser session.
  if(o.radio===3)settings.radio=0;
  settings.hazards=false;
  if(Number.isFinite(o.volume))settings.volume=clamp(o.volume);
  // Upgrade the old default once. Selecting any legacy model later sticks.
  if((o.roadModel==='street'&&!o.ac)||(o.roadModel==='ac'&&o.modelVersion!==25))settings.roadModel=currentModel;
  settings.ac=acSetup(o.ac);
  Object.assign(settings,vehicleOptions(editionId(o.edition),o));
  settings.bindings=cleanBindings(settings.layout,o.bindings);
  for(const k of Object.keys(settings.keyRates)){
    if(Number.isFinite(o.keyRates?.[k]))settings.keyRates[k]=clamp(o.keyRates[k],60,150);
  }
  const records={};
  for(const id of eventIds){
    const r=data.records?.[id];
    if(!Number.isFinite(r?.score)||r.score<0||r.score>1e8)continue;
    const trail=Array.isArray(r.trail)?r.trail.slice(0,22000):null;
    const valid=trail&&trail.length%3===0&&trail.every(n=>Number.isFinite(n)&&Math.abs(n)<10000);
    const splits=Array.isArray(r.splits)?r.splits.slice(0,200).filter(n=>Number.isFinite(n)&&n>=0):[];
    records[id]={score:r.score,trail:valid?trail:null,splits};
    if(valid&&typeof r.brakes==='string'&&r.brakes.length===trail.length/3&&/^[01]+$/.test(r.brakes))
      records[id].brakes=r.brakes;
  }
  const player=career(data.player);
  const slots=slotsFor(settings.edition,data.slots);
  const parked=parkedCars(data.parked,settings.edition,player.owned);
  return {settings,records,player,slots,parked};
}
export function readSave(){
  try{return saveData(JSON.parse(localStorage.getItem(saveKey)))}catch{return {}}
}
export const serialize=g=>JSON.stringify({v:2,settings:g.settings,records:g.records,player:g.player,slots:g.slots,parked:g.parked});
export function download(url,name){
  const link=document.createElement('a');
  link.download=name;link.href=url;link.click();
  if(url.startsWith('blob:'))setTimeout(()=>URL.revokeObjectURL(url),30000);
}
