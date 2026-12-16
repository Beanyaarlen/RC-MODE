import {currentModel,acBoostGoal,acEngineTorque,acBoostBar,acEngine} from './a-chassis.js';
import {speedAt,clamp,RPM} from './physics.js';
import {buildSpec,blends,limits} from './chassis.js';
import {range,segmented} from './ui.js';

// The garage samples the same torque and pressure functions as the driver.
// Full throttle, settled boost, no nitro. Road speed assumes no tyre slip.
export function dynoPoint(rpm,gear,tune,spec,state){
  const boost=acBoostGoal(rpm,1);
  const torque=acEngineTorque(rpm,boost,spec.boost)*tune.power*.01*spec.torque*
    (1-.32*clamp((48-state.engineHealth)/48))*blends[state.blend].power;
  return {torque,power:torque*rpm/RPM/1000,bar:acBoostBar(boost,spec.boost),
    speed:speedAt(gear,tune.final,rpm,spec.ratios),
    next:gear<spec.last?rpm*spec.ratios[gear+2]/spec.ratios[gear+1]:null};
}
const n=x=>Math.round(x);
const fmt=x=>x.toFixed(2).replace('.',',');
export function enginePlot(g){
  const {settings:o,player:p}=g;
  const spec=buildSpec(o.setup,p.fitted,p.state,o.edition);
  const rpm=g.dynoRPM||acEngine.peakRPM,gear=clamp(Number(g.dynoGear)||2,1,spec.last);
  const at=r=>dynoPoint(r,gear,o.tune,spec,p.state);
  const hi=acEngine.redline,lo=1000,peak=at(acEngine.peakRPM);
  const cap=Math.ceil(peak.torque/100)*100;
  const x=r=>33+312*(r-lo)/(hi-lo),y=v=>118-109*v/cap;
  const torque=[],power=[];
  for(let r=lo;r<=hi;r+=50){
    const pt=at(r);
    torque.push(x(r).toFixed(2)+','+y(pt.torque).toFixed(2));
    power.push(x(r).toFixed(2)+','+y(pt.power).toFixed(2));
  }
  const q=at(rpm),px=x(rpm);
  const steps=Array.from({length:cap/100+1},(_,i)=>i*100);
  const values=[[n(q.torque),'Nm','torque'],[n(q.power),'kW','power'],[fmt(q.bar),'bar','']];
  return `<div class="dyno-readings">${values.map(([v,u,c])=>`<span class="${c}"><b>${v}</b> ${u}</span>`).join('')}</div>
  <svg class="dyno-plot" viewBox="0 0 360 145" role="img" aria-label="Kurva torsi dan daya mesin pada gas penuh">
    ${steps.map(t=>`<path d="M33 ${y(t)}h312" class="dyno-grid"/><text x="24" y="${y(t)+4}" text-anchor="end">${t}</text>`).join('')}
    ${[1000,3000,5000,7000].map(t=>`<text x="${x(t)}" y="138" text-anchor="middle">${t}</text>`).join('')}
    <polyline class="dyno-line torque" points="${torque.join(' ')}"/>
    <polyline class="dyno-line power" points="${power.join(' ')}"/>
    <path d="M${px} 7V119" stroke="#fff" stroke-opacity=".74" stroke-dasharray="3 3"/>
    <circle class="torque" cx="${px}" cy="${y(q.torque)}" r="4"/>
    <circle class="power" cx="${px}" cy="${y(q.power)}" r="4"/>
  </svg>
  <div class="dyno-road"><span>Gigi ${gear} <b>${n(q.speed)} km/j</b></span><span>${q.next===null?'Gigi tertinggi':'Ke gigi '+(gear+1)+' <b>'+n(q.next)+' rpm</b>'}</span></div>`;
}
export function motorSetup(g){
  if(g.settings.roadModel!==currentModel)return `<p class="sub">Kurva mesin, kopling, dan turbo dinamis tersedia pada A-Chassis 2.5.</p>
    <button class="chip" data-action="pick:roadModel:ac25">Aktifkan A-Chassis 2.5</button>`;
  const top=g.player.fitted.gearbox>=2?7:6;
  const gears=Object.fromEntries(Array.from({length:top},(_,i)=>[i+1,i+1]));
  const gear=clamp(Number(g.dynoGear)||2,1,top);
  const id='gear'+gear,[,min,max,step]=limits[id];
  return `<div class="tuning dyno-wrap"><div class="dyno">
    <div class="dyno-label"><b>Kurva mesin</b><span>Gas penuh · tanpa nitro</span></div>
    <div id="dyno-output">${enginePlot(g)}</div>
    ${range('dynoRPM','Simulasi rpm',1000,7650,50,g.dynoRPM||4600,' rpm')}
    ${segmented('dynoGear',gears,gear)}
  </div>
  ${range(id,'Rasio gigi '+gear,min,max,step,g.settings.setup[id],'','Mengubah rasio di Sasis secara langsung')}
  ${range('final','Rasio final',3.5,4.85,.05,g.settings.tune.final,'','Mengubah rasio final di Performa secara langsung')}
  <p class="sub">Laju tanpa selip. Penggeser rasio langsung mengubah setelan mobil.</p></div>`;
}
