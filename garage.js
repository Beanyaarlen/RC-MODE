import {editions,editionFor} from './variants.js';
import {clamp} from './physics.js';
import {setupFor} from './chassis.js';
import {vehicleState} from './career.js';

export const editionId=id=>typeof id==='string'&&Object.hasOwn(editions,id)?id:'base';
export function tuneFor(src,id){
  const tune={...editionFor(id).tune};
  for(const [k,a,b] of [['power',85,125],['final',3.5,4.85],['grip',82,112],['lock',0,100],['angle',30,52],['bias',53,73]]){
    if(Number.isFinite(src?.[k]))tune[k]=clamp(src[k],a,b);
  }
  return tune;
}
export function vehicleOptions(id,src={}){
  const v=editionFor(id);
  return {
    edition:id,paint:Number.isInteger(src.paint)?clamp(src.paint,0,7):v.paint,
    rim:Number.isInteger(src.rim)?clamp(src.rim,0,2):v.rim,wing:typeof src.wing==='boolean'?src.wing:true,
    tune:tuneFor(src.tune,id),preset:['street','drift','grip','custom'].includes(src.preset)?src.preset:'street',
    setup:setupFor(src.setup||v.setup)
  };
}
export function slotsFor(id,slots){
  return [0,1,2].map(i=>{
    const s=slots?.[i];
    return s?.tune?{setup:setupFor(s.setup),tune:tuneFor(s.tune,id)}:null;
  });
}
function snapshot(id,values,owned,slots){
  return {...vehicleOptions(id,values),...vehicleState(values,owned),slots:slotsFor(id,slots)};
}
export function parkedCars(data,active,owned){
  const result={};
  for(const id of Object.keys(editions)){
    const item=data?.[id];
    if(id!==active&&item&&typeof item==='object')result[id]=snapshot(id,item,owned,item.slots);
  }
  return result;
}
// The active vehicle stays in the original profile fields for old saves.
// Parked cars carry their own chassis, appearance, consumables and fitted
// parts. Credits, purchased upgrades, records and input settings are shared.
export function chooseCar(g,id){
  const {settings:o,player:p,parked}=g;
  if(id!==editionId(id)||id===o.edition)return false;
  const {state,fitted,slots,...next}=parked[id]||snapshot(id,{},p.owned);
  parked[o.edition]=snapshot(o.edition,{...o,state:p.state,fitted:p.fitted},p.owned,g.slots);
  delete parked[id];
  Object.assign(o,next);
  p.state=state;p.fitted=fitted;g.slots=slots;
  return true;
}
