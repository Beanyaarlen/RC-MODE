import {clamp} from './physics.js';
import {keyModes} from './steering.js';
import {keyInput,analogAxis,label,baseLayout} from './controls.js';
import {fit,estimate,purchase,rescue,properties,needs,events} from './career.js';
import {locations,available} from './city.js';
import {chooseCar} from './garage.js';
import {factorySetup,advanced,freshTires} from './chassis.js';
import {download,serialize,saveData} from './save.js';

export const cameraNames={chase:'Kejar',far:'Jauh',hood:'Kap',cockpit:'Kokpit'};
export const transmissions={manual:'Manual',clutch:'Manual + kopling',auto:'Otomatis'};
export const stations=['Mati','Aoba FM','Nami FM','Musik lokal'];
const cycle=(array,value)=>array[(array.indexOf(value)+1)%array.length];
const money=n=>Math.round(n).toLocaleString('id-ID')+' CR';
export function drive(g,action){
  if(g.run.lan?.drive(action))return;
  const c=g.car,s=g.run,o=g.settings;
  const clutch=!!keyInput(g.keys,g.commands).clutch||g.pad.clutch>.7;
  const toggle=(key,txt)=>{
    o[key]=!o[key];g.save();
    if(txt)g.notice(txt+'  ·  '+(o[key]?'Aktif':'Mati'),'',1.1);
  };
  if(action==='pause'||action==='help'||action==='map'||action==='photo')return g.goto(action);
  if(action==='interact'){
    if(s.id!=='free')return;
    const job=s.city.job;
    s.city.nearby();
    if(job&&!s.city.job)return;
    const place=s.city.near;
    if(s.city.job)return g.notice('Berhenti di '+s.city.job.place.to+' untuk menyelesaikan pengiriman.');
    if(!place)return g.notice(s.city.focus?'Berhenti untuk berinteraksi':'Cari aktivitas lewat peta  ·  '+label(o,'map'));
    if(place.event){g.selected=place.event;g.raceTab=events[place.event].group;return g.goto('races')}
    if(place.end){s.city.begin(place);return}
    g.site=place.id;
    if(place.fuel){g.serviceTab='fluids';return g.goto('service')}
    if(place.property&&g.player.homes[place.id]){g.garageTab='tune';return g.goto('garage')}
    if(place.property)return g.goto('property');
  }
  if(action==='recover')return s.recover();
  if(action==='reverse'){
    if(c.speed>1.5)return g.notice('Berhenti dulu untuk berganti arah','warn');
    return g.shift(c.gear===-1?1:-1,clutch);
  }
  if(action==='engine'&&c.stalled){
    const reason=c.startEngine(clutch);return g.notice(reason||'Mesin hidup',reason?'warn':'good');
  }
  if(action==='neutral'||action==='up'||action==='down'||action?.startsWith('gear')){
    if(c.transmission==='auto'&&action!=='gearR'&&action!=='gear1')return g.notice('Pilih manual dengan '+label(o,'mode'));
    const next=action==='neutral'?0:action==='gearR'?-1:action.startsWith('gear')?Number(action.slice(4)):c.gear+(action==='up'?1:-1);
    return g.shift(next,clutch);
  }
  if(action==='profile'){
    o.keyboard=cycle(['responsive','fast','soft','classic','custom'],o.keyboard);
    s.setOptions();g.save();g.notice('Kemudi keyboard  ·  '+keyModes[o.keyboard],'good',1.5);
  }
  if(action==='traffic'){
    if(s.id!=='free')return g.notice('Lalu lintas hanya tersedia di Jelajah kota');
    toggle('traffic','Lalu lintas');s.traffic.reset(c,o.traffic);
  }
  if(action==='camera'){
    o.cam=cycle(Object.keys(cameraNames),o.cam);
    g.notice('Kamera  ·  '+cameraNames[o.cam],'',.92);g.save();
  }
  if(action==='abs'){toggle('absOn','Rem ABS');s.setOptions()}
  if(action==='tc'){
    const on=o.tc==='on'||(o.tc==='auto'&&o.assist!=='raw');
    o.tc=on?'off':'on';s.setOptions();g.save();
    g.notice('Kontrol traksi  ·  '+(on?'Mati':'Aktif'),'',1.2);
  }
  if(action==='lamp')toggle('lamp','Lampu depan');
  if(action==='hazard')toggle('hazards','Hazard');
  if(action==='hud'){
    toggle('hideHud');g.renderMenu();
    if(o.hideHud)g.notice('HUD disembunyikan  ·  '+label(o,'hud')+' untuk menampilkan','',1.4);
  }
  if(action==='data')toggle('telemetry');
  if(action==='mode'){
    o.transmission=cycle(['manual','clutch','auto'],c.transmission);
    s.setOptions();g.notice('Transmisi  ·  '+transmissions[o.transmission],'good');g.save();
  }
  if(action==='music'){
    o.radio=cycle(g.audio.track?[0,1,2,3]:[0,1,2],o.radio);
    g.notice('Radio  ·  '+stations[o.radio]);g.save();
  }
  if(action==='boost'&&c.state.nitro<=0)g.notice('Nitro habis. Isi ulang di SPBU.');
}
export function gamepad(g){
  let pad;
  try{pad=navigator.getGamepads?.().find(p=>p?.mapping==='standard')}catch{}
  if(!pad){g.pad={};return}
  const down=n=>!!pad.buttons[n]?.pressed,o=g.settings;
  const steer=analogAxis(pad.axes[0]||0,o.deadzone/100,o.curve/100),old=o.layout==='yoru';
  g.pad={steer,gas:pad.buttons[7]?.value||0,brake:pad.buttons[6]?.value||0,hand:+down(0),clutch:+down(2),
    boost:+down(old?10:1),horn:+down(old?14:10),rear:old&&down(11),look:analogAxis(pad.axes[2]||0,.12,1.15)};
  const map=old?{1:'reverse',3:'camera',4:'down',5:'up',8:'map',9:'pause',12:'recover',13:'engine'}:
    {3:'camera',4:'down',5:'up',8:'map',9:'pause',11:'lamp',12:'interact',13:'recover',14:'reverse',15:'engine'};
  for(const [n,cmd] of Object.entries(map)){
    if(down(n)&&!g.padButtons[n]){
      if(g.page==='play')drive(g,cmd);
      else if(cmd==='pause'&&g.page==='pause'||cmd==='map'&&g.page==='map')g.back();
    }
    g.padButtons[n]=down(n);
  }
  if(Math.abs(steer)>.1||g.pad.gas>.1)g.padEnabled=true;
}
export function input(g){
  const keys=keyInput(g.keys,g.commands,g.settings.keyboard==='classic'),p=g.pad;
  g.view.rear=!!(keys.rear||p.rear);
  if(!g.pointerLook)g.view.look=(p.look||0)*Math.PI;
  const out={steer:keys.steer||p.steer||0,analog:!keys.steer&&Math.abs(p.steer||0)>.01};
  for(const k of ['gas','brake','hand','clutch','horn','boost'])out[k]=Math.max(keys[k],p[k]||0);
  if(g.pointerBrake){
    out.hand=1;
    out.mouseHand=!keys.hand;
  }
  return out;
}

// City and garage actions. UI and keyboard shortcuts share the same checks.
export function command(g,op,a,b){
  const o=g.settings,p=g.player,s=g.run,city=s.city;
  const d=a==='pin'?g.custom:locations[a];
  const refresh=()=>{
    const y=document.querySelector('.dialog,.tune-panel')?.scrollTop||0;
    g.apply();g.save();g.renderMenu();
    const el=document.querySelector('.dialog,.tune-panel');
    if(el)el.scrollTop=y;
    if(g.frozen)g.renderScene(0,true);
  };
  const select=d=>{
    g.pin=d.id;g.mapTab=d.group==='custom'?'service':d.group;g.renderMenu();
  };
  if(op==='race'&&events[a]){
    g.selected=a;g.raceTab=events[a].group;
    return g.goto('races');
  }
  if(op==='pin'&&d)return select(d);
  if(op==='route'&&d){
    if(city.job||s.timed||!available(p,d))return;
    if(s.id!=='free')g.start('free',s.world.recover(s.car));
    city.route(d);g.goto('play',true);
    g.notice('GPS  ·  '+d.name,'good');return;
  }
  if(op==='clearRoute'){city.route(null);g.renderMenu();return}
  if(op==='cancelJob'){city.cancel();g.renderMenu();g.notice('Pengiriman dibatalkan');return}
  if(op==='zoom'){g.zoomMap(Number(a));return}
  if(op==='centerMap'){g.mapCamera={x:19,y:-4,z:1};g.renderMenu();return}
  if(op==='showSite'){
    g.site=a;
    if(d.event){g.selected=d.event;g.raceTab=events[d.event].group;g.goto('races')}
    else g.goto('property');return;
  }
  if(op==='setHome'&&p.homes[a]){
    p.home=a;refresh();g.notice('Titik awal  ·  '+properties[a].name);return;
  }
  if(op==='travel'&&p.homes[a]&&!city.job&&!s.timed){g.start('free',properties[a].at);return}
  if(op==='pay'){
    const cost=estimate(p,a,b),error=purchase(p,a,b);
    if(error)return g.notice(error,'warn');
    if(a==='front'||a==='rear')freshTires(g.car,a);
    refresh();
    g.notice((a==='buy'?'Terpasang':a==='property'?'Properti dibeli':'Servis selesai')+'  ·  −'+money(cost),'good');
    return;
  }
  if(op==='fit'){fit(p,a,Number(b));refresh();return}
  if(op==='collectProfit'&&p.profit>=1){
    const amount=Math.floor(p.profit);p.profit-=amount;p.credits+=amount;
    refresh();g.notice('Pendapatan bengkel  ·  +'+money(amount));return;
  }
  if(op==='rescue'){
    if(!rescue(p))return g.notice('Bantuan tersedia saat bensin kurang dari 1 liter');
    g.car.startEngine(true);refresh();g.notice('Bantuan darurat  ·  3 liter reguler');return;
  }
  if(op==='practiceCar'){
    if(g.page==='pause'&&s.id==='practice'&&chooseCar(g,a)){
      g.start('practice');g.save();
    }
    return;
  }
  if(op==='car'){
    if(g.page!=='garage'||s.timed||s.city.job||s.id!=='free')return;
    if(!chooseCar(g,a))return;
    s.changeCar(false);g.effects.reset();g.dynoGear=2;
    refresh();return;
  }
  if(op==='slot'){
    if(a==='store'){
      g.slots[+b]={setup:{...o.setup},tune:{...o.tune}};
      refresh();g.notice('Setelan '+(+b+1)+' tersimpan');
    }else if(g.slots[+b]){
      const slot=g.slots[+b];o.setup={...slot.setup};o.tune={...slot.tune};o.preset='custom';
      refresh();g.notice('Setelan '+(+b+1)+' terpasang');
    }
    return;
  }
  if(op==='stock'){
    const base=factorySetup(o.edition);
    for(const [key] of advanced[g.tuneTab][1])o.setup[key]=base[key];
    refresh();return;
  }
  if(op==='binding'){g.listening=a;g.renderMenu();return}
  if(op==='resetKeys'){o.bindings=baseLayout(o.layout);g.listening=null;refresh();return}
  if(op==='acSource'){
    download('data:text/javascript;base64,'+document.getElementById('ac-source').content.textContent,'a-chassis.js');return;
  }
  if(op==='download'){
    download(URL.createObjectURL(new Blob([serialize(g)],{type:'application/json'})),'Yoru Drive - Profil.json');return;
  }
  if(op==='load'){
    const picker=document.createElement('input');picker.type='file';picker.accept='.json';
    picker.onchange=async()=>{
      try{
        const file=picker.files[0];if(!file||file.size>5000000)throw Error();
        const data=saveData(JSON.parse(await file.text()));if(!data.settings)throw Error();
        g.importing=data;g.renderMenu();
      }catch{g.notice('Berkas profil tidak valid')}
    };picker.click();return;
  }
  if(op==='loadConfirm'){
    if(g.importing&&a==='yes'){
      Object.assign(g,g.importing);s.player=g.player;s.city.player=g.player;s.records=g.records;s.options=g.settings;s.practiceRuns={};
      s.start('free',properties[g.player.home].at);g.apply();g.save();g.goto('home',true);
      g.notice('Profil dipulihkan');
    }
    g.importing=null;g.renderMenu();return;
  }
  if(op==='savePhoto'){
    g.renderScene(0,true);download(document.getElementById('view').toDataURL('image/png'),'Aoba-'+Date.now()+'.png');
    g.notice('Foto disimpan');return;
  }
  if(op==='resetPhoto'){g.resetPhoto();g.renderMenu();g.drawNeeded=true;if(g.frozen)g.renderScene(0,true);return}
  if(op==='track'){
    const chooser=document.createElement('input');chooser.type='file';chooser.accept='audio/*';chooser.multiple=true;
    chooser.onchange=()=>{
      if(!chooser.files.length)return;
      g.audio.loadMusic([...chooser.files],()=>g.notice('Audio tidak didukung browser'));
      o.radio=3;refresh();g.notice('Musik lokal siap saat berkendara');
    };chooser.click();return;
  }
  if(op==='nextTrack'){g.audio.nextMusic();o.radio=3;refresh();return}
  return false;
}
export function locked(g,id){
  const missing=needs(g.player,id);
  return missing.length?'Menangi '+missing.map(k=>events[k].name).join(' dan ')+' dahulu':'';
}
