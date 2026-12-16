import {editions} from './variants.js';
import {restPose,suspensionStep} from './suspension.js';
import {currentModel,hasAC,acAuto,acShiftTime,acShiftPedal,acEngineTorque,acSpool,acBoostGoal,
  acLimit,acDrag,acEngagement,acDefaults,acPedals,acAxis,acCounter,acSteerLimit,acKnuckle,acABS,acTCS,acLSD,acHeatGrip} from './a-chassis.js';
import {combinedTyre} from './pacejka.js';
import {keyRates,keyAxis,cornerAngle,driftControls,driftAngle} from './steering.js';

import {streetInput,streetRack,patchForce,rearControl,transfer,brakeTorque,longitudinalCurve,
  isStreet,isSharp,hasRoadGrip,roadLock,SIDE_RATE,driveReserve} from './road-control.js';
import {baselineGears,stockSpec,emptyState,gripHealth,blends} from './chassis.js';

// SI units. y points north on the map, x points east. Positive yaw is clockwise.
// The integration step is independent of display refresh and drawing quality.
export const STEP = 1 / 360;
export const clamp = (n, a=0, b=1) => Math.max(a, Math.min(b,n));
export const mix = (a,b,t) => a+(b-a)*t;
export const damp = (a,b,rate,dt) => mix(a,b,1-Math.exp(-dt*rate));
export const approach = (a,b,d) => a+clamp(b-a,-d,d);
export const angle = a => Math.atan2(Math.sin(a),Math.cos(a));
export const rad = Math.PI/180;
export const RPM = 60/(2*Math.PI);
export const RADIUS = .318, LF = 1.19, LR = 1.41, TRACK = 1.55;
export const GEARS = baselineGears.slice(0,8);
export const REDLINE = 7650, IDLE = 940, MASS=1290;
const WHEEL_I=1.66, ENGINE_I=.245, G=9.81;
const FRONT_STIFFNESS=8.55;

const CURVE = [[0,0],[600,102],[950,150],[1800,192],[2800,235],[3700,299],[4600,345],[5300,344],[6250,319],[6800,298],[7300,268],[7800,225],[8600,0]];
export function torque(rpm) {
  for (let i=1;i<CURVE.length;i++) {
    let [b,t]=CURVE[i], [a,p]=CURVE[i-1];
    if (rpm<=b) return mix(p,t,clamp((rpm-a)/(b-a)));
  }
  return 0;
}
export const presets = {
  street:editions.base.tune,
  drift:{final:4.45,lock:88,grip:92,power:110,angle:48,bias:67},
  grip:{final:3.90,lock:32,grip:107,power:100,angle:34,bias:62}
};
export const gearName = g => g === -1 ? 'R' : g === 0 ? 'N' : String(g);
export function speedAt(gear, final=4.1, rpm=REDLINE,ratios=baselineGears) {
  return rpm/RPM*RADIUS/(Math.abs(ratios[gear+1])*final)*3.6;
}
const wheel = i => ({
  x:(i%2===0?-1:1)*TRACK/2, y:i<2?LF:-LR,
  temp:48,spin:0,rotation:0,steer:0,load:0,budget:0,slip:0,alpha:0,force:0,skid:0,longForce:0,latForce:0,abs:false
});
export class Car {
  constructor(tune=presets.street,transmission='manual',assist='sport'){
    this.tune={...tune}; this.transmission=transmission; this.assist=assist;
    this.ac={...acDefaults};this.roadModel=currentModel;this.keyboard='responsive';this.keyRates=keyRates(this.keyboard);this.cornerAssist=true;this.driftAssist=true;
    this.state=emptyState();this.configure(stockSpec);this.absOn=true;this.tc='auto';
    this.reset(0,0,0);
  }
  get activeSuspension(){return this.roadModel===currentModel}
  get roadModel(){return this._model}
  set roadModel(next){
    if(next===this._model)return;
    this._model=next;
    if(!this.wheels)return;
    this.bodyMotion=restPose();
    this.limiter=this.clutchKick=this.cs=this.csRequest=0;
    if(this.activeSuspension)suspensionStep(this,0);
  }
  configure(spec){
    this.spec=spec;
    if(this.wheels){
      for(let i=0;i<4;i++){
        const w=this.wheels[i];
        w.camber=(i<2?spec.front:spec.rear).camber-(w.compression||0)*12;
      }
    }
    this.geometry={frontArm:LF,rearArm:LR,inertia:spec.inertia,frontStiffness:FRONT_STIFFNESS*spec.front.lateral};
    if(this.gear>spec.last){this.gear=0;this.coupling=0}
  }
  reset(x,y,a) {
    Object.assign(this,{
      x,y,a,u:0,v:0,r:0,ax:0,ay:0,steer:0,steering:0,engine:IDLE/RPM,
      bodyMotion:restPose(),clutchKick:0,shaftRPM:0,crankTorque:0,
      directionTime:0,gear:this.transmission==='clutch'?0:1,gas:0,brake:0,hand:0,clutch:0,coupling:0,
      nitroFlow:0,horn:false,shifting:0,shiftLock:0,blip:0,limiter:0,boost:0,throttle:0,assistCut:0,
      stalled:false,engineBrake:0,distance:0,hit:0,hitTimer:0,kick:0,
      wheels:[0,1,2,3].map(wheel),frontSlip:0,rearSlip:0,rearSpin:0,abs:false,
      cs:0,csRequest:0,analogSteering:false,clutchGear:null,driftHold:0,driftBlend:0,cornerCut:0,driveTorque:0,contact:false,steerAssist:0,
      driftActive:false,driftSettled:false,slideSide:0,driftAid:0,driftCut:0,handTime:0,handRelease:0,turnBrake:0,handDemand:0,brakeDemand:0,steerInput:0
    });
    if(this.activeSuspension)suspensionStep(this,0);
  }
  get speed(){return Math.hypot(this.u,this.v)}
  get kmh(){return this.speed*3.6}
  get rpm(){return this.engine*RPM}
  get beta(){return Math.atan2(this.v,Math.max(.25,Math.abs(this.u)))}
  // At low speed the centre of mass swings around the rear axle even
  // with no sliding. Count the part of sideslip shared by the rear tyres.
  get slideAngle(){
    const beta=this.beta;
    if(!hasRoadGrip(this)||beta*this.r<=0)return beta;
    const rear=Math.atan2(this.v-LR*this.r,Math.max(.25,Math.abs(this.u)));
    return Math.sign(beta)*Math.max(0,Math.sign(beta)*rear);
  }
  get ratio(){return this.spec.ratios[this.gear+1]*this.tune.final}
  maxSpeed(gear){return speedAt(gear,this.tune.final,REDLINE,this.spec.ratios)}
  get vx(){return this.u*Math.sin(this.a)+this.v*Math.cos(this.a)}
  get vy(){return this.u*Math.cos(this.a)-this.v*Math.sin(this.a)}
  setVelocity(vx,vy) {
    this.u = vx*Math.sin(this.a)+vy*Math.cos(this.a);
    this.v = vx*Math.cos(this.a)-vy*Math.sin(this.a);
  }
  shift(next, pedal=false) {
    if (next===this.gear || this.shiftLock>.001) return '';
    if (!Number.isInteger(next))return 'Gigi tidak tersedia';
    if (next>this.spec.last) return 'Sudah di gigi tertinggi';
    if (next< -1) return 'Sudah di gigi mundur';
    if ((next===-1 && this.u>1.5) || (next>0 && this.u< -1.5)) return 'Berhenti dulu untuk berganti arah';
    if (next && Math.abs(this.u)*3.6>this.maxSpeed(next)*1.024) return 'Terlalu cepat untuk gigi '+gearName(next);
    if (this.transmission==='clutch' && !pedal && this.clutch<.72) return 'Injak kopling untuk pindah gigi';
    const previous=this.gear;
    const lower=next>0 && next<previous;
    // Keydown can select a gear before the next physics step sees the clutch.
    if(pedal && this.clutchGear===null)this.clutchGear=this.gear;
    this.gear=next;
    this.shifting=this.activeSuspension?
      acShiftTime(this.spec,previous,next,this.transmission==='clutch'):
      this.transmission==='clutch'?.055:this.spec.shiftTime;
    this.shiftLock=this.transmission==='auto'?.44:this.activeSuspension?Math.max(.135,this.shifting):.135;
    this.blip=lower&&this.transmission!=='clutch'?(this.activeSuspension?this.shifting:.11):0;
    this.coupling=0;
    return '';
  }
  startEngine(pedal=false) {
    if (this.state.fuel<=0)return 'Bensin habis. Buka layanan di peta.';
    if (!this.stalled) return '';
    if (this.gear && !pedal && this.clutch<.72) return 'Injak kopling atau pilih netral';
    this.stalled=false; this.engine=IDLE/RPM; return '';
  }
  driver(dt,input) {
    const expert=this.transmission==='clutch';
    const ac=hasAC(this);
    if(ac)acPedals(this,input,dt);
    else{
      this.gas=approach(this.gas,input.gas||0,dt*((input.gas||0)>this.gas?4.9:9.2));
      this.brake=approach(this.brake,input.brake||0,dt*9);
    }
    this.hand=approach(this.hand,input.hand||0,dt*15);
    if((input.clutch||0)>.68&&this.clutchGear===null)this.clutchGear=this.gear;
    const released=this.clutch>.68&&(input.clutch||0)<.2;
    const kickStart=released&&this.rpm>3200&&this.gear>0;
    const intentionalKick=kickStart&&this.gear===this.clutchGear&&Math.abs(this.steering)>.15;
    if(kickStart)this.kick=.36;
    if((input.clutch||0)<.2)this.clutchGear=null;
    this.clutch=approach(this.clutch,input.clutch||0,dt*((input.clutch||0)>this.clutch?13:expert?2.4:6.4));
    const steer=clamp(input.steer||0,-1,1);
    if(steer)this.analogSteering=!!input.analog;
    const speed=Math.abs(this.u);
    const keyboard=this.keyboard!=='classic'&&!input.analog&&!this.analogSteering;
    const assisted=ac&&this.driftAssist&&this.assist!=='raw'&&this.u>0&&this.gear>0;
    this.csRequest=assisted&&(keyboard||this.analogSteering)?
      acCounter(this.v,this.kmh,steer,this.ac):0;
    if(this.csRequest){
      this.cs=acAxis(this.cs,this.csRequest,this.kmh,dt,this.keyRates,this.ac,true);
    }else this.cs=0;
    if(ac&&(keyboard||this.analogSteering||input.analog)){
      const quick=keyboard&&this.cornerAssist&&!this.driftHold&&!this.hand&&this.assist!=='raw';
      this.steering=acAxis(this.steering,steer,this.kmh,dt,this.keyRates,this.ac,!keyboard,quick);
    }else if(keyboard){
      this.steering=keyAxis(this.steering,steer,speed,this.keyRates,dt*(isStreet(this)&&steer&&this.assist!=='raw'?transfer(this,steer):1));
    }else{
      const sensitivity=input.analog?9.3:mix(4.4,2.35,clamp(speed/32));
      const returning=!steer||this.steering*steer<0||Math.abs(steer)<Math.abs(this.steering);
      this.steering=approach(this.steering,steer,dt*(returning?Math.max(sensitivity,5.8):sensitivity));
    }
    // The rear can step out under power or load transfer with neither pedal
    // pressed. Respond to the tyre state as well as a handbrake or clutch kick.
    // A short handbrake tap still initiates below drift scoring speed,
    // but a tight rolling turn cannot keep re-arming the slide aid.
    const rolling=speed>(hasRoadGrip(this)?22/3.6:5);
    const oversteer=keyboard&&this.driftAssist&&this.assist!=='raw'&&this.gear>0&&
      rolling&&this.u>0&&!this.contact&&!this.hitTimer&&Math.abs(this.slideAngle)>.166&&
      Math.abs(this.rearSlip)>.16&&Math.abs(this.rearSlip)>Math.abs(this.frontSlip)+.04;
    // A completed drift may be fading out as the driver requests another
    // turn. Require a fresh loss of grip or pedal input to start a new one.
    if(!this.driftHold||input.hand||intentionalKick||oversteer)this.driftSettled=false;
    if(oversteer&&!this.driftHold)this.driftHold=.52;
    if((input.hand||intentionalKick)&&speed>4)this.driftHold=.66;
    if(this.driftHold>0&&Math.abs(this.slideAngle)>.141&&rolling)this.driftHold=.52;
    this.driftHold=Math.max(0,this.driftHold-dt);
    driftControls(this,keyboard,steer,dt);
    this.steerInput=steer;
    if(isStreet(this))rearControl(this,dt,steer,keyboard);
    else this.handRelease=this.turnBrake=0;
    // Gently reduce foot-brake pressure only when BOTH pedals are commanded.
    if(input.gas&&input.brake)this.brakeDemand*=1-(1-streetInput.simultaneousBrake)*clamp(input.gas);
    this.horn=!!input.horn;
    const boost=input.boost&&input.gas&&this.gear>0&&this.u>4&&this.coupling>.44&&
      !input.brake&&!input.hand&&!input.clutch&&!this.stalled&&this.state.fuel>0&&this.state.nitro>0;
    // Meter the dose with driven-wheel slip. The car is traction limited
    // in first, so an early request leaves pressure for the taller gears.
    const dose=clamp((this.kmh-47)/69,.12,1)*(1-this.assistCut)*this.gas;
    this.nitroFlow=boost?Math.min(this.state.nitro/dt,approach(this.nitroFlow,dose,dt*6)):0;
    this.driftBlend=damp(this.driftBlend,this.driftHold?1:0,this.driftHold?33:10,dt);
    const limit=this.tune.angle*rad;
    const raw=this.assist==='raw';
    const low=this.assist==='light';
    const control=this.assist==='safe'?1.13:low?.64:raw?0:1;
    const lock=Math.min(limit, .032 + limit/(1+(speed/8.4)**1.88));
    const slip=this.beta;
    const counter=steer*slip>0;
    const sliding=clamp((Math.abs(slip)-.048)/.35);
    // A stick needs fine control near centre on a straight. Open the full
    // A-Chassis rack as the rear starts to slide, or for direct steering.
    const acLimit=limit*mix(acSteerLimit(this.kmh),1,sliding);
    const available=ac&&this.keyboard!=='classic'?
      mix(lock,acLimit,keyboard||raw?1:mix(.18,1,sliding)):
      input.analog && raw?limit:mix(lock,limit,clamp(sliding*(counter?(raw?.96:.40):0)+this.hand*.06));
    const align=Math.atan2(this.v+LF*this.r,Math.max(speed,4.5));
    // Self-aligning steering. The aid acts through the front wheels only.
    const blend=clamp((this.u-2)/5);
    const targetRate=this.steering*Math.min(.8,9/Math.max(5,speed));
    const correction=(align*.42-(this.r-targetRate)*.115)*control;
    const turnRate=(this.ay*Math.cos(slip)-this.ax*Math.sin(slip))/Math.max(5,this.speed);
    const desiredSlip=(this.assist==='safe'?.095:Math.min(.44,limit*.61))*this.steering;
    const desiredYaw=turnRate+clamp(2.2*(slip+desiredSlip),-1.22,1.22);
    const rearSupport=clamp((this.wheels[2].latForce+this.wheels[3].latForce)/(this.spec.mass*G*.46),-.84,.84);
    const assistTarget=align+rearSupport*.126+clamp(.21*(desiredYaw-this.r),-.31,.31);
    // Do not feed parking geometry back into the oversteer controller.
    const driftSlip=Math.abs(this.slideAngle);
    const aid=raw?0:(low?.80:1)*clamp((driftSlip-.025)/.14+(Math.abs(this.r)-.62)*.53);
    this.steerAssist=clamp(mix(correction,assistTarget-available*this.steering,aid)*blend,-limit*2,limit*2);
    const target=clamp(available*this.steering+this.steerAssist,-limit,limit);
    const grip=keyboard&&this.cornerAssist&&!raw?(low?.76:1)*(1-this.driftBlend)*clamp((this.u-1.5)/3):0;
    const load=Math.max(clamp((Math.abs(this.steering)-.27)/.73),clamp((Math.abs(this.rearSlip)-.054)/.09));
    const cut=load*grip*clamp((speed-2.5)/4.3)*(this.assist==='safe'?.76:.72);
    this.cornerCut=damp(this.cornerCut,cut,cut>this.cornerCut?27:9,dt);
    let request=target;
    if(ac&&this.cs&&(!keyboard||!this.cornerAssist)){
      const corrected=clamp(this.steering*available+this.cs*limit,-limit,limit);
      request=mix(target,corrected,clamp(Math.abs(this.cs)*3));
      this.steerAssist=request-available*this.steering;
    }
    if(grip>0){
      const angle=isStreet(this)?streetRack(this,align,turnRate,limit,steer,0):cornerAngle(this,speed,align,turnRate,limit,steer!==0,this.geometry);
      request=mix(target,angle,grip);
      this.steerAssist=request-available*this.steering;
    }
    if(this.driftAid){
      const catchAngle=isStreet(this)?streetRack(this,align,turnRate,limit,steer,1):driftAngle(this,align,turnRate,limit,steer,this.geometry);
      request=mix(request,catchAngle,this.driftAid);
      this.steerAssist=request-available*this.steering;
    }
    if(hasRoadGrip(this)&&keyboard&&this.cornerAssist&&!raw&&this.u>=0&&this.gear>0){
      request=roadLock(this,request,input.gas||0);
      this.steerAssist=request-available*this.steering;
    }
    const rackRate=keyboard?mix(steer?34:26,18+14*this.driftAid,this.driftBlend):raw?22:18;
    this.steer=damp(this.steer,request,rackRate,dt);
    // Automatic only. Once the rear wheels are rolling again, a long
    // powered slide can require a lower gear. Never upshift against the brake.
    const slideDown=isSharp(this)&&this.gear>2&&this.driftAid>.6&&this.gas>.4&&this.handDemand<.18;
    if (this.transmission==='auto' && this.gear>0 && this.shiftLock<=0 && this.clutch<.15 && (this.hand<.1||slideDown)) {
      if(this.activeSuspension)acAuto(this,slideDown);
      else{
        const roadRPM=Math.abs(this.u)*this.ratio/RADIUS*RPM;
        if (this.hand<.1 && this.gear<this.spec.last && roadRPM>mix(3870,7040,this.gas) && Math.abs(slip)<.22) this.shift(this.gear+1);
        else if (this.gear>1 && roadRPM<mix(1490,3370,this.gas) && this.kmh<this.maxSpeed(this.gear-1)*.89) this.shift(this.gear-1);
      }
    }
    for(const k of ['shiftLock','shifting','blip','hitTimer','kick']) this[k]=Math.max(0,this[k]-dt);
    if(!this.activeSuspension)this.limiter=Math.max(0,this.limiter-dt);
  }
  powertrain(dt) {
    const rearL=this.wheels[2],rearR=this.wheels[3], tune=this.tune;
    const ratio=this.ratio, rpm=this.rpm, expert=this.transmission==='clutch';
    const spec=this.spec,state=this.state;
    if(state.fuel<=0)this.stalled=true;
    const dynamic=this.activeSuspension;
    const inertia=dynamic?spec.flywheel:ENGINE_I;
    if(dynamic)acLimit(this,rpm);
    else if(rpm>REDLINE)this.limiter=.058;
    if (this.stalled) this.engine=0;
    const launch=Math.abs(this.u)<6 && this.gear && this.clutch<.01;
    const firm=hasRoadGrip(this)&&this.gear>0;
    const driven=(rearL.spin+rearR.spin)*.5;
    // Adapt to the actual slide. A steering command on its own no longer
    // switches traction control off during a launch or a change of direction.
    const release=firm?this.driftBlend:Math.abs(this.steering)*1.65+Math.abs(this.beta)*5;
    const tc=this.tc==='off'?0:this.tc==='on'||this.assist==='safe'?1:this.assist==='raw'?0:
      (this.assist==='light'?.56:1)*clamp(1-release-this.hand*3);
    const active=!!this.gear&&!this.kick&&this.clutch<=.2;
    let cut=0;
    if(active&&tc){
      if(firm){
        const excess=hasAC(this)?
          Math.max(acTCS(this.u-this.r*rearL.x,rearL.spin*RADIUS),acTCS(this.u-this.r*rearR.x,rearR.spin*RADIUS),
            // During clutch take-up a ratio limit catches wheelspin before
            // the 10 km/h wheel-speed threshold can be reached.
            (this.rearSpin-.10)*5*clamp((13-this.u)/5)):
          (this.rearSpin-.08)*12;
        // Keep engine speed near the input shaft while the clutch takes up
        // the new ratio. A manual pedal leaves that timing to the driver.
        const flare=!expert&&this.coupling>.52?
          clamp((this.engine-ratio*driven-34)/46)*clamp((this.u-2)/2):0;
        cut=tc*clamp(Math.max(excess,flare),0,.87);
      }else{
        const excess=Math.sign(ratio)*(driven*RADIUS-this.u)-Math.max(.82,Math.abs(this.u)*.095);
        cut=tc*clamp(excess*.43,0,.87);
      }
    }
    this.assistCut=damp(this.assistCut,cut,firm?60:32,dt);
    let gas=this.gas*(1-this.assistCut)*(1-this.cornerCut)*(1-this.driftCut);
    this.shaftRPM=ratio*driven*RPM;
    if(dynamic){
      gas=acShiftPedal(this,gas,driven,ratio,rpm);
      if(this.gear===-1)gas*=clamp((40-this.kmh)/5);
    }else{
      if(this.shifting>.045)gas=0;
      if(this.blip)gas=clamp((this.u*ratio/RADIUS-this.engine)*.045);
    }
    if(this.limiter>0||this.stalled)gas=0;
    this.throttle=gas;
    this.boost=dynamic?acSpool(this.boost,acBoostGoal(rpm,gas),spec.boost,dt):
      damp(this.boost,gas*clamp((rpm-1900)/2200),gas>.5?4.6+spec.boost*.74:9.4,dt);
    const friction=dynamic?acDrag(rpm):18+rpm*.0048+rpm*rpm*.00000046;
    const idle=dynamic?clamp((IDLE-rpm)*.74+acDrag(IDLE),0,173):clamp((IDLE-rpm)*.8+23,0,185);
    const health=1-.32*clamp((48-state.engineHealth)/48);
    const base=dynamic?acEngineTorque(rpm,this.boost,spec.boost):
      torque(rpm)*(1-.18*clamp((rpm-2300)/2000)+(.18+spec.boost*.07)*this.boost);
    const tq=base*tune.power*.01*spec.torque*health*blends[state.blend].power*(1+.36*this.nitroFlow);
    this.engineBrake=friction*(1-gas);
    const engineTorque=gas*tq-this.engineBrake+idle*(1-gas);
    this.crankTorque=this.stalled?0:engineTorque;
    if(!this.stalled)this.engine=Math.max(0,this.engine+dt*engineTorque/inertia);
    const autoCapacity=clamp((rpm-770)/(440+this.gas*780))*clamp(Math.abs(this.u)*.47+this.gas*5);
    // Only reconnect the powered axle when there is a throttle request.
    // With the hand lever pulled, idle torque must not push a stopped car.
    const isolate=Math.max(this.handDemand*1.72,this.hand*(1-clamp(this.gas*4)));
    const isolation=isStreet(this)?clamp(isolate):this.hand;
    const engage=dynamic?acEngagement(this,dt,rpm,isolation,expert):
      (expert?1:autoCapacity)*(1-this.clutch)*(1-isolation)*(1-clamp((this.shifting-.015)/.058));
    this.coupling=approach(this.coupling,ratio?engage:0,dt*(engage>this.coupling?(launch?6.8:12):35));
    const diffSpeed=this.engine-ratio*(rearL.spin+rearR.spin)*.5;
    let maxImpulse=540*spec.capacity*this.coupling*dt;
    if(firm&&active&&!expert&&tc&&diffSpeed>0&&this.u>(dynamic?.55:1)&&this.gas&&rearL.budget){
      // Reserve a little torque for wheel inertia. Only the positive clutch
      // impulse is limited, never engine braking or a manually timed kick.
      const torque=RADIUS*(driveReserve(rearL)+driveReserve(rearR))*(hasAC(this)?1.005:1.023);
      const cap=torque*dt/(.944*ratio);
      maxImpulse=mix(maxImpulse,Math.min(maxImpulse,cap),tc);
    }
    const impulse=clamp(diffSpeed/(1/inertia+ratio*ratio/(2*WHEEL_I)),-maxImpulse,maxImpulse);
    const drive=ratio*impulse*.944;
    this.engine=clamp(this.engine-impulse/inertia,0,8600/RPM);
    if(expert && this.rpm<480 && this.coupling>.27) this.stalled=true;
    if(this.stalled)this.engine=0;
    else if(!expert)this.engine=Math.max(this.engine,640/RPM);
    this.driveTorque=drive/dt;
    // Limited-slip rear differential. Clamp the equalising impulse at lockup.
    const lock=this.driveTorque*ratio<0?spec.coast:tune.lock;
    const limit=dt*(24+lock*.01*(65+Math.abs(this.driveTorque)*.42));
    const correction=hasAC(this)?
      acLSD(rearL.spin,rearR.spin,this.throttle,tune.lock,spec.coast,this.driveTorque,dt,WHEEL_I):
      clamp((rearL.spin-rearR.spin)*WHEEL_I*.5,-limit,limit);
    rearL.spin+=(drive*.5-correction)/WHEEL_I;
    rearR.spin+=(drive*.5+correction)/WHEEL_I;
  }
  step(dt,input) {
    // Arcade pedals are an optional A/T input mapping only. Braking from
    // speed cannot select reverse until the entire car has come to rest.
    if(this.arcade&&this.transmission==='auto'){
      const forward=input.gas||0,reverse=input.brake||0;
      const oppose=this.gear===-1?forward>.25&&reverse<.05:reverse>.25&&forward<.05;
      const stopped=this.speed<.14&&Math.abs(this.r)<.09&&!this.stalled;
      if(oppose&&stopped&&!input.hand&&!input.clutch&&!this.shifting){
        this.directionTime+=dt;
        if(this.directionTime>=.28&&this.shiftLock<=.001){
          this.shift(this.gear===-1?1:-1);
          this.directionTime=0;
        }
      }else this.directionTime=0;
      if(this.gear===-1)input={...input,gas:reverse,brake:forward};
    }else this.directionTime=0;
    this.driver(dt,input);
    this.powertrain(dt);
    const spec=this.spec,{mass:MASS,h:H,inertia:INERTIA}=spec;
    const firm=hasRoadGrip(this),sharp=this.roadModel==='street',ac=hasAC(this);
    const dynamic=this.activeSuspension;
    if(dynamic)suspensionStep(this,dt);
    const L=LR+LF, baseF=(MASS*G*LR-MASS*this.ax*H)/L;
    const lat=MASS*this.ay*H/TRACK;
    const bias=this.tune.bias*.01;
    const aero=this.u*Math.abs(this.u)*.397;
    let fx=-aero-MASS*.125*Math.tanh(this.u*1.55),fy=0,moment=0;
    this.abs=false;
    for(let i=0;i<4;i++) {
      const w=this.wheels[i], front=i<2;
      const axle=front?spec.front:spec.rear;
      const health=front?this.state.frontHealth:this.state.rearHealth;
      const normal=front?baseF:MASS*G-baseF;
      if(!dynamic)w.load=clamp(normal*.5-Math.sign(w.x)*lat*(front?spec.rollBias:1-spec.rollBias),240,7340);
      const delta=w.steer=!front?0:ac?acKnuckle(this.steer,w.x,spec.ackermann,this.tune.angle*rad):
        Math.atan2(Math.tan(this.steer),1-spec.ackermann*Math.tan(this.steer)*w.x/L);
      const c=Math.cos(delta),s=Math.sin(delta);
      const fu=this.u-this.r*w.x, fv=this.v+this.r*w.y;
      const ux=fu*c+fv*s,uy=fv*c-fu*s;
      const healthGrip=ac?gripHealth(health,48)*acHeatGrip(front,w.temp):gripHealth(health,w.temp);
      const contact=dynamic?clamp(1-.008*(Math.abs(w.camber+1)-Math.abs(axle.camber+1)),.95,1.05):1;
      const mu=contact*axle.grip*healthGrip*(front?1.006:.997*this.tune.grip*.01)*clamp(1-.08*(w.load/3200-1),.86,1.08);
      w.budget=mu*w.load;
      let brake=brakeTorque(this,w,front,this.brakeDemand*(front?bias:1-bias)*2480*spec.brake,mu,RADIUS);
      const relief=this.absOn&&brake>0&&Math.abs(ux)>3.7?
        (ac?acABS(ux,w.spin*RADIUS):w.spin*RADIUS*Math.sign(ux)<.865*Math.abs(ux)?.92:0):0;
      w.abs=relief>0;
      if(w.abs){brake*=ac?1-relief:.08;this.abs=true}
      if(!front) brake+=this.handDemand*4250*spec.hand;
      w.spin=approach(w.spin,0,dt*brake/WHEEL_I);
      const slip=w.spin*RADIUS-ux;
      w.slip=slip/Math.max(7,Math.abs(ux),Math.abs(w.spin*RADIUS)*.45);
      w.alpha=Math.atan2(-uy, Math.max(2,Math.abs(ux)));
      // A stiffer initial response lets a rolling tyre build force at
      // smaller slip. Fade into the sliding curve at large patch angles.
      const linear=firm?clamp((.26-Math.abs(w.alpha))/.17):0;
      const drive=!front&&this.gear>0&&w.slip>0?linear*clamp((.29-w.slip)/.16):0;
      // A rolling contact patch builds drive force at smaller slip ratios.
      // Fade the extra stiffness at launch speed and as lateral slip grows.
      const tread=ac&&drive?3.2+5.8*clamp((Math.abs(ux)-5.5)/5)*clamp((.14-Math.abs(w.alpha))/.085):3.2;
      const x=w.slip*(10.8+tread*drive);
      const y=w.alpha*axle.lateral*(1+SIDE_RATE*linear)*(front?FRONT_STIFFNESS:9.04);
      const q=Math.sqrt(x*x+y*y);
      if(ac)combinedTyre(w,x,y,w.budget,Math.abs(w.alpha)>.20?Math.hypot(fu,fv):0);
      else if(isStreet(this))patchForce(w,q,x,y,w.budget,sharp,sharp&&Math.abs(w.alpha)>.20?Math.hypot(fu,fv):0);
      else{
        const friction=longitudinalCurve(q);
        const force=mu*w.load*friction/Math.max(q,.00001);
        w.longForce=force*x;w.latForce=force*y;w.force=friction;
      }
      const longitudinal=w.longForce,lateral=w.latForce;
      w.spin-=dt*longitudinal*RADIUS/WHEEL_I;
      // Use residual motion after tyre reaction for smoke, squeal and wear.
      // The longitudinal Magic Formula reaches its peak at higher slip
      // than the lateral curve. Do not count a grip launch as a skid.
      const onset=1.46+(ac?.25*x*x/Math.max(1e-8,q*q):0);
      w.skid=firm?clamp((q-onset)*.56)*clamp((Math.hypot(uy,w.spin*RADIUS-ux)-.45)/3.2)
        :clamp((q-.87)*.41)*clamp(Math.hypot(uy,slip)/3);
      w.rotation=(w.rotation+w.spin*dt)%(Math.PI*2);
      const ax=longitudinal*c-lateral*s, ay=lateral*c+longitudinal*s;
      fx+=ax;fy+=ay;moment+=ay*w.y-ax*w.x;
    }
    this.frontSlip=(this.wheels[0].alpha+this.wheels[1].alpha)*.5;
    this.rearSlip=(this.wheels[2].alpha+this.wheels[3].alpha)*.5;
    this.rearSpin=(this.wheels[2].slip+this.wheels[3].slip)*.5;
    this.ax=damp(this.ax,fx/MASS,dynamic?26:10*spec.weightRate,dt);
    this.ay=damp(this.ay,fy/MASS,dynamic?29:12*spec.weightRate,dt);
    const u=this.u,v=this.v;
    this.u+=dt*(fx/MASS+v*this.r);
    this.v+=dt*(fy/MASS-u*this.r);
    this.r+=dt*moment/INERTIA;
    if(this.speed<.14 && Math.abs(this.r)<.09 && (this.gas<.01 || this.clutch>.85 || !this.gear || this.stalled || this.brake>.25)){
      this.u=this.v=this.r=0;
      for(const w of this.wheels) if(Math.abs(w.spin)<1.3) w.spin=0;
    }
    this.a=angle(this.a+this.r*dt);
    this.x+=this.vx*dt;this.y+=this.vy*dt;
    this.distance+=this.speed*dt;
  }
}
