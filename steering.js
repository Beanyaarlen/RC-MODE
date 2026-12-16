import {acAxis,hasAC} from './a-chassis.js';
import {powerSlide,transfer,isStreet,hasRoadGrip,isSharp} from './road-control.js';

// Digital driver controls. Tyre forces, torque and body integration stay in Car.
// All times are seconds of simulation, independent of rendering frequency.
const clip=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const lerp=(a,b,f)=>a+(b-a)*f;
export const keyboardProfiles={
  soft:{name:'Halus',turn:75,release:90,opposite:80},
  responsive:{name:'Responsif',turn:100,release:100,opposite:100},
  fast:{name:'Cepat',turn:135,release:120,opposite:125},
  classic:{name:'Klasik',turn:100,release:100,opposite:100}
};
export const keyRates=id=>{
  const {turn,release,opposite}=keyboardProfiles[id]||keyboardProfiles.responsive;
  return {turn,release,opposite};
};
export function steeringTime(speed,rates,mode='turn'){
  if(mode==='opposite')return .079*100/rates.opposite;
  if(mode==='release')return .133*100/rates.release;
  return (.158+.087*clip((speed-13)/21))*100/rates.turn;
}
export function keyAxis(value,direction,speed,rates,dt){
  const opposite=value*direction<0;
  if(opposite){
    // Get through the centre quickly, then build the new angle progressively.
    const time=steeringTime(speed,rates,'opposite');
    const crossing=Math.abs(value)*time;
    if(dt<crossing)return value+direction*dt/time;
    value=0;dt-=crossing;
  }
  const step=dt/steeringTime(speed,rates,direction?'turn':'release');
  return value+clip(direction-value,-step,step);
}
export function readSteer(keys,classic=false){
  // A Set retains keydown order. A partial overlap during a switch should
  // start the new turn immediately and key repeat must not change priority.
  let dir=0;
  for(const code of keys){
    if(code==='KeyA'||code==='ArrowLeft'){
      if(classic&&dir>0)return 0;
      dir=-1;
    }
    if(code==='KeyD'||code==='ArrowRight'){
      if(classic&&dir<0)return 0;
      dir=1;
    }
  }
  return dir;
}

// Estimate the front slip angle for the requested change in direction. Feed
// back the actual yaw and the forces measured at the rear contact patches.
// This function returns a rack angle, never a rotation or velocity for the car.
function rackForYaw(car,align,geometry,desired,feedback,frontLoad,maxDemand){
  const {frontArm,rearArm,inertia,frontStiffness}=geometry;
  const rearForce=car.wheels[2].latForce+car.wheels[3].latForce;
  const frontForce=(rearArm*rearForce+inertia*(desired-car.r)*feedback)/frontArm;
  // Invert the rising side of the tyre curve, keeping a margin before sliding.
  const demand=clip(frontForce/frontLoad,-maxDemand,maxDemand);
  const alpha=Math.sign(demand)*1.6/frontStiffness*(1-Math.sqrt(1-Math.abs(demand)));
  return align+alpha;
}
export function cornerAngle(car,speed,align,rate,limit,pressed,geometry){
  const {rearArm}=geometry;
  const input=car.steering;
  const v=Math.max(speed,6.2);
  const stable=car.assist==='safe';
  const yaw=(stable?8.78:9.45)*input/v;
  const beta=rearArm*yaw/v-(stable?.092:.121)*input;
  const feedback=pressed?4.2:2.67;
  const desired=lerp(rate,yaw,pressed?.69:.75)+clip(feedback*(car.beta-beta),-.83,.83);
  const wheels=car.wheels;
  const frontLoad=Math.max(3000,wheels[0].load+wheels[1].load);
  const dynamic=clip(rackForYaw(car,align,geometry,desired,pressed?15:7.1,frontLoad,.972),-limit,limit);
  // At parking speeds steer geometrically, without trying to produce full g.
  // Release that behaviour when the rear tyres already have a large slip.
  const slow=Math.min(limit,Math.atan2(23.7,Math.max(21,speed*speed))+.012)*input;
  const parking=.88*Math.abs(input)*(1-clip((v-5.9)/3.7))*(1-clip((Math.abs(car.rearSlip)-.103)/.06));
  return lerp(dynamic,slow,parking);
}

// A keyboard can only request full brake or full throttle. After the initial
// rear lock, progressively ease the controls so the tyres can develop lateral
// force again. Neither the friction curve nor the vehicle state is overridden.
export function driftControls(c,keyboard,steer,dt){
  const enabled=keyboard&&c.driftAssist&&c.assist!=='raw'&&c.gear>=0;
  c.handTime=c.hand>.1?c.handTime+dt:0;
  // Tyre forces describe the previous tick. Check both sides of the input
  // edge so pressing a key on the first gripped tick counts as a fresh turn.
  const aligned=Math.abs(c.beta)<.032&&Math.abs(c.r)<.13;
  if(hasRoadGrip(c)&&c.driftActive&&(!c.steerInput||!steer)&&aligned&&
      !c.hand&&!c.kick&&Math.abs(c.rearSlip)<.06)c.driftSettled=true;
  if(isSharp(c)){
    // Once the rear tyres line up, holding opposite lock without the
    // lever should lead into a grip turn. With the lever down the same
    // input can still transfer the slide across the car.
    if(!c.driftHold)c.slideSide=0;
    else if(Math.abs(c.slideAngle)>.14&&Math.abs(c.rearSlip)>.11)c.slideSide=-Math.sign(c.slideAngle);
    if(c.driftActive&&steer*c.slideSide<0&&!c.hand&&!c.kick&&
      Math.abs(c.slideAngle)<.065&&Math.abs(c.rearSlip)<.06)c.driftSettled=true;
  }
  if(c.driftSettled&&steer)c.driftHold=0;
  if(!enabled||!c.driftHold)c.driftActive=false;
  else if(steer&&Math.abs(c.steering)>.1){
    // Allow a brake-first entry. Sideslip takes time to build if the
    // driver starts steering just as the rear wheels are released.
    if(!c.driftActive)c.driftHold=Math.max(c.driftHold,.95);
    c.driftActive=true;
  }else if(!steer&&aligned)c.driftActive=false;
  const target=c.driftActive?(c.assist==='light'?.81:1)*clip((c.u-2.8)/4.2):0;
  const rate=(target>c.driftAid?26:12)*(c.assist==='light'?.72:1);
  c.driftAid=enabled?lerp(c.driftAid,target,1-Math.exp(-rate*dt)):0;
  if(c.driftAid<.0001)c.driftAid=0;
  c.handDemand=c.hand;
  c.brakeDemand=c.brake;
  c.driftCut=0;
  if(!c.driftAid)return;
  const speed=clip((c.speed-16)/12);
  const held=clip((c.handTime-(.22-.10*speed))/.09);
  const sliding=clip((Math.abs(c.beta)-.12)/.10);
  const relief=Math.max(held,sliding)*c.driftAid;
  c.handDemand=c.hand*lerp(1,.075-.045*c.brake,relief);
  // Respect the foot pedal throughout the slide. Blend pressures only while
  // the handbrake is also applied, to avoid sustained lock on both axles.
  c.brakeDemand=c.brake*lerp(1,.48+.04*speed,relief*clip(c.hand*4));
  // Restore the rear contact patch as the driver catches the slide.
  // Half throttle remains available for manual balance.
  const correcting=!steer||steer*c.beta>0&&(!isStreet(c)||steer*c.rearSlip<-.02);
  const balance=isStreet(c)&&!correcting?powerSlide(c):0;
  const spinCut=clip((c.rearSpin-(correcting?0:.04+.255*balance))*(correcting?8:4.8),0,.9);
  c.driftCut=spinCut*c.driftAid*(correcting?1:clip((c.gas-.55)/.45));
}

export function driftAngle(c,align,turnRate,limit,steer,geometry){
  const speed=c.speed,slip=c.beta;
  const degrees=c.assist==='safe'?14:Math.min(17.5+4.5*c.hand+1.5*c.gas,c.tune.angle*.69);
  const aim=degrees*Math.PI/180*c.steering*clip((speed-4.5)/7);
  const rotating=turnRate+clip(2.72*(slip+aim),-1.35,1.35);
  const lowSpeed=Math.min(.78,speed*.11)*c.steering;
  const forward=lerp(lowSpeed,rotating,clip((speed-6)/6));
  // Opposite lock first damps yaw. As the body lines up with its velocity,
  // progressively restore the authority to steer into the next bend.
  const counter=clip((steer*slip-.012)/.035);
  const desired=steer?lerp(forward,clip(slip*.48,-.27,.27),counter)
    :clip(slip*.10+.18*turnRate,-.25,.25);
  const load=Math.max(3500,c.wheels[0].load+c.wheels[1].load)*(1-.13*c.brake);
  return clip(rackForYaw(c,align,geometry,desired,13,load,.987),-limit,limit);
}

export const keyModes={...Object.fromEntries(Object.entries(keyboardProfiles).map(([id,v])=>[id,v.name])),custom:'Kustom'};
export const getRates=o=>o.keyboard==='custom'?{...o.keyRates}:keyRates(o.keyboard);
// This gauge previews the keyboard command before tyre and yaw corrections.
export function previewAxis(value,direction,options,dt,input={}){
  const v=60/3.6;
  if(options.keyboard!=='classic'){
    if(hasAC(options)){
      const quick=options.cornerAssist&&options.assist!=='raw'&&!input.hand;
      const steps=Math.max(1,Math.ceil(dt*360)),rates=getRates(options);
      for(let n=0;n<steps;n++)value=acAxis(value,direction,60,dt/steps,rates,options.ac,false,quick);
      return value;
    }
    const faster=isStreet(options)&&direction&&options.assist!=='raw';
    const rate=faster?transfer({...options,steering:value,u:v,brake:input.brake||0,hand:input.hand||0,driftHold:input.hand||0},direction):1;
    return keyAxis(value,direction,v,getRates(options),dt*rate);
  }
  const units=direction===0||direction*value<0?5.8:lerp(4.4,2.35,clip(v/32));
  return value+clip(direction-value,-units*dt,units*dt);
}
