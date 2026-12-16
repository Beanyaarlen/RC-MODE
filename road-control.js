import {hasAC} from './a-chassis.js';

// Numerical keyboard settings read from the supplied steering_assistants
// configuration. Their interpretation below is specific to the Aoba R6.
export const streetInput = Object.freeze({
  simultaneousBrake:.62, transfer:1.3, lateralShape:1.73, longitudinalShape:1.62,
  sportLateral:1500, sportLongitudinal:1250, stability:.17, stabilityLimit:.07
});
// 2.3 shares the 2.2 launch controller and steering for normal road use.
export const isSharp=c=>c.roadModel==='street'||hasAC(c);
export const hasRoadGrip=c=>isSharp(c)||c.roadModel==='street22';
export const isStreet=c=>hasRoadGrip(c)||c.roadModel==='street21';
export const assistedHandbrake=c=>isStreet(c)&&c.keyboard!=='classic'&&c.driftAssist&&c.assist!=='raw'&&!c.analogSteering;
const normal={transferHigh:.42,slipLimit:1.50,predict:1.25};
const light={transferHigh:.50,slipLimit:1.15,predict:1.20};
const manual={transferHigh:.50,slipLimit:1.05,predict:1.00};
const params=c=>c.assist==='raw'?manual:c.assist==='light'?light:normal;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
const rad=Math.PI/180;

// Normalised tyre force coefficients on the wet city course. Fx and Fy use
// one combined slip magnitude. Maximum grip never depends on the keys.
export const LAT_PEAK=streetInput.sportLateral*.001*.90;
export const LONG_PEAK=streetInput.sportLongitudinal*.001*.80;
const shape=(x,c,e)=>Math.sin(c*Math.atan(x-e*(x-Math.atan(x))));
// Preserve the R6's straight-line braking and acceleration calibration
// along the longitudinal axis, then cross-fade towards combined slip.
export const longitudinalCurve=q=>q<1.6?(1.25*q-.390625*q*q):1-.198*(1-Math.exp(-.53*(q-1.6)));
export function patchForce(w,q,x,y,normal,street23=false,groundSpeed=0){
  const sideFraction=y*y/Math.max(q*q,1e-10);
  const fx=mix(longitudinalCurve(q),shape(.83*q,streetInput.longitudinalShape,.36),sideFraction);
  // A broad sliding plateau supports the travel direction at high angles.
  // It depends on tyre slip, never the driver's buttons. Both components
  // are still bounded by the same normal-load ellipse.
  let fy=shape(.98*q,streetInput.lateralShape,.40);
  if(street23&&Math.abs(w.alpha)>.20){
    // Transition to a lower plateau at speed. This leaves enough rear
    // slip for a fast, sustained arc while keeping a slow turn compact.
    const plateau=mix(.81,.34,clamp((groundSpeed-12)/3));
    fy=mix(fy,1,plateau*clamp((Math.abs(w.alpha)-.20)/.14));
  }
  const factor=normal/Math.max(.00001,q);
  w.longForce=factor*LONG_PEAK*x*fx;
  w.latForce=factor*LAT_PEAK*y*fy;
  w.force=Math.hypot(x*fx,y*fy)/Math.max(.00001,q);
}

// A loaded tyre has less longitudinal reserve for the next clutch impulse.
export function driveReserve(w){
  return LONG_PEAK*Math.sqrt(Math.max(0,w.budget*w.budget-(w.latForce/LAT_PEAK)**2));
}
export const SIDE_RATE=.15;
export function transfer(c,direction=0){
  const brake=Math.max(c.hand,c.brake);
  const reversing=hasRoadGrip(c)&&c.cornerAssist&&!c.driftHold&&direction*c.steering<0;
  const base=streetInput.transfer+brake*params(c).transferHigh*clamp(Math.abs(c.u)/26);
  return reversing?base*1.45:base;
}

// Use a wider turning circle on a powered start. At walking pace a driver
// can still park at mechanical lock. Leave the full rack for a slide.
export function roadLock(c,request,pedal){
  const powered=clamp(Math.max(pedal,c.gas,(c.u-1.5)/3));
  const weight=powered*(1-c.driftBlend)*(1-c.hand)*(c.assist==='light'?.76:1);
  const cap=(14+4*clamp(c.u/5))*rad;
  return mix(request,clamp(request,-cap,cap),weight);
}

// Apply the driver's brake request through a rolling wheel. Use each
// tyre's normal force, not a fixed axle multiplier, when the assisted
// keyboard driver needs space for lateral force on a loaded front tyre.
export function brakeTorque(c,w,front,torque,mu,radius){
  if(!c.turnBrake||torque<=0)return torque;
  const rolling=front?.34:.35;
  const drive=front?0:Math.max(0,c.driveTorque*.5);
  const budget=rolling*mu*w.load*radius+drive;
  return mix(torque,Math.min(torque,budget),c.turnBrake);
}

// Once the rear slides out, some driven-wheel slip is needed to balance
// cornering drag. Fade that allowance out as speed rises or the driver
// unwinds the wheel. A parking turn produces sideslip of the other sign.
export function powerSlide(c){
  if(isSharp(c)){
    // Permit wheelspin at low speed once the rear axle has broken away.
    // Holding the lever can initiate a tight powered circle. A short tap
    // at parking speed leaves the normal launch control in charge.
    const slide=clamp((-c.steering*c.beta+.05)/.26)*clamp((c.speed-7)/2);
    const launch=c.hand*clamp((c.handTime-.27)/.16)*clamp((10-c.speed)/2)*clamp((c.u-3)/2);
    const pace=13.5+(1-c.hand)*1.65;
    return 4.1*Math.max(slide,launch)*clamp((pace-c.speed)/3.2);
  }
  return clamp((-c.steering*c.beta-.06)/.25)*clamp((19.5-c.speed)/7.7);
}
export function rearControl(c,dt,steer,keyboard){
  const enabled=keyboard&&c.assist!=='raw'&&c.gear>0&&c.u>-.25;
  const level=c.assist==='light'?.79:1;
  const intent=Math.abs(c.steering);
  c.turnBrake=enabled&&c.cornerAssist?level*clamp(intent*1.45)*clamp((c.u-1)/3):0;
  // The actuator stays fully manual when there is no steering request,
  // with ABS/TC independently selectable. Space by itself can hold a stop.
  const entry=enabled&&c.driftAssist&&c.hand>0&&intent>.025;
  const turning=entry||enabled&&c.driftAssist&&c.hand>0&&c.handRelease>.002;
  if(!turning){c.handRelease=0;c.handDemand=c.hand;return}
  const slip=Math.abs(c.beta);
  const speed=clamp((c.u-6)/17);
  const yaw=Math.max(0,Math.abs(c.r)-Math.abs(c.ay)/Math.max(3,c.u));
  const sharp=isSharp(c);
  const entrySpeed=clamp((c.speed-9)/6);
  // Keep the rear wheels braked through turn-in, then progressively free
  // them as the rear axle starts sliding or the body starts rotating.
  const breakaway=sharp?mix(.13,.083,entrySpeed):streetInput.stabilityLimit;
  const maxHold=sharp?mix(.169,.105,entrySpeed):.138-.058*speed;
  const yawLimit=sharp?mix(.64,.36,entrySpeed):.23;
  const release=Math.max(
    clamp((Math.abs(c.rearSlip)-breakaway)/(sharp?.10:.118)),
    clamp((c.handTime-maxHold)/(sharp?.06:.062)),
    clamp((yaw-yawLimit)/(sharp?.60:.85)),
    clamp((7-c.u)/4)*c.gas
  );
  const rolling=clamp((c.u-2)/5+c.gas*2);
  const amount=rolling*release*clamp(intent*6+slip*10+Math.abs(c.r))*(c.assist==='light'?.94:1);
  c.handRelease=mix(c.handRelease,amount,1-Math.exp(-dt*(amount>c.handRelease?46:16)));
  // Bleed speed on a fast entry. At low speed give the driven wheels
  // enough torque to sustain a drift instead of scrubbing down to a stop.
  // Ease the trailing brake at highway speeds so the rolling rear tyres
  // retain some lateral authority while most of the load travels forward.
  const trailMax=hasAC(c)?.22:.143;
  const trailing=trailMax*(1-.52*clamp((c.speed-31)/14));
  const floor=(sharp?mix(.003,trailing,clamp((c.speed-13)/7)):mix(.016,.059,speed))*(1-.7*c.brake);
  c.handDemand=c.hand*mix(1,floor,c.handRelease);
  const correcting=steer*c.beta>.018&&steer*c.rearSlip<-.02||!steer;
  const excess=Math.max(0,c.rearSpin-(correcting?.02:.13+.22*powerSlide(c)));
  // The short first gear needs less throttle to hold a tight circle.
  const slideRpm=c.gear===1?4100:5500;
  const rpmTarget=Math.max(sharp?slideRpm:3000,Math.abs(c.ratio*c.u)*30/Math.PI/.318*1.17+530);
  const rev=clamp((c.rpm-rpmTarget)/1300,0,.88);
  const limit=correcting?.64:(sharp?.20:.22)*speed;
  c.driftCut=Math.max(c.driftCut,clamp(excess*3.6+limit,0,.94)*c.handRelease,rev*intent*c.hand);
}

export function driftAim(lock,hand=1,gas=1){
  return Math.min(lock*.94,28.5+clamp((lock-37)*.58,-4,6)+4.5*hand+gas);
}

// Convert a requested yaw acceleration to a front lateral force. Steering
// and clutch are the only actuators. Never write vehicle heading or velocity.
export function streetRack(c,align,travelRate,limit,steer,slide){
  const o=params(c),{frontArm,rearArm,inertia}=c.geometry;
  const firm=hasRoadGrip(c),sharp=slide&&isSharp(c);
  const frontStiffness=c.geometry.frontStiffness*(firm?1+SIDE_RATE:1);
  const v=Math.max(6,c.u),w=c.wheels;
  const s=c.steering*(1-(1-slide)*clamp((v-18)/14)*.28*(1-Math.abs(c.steering)));
  const bias=c.assist==='safe'?.79:1;
  const cleanTurn=sharp?clamp((c.speed-5)/6):clamp((v-4)/6);
  const hand=c.hand;
  const beta=c.beta;
  // At parking speed the centre of mass moves into the turn before yaw
  // builds. Only opposing slip at the rear patch means countersteering.
  const counter=slide?clamp((steer*beta-.012)/.04)*clamp((-steer*c.rearSlip-.016)/.065):0;
  // Keep countersteer in reserve at the steering stop. More rack travel
  // in the garage lets the driver carry a larger body angle under power.
  // In a tall ratio the engine cannot replace as much cornering drag.
  // Trade a little angle for drive as speed falls, without changing gear.
  const reserve=sharp?(hasAC(c)?.24:.12)*hand*clamp((16-c.speed)/5)*clamp(7.25-c.ratio):0;
  const aim=(sharp?driftAim(c.tune.angle,hand,c.gas)*(1-reserve):
    slide?Math.min(c.tune.angle*.68,16.7+2*hand+c.gas):4.1)*rad*bias;
  const wantedSlip=(rearArm*10/(v*v)*(1-slide)-aim*cleanTurn)*s;
  // Above highway speed, leave the front tyres a little more lateral reserve
  // for catching the next steering input while the springs are unloading.
  const highSpeed=c.activeSuspension&&!slide?1-.095*clamp((c.kmh-125)/45):1;
  const targetRate=s*Math.min(slide?1.65:1.18,(slide?12.5:9.8)*bias*highSpeed/v);
  const follow=mix(travelRate,targetRate,.78);
  // When the driver's request opposes measured yaw, load the new outside
  // front tyre earlier. Remove the lead as soon as yaw changes sign.
  const reversing=firm&&!slide?clamp(-steer*c.r*4):0;
  const lead=reversing*steer*.22*clamp((c.u-4)/7);
  const rotate=follow+lead+clamp((beta-wantedSlip)*(slide?3.55:4.6),-1.03,1.03);
  // Releasing the rear brake while applying opposite lock should leave a
  // controllable neutral point. With the handbrake still pulled, the driver
  // can commit to transferring the car into the opposite bend.
  const catchRate=mix(c.activeSuspension?.198:hasAC(c)?.18:sharp?.09:.32,sharp?1.05:.92,clamp((v-13)/22));
  const cap=sharp?1.45:.95;
  const caught=clamp(beta*mix(catchRate,sharp?2.86:2.1,hand),-cap,cap);
  // On the A-Chassis profile the centred wheel follows the measured
  // lateral velocity. A deliberate steering request uses the driver path.
  const neutral=hasAC(c)?clamp(c.cs*.83+.075*travelRate,-1,1):
    clamp(beta*(4*streetInput.stability)+.06*travelRate,-.42,.42);
  const goal=steer?mix(rotate,caught,counter):neutral;
  const frontLoad=Math.max(2200,w[0].load+w[1].load);
  const rearForce=w[2].latForce+w[3].latForce;
  const feedback=(steer?12.6:hasAC(c)?8:6.8)*o.predict*(1+.1*reversing);
  const request=(rearArm*rearForce+inertia*(goal-c.r)*feedback)/frontArm;
  const brakeFraction=(w[0].longForce+w[1].longForce)/frontLoad;
  const lateralBudget=LAT_PEAK*Math.sqrt(Math.max(.14,1-brakeFraction*brakeFraction));
  const needed=request/frontLoad-brakeFraction*Math.sin(c.steer);
  const demand=clamp(needed/lateralBudget,-1,1);
  const response=Math.tan(Math.asin(demand)/streetInput.lateralShape)/.98;
  const alpha=response*(1+.22*Math.abs(demand)+.56*brakeFraction**2)/frontStiffness;
  const bound=o.slipLimit*1.50/frontStiffness;
  const rack=clamp(align+clamp(alpha,-bound,bound),-limit,limit);
  const parking=(1-clamp((v-6)/(slide?3:5)))*(1-clamp((Math.abs(c.rearSlip)-.12)/.18));
  const slow=Math.min(limit,Math.atan2(28,Math.max(18,v*v))+.016)*s;
  return mix(rack,slow,parking);
}
