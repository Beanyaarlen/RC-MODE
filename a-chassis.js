// SPDX-License-Identifier: MPL-2.0
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.
//
// JavaScript adaptation for Yoru Drive of parts of A-Chassis 1.7.2
// by the A-Chassis contributors. Upstream files: Scripts/Drive.luau,
// Scripts/A-Chassis Tune.luau, Scripts/Initialize.luau, Scripts/Units.luau
// and Plugins/Tires.
// https://github.com/lisphm/A-Chassis/tree/4b54eaa2f4f8cf9dcf6e76caad197ad32fdb3d0a/Scripts
// Changes: SI units, continuous 360 Hz simulation, tunable keyboard
// rates for the Kaze R6, bounded torque transfer, tyre heat integration,
// R6 engine curve, turbo response and independent front/rear tuning.

const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
const toward=(a,b,s)=>a+clamp(b-a,-s,s);
const STUD=.28, HZ=60;
export const acDefaults=Object.freeze({
  CSAmt:100, CSSteerThresh:10, CSSpeedThresh:10, SteerSmoothing:3
});
export const acRanges=Object.freeze({
  CSAmt:[0,150,5], CSSteerThresh:[0,65,1], CSSpeedThresh:[0,80,1], SteerSmoothing:[1,8,.25]
});
export function acSetup(saved){
  const tune={...acDefaults};
  for(const [name,[min,max,step]] of Object.entries(acRanges)){
    if(Number.isFinite(saved?.[name])){
      const value=clamp(saved[name],min,max);
      tune[name]=min+Math.round((value-min)/step)*step;
    }
  }
  return tune;
}

// Dot of the velocity with the local right vector. Convert m/s to studs/s
// before applying the upstream km/h denominator. The raw command decides
// the gate. A full A/D press always has priority over the neutral correction.
export function acCounter(lateral,kmh,command,tune=acDefaults){
  const {CSAmt,CSSteerThresh,CSSpeedThresh}=tune;
  if(!CSAmt||Math.abs(command)*100>=CSSteerThresh||kmh<=CSSpeedThresh||kmh<.001)return 0;
  return clamp(lateral/STUD/kmh*(CSAmt/100),-1,1);
}

// Increment per reference tick. Return and turn follow the A-Chassis
// 2:1 ratio. The R6 steering rack is faster than the example Roblox car.
export function acAxis(value,command,kmh,dt,rates,tune=acDefaults,analog=false,quickReturn=false){
  const target=clamp(command,-1,1),error=target-value;
  if(!error||dt<=0)return value;
  if(Math.abs(error)<1e-5)return target;
  const unwind=error*value<0;
  const scale=analog?1:Math.max(.60,1-kmh/260);
  const profile=analog?1:(value*target<0?rates.opposite:unwind?rates.release:rates.turn)*.01;
  const ease=Math.min(1,Math.abs(error)**(1/tune.SteerSmoothing));
  // Take up rack travel sooner on a gripped keyboard turn. During slides,
  // keep the calmer rate for small adjustments and manual countersteer.
  const turnIn=quickReturn&&target&&target*value>=0?clamp((135-kmh)/30):0;
  const rate=analog?.090:.155*(1+.35*turnIn);
  const step=HZ*rate*scale*profile*ease*(unwind?2:1);
  if(quickReturn&&!analog&&value*target<0){
    // Digital steering has no travel between opposite keys. Use the quicker
    // return only up to centre, then spend the rest of the tick turning.
    const speed=step*clamp(2.15+kmh/185,2.15,3.15);
    const time=Math.abs(value)/speed;
    if(dt>time)return acAxis(0,target,kmh,dt-time,rates,tune);
    return toward(value,0,dt*speed);
  }
  return toward(value,target,dt*step);
}
export const acSteerLimit=kmh=>Math.max(.25,1-kmh/(260*3.6*STUD));

// Reduce the outer knuckle's angle as the inner wheel approaches lock.
// Use a continuous Ackermann ratio near centre so tiny corrections remain symmetric.
export function acKnuckle(steer,offset,ackermann,lock){
  if(steer===0||ackermann===0)return steer;
  const fraction=Math.min(1,Math.abs(steer)/Math.max(.01,lock));
  const ratio=Math.min(1.2,1+.10*ackermann*fraction);
  const inner=Math.min(lock,Math.abs(steer)*2*ratio/(1+ratio));
  return Math.sign(steer)*(steer*offset>0?inner:inner/ratio);
}

// Inputs() ramps are normalized per 1/60 second. All three pedals remain independent.
export function acPedals(c,input,dt){
  const gas=clamp(input.gas||0),brake=clamp(input.brake||0);
  c.gas=toward(c.gas,gas,dt*HZ*(gas>c.gas?.05:.20));
  c.brake=toward(c.brake,brake,dt*HZ*(brake>c.brake?.10:.20));
}

// ABS and TCS use the local wheel travel speed and rolling speed in km/h.
// Directional slip distinguishes lock from wheelspin in either gear direction.
export function acABS(travel,rolling){
  return clamp(((Math.abs(travel)-Math.sign(travel)*rolling)*3.6-3)/8);
}
export function acTCS(travel,rolling){
  return .96*clamp(((Math.abs(rolling)-Math.sign(rolling)*travel)*3.6-10)/10);
}

// The two driven wheels share the same available angular impulse. The
// differential moves torque from the faster wheel to the slower one.
// No division by zero on a standing start or at a locked rear axle.
export function acLSD(left,right,gas,power,coast,drive,dt,inertia){
  const diff=left-right;
  const lock=(coast+(power-coast)*gas)*.01;
  const relative=diff/Math.max(4,(Math.abs(left)+Math.abs(right))*.5);
  const fraction=clamp(relative*4*lock,-1,1);
  const capacity=dt*(24+65*lock+Math.abs(drive*fraction)*.5);
  return clamp(diff*inertia*.5,-capacity,capacity);
}

// The tire plugin's cold and hot loss curves are normalized at the R6's
// 48 C starting temperature so tyre compounds still set their own peak grip.
function loss(t){
  const cold=.38/(1+Math.exp(11.7*(t*.01-.32)));
  const hot=.96/(1+Math.exp(-18.3*(t*.01-1.05)));
  return cold+hot;
}
const baseline=loss(48);
export function acHeatGrip(front,temp){
  const nominal=front?1.7:2;
  return clamp((nominal-loss(temp))/(nominal-baseline),.68,1.04);
}
export function acHeat(w,work,velocity,axle,cooling,dt){
  const stress=clamp(work+.04*(velocity*3.6/100));
  w.stress=toward(w.stress||0,stress,.05*HZ*dt);
  // Shorter sessions need a quicker heat cycle than the reference plugin.
  const heat=w.stress*8.9*axle.heat;
  const cool=(w.temp-36)*(.042+.001*velocity)*cooling;
  return clamp(w.temp+(heat-cool)*dt,24,150);
}

// Both profiles have the same 1.7.2 input layer. 2.5 also uses the engine,
// gear-change, clutch and suspension settings below. The previous release
// stays selectable with the original calibration.
export const currentModel='ac25';
export const hasAC=c=>c.roadModel===currentModel||c.roadModel==='ac';

// Drive.luau, Engine() and f(). Evaluate the idle, peak and redline
// segments in thousands of rpm. expm1 is stable for a near-linear curve.
// R6-specific torque calibration in Nm, independent of the Roblox demo car.
function portion(rpm,lo,hi,base){
  if(rpm<=lo)return 0;
  if(rpm>=hi)return 1;
  const b=Math.log(base)*.001;
  return Math.abs(b)<1e-9?(rpm-lo)/(hi-lo):Math.expm1((rpm-lo)*b)/Math.expm1((hi-lo)*b);
}
export const acEngine=Object.freeze({
  idle:940,peakRPM:4600,redline:7650,bounce:200,idleTorque:154,peakTorque:284,
  endTorque:181,peakBoost:.78,boostTorque:61,boostRPM:4370
});
export function acNaturallyAspirated(rpm){
  const m=acEngine;
  if(rpm<m.idle)return m.idleTorque*clamp(rpm/m.idle);
  const rise=portion(rpm,m.idle,m.peakRPM,.88);
  const drop=portion(rpm,m.peakRPM,m.redline,1/.44);
  return m.idleTorque+(m.peakTorque-m.idleTorque)*rise-(m.peakTorque-m.endTorque)*drop;
}
// Cubic throttle demand limits exhaust energy at part load. Pressure is a
// fraction of peak for this turbo, not a direct multiplier on engine RPM.
export function acBoostGoal(rpm,pedal){
  return Math.min(pedal**3,portion(rpm,1660,acEngine.boostRPM,1/.56));
}
export function acSpool(previous,target,turbo,dt){
  const rise=target>previous;
  const response=rise?.12+.018*turbo:.09;
  const delta=(target-previous)*(1-(1-response)**(dt*HZ));
  return clamp(previous+Math.min(delta,(2.65+.47*turbo)*dt));
}
export const acBoostBar=(boost,stage)=>boost*acEngine.peakBoost*(1+.32*stage);
export function acEngineTorque(rpm,boost,stage){
  return acNaturallyAspirated(rpm)+boost*(acEngine.boostTorque+24.15*stage);
}
export const acDrag=rpm=>17.3+.0057*rpm+4.55e-7*rpm*rpm;
// Hysteresis is based on measured RPM, so the recovery time varies with
// flywheel inertia and wheel load instead of a fixed fuel-cut timer.
export function acLimit(c,rpm){
  const m=acEngine;
  if(c.stalled||rpm<m.redline-m.bounce)c.limiter=0;
  else if(rpm>=m.redline)c.limiter=1;
  return !!c.limiter;
}
export function acShiftTime(spec,from,to,expert){
  if(expert)return .055;
  if(from<=0||to<=0)return .078;
  const reduction=.158-spec.shiftTime;
  return to>from?.164-reduction*1.1:.11-reduction*.63;
}
// Use the road-speed mode of Auto(). Check the lower ratio itself and
// leave a gap between up and down thresholds to avoid hunting at part gas.
export function acAuto(c,slideDown){
  if(c.stalled||c.shifting>0||!c.gear)return;
  const v=Math.abs(c.u)*3.6;
  const full=acEngine.redline;
  const up=4040+((c.spec.fullShift||7110)-4040)*c.gas;
  const down=2190+2660*c.gas;
  const rpm=v/c.maxSpeed(c.gear)*full;
  if(c.gear<c.spec.last&&c.hand<.1&&Math.abs(c.beta)<.21&&
      !c.driftActive&&c.brake<.08&&rpm>up&&c.gas>.05){
    c.shift(c.gear+1);
  }else if(c.gear>1&&(c.hand<.1||slideDown)){
    const nextRPM=v/c.maxSpeed(c.gear-1)*full;
    if(nextRPM<down&&c.kmh<c.maxSpeed(c.gear-1)*.89)c.shift(c.gear-1);
  }
}
// Use wheel speed at the gearbox to time a downshift. Throttle comes
// from the driver's pedal in full manual, including heel-and-toe.
export function acShiftPedal(c,pedal,shaft,ratio,rpm){
  if(c.transmission==='clutch'||!c.shifting)return pedal;
  if(c.blip){
    const target=clamp(shaft*ratio*30/Math.PI,acEngine.idle,acEngine.redline-acEngine.bounce);
    return c.spec.revMatch*clamp((target-rpm)/520);
  }
  return pedal*clamp(1-c.shifting/.026);
}
// The clutch command is dimensionless. Pedal travel and plate coupling
// are distinct: opening a plate removes drive even when the shaft spins.
// Auto-clutch includes the speed/gear ramp and kick decay from Drive.luau.
export function acEngagement(c,dt,rpm,isolation,expert){
  const travel=1-clamp(isolation);
  if(!c.gear||c.shifting>.012||c.clutch>.94){
    c.clutchKick=1;
    return 0;
  }
  c.clutchKick*=.3**(dt*HZ);
  const bite=c.spec.bite;
  const manual=clamp((1-c.clutch-bite)/(.98-bite));
  const pedal=manual*manual*(3-2*manual);
  if(expert)return travel*pedal;
  const pull=clamp((rpm-768)/(456+c.gas*804));
  const rolling=clamp(c.kmh/Math.max(1,12*Math.abs(c.gear)));
  const boost=clamp((rpm-acEngine.idle)/1400)*.55*c.gas;
  const desired=clamp(.17+rolling+boost-c.clutchKick);
  const creep=clamp(Math.abs(c.u)*.44+5*c.gas);
  return travel*pedal*creep*Math.min(pull,desired);
}

// Spring constants in kgf/mm and dampers in kN s/m follow Initialize.luau.
// R6 lever ratios, anti-roll distribution and usable bump travel are
// tuned to the mass and geometry of the four patches in Yoru Drive.
export function acSprings(cfg){
  const k=9806.65;
  const split=cfg.roll*.01;
  return {
    front:{spring:10*k*.66**2*cfg.frontSpring*.01,damper:3900*.84*cfg.damping*.01,
      bar:3.2*k*split*.61},
    rear:{spring:11*k*.61**2*cfg.rearSpring*.01,damper:4400*.72*cfg.rearDamping*.01,
      bar:1.1*k*(1-split)*1.42},
    bump:.074+.00048*cfg.height,droop:.087-.00025*cfg.height
  };
}
