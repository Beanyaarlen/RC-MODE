import {parts,rubber,blends,tank,emptyState,tankSeconds} from './chassis.js';

// Local careers contain only progress, resources and identifiers. Nothing
// from a save is interpreted as presentation text, markup or a file path.
export const events={
  sprint:{name:'Sprint Akari',kind:'Uji waktu',prize:960,group:'trial'},
  bay:{name:'Lingkar Teluk',kind:'Uji waktu',prize:1350,group:'trial'},
  touge:{name:'Nishi Run',kind:'Uji waktu',prize:1080,group:'trial'},
  haru:{name:'Haru Pass',kind:'Uji waktu',prize:760,group:'trial'},
  drift:{name:'Drift 90 detik',kind:'Drift bebas',prize:850,group:'skill',seconds:90,levels:[18000,9500,3200]},
  tandem:{name:'Tandem Aoba',kind:'Drift berpasangan',prize:1400,group:'skill',seconds:60,levels:[5500,2600,850]},
  gym:{name:'Slalom Aoba',kind:'Gymkhana',prize:670,group:'skill'},
  zones:{name:'Lintasan Delapan',kind:'Zona drift',prize:860,group:'skill',seconds:75,levels:[6800,3800,1400]},
  drag:{name:'Kaigan 402',kind:'Drag',prize:630,group:'club',rivals:['Jin']},
  duel:{name:'Tantangan Nishi',kind:'Duel',prize:1260,group:'club',rivals:['Sora']},
  circuit:{name:'Sirkuit Hibiki',kind:'Sirkuit',prize:1600,group:'club',rivals:['Yui','Aki'],laps:2,requires:['drag']},
  elite:{name:'Mahkota Teluk',kind:'Final elite',prize:2900,group:'club',rivals:['Ren','Riko'],requires:['duel','circuit']}
};
export const cups=[
  {id:'time',name:'Akari Works',races:['sprint','touge','bay'],rule:'Raih minimal perunggu di tiga uji waktu.',bonus:1700},
  {id:'dock',name:'Pier Six',races:['gym','drift','zones','tandem'],rule:'Raih minimal perunggu di empat acara teknik.',bonus:1500},
  {id:'night',name:'Night Line',races:['drag','duel','circuit','elite'],rule:'Menangi empat balapan melawan pembalap lokal.',bonus:3200}
];
export const eventIds=Object.keys(events);
export const needs=(p,k)=>(events[k]?.requires||[]).filter(id=>!p?.wins?.[id]);
export const properties={
  home:{name:'Garasi Chuo',cost:0,at:[29.34,-236,0],info:'Garasi awal dan bengkel'},
  loft:{name:'Loteng Nishi',cost:2400,at:[-352,196,Math.PI],info:'Rumah kedua dan layanan garasi'},
  warehouse:{name:'Gudang Aoba',cost:3700,at:[598,-70,0],info:'Garasi dermaga dan diskon ban 20%'},
  garage:{name:'Bengkel Hibiki',cost:4600,at:[224,205,Math.PI],info:'Bisnis bengkel, 85 CR per km'}
};
export const clampNumber=(x,def,min=0,max=1e9)=>Number.isFinite(x)?Math.max(min,Math.min(max,x)):def;
export const level=xp=>1+Math.floor(Math.sqrt(xp/180));
export const xpTarget=lv=>180*lv*lv;
export const titles=['Pendatang','Pembalap','Penjelajah','Spesialis','Veteran','Jawara','Legenda'];
export const driverTitle=p=>titles[Math.min(titles.length-1,Math.floor(level(p.xp)/2))];
export const tasks=[
  ['distance','Jelajahi 5 km',5000,360],
  ['drift','Kumpulkan 2.500 PT drift',2500,450],
  ['delivery','Antar satu paket',1,380],
  ['races','Selesaikan dua balapan',2,500],
  ['passes','Salip tiga mobil',3,330]
];
export const awards=[
  ['entry','Debut','Selesaikan satu acara',p=>p.races>=1,250],
  ['slick','Tanpa goresan','Menang tanpa benturan',p=>p.clean>0,350],
  ['powerslide','Lintas sudut','Bank 1.000 PT dalam satu drift',p=>p.slide>=1000,500],
  ['shift','Tepat putaran','Lakukan lima perpindahan gigi sempurna',p=>p.shifts>=5,340],
  ['runner','Kurir malam','Antar tiga paket',p=>p.delivery>=3,540],
  ['hunter','Jalur cepat','Salip sepuluh mobil',p=>p.passes>=10,500],
  ['radar','Batas kota','Tembus target ketiga radar',p=>Object.keys(p.cameras).length>=3,600],
  ['sakura','Pemburu stempel','Temukan semua 8 stempel',p=>Object.keys(p.stamps).length>=8,1000],
  ['local','Warga Aoba','Tempuh 25 km',p=>p.distance>=25000,850],
  ['formation','Seirama','Drift berpasangan selama 10 detik',p=>p.tandem>=10,650],
  ['valet','Kunci titipan','Antar mobil tanpa benturan',p=>p.fleet>=1,510],
  ['ace','Takhta Aoba','Selesaikan seluruh klub',p=>cups.every(c=>completed(p,c)),2500]
];
export const completed=(p,c)=>c.races.every(k=>p.wins[k]>0);
export function dayKey(now=new Date()){
  return now.getFullYear()*10000+(now.getMonth()+1)*100+now.getDate();
}
const keysMap=(src,keys,max=1e7)=>{
  const v={};
  for(const k of keys)if(Number.isFinite(src?.[k])&&src[k]>=1)v[k]=Math.min(max,Math.floor(src[k]));
  return v;
};
const option=(obj,k,fallback)=>typeof k==='string'&&Object.hasOwn(obj,k)?k:fallback;
export function vehicleState(src,owned){
  const st=src.state||{},state=emptyState(),fitted={};
  for(const k of Object.keys(parts))fitted[k]=Math.floor(clampNumber(src.fitted?.[k],0,0,owned[k]||0));
  for(const k of ['fuel','frontHealth','rearHealth','engineHealth','nitro'])
    state[k]=clampNumber(st[k],state[k],0,k==='fuel'?tank:k==='nitro'?tankSeconds({fitted}):100);
  state.blend=option(blends,st.blend,'normal');
  for(const k of ['frontTire','rearTire'])state[k]=option(rubber,st[k],'road');
  return {state,fitted};
}
export function career(src={},date=dayKey()){
  src=src||{};
  const owned={};
  for(const k of Object.keys(parts))owned[k]=Math.floor(clampNumber(src.owned?.[k],0,0,2));
  const {state,fitted}=vehicleState(src,owned);
  const daily=src.daily?.date===date?src.daily:{};
  const p={
    version:2,credits:Math.floor(clampNumber(src.credits,3200)),xp:Math.floor(clampNumber(src.xp,0)),
    owned,fitted,state,homes:{...keysMap(src.homes,Object.keys(properties),1),home:1},
    wins:keysMap(src.wins,eventIds),medals:keysMap(src.medals,eventIds,3),
    stamps:keysMap(src.stamps,Array.from({length:8},(_,i)=>'stamp'+i),1),
    cameras:keysMap(src.cameras,['radar0','radar1','radar2'],500),
    courier:keysMap(src.courier,['job0','job1','job2','job3','job4','job5'],99999),
    earned:keysMap(src.earned,awards.map(a=>a[0]),1),cups:keysMap(src.cups,cups.map(c=>c.id),1),
    daily:{...keysMap(daily,tasks.map(t=>t[0])),date,paid:keysMap(daily.paid,tasks.map(t=>t[0]),1)},
    leader:{},home:'home'
  };
  p.home=option(p.homes,src.home,'home');
  for(const k of ['races','clean','distance','slide','drift','delivery','shifts','passes','tandem','fleet','quality','top','profit','meters','transitions','cleanKm'])
    p[k]=clampNumber(src[k],0);
  for(const id of eventIds){
    if(!Array.isArray(src.leader?.[id]))continue;
    const list=src.leader[id].filter(item=>Number.isFinite(item?.score)&&item.score>=0&&item.score<1e8);
    p.leader[id]=list.slice(0,5).map(({score,place,medal})=>({score,place:clampNumber(place,0,0,3),medal:clampNumber(medal,0,0,3)}));
  }
  return p;
}
export function reward(p,cash,xp){
  p.credits+=Math.max(0,Math.round(cash));
  p.xp+=Math.max(0,Math.round(xp));
}
export function progress(p,id,amount){
  p[id]=(p[id]||0)+amount;
  p.daily[id]=(p.daily[id]||0)+amount;
}
export function claimBonuses(p){
  const result=[];
  for(const [k,label,target,prize] of tasks){
    if((p.daily[k]||0)<target||p.daily.paid[k])continue;
    p.daily.paid[k]=1;reward(p,prize,70);result.push([label,prize]);
  }
  for(const c of cups){
    if(p.cups[c.id]||!completed(p,c))continue;
    p.cups[c.id]=1;reward(p,c.bonus,310);result.push([c.name,c.bonus]);
  }
  for(const [k,label,,check,prize] of awards){
    if(p.earned[k]||!check(p))continue;
    p.earned[k]=1;reward(p,prize,110);result.push([label,prize]);
  }
  return result;
}
export const purse=(id,difficulty='normal')=>Math.round(events[id].prize*(events[id].rivals?({relaxed:1,normal:1.6,hard:2}[difficulty]||1):1));
export function payRace(p,id,result){
  const evt=events[id],{medal,score,place=0}=result;
  const rank=Math.max(0,['Selesai','Perunggu','Perak','Emas'].indexOf(medal));
  const won=evt.rivals?place===1:rank>0;
  const first=won&&!p.wins[id];
  if(evt.levels&&score<100)return {paid:0,xp:0,bonuses:[],won:false};
  const list=(p.leader[id]||=[]);
  list.push({score,place,medal:rank});
  list.sort((a,b)=>(a.score-b.score)*(evt.levels?-1:1));list.length=Math.min(list.length,5);
  if(won){p.wins[id]=(p.wins[id]||0)+1;if(result.clean)p.clean++}
  if(rank)p.medals[id]=Math.max(p.medals[id]||0,rank);
  progress(p,'races',1);
  const paid=Math.round(purse(id,result.difficulty)*([.25,.65,.82,1][rank]+(first?.3:0)+(result.clean?.1:0)));
  const xp=Math.round(paid*.23);
  reward(p,paid,xp);
  return {paid,xp,won,first,bonuses:claimBonuses(p)};
}
export const partCost=(id,n)=>Math.round(parts[id].cost*(n===2?1.72:1));
export function estimate(p,op,id){
  const s=p.state;
  if(op==='buy'&&Object.hasOwn(parts,id)&&p.owned[id]<2)return partCost(id,p.owned[id]+1);
  if(op==='repair')return Math.ceil((100-s.engineHealth)*5.6);
  if(op==='nitro')return Math.ceil((tankSeconds(p)-s.nitro)*17);
  if(op==='fuel'&&Object.hasOwn(blends,id)){
    const change=id!==s.blend;
    // At a change of grade, credit the remainder at the regular price.
    return Math.ceil((tank-s.fuel)*blends[id].price+(change?s.fuel*Math.max(0,blends[id].price-blends[s.blend].price):0));
  }
  if(op==='top')return Math.ceil(Math.min(5,tank-s.fuel)*blends[s.blend].price);
  if((op==='front'||op==='rear')&&Object.hasOwn(rubber,id))return Math.round(rubber[id].price*(p.homes.warehouse?.8:1));
  if(op==='property'&&Object.hasOwn(properties,id)&&!p.homes[id])return properties[id].cost;
  return null;
}
export function purchase(p,op,id){
  const cost=estimate(p,op,id),state=p.state;
  if(cost==null||cost<0)return 'Pilihan tidak tersedia';
  if(cost>p.credits)return 'Kredit belum cukup';
  if(op==='buy')p.fitted[id]=++p.owned[id];
  else if(op==='repair')state.engineHealth=100;
  else if(op==='nitro')state.nitro=tankSeconds(p);
  else if(op==='fuel'){state.fuel=tank;state.blend=id}
  else if(op==='top')state.fuel=Math.min(tank,state.fuel+5);
  else if(op==='property')p.homes[id]=1;
  else if(op==='front'||op==='rear'){
    if(state[op+'Health']===100&&state[op+'Tire']===id)return 'Ban ini sudah terpasang dan masih baru';
    state[op+'Health']=100;state[op+'Tire']=id;
  }else return 'Pilihan tidak tersedia';
  p.credits-=cost;
  return '';
}
export function fit(p,id,tier){
  if(!Object.hasOwn(parts,id)||!Number.isInteger(tier)||tier<0||tier>p.owned[id])return false;
  p.fitted[id]=tier;p.state.nitro=Math.min(p.state.nitro,tankSeconds(p));return true;
}
export function rescue(p){
  if(p.state.fuel>=1)return false;
  p.state.blend='normal';p.state.fuel=3;return true;
}
