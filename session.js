import {acSetup,currentModel} from './a-chassis.js';
import {PracticeTrace} from './practice.js';
import {keyRates,getRates} from './steering.js';
import {Traffic} from './traffic.js';
import {Car,rad,clamp,angle,mix,STEP,presets} from './physics.js';
import {makeCourses,center,pad,dist,dir} from './world.js';
import {emptyState,buildSpec,setupFor,tankSeconds,usage,freshTires} from './chassis.js';
import {career,events,payRace,progress,reward,claimBonuses,purchase} from './career.js';
import {baseLayout} from './controls.js';
import {City} from './city.js';
import {crosses,contact,Racer,Lead} from './racing.js';
export const duration=90;
export const freeStart=[29.34,-236,0];
// Equal run-off on both sides for left- and right-hand practice.
export const practiceStart=[550,-62,0];
export const timeString=t=>{
  if(!Number.isFinite(t))return '—';
  let cs=Math.max(0,Math.floor(t*100+.00001));
  const two=n=>String(n).padStart(2,'0');
  return two(Math.floor(cs/6000))+':'+two(Math.floor(cs/100)%60)+'.'+two(cs%100);
};
export const points=n=>Math.round(n).toLocaleString('id-ID');
export const sessions={lan:'Main bareng',free:'Jelajah kota',practice:'Latihan drift',
  ...Object.fromEntries(Object.entries(events).map(([id,e])=>[id,e.name]))};
export const startingOptions=()=>({
  roadModel:currentModel,modelVersion:25,ac:acSetup(),layout:'street',bindings:baseLayout('street'),deadzone:10,curve:136,tc:'auto',absOn:true,arcade:false,
  lamp:true,hazards:false,hideHud:false,markers:true,replaceTires:false,radio:0,radioLevel:45,
  difficulty:'normal',setup:setupFor(),
  keyboard:'responsive',keyRates:keyRates('responsive'),cornerAssist:true,driftAssist:true,
  edition:'base',paint:0,rim:0,wing:true,transmission:'manual',assist:'sport',quality:'auto',volume:.51,
  cam:'chase',telemetry:false,ghost:true,hints:true,reduced:false,mute:false,traffic:true,
  tune:{...presets.street},preset:'street',rain:true
});
export class Drift {
  constructor(){ this.score=0;this.best=0;this.longest=0;this.total=0;this.reset() }
  reset(){
    this.pending=0;this.multiplier=1;this.duration=0;this.grace=0;this.sliding=false;this.bankable=false;
    this.counterDir=0;this.peakAngle=0;
  }
  bank(emit){
    let amount=Math.round(this.pending);
    if(amount>0 && this.bankable){
      this.score+=amount;this.best=Math.max(this.best,amount);
      this.longest=Math.max(this.longest,this.duration);
      emit({type:'bank',points:amount,duration:this.duration,peakAngle:this.peakAngle});
    }
    this.reset();
  }
  tick(dt,c,impact,emit){
    const degrees=Math.abs(c.slideAngle/rad);
    if(this.pending>0 && (impact>2.15 || degrees>69 || c.u<-.1)){
      this.reset();emit({type:'lost',spin:!impact});return;
    }
    this.sliding=degrees>=10 && degrees<=64 && c.u>4.3 && c.kmh>=22 && !c.contact && c.hitTimer<.025;
    if(this.sliding){
      this.counterDir=Math.sign(c.beta);
      this.peakAngle=Math.max(this.peakAngle,degrees);
      this.duration+=dt;this.total+=dt;this.grace=1.17;
      this.multiplier=Math.min(5,1+Math.floor(this.duration*1.2)*.25);
      this.pending+=dt*this.multiplier*degrees*clamp(c.kmh/43,.54,3)*6.6;
      this.bankable=this.duration>.32;
    } else if(this.pending>0){
      this.grace-=dt;
      if(this.grace<=0)this.bank(emit);
    }
  }
}
export class Session {
  constructor(world,opts=startingOptions(),records={},emit=()=>{},player=career()){
    this.world=world;this.courses=makeCourses(world);this.options=opts;this.records=records;
    this.player=player;this.practiceRuns={};
    this.emit=e=>{
      if(e.type==='bank'&&!this.temporary){
        // Import can replace the active career without reloading the page.
        const player=this.player;
        progress(player,'drift',e.points);player.slide=Math.max(player.slide,e.points);
        if(this.id==='free'){
          e.cash=Math.floor(e.points/22);
          reward(player,e.cash,Math.floor(e.points/48));
        }
        e.awards=claimBonuses(player);
      }
      emit(e);
    };
    this.car=new Car(opts.tune,opts.transmission,opts.assist);
    this.traffic=new Traffic(world);
    this.city=new City(this);
    this.start('free');
  }
  setOptions(){
    const c=this.car;
    const loan=this.city?.job?.place.loan;
    c.roadModel=this.options.roadModel||currentModel;c.ac=acSetup(this.options.ac);
    c.assist=this.options.assist;c.tune={...(loan?presets[loan]:this.options.tune)};
    if(this.lead)this.lead.car.roadModel=c.roadModel;
    for(const rival of this.rivals||[])rival.car.roadModel=c.roadModel;
    c.keyboard=this.options.keyboard;c.keyRates=getRates(this.options);c.cornerAssist=this.options.cornerAssist;
    c.driftAssist=this.options.driftAssist;c.tc=this.options.tc;c.absOn=this.options.absOn;c.arcade=this.options.arcade;
    c.configure(loan?buildSpec():buildSpec(this.options.setup,this.player.fitted,c.state,this.options.edition));
    if(c.stalled&&c.state.fuel>0&&this.wasEmpty){c.startEngine(true);this.wasEmpty=false}
    if(c.transmission!==this.options.transmission){
      c.transmission=this.options.transmission;
      if(c.transmission!=='clutch' && c.stalled)c.startEngine(true);
      if(c.speed<.15&&c.transmission==='clutch'){
        c.gear=0;c.coupling=0;c.shiftLock=0;c.shifting=0;
      }else if(c.transmission==='auto' && !c.gear){
        c.shiftLock=0;c.shift(1);
      }
    }
  }
  changeCar(loan){
    const c=this.car;
    c.state=loan?emptyState():this.player.state;
    this.setOptions();c.reset(c.x,c.y,c.a);this.drift.reset();
    this.usedNitro=this.sampleUsage=this.impact=0;this.emit({type:'vehicle'});
  }
  start(id,location){
    this.id=id;this.event=events[id];this.scored=!!this.event?.levels;
    this.city.reset();this.wasEmpty=false;
    this.car.state=this.temporary?{...this.player.state,frontHealth:100,rearHealth:100,engineHealth:100,fuel:44,nitro:tankSeconds(this.player)}:this.player.state;
    this.course=this.courses.find(c=>c.id===id);
    this.timed=!!this.event;
    this.lead=id==='tandem'?new Lead():null;
    this.difficulty=this.options.difficulty;this.hold=0;
    this.rivals=(this.event?.rivals||[]).map((name,i)=>new Racer(this.course,name,i,this.options.difficulty));
    this.clips=0;this.laps=0;this.changes=0;this.lastDirection=0;this.changeTime=-3;
    this.launch=null;this.perfect=0;this.quality=0;this.lastShift=-1;
    this.gripWarn=0;this.zoneScore=0;this.zoneTransition=false;this.usedNitro=this.sampleUsage=0;this.impact=0;
    this.ended=false;this.elapsed=0;this.countdown=this.timed?3:0;
    this.gate=0;this.splits=[];this.delta=null;this.penalty=0;
    this.trail=[];this.brakes='';this.nextFrame=0;this.topSpeed=0;this.totalDistance=0;this.touches=0;
    this.trace=id==='practice'?new PracticeTrace(this.practiceRuns,this.options.edition):null;
    this.drift=new Drift();this.lesson=0;this.lessonTime=0;
    this.controls={};
    this.origin=location||this.course?.start||(this.lead?[551,-77,0]:id==='practice'?practiceStart:id==='drift'?pad:freeStart);
    this.setOptions();this.car.reset(...this.origin);
    this.traffic.reset(this.car,this.id==='free'&&this.options.traffic);
    this.high=this.records[this.id]||null;
    this.reference=this.scored||this.rivals.length?null:this.high||this.world.rivals?.[this.id]||null;
    this.result=null;this.go=0;
    this.lastRecovery=-2;
    this.baseTime=0;
  }
  get temporary(){return this.id==='practice'||this.id==='lan'}
  get displayScore(){return this.lead?Math.floor(this.lead.points):this.id==='zones'?this.zoneScore:this.drift.score}
  get clipPoints(){
    if(!this.drift.sliding)return 0;
    return Math.round(440+440*this.quality+260*clamp(this.drift.duration/2)+(this.zoneTransition?280:0));
  }
  get checkpoint(){return this.course?.gates[this.gate]}
  get clock(){return this.scored?Math.max(0,this.event.seconds-this.elapsed-this.penalty):this.elapsed+(this.rivals.length?0:this.penalty)}
  get lap(){return this.course?.lapGates?Math.min(this.event.laps,1+Math.floor(this.gate/this.course.lapGates)):this.laps+1}
  get place(){
    if(!this.rivals.length)return 0;
    return 1+this.rivals.filter(r=>r.finish?r.finish<=this.clock:
      r.gate>this.gate||r.gate===this.gate&&r.distance<this.nextDistance-.05).length;
  }
  shift(next,pedal){
    const c=this.car,prev=c.gear,rpm=c.rpm,road=c.kmh;
    const error=c.shift(next,pedal);
    if(error||prev===c.gear)return error;
    const perfect=!this.countdown&&prev>0&&next===prev+1&&rpm>=6580&&rpm<=7600&&road>c.maxSpeed(prev)*.72&&this.elapsed-this.lastShift>.6;
    if(perfect){
      this.perfect++;this.lastShift=this.elapsed;
      if(!this.temporary){this.player.shifts++;reward(this.player,12,5)}
    }
    this.emit({type:'shift',gear:c.gear,perfect});
    return '';
  }
  get nextDistance(){
    if(!this.checkpoint)return 0;
    return Math.hypot(this.car.x-this.checkpoint[0],this.car.y-this.checkpoint[1]);
  }
  get bearing(){
    if(!this.checkpoint)return 0;
    return angle(dir([this.car.x,this.car.y],this.checkpoint)-this.car.a);
  }
  recover(){
    if(this.hold>0||this.elapsed-this.lastRecovery<.4)return;
    let where=this.world.recover(this.car);
    if(this.course){
      if(this.gate===0)where=this.origin;
      else{
        const gate=this.course.gates[this.gate-1];
        where=[gate[0],gate[1],gate[2]+gate[3]];
      }
      if(this.countdown<=0){
        this.penalty+=3;
        if(this.rivals.length)this.hold=3;
      }
    }else if(this.lead){
      const c=this.lead.car,a=c.a+c.beta;
      const x=c.x-11*Math.sin(a),y=c.y-11*Math.cos(a);
      where=[clamp(x,460,640),clamp(y,-105,105),a];this.penalty+=3;
    }else if(this.id==='drift'||this.id==='practice'){
      where=this.id==='practice'?practiceStart:pad;
      if(this.id==='drift'&&this.countdown<=0)this.penalty+=3;
    }
    if(this.city.job)this.city.job.health=Math.max(0,this.city.job.health-16);
    this.car.reset(...where);this.city.passMap=new WeakMap();this.city.near=null;this.city.focus=null;
    this.city.navigate();
    if(this.id==='practice'){
      this.trace=new PracticeTrace(this.practiceRuns,this.options.edition);this.car.state.nitro=tankSeconds(this.player);
    }
    this.controls={};
    this.drift.reset();this.lastRecovery=this.elapsed;
    this.zoneTransition=false;this.quality=0;this.lastDirection=0;
    if(this.id==='practice'&&this.lesson<5){this.lesson=0;this.lessonTime=0}
    this.emit({type:'recover',penalty:this.timed&&this.countdown<=0});
  }
  finish(){
    if(this.ended)return;
    this.ended=true;this.go=0;
    this.drift.bank(this.emit);
    const score=this.scored?this.displayScore:this.clock;
    const improved=(!this.scored||score>0)&&(!this.high||(this.scored?this.high.score<score:this.high.score>score));
    const place=this.place;
    const medal=this.scored?
      (score>=this.event.levels[0]?'Emas':score>=this.event.levels[1]?'Perak':score>=this.event.levels[2]?'Perunggu':'Selesai'):
      place?(place===1?'Emas':place===2?'Perak':'Perunggu'):
      (score<=this.course.goal?'Emas':score<=this.course.goal*1.25?'Perak':score<=this.course.goal*1.55?'Perunggu':'Selesai');
    this.result={score,medal,place,improved,previous:this.high?.score,top:this.topSpeed,clean:!this.touches&&!this.penalty,difficulty:this.difficulty};
    if(improved){
      const record={score};
      if(!this.scored){
        record.splits=[...this.splits];
        if(!this.rivals.length&&this.clock<=720){
          record.trail=this.trail;
          record.brakes=this.brakes;
        }
      }
      this.records[this.id]=record;
    }
    Object.assign(this.result,payRace(this.player,this.id,this.result));
    this.emit({type:'finish',result:this.result});
  }
  get ghostBraking(){
    return !this.countdown&&this.options.ghost&&this.clock<this.reference?.score&&
      this.reference.brakes?.[Math.floor(this.clock*10)]==='1';
  }
  ghostPose(){
    const trail=this.reference?.trail;
    if(!this.course||!this.options.ghost||!trail?.length||this.clock>=this.reference.score)return null;
    const t=this.clock*10;
    const i=Math.floor(t)*3;
    if(i+5>=trail.length)return null;
    const f=t%1;
    const x=mix(trail[i],trail[i+3],f)/10,y=mix(trail[i+1],trail[i+4],f)/10;
    const a=trail[i+2]/1000+angle((trail[i+5]-trail[i+2])/1000)*f;
    return [x,y,a];
  }
  raceTick(c) {
    while(!this.scored&&!this.rivals.length&&this.clock<721 && this.nextFrame<=this.clock){
      this.trail.push(Math.round(c.x*10),Math.round(c.y*10),Math.round(c.a*1000));
      const braking=c.arcade&&c.transmission==='auto'&&c.gear===-1?this.controls.gas:this.controls.brake;
      this.brakes+=braking||this.controls.hand?'1':'0';
      this.nextFrame+=.1;
    }
    if(!crosses(this.course,this.gate,c))return;
    if(this.id==='zones'){
      // Only a slide through the current gate scores. An unscored pass
      // advances the course so missing a drift never forces a U-turn.
      const value=this.clipPoints;
      if(value)this.clips++;
      this.zoneScore+=value;this.zoneTransition=false;
      this.emit({type:'clip',points:value,drift:this.drift.sliding});
      this.gate++;
      if(this.gate===this.course.gates.length){this.laps++;this.gate=0}
      return;
    }
    this.splits.push(this.clock);
    this.delta=this.reference?.splits?.[this.gate]!=null?this.clock-this.reference.splits[this.gate]:null;
    this.gate++;
    if(this.gate===this.course.gates.length)this.finish();
    else this.emit({type:'gate',index:this.gate,delta:this.delta});
  }
  techniques(c){
    const dir=Math.sign(c.slideAngle),angle=Math.abs(c.slideAngle/rad);
    const good=this.drift.sliding&&angle>=15&&angle<=55&&!c.contact;
    this.quality=clamp(this.quality+STEP*(good?2:-.625));
    if(c.hitTimer||c.u<=0||angle>65){this.lastDirection=0;this.quality=0;this.zoneTransition=false;return}
    if(!this.drift.pending)this.zoneTransition=false;
    if(!good)return;
    if(this.lastDirection&&dir!==this.lastDirection&&this.elapsed-this.changeTime<=1.5){
      this.changes++;
      if(!this.temporary)this.player.transitions++;
      if(this.id==='zones')this.zoneTransition=true;
      if(this.id==='drift'){
        this.drift.pending+=280;this.emit({type:'transition',points:280});
      }
    }
    this.lastDirection=dir;this.changeTime=this.elapsed;
  }
  consume(dt,impact){
    const c=this.car,p=this.player,st=c.state;
    this.impact=Math.max(impact,this.impact);
    // Measure even a single physics tick of boost before sampling tyre
    // wear at 60 Hz. The last fraction of a bottle cannot be spent twice.
    const used=Math.min(st.nitro,c.nitroFlow*dt);
    st.nitro-=used;this.usedNitro+=used;
    this.sampleUsage+=dt;
    if(!this.impact&&this.sampleUsage<1/60-1e-7)return;
    const before=st.fuel,interval=this.sampleUsage;
    usage(c,st,interval,this.impact,this.usedNitro);this.usedNitro=this.sampleUsage=0;this.impact=0;
    if(this.temporary)return;
    progress(p,'distance',c.speed*interval);
    if(p.homes.garage){
      p.meters+=c.speed*interval;
      if(p.meters>=1000){p.meters-=1000;p.profit+=85}
    }
    p.top=Math.max(p.top,c.kmh);
    if(before>0&&st.fuel===0){this.wasEmpty=true;this.emit({type:'empty'})}
    else if(before>4&&st.fuel<=4)this.emit({type:'alert',text:'Bensin menipis  ·  Cari SPBU di peta'});
    if(!this.city.job?.place.loan&&this.gripWarn<=this.elapsed){
      this.gripWarn=this.elapsed+10;
      for(const axle of ['front','rear'])if(st[axle+'Health']<=20){
        const name=axle==='front'?'depan':'belakang';
        if(this.options.replaceTires&&!purchase(p,axle,st[axle+'Tire'])){
          freshTires(c,axle);this.setOptions();this.emit({type:'alert',text:'Ban '+name+' diganti otomatis'});
        }else this.emit({type:'alert',text:'Ban '+name+' mulai aus  ·  Kunjungi SPBU'});
      }
    }
  }
  train(c,dt){
    const d=this.drift;
    if(this.lesson<5 && this.lesson>0 && d.longest<.92){
      if(c.kmh<12 && !d.pending)this.lesson=0;
      else if(this.lesson>=3 && !d.pending)this.lesson=c.gear>=2?2:1;
    }
    const next=this.lesson===0?c.kmh>32:
      this.lesson===1?c.gear>=2&&c.kmh>37:
      this.lesson===2?d.sliding:
      this.lesson===3?d.duration>=.92||d.longest>=.92:
      this.lesson===4?d.longest>=.92:false;
    if(next){this.lesson++;this.lessonTime=0;this.emit({type:'lesson',index:this.lesson})}
    else this.lessonTime+=dt;
  }
  step(input){
    if(this.ended)return;
    this.controls=input;
    const c=this.car;
    if(this.countdown>0){
      // The LAN grid uses one host clock even when a tab misses frames.
      if(this.id==='lan'){c.step(STEP,{...input,brake:1,clutch:1});return}
      const old=Math.ceil(this.countdown);
      this.countdown=Math.max(0,this.countdown-STEP);
      c.step(STEP,{...input,brake:1,clutch:1});
      if(this.countdown<1e-6){
        this.countdown=0;this.go=.78;this.emit({type:'go'});
      }else if(Math.ceil(this.countdown)!==old)this.emit({type:'count'});
      return;
    }
    this.go=Math.max(0,this.go-STEP);
    this.elapsed+=STEP;
    const lastGear=c.gear,stalled=c.stalled;
    this.trace?.beforeStep(c,input);
    if(this.hold>0){
      this.hold=Math.max(0,this.hold-STEP);
      c.step(STEP,{brake:1,clutch:1});
    }else c.step(STEP,input);
    if(c.gear!==lastGear)this.emit({type:'shift',gear:c.gear});
    if(!stalled&&c.stalled)this.emit({type:'stall'});
    let impact=Math.max(this.traffic.step(c,STEP),this.world.collide(c));
    for(let i=0;i<this.rivals.length;i++){
      const r=this.rivals[i];r.step(this);
      if(r.finish)continue;
      impact=Math.max(impact,contact(c,r.car));
      for(let j=0;j<i;j++)if(!this.rivals[j].finish)contact(r.car,this.rivals[j].car);
    }
    if(this.id==='drag'&&this.launch==null&&c.u>.7){
      this.launch=this.elapsed;this.emit({type:'launch',time:this.launch});
    }
    if(impact>0){this.touches++;this.emit({type:'impact',strength:impact})}
    this.drift.tick(STEP,c,impact,this.emit);
    this.trace?.afterStep(c,impact);
    this.techniques(c);if(this.lead)this.lead.step(this);
    this.consume(STEP,impact);
    if(this.id==='free')this.city.tick(STEP,impact);
    this.totalDistance+=c.speed*STEP;this.topSpeed=Math.max(this.topSpeed,c.kmh);
    if(this.course&&this.id!=='lan')this.raceTick(c);
    if(this.scored&&this.clock<=1e-6)this.finish();
    if(this.id==='practice')this.train(c,STEP);
  }
}
