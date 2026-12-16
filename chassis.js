import {editionFor} from './variants.js';
import {acHeat,acSprings,hasAC} from './a-chassis.js';

// Set-up is independent of the mesh. Numbers here describe the fictional
// R6, the road surface in Aoba and the pacing of a short single-player run.
export const tank=44;
export const blends={
  normal:{name:'Reguler',price:6,power:1,usage:1},
  race:{name:'Oktan tinggi',price:12,power:1.045,usage:1.08}
};
export const rubber={
  road:{name:'Jalanan',price:280,grip:1,life:1,heat:1},
  endurance:{name:'Enduro',price:360,grip:.966,life:1.65,heat:.82},
  race:{name:'Sport',price:550,grip:1.067,life:.74,heat:1.12},
  slide:{name:'Drift',price:430,grip:.928,life:1.35,heat:.87}
};
export const parts={
  ecu:{name:'ECU',cost:850,detail:'Torsi mesin +6% per tahap'},
  turbo:{name:'Turbo',cost:1250,detail:'Tekanan turbo lebih cepat, torsi atas +7% per tahap'},
  gearbox:{name:'Transmisi',cost:1050,detail:'Pindah gigi lebih cepat. Gigi 7 tersedia di tahap 2'},
  clutch:{name:'Kopling',cost:640,detail:'Kapasitas kopling +12% per tahap'},
  brakes:{name:'Rem',cost:530,detail:'Torsi rem kaki +8% per tahap'},
  bottle:{name:'Tabung nitro',cost:750,detail:'Tambahan 2 detik nitro per pengisian'},
  cooling:{name:'Pendingin',cost:490,detail:'Mengurangi keausan mesin dan panas ban'},
  light:{name:'Reduksi bobot',cost:1420,detail:'Bobot mobil berkurang 32 kg per tahap'}
};
export const baselineGears=[-3.36,0,3.21,2.09,1.515,1.18,.965,.802,.689];
export const advanced={
  tires:['Ban & rem',[
    ['frontPsi','Tekanan depan',22,42,1,32,' psi'],['rearPsi','Tekanan belakang',22,48,1,32,' psi'],
    ['brakePower','Daya rem kaki',70,125,1,100,'%'],['handPower','Daya rem tangan',45,135,1,100,'%'],
    ['ackermann','Ackermann',0,100,1,100,'%'],['coast','Kunci saat deselerasi',0,100,1,52,'%']
  ]],
  suspension:['Suspensi',[
    ['frontSpring','Pegas depan',60,145,1,100,'%'],['rearSpring','Pegas belakang',60,145,1,100,'%'],
    ['damping','Redaman depan',55,145,1,100,'%'],['rearDamping','Redaman belakang',55,145,1,100,'%'],
    ['roll','Stabilizer depan',30,75,1,54,'%'],
    ['camberF','Camber depan',-5,0,.1,-1,'°'],['camberR','Camber belakang',-5,0,.1,-1,'°'],
    ['height','Tinggi bodi',-55,40,5,0,' mm']
  ]],
  motor:['Mesin',[
    ['flywheel','Inersia roda gila',70,135,5,100,'%'],
    ['bitePoint','Titik gigit kopling',20,70,1,42,'%'],
    ['revMatch','Gas saat turun gigi',0,100,5,100,'%']
  ]],
  ratios:['Rasio gigi',[
    ...baselineGears.slice(2).map((v,i)=>['gear'+(i+1),'Gigi '+(i+1),[2.6,1.8,1.35,.93,.8,.69,.56][i],[4.2,2.55,1.76,1.32,1.02,.87,.74][i],.001,v,'']),
    ['gearR','Mundur',2.5,4.4,.01,3.36,'']
  ]]
};
export const limits=Object.fromEntries(Object.values(advanced).flatMap(([,rows])=>rows.map(([key,...rest])=>[key,rest])));
export function setupFor(saved){
  const cfg={};
  for(const [k,[,min,max,,base]] of Object.entries(limits)){
    const n=saved?.[k];cfg[k]=Number.isFinite(n)?Math.max(min,Math.min(max,n)):base;
  }
  if(!Number.isFinite(saved?.rearDamping))cfg.rearDamping=cfg.damping;
  return cfg;
}
export const tankSeconds=p=>6+2*(p?.fitted?.bottle||0);
export const factorySetup=id=>setupFor(editionFor(id).setup);
export function buildSpec(cfg=setupFor(),fitted={},consumables=null,edition='base'){
  const trim=editionFor(edition);
  if(!Number.isFinite(cfg?.rearDamping)||!Number.isFinite(cfg?.flywheel))cfg=setupFor(cfg);
  const level=k=>fitted[k]||0;
  const mass=trim.mass-32*level('light');
  const rollBias=(cfg.roll+(cfg.frontSpring-cfg.rearSpring)*.13)*.01;
  const axle=(side)=>{
    const front=side==='front',psi=front?cfg.frontPsi:cfg.rearPsi;
    const camber=front?cfg.camberF:cfg.camberR;
    const tire=rubber[consumables?.[side+'Tire']]||rubber.road;
    const alignment=1-Math.abs(camber+1)*.008;
    return {tire,camber,grip:tire.grip*alignment*(1-Math.abs(psi-32)*.0038),
      lateral:(1+(psi-32)*.007)*(1-(camber+1)*.014),heat:tire.heat*(1+Math.max(0,32-psi)*.018)};
  };
  return {
    mass,inertia:trim.inertia*mass/trim.mass,fullShift:trim.fullShift,h:.475+cfg.height*.001,rollBias,
    springs:acSprings(cfg),flywheel:.245*cfg.flywheel*.01,bite:cfg.bitePoint*.01,revMatch:cfg.revMatch*.01,
    weightRate:cfg.damping*.01*Math.sqrt((cfg.frontSpring+cfg.rearSpring)*.005),
    rollScale:200/(cfg.frontSpring+cfg.rearSpring),front:axle('front'),rear:axle('rear'),
    ackermann:cfg.ackermann*.01,coast:cfg.coast,brake:cfg.brakePower*.01*(1+.08*level('brakes')),
    hand:cfg.handPower*.01,ratios:[-cfg.gearR,0,...Array.from({length:7},(_,i)=>cfg['gear'+(i+1)])],
    last:level('gearbox')>=2?7:6,shiftTime:.158-.028*level('gearbox'),capacity:1+.12*level('clutch'),
    torque:trim.torque*(1+.06*level('ecu')),boost:level('turbo'),cooling:1+.35*level('cooling')
  };
}
export const stockSpec=buildSpec();
export const emptyState=()=>({fuel:tank,blend:'normal',frontTire:'road',rearTire:'road',
  frontHealth:100,rearHealth:100,engineHealth:100,nitro:6});

export function gripHealth(percent,temperature){
  return (1-.23*Math.max(0,1-percent/38))*(1-Math.max(0,temperature-103)*.002);
}

export function freshTires(car,axle){
  const first=axle==='front'?0:2;
  for(let i=first;i<first+2;i++){car.wheels[i].temp=36;car.wheels[i].stress=0}
}

// Wear comes from distance and work dissipated by the slipping tyres.
// In practice use an independent, replenishable set of consumables.
export function usage(car,state,dt,impact=0,usedNitro=null){
  const dose=usedNitro??car.nitroFlow*dt;
  if(usedNitro===null)state.nitro=Math.max(0,state.nitro-dose);
  const spec=car.spec,v=car.speed,d=v*dt;
  const demand=car.throttle*(car.rpm/6400);
  const burn=car.stalled?0:(.00043+v*.000105+.0105*demand)*dt+.006*dose;
  state.fuel=Math.max(0,state.fuel-burn*blends[state.blend].usage);
  state.engineHealth=Math.max(0,state.engineHealth-(Math.max(0,impact-3)*.48+
    (d*.000024+.045*dose+dt*.024*Math.max(0,car.rpm-7000)/600))/spec.cooling);
  for(let i=0;i<4;i++){
    const w=car.wheels[i],axle=i<2?spec.front:spec.rear;
    const work=w.skid*Math.min(1.8,v/17)*Math.min(1.4,w.load/3200);
    w.temp=hasAC(car)?acHeat(w,work,v,axle,spec.cooling,dt):Math.max(24,Math.min(160,w.temp+dt*(work*9.5*axle.heat-(w.temp-36)*(.047+.001*v)*spec.cooling)));
    const key=i<2?'frontHealth':'rearHealth';
    state[key]=Math.max(0,state[key]-(.00025*d+work*.092*dt*(1+Math.max(0,w.temp-96)*.012))/axle.tire.life);
  }
}
