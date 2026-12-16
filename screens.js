import {editions,editionFor} from './variants.js';
import {dynoPoint} from './dyno.js';
import {acRanges,hasAC,currentModel} from './a-chassis.js';
import {assistedHandbrake,driftAim,isSharp} from './road-control.js';
import {keyModes,getRates} from './steering.js';
import {icon,badge,logo} from './icons.js';
import {PAINTS} from './vehicle.js';
import {speedAt,presets} from './physics.js';
import {points,sessions,timeString} from './session.js';

import {key,glyph,action,back,header,guide,row,segmented,toggle,range,tabs} from './ui.js';
import {calendar,service,workshop,property,bindings,profileChip,photo,radio} from './panels.js';
import {cityMapView} from './map-view.js';
import {cameraNames as cameras,transmissions as transNames,locked} from './commands.js';
import {events,eventIds,purse} from './career.js';
import {label,layouts,mapping} from './controls.js';
import {buildSpec,blends} from './chassis.js';
export {eventIds,cameras,transNames};
export const places={
  center:['Pusat kota',29.34,-236,0],dock:['Dermaga Aoba',522,-62,0],
  coast:['Jalan pesisir',775,100,Math.PI],west:['Nishi Link',-697,-100,Math.PI/2],
  bridge:['Jembatan Nami',288,-520,-1.956],tunnel:['Terowongan Kita',27,316,.005],
};
export function mapSVG(world,session=null,course=null,practice=false,noWarp=false) {
  function path(points){
    return 'M'+points.map(p=>Math.round(p[0])+','+Math.round(-p[1])).join('L');
  }
  const roads=world.roads.map(r=>path(r.points)).join('');
  let track='';
  if(course) {
    const p=course.start;
    track=`<path d="${path(course.points)}" stroke="#ff3260" stroke-width="22" stroke-linejoin="round" fill="none"/>
      <circle cx="${p[0]}" cy="${-p[1]}" r="25" fill="#fff" stroke="#ff3260" stroke-width="10"/>`;
  }
  let you=session?`<g transform="translate(${session.car.x} ${-session.car.y}) rotate(${session.car.a*180/Math.PI})">
    <circle r="52" fill="#3bf1ff" fill-opacity=".22"/><path d="M0 -38 28 29 0 17 -28 29Z" fill="#46efff" stroke="#051523" stroke-width="5"/></g>`:'';
  if(session?.checkpoint){
    const [x,y]=session.checkpoint;
    you+=`<circle cx="${x}" cy="${-y}" r="24" fill="#ffd364" stroke="#effaff" stroke-width="6"/>`;
  }
  const tags=[[-91,18],[105,44],[-84,-65],[-87,-51],[16,92],[96,-30]];
  const pins=!session||session.timed||noWarp?'':Object.entries(places).map(([id,[label,x,y]],i)=>{
    const [dx,dy]=tags[i];
    return `<g class="pin-target" data-action="warp:${id}" transform="translate(${x} ${-y})">
      <title>${label}</title>
      <path d="M0 0L${dx} ${dy}" stroke="#fb5884" stroke-width="8"/>
      <circle r="12" fill="#ff4878"/>
      <circle cx="${dx}" cy="${dy}" r="45" fill="#ff3764" stroke="#091022" stroke-width="9"/>
      <text x="${dx}" y="${dy+20}" font-size="61" font-family="Raj" font-weight="700" fill="white" text-anchor="middle">${i+1}</text></g>`;
  }).join('');
  const names=[[-215,29,'CHUO'],[548,18,'AOBA'],[-476,218,'NISHI'],[205,-409,'KAIGAN'],[111,490,'KITA']];
  return `<svg class="routes" viewBox="-846 -694 1730 1380" role="img" aria-label="Peta jalan Kota Aoba">
    <defs><pattern id="grid" width="88" height="88" patternUnits="userSpaceOnUse"><path d="M88 0H0V88" fill="none" stroke="#29334d" stroke-width="2"/></pattern></defs>
    <rect x="-846" y="-694" width="1730" height="1380" fill="url(#grid)"/>
    <path d="${roads}" stroke="#172139" stroke-width="46" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
    <path d="${roads}" stroke="${course?'#45516d':'#7181a1'}" stroke-width="22" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
    <rect x="453" y="-114" width="193" height="228" fill="${practice?'#ff326070':'#2b5871'}"/>
    ${practice?'<g fill="none" stroke="#ff6c8c" stroke-width="12"><circle cx="509" r="39"/><circle cx="591" r="39"/></g>':''}
    ${track}
    ${names.map(([x,y,t])=>`<text x="${x}" y="${-y}" fill="#bfcae2" font-family="Raj" font-weight="700" letter-spacing="6" font-size="40" text-anchor="middle">${t}</text>`).join('')}
    ${pins}
    <g pointer-events="none">${you}</g>
  </svg>`;
}
function home(g) {
  const o=g.settings;
  return `<div class="tint"></div>
  <div class="home-top"><div class="place">${badge}<span class="topjp">夜走</span><span class="vline"></span>AOBA CITY  /  2.5</div>
  <nav class="tools">${profileChip(g.player)}${glyph('help','keys','Kontrol · '+label(o,'help'))}${glyph('mute',o.mute?'mute':'sound',o.mute?'Aktifkan suara':'Bisukan suara')}${glyph('settings','settings','Pengaturan')}${glyph('full',document.fullscreenElement?'shrink':'expand','Layar penuh · F11')}</nav></div>
  <div class="home-main">
  ${logo}
  <nav class="menu" aria-label="Menu utama">
    ${g.lan?action('lan','Main bareng','wifi',true):''}
    ${action('start:free','Jelajah kota','city',!g.lan)}
    ${action('start:practice','Latihan drift','drift')}
    ${action('races','Balapan','flag')}
    ${action('garage','Garasi','garage')}
  </nav>
  </div>
  <div class="home-foot">${guide()}
    <button data-action="garage" class="vehicle-tag" title="Buka garasi">
      <span>${icon('gear')}</span><div><strong>${editionFor(o.edition).name.toUpperCase()}</strong><small>1996 <i></i> RWD <i></i> ${g.player.fitted.gearbox===2?'7':'6'} ${o.transmission==='auto'?'AT':o.transmission==='clutch'?'MT + KOPLING':'MT'}</small></div>${icon('next')}
    </button>
  </div>`;
}
function races(g){
  const p=g.player,id=g.selected,evt=events[id],tab=evt.group;
  const course=g.run.courses.find(c=>c.id===id),best=g.records[id],lock=locked(g,id);
  const rival=g.world.rivals?.[id];
  const list=eventIds.filter(k=>events[k].group===tab).map(k=>{
    const c=g.run.courses.find(c=>c.id===k),e=events[k];
    const info=(c?(c.length/1000).toFixed(2).replace('.',',')+' km':e.seconds+' detik');
    return `<button class="race-item" data-action="select:${k}" aria-pressed="${k===id}">${icon(locked(g,k)?'lock':e.rivals?'flag':e.levels?'drift':'timer')}
      <span><b>${e.name}</b><small>${e.kind} · ${info}</small></span>${icon(p.wins[k]?'check':'next')}</button>`;
  }).join('');
  const target=evt.rivals?evt.rivals.join(' · '):evt.levels?points(evt.levels[0])+' PT':timeString(course.goal);
  const caption=lock||(id==='drift'?'Rangkai drift selama 90 detik':id==='tandem'?'Ikuti drift Kaze merah dalam jarak 3–27 m. Gunakan setelan Drift dan gigi 2.':course.info);
  return `<section class="dialog wide events-panel">
    ${header('Aoba City   /   '+points(p.credits)+' CR','Balapan')}
    ${tabs('raceTab',{trial:'Uji waktu',skill:'Teknik',club:'Lawan lokal'},tab,'tabbar')}
    <div class="split">
      <div class="race-list">${list}</div>
      <div class="map-box">${mapSVG(g.world,null,course,!!evt.levels)}<div class="map-caption ${lock?'locked':''}">${caption}</div></div>
    </div>
    ${evt.rivals?row('Tingkat lawan',segmented('difficulty',{relaxed:'Santai',normal:'Normal',hard:'Sulit'},g.settings.difficulty),'Kalahkan lawan untuk maju di Night Line'):''}
    <div class="facts">
      <span>Rekor pribadi<strong>${best?(evt.levels?points(best.score)+' PT':timeString(best.score)):'—'}</strong></span>
      <span>${evt.rivals?'Lawan':'Target emas'}<strong>${target}</strong></span>
      <span>Hadiah emas<strong>${points(purse(id,g.settings.difficulty))} CR</strong></span>
      ${action('start:'+id,lock?'Terkunci':'Mulai',lock?'lock':'flag',true,lock?'disabled':'')}
    </div>
    <div class="event-footer"><button class="textlink" data-action="career">${icon('record')} Progres klub</button>
      ${rival&&g.settings.ghost?'Bayangan · '+timeString(best?.score??rival.score):''}
      <button data-action="service" class="textlink">${icon('fuel')} ${p.state.fuel.toFixed(1)} L · Pit stop</button></div>
  </section>`;
}
function garage(g){
  const o=g.settings,t=o.tune;
  const look=g.garageTab==='look',gear=g.garageTab==='tune';
  const color=PAINTS[o.paint][0];
  return `<div class="tint shop"></div><div class="tune-panel">
    ${back()}
    <div class="tune-title"><div><div class="kicker">${badge} GARASI</div><h2>${editionFor(o.edition).name}</h2></div><button class="chip" data-action="service">${icon('fuel')} ${points(g.player.credits)} CR</button></div>
    ${tabs('garageTab',{cars:'Mobil',tune:'Performa',setup:'Sasis',dyno:'Dyno',parts:'Komponen',look:'Tampilan',slots:'Slot'},g.garageTab,'tabbar')}
    ${look?`<div class="custom">
      <div class="paint-title"><b>Warna bodi</b><span>${color}</span></div>
      <div class="swatches">${PAINTS.map(([name,hex],i)=>`<button style="--paint:${hex}" data-action="pick:paint:${i}" title="${name}" aria-label="${name}" aria-pressed="${o.paint===i}"></button>`).join('')}</div>
      ${row('Pelek',segmented('rim',{0:'6 palang',1:'10 palang',2:'Perunggu'},o.rim))}
      ${row('Spoiler',toggle('wing',o.wing))}
      <p class="sub">Tampilan mobil tersimpan otomatis di browser ini.</p></div>`:!gear?workshop(g):
      `<div class="tuning">${segmented('preset',{street:o.edition==='base'?'Jalanan':'Bawaan',drift:'Drift',grip:'Grip'},o.preset)}
      ${range('power','Tenaga mesin',85,125,1,t.power,'%','Persentase torsi terhadap setelan dasar')}
      ${range('final','Rasio final',3.5,4.85,.05,t.final,'','Rasio lebih besar mempersingkat setiap gigi')}
      ${range('lock','Kunci diferensial',0,100,1,t.lock,'%','Menambah hubungan putaran kedua roda belakang')}
      ${range('grip','Grip ban belakang',82,112,1,t.grip,'%','Grip rendah memudahkan selip ketika digas')}
      ${range('angle','Sudut kemudi',30,52,1,t.angle,'°','Batas sudut roda depan')}
      ${range('bias','Porsi rem depan',53,73,1,t.bias,'%','Distribusi pengereman ke roda depan')}
      <div class="tune-info" id="gearing">${gearing(o,g.player)}</div></div>`}
    <div class="savebar">${action('start:practice','Uji drift','drift',false)}${action('back','Selesai','check',true)}</div>
  </div><div class="orbit-help">${icon('mouse')} Seret untuk memutar kamera</div>`;
}
export function gearing(o,p){
  const spec=buildSpec(o.setup,p?.fitted,p?.state,o.edition),fuel=blends[p?.state.blend||'normal'].power;
  const peak=o.roadModel===currentModel&&p?
    dynoPoint(4600,2,o.tune,spec,p.state).torque:345*o.tune.power/100*spec.torque*fuel*(1+spec.boost*.07);
  const showAngle=isSharp(o)&&assistedHandbrake(o);
  const aim=Math.round(driftAim(o.tune.angle)*(o.assist==='safe'?.79:1));
  return `<span>Batas gigi 2 <b>${Math.round(speedAt(2,o.tune.final,7650,spec.ratios))} km/j</b></span><span>Torsi puncak <b>${Math.round(peak)} Nm</b></span><span>Bobot <b>${spec.mass} kg</b></span>${showAngle?`<span title="Sasaran bantuan kemudi saat gas, belok dan rem tangan penuh. Sudut aktual mengikuti kecepatan dan grip ban.">Target selip <b>${aim}°</b></span>`:''}`;
}
function steeringPanel(o){
  const rates=getRates(o);
  const locked=o.keyboard==='classic',raw=o.assist==='raw';
  const explanation=locked?'Klasik memakai respons keyboard versi awal. Pilih profil lain untuk menyetel kecepatan setir.':
    raw?'Pilih Standar, Ringan atau Stabil di tab Berkendara untuk memakai bantuan tikungan dan drift.':
    assistedHandbrake(o)&&isSharp(o)?'Saat belok sambil gas, ketuk '+label(o,'hand')+' untuk memulai drift atau tahan agar belokan lebih rapat. Lepas dan balas setir untuk meluruskan.':
    assistedHandbrake(o)?'Tahan gas, belok, lalu coba '+label(o,'hand')+'. Jika satu tombol tidak menyala, gunakan klik kiri sebagai rem tangan saat berkendara.':
    o.driftAssist?'Saat drift, tombol arah sebaliknya membantu menahan putaran mobil. Lepas '+label(o,'hand')+' agar gas kembali menggerakkan roda belakang.':
    'Bantuan drift mati. Atur sudut dengan '+label(o,'left')+' / '+label(o,'right')+', lalu gunakan '+label(o,'gas')+' + '+label(o,'half')+' untuk gas separuh.';
  return `<div class="setting-content keyboard-options">
    <div class="key-title"><b>Respons keyboard</b><span>${key(label(o,'profile'))} Ganti saat berkendara</span></div>
    ${segmented('keyboard',keyModes,o.keyboard)}
    <div class="axis-card" id="axis-preview" data-dir="0">
      <div class="key-title"><span>Tes tombol bersamaan  ·  60 km/jam</span><output id="axis-value">0%</output></div>
      <div class="axis-row">${key(label(o,'left'))}<div class="axis-track"><i></i></div>${key(label(o,'right'))}</div>
      <div class="key-check"><span>${key(label(o,'gas'))} Gas</span><span>${key(label(o,'brake'))} Rem</span><span>${key(label(o,'hand'))} Rem tangan</span></div>
    </div>
    ${locked?'':`<div class="key-sliders">
      ${range('turn','Kecepatan mulai belok',60,150,5,rates.turn,'%','Respons saat A atau D mulai ditekan')}
      ${range('release','Kembali ke tengah',60,150,5,rates.release,'%','Respons saat tombol belok dilepas')}
      ${range('opposite','Kecepatan berganti arah',60,150,5,rates.opposite,'%','Respons saat berpindah dari A ke D atau sebaliknya')}
    </div>`}
    ${locked||raw?'':row('Bantuan tikungan',toggle('cornerAssist',o.cornerAssist),'Menyesuaikan gas dan sudut roda saat berbelok')+
      row('Bantuan drift',toggle('driftAssist',o.driftAssist),'Mengatur kemudi, tekanan rem dan tenaga saat selip')}
    <p class="sub">${explanation}</p>
  </div>`;
}
const acFields={
  CSAmt:['Kekuatan countersteer','%','Besarnya koreksi kemudi saat mobil meluncur menyamping. Nol mematikan koreksi ini.'],
  CSSteerThresh:['Batas input setir','%','Bantuan aktif di bawah ambang ini. Pada keyboard, menekan arah berarti input penuh.'],
  CSSpeedThresh:['Kecepatan minimum',' km/jam','Bantuan baru bekerja di atas kecepatan ini.'],
  SteerSmoothing:['Respons setir','','Nilai tinggi mempercepat bagian akhir gerak setir. Nilai rendah lebih halus.']
};
export function acValue(id,value){
  return String(value).replace('.',',')+acFields[id][1];
}
function chassisPanel(o){
  const active=hasAC(o);
  const enabled=active&&o.driftAssist&&o.assist!=='raw'&&o.keyboard!=='classic';
  const status=!active?'Model lama aktif':enabled?'Uji kemudi':'Koreksi nonaktif';
  const help=!active?'Setelan ini hanya berlaku pada model A-Chassis.':
    !enabled?'Untuk mencoba koreksi otomatis, aktifkan bantuan kemudi dan bantuan drift, lalu pilih profil selain Klasik.':
    'Coba tekan '+label(o,'left')+' atau '+label(o,'right')+'. Saat tombol dilepas, setir mengikuti arah selip. Respons rendah membuat gerakan setir lebih halus.';
  return `<div class="setting-content keyboard-options ac-options">
    <div class="key-title"><b>${status}</b>${active?'<span>Contoh selip ke kiri 30° · 60 km/jam</span>':'<button class="textlink" data-action="pick:roadModel:ac25">Aktifkan A-Chassis</button>'}</div>
    <div class="axis-card" id="axis-preview" data-dir="0">
      <div class="key-title"><span id="axis-status">Tanpa koreksi</span><output id="axis-value">0%</output></div>
      <div class="axis-row">${key(label(o,'left'))}<div class="axis-track"><i></i></div>${key(label(o,'right'))}</div>
    </div>
    <p class="sub">${help}</p>
    <div class="ac-sliders">${Object.entries(acFields).map(([id,[name,unit,tip]])=>
      range(id,name+' <small>'+id+'</small>',...acRanges[id],o.ac[id],unit,tip)).join('')}</div>
  </div>`;
}
function settings(g){
  const o=g.settings,driving=g.settingsTab==='driver';
  let detail={manual:'Pindah gigi sendiri. Kopling otomatis saat mulai dan saat ganti gigi.',clutch:'Mulai di N. Tahan '+(mapping(o).KeyZ==='clutch'?'Z':label(o,'clutch'))+' saat pindah gigi. Gunakan kopling dan '+label(o,'engine')+' jika mesin mati.',auto:o.arcade?'Tahan '+label(o,'brake')+' setelah berhenti untuk mundur. Tahan '+label(o,'gas')+' untuk maju lagi.':'Gigi maju berpindah otomatis. Tekan '+label(o,'reverse')+' saat berhenti untuk mundur.'}[o.transmission];
  if(!driving)detail='';
  return `<section class="dialog preferences">
    ${header('Yoru Drive','Pengaturan')}
    ${tabs('settingsTab',{driver:'Berkendara',steer:'Kemudi',chassis:'A-Chassis',keys:'Tombol',visual:'Grafis & suara'},g.settingsTab,'tabbar')}
    ${g.settingsTab==='keys'?bindings(g):g.settingsTab==='chassis'?chassisPanel(o):g.settingsTab==='steer'?steeringPanel(o):driving?`<div class="setting-content">
      ${row('Model kendaraan',segmented('roadModel',{ac25:'A-Chassis',ac:'2.4',street:'2.3',street22:'2.2',street21:'2.1',yoru2:'2.0'},o.roadModel),o.roadModel===currentModel?'2.5 · Mesin turbo dan suspensi dinamis':o.roadModel==='ac'?'2.4 · A-Chassis dan ban Pacejka':o.roadModel==='street'?'2.3 Tajam · Sudut drift lebih besar':'Respons ban dan kemudi versi '+(o.roadModel==='street22'?'2.2':o.roadModel==='street21'?'2.1':'2.0'))}
      ${row('Transmisi',segmented('transmission',transNames,o.transmission))}
      ${o.transmission==='auto'?row('Mundur otomatis',toggle('arcade',o.arcade),'Mode Arcade'):''}
      <p class="sub">${detail}</p>
      ${row('Bantuan kemudi',segmented('assist',{sport:'Standar',light:'Ringan',raw:'Mati',safe:'Stabil'},o.assist))}
      <p class="sub">${o.assist==='sport'?'Untuk drift dengan keyboard. Atur bantuan drift di tab Kemudi.':o.assist==='safe'?'Mengurangi selip saat akselerasi dan membantu mengoreksi arah.':o.assist==='light'?'Koreksi yaw lebih lemah. Lebih banyak kendali saat selip.':'Koreksi kemudi mati. Kontrol traksi mengikuti pilihan di bawah.'}</p>
      ${row('Kontrol traksi',segmented('tc',{auto:'Adaptif',on:'Aktif',off:'Mati'},o.tc))}
      ${row('Rem ABS',toggle('absOn',o.absOn))}
      ${row('Penanda kota',toggle('markers',o.markers),'Tampilkan lokasi di jalan dan minimap')}
      ${row('Kamera',segmented('cam',cameras,o.cam))}
      ${row('Telemetri kendaraan',toggle('telemetry',o.telemetry))}
      ${row('Lalu lintas saat jelajah',toggle('traffic',o.traffic))}
      ${row('Mobil bayangan',toggle('ghost',o.ghost),'Rekor sendiri atau pengemudi uji')}
      ${row('Petunjuk tombol',toggle('hints',o.hints))}
    </div>`:
    `<div class="setting-content">
      ${row('Kualitas',segmented('quality',{auto:'Adaptif',low:'Rendah',medium:'Sedang',high:'Tinggi'},o.quality))}
      <p class="sub">Adaptif menyesuaikan resolusi saat berkendara. Gunakan Rendah jika gambar tersendat.</p>
      ${row('Gerimis',toggle('rain',o.rain),'Aspal tetap basah')}
      ${row('Kurangi gerakan',toggle('reduced',o.reduced),'Matikan gerimis, gerak menu, dan guncangan kamera')}
      ${row('Bisukan suara',toggle('mute',o.mute))}
      ${range('volume','Volume',0,1,.01,o.volume,'%')}
      ${radio(g)}
      <button class="textlink" data-action="credits">Tentang game dan lisensi ${icon('next')}</button>
    </div>`}
    <div class="dialog-tail"><button class="textlink" data-action="${g.settingsTab==='chassis'?'acDefault':g.settingsTab==='steer'?'steerDefault':'defaults'}">${g.settingsTab==='chassis'?'Pulihkan A-Chassis':g.settingsTab==='steer'?'Pulihkan kemudi':'Pulihkan setelan awal'}</button>${action('back','Selesai','check',true)}</div>
  </section>`;
}

function help(g){
  const o=g.settings,kb=g.helpTab==='keys',old=o.layout==='yoru',lookup=mapping(o);
  const k=n=>label(o,n);
  const controls=kb?[
    ['Gas / rem',k('gas'),k('brake')],['Belok kiri / kanan',k('left'),k('right')],
    ['Rem tangan',k('hand'),'Klik kiri'],['Kopling',k('clutch'),...(lookup.KeyZ==='clutch'&&k('clutch')!=='Z'?['Z']:[])],
    ['Naik gigi',k('up'),...(lookup.KeyE==='up'&&k('up')!=='E'?['E']:[])],
    ['Turun gigi',k('down'),...(lookup.KeyQ==='down'&&k('down')!=='Q'?['Q']:[])],
    ['Netral / mundur',k('neutral'),k('reverse')],['Gigi langsung','Num 0–7','Num .'],
    ['Nitro / gas separuh',k('boost'),k('half')],['Transmisi / starter',k('mode'),k('engine')],
    ['Traksi / ABS',k('tc'),k('abs')],['Profil kemudi',k('profile')],['Lampu / hazard',k('lamp'),k('hazard')],
    ['Klakson / radio',k('horn'),k('music')],['Kamera / belakang',k('camera'),k('rear')],
    ['Lihat sekitar','Seret klik kanan'],['Peta / interaksi',k('map'),k('interact')],
    ['Panel / telemetri',k('hud'),k('data')],['Kembali ke jalan',k('recover')],
    ['Lalu lintas / foto',k('traffic'),k('photo')],['Jeda / panduan',k('pause'),k('help')]
  ]:[
    ['Gas','RT'],['Rem','LT'],['Kemudi','Stik kiri'],['Naik / turun gigi','RB','LB'],
    ['Rem tangan','A'],['Kopling','X'],['Mundur / maju',old?'B':'D-pad ←'],['Kamera','Y'],
    [old?'Lihat belakang':'Lampu depan','RS'],['Kembali ke jalan',old?'D-pad ↑':'D-pad ↓'],
    ['Hidupkan mesin',old?'D-pad ↓':'D-pad →'],['Nitro',old?'LS':'B'],
    ['Peta','View'],['Jeda','Menu'],['Lihat sekitar','Stik kanan'],['Interaksi',old?k('interact'):'D-pad ↑']
  ];
  const note=kb?(assistedHandbrake(o)?
    'Tahan '+k('gas')+' dan belok dengan '+k('left')+' atau '+k('right')+'. Ketuk '+k('hand')+' untuk memulai drift atau tahan untuk belokan rapat. Lepas rem tangan dan balas setir sebentar untuk meluruskan. Klik kiri juga bisa dipakai sebagai rem tangan.':
    'Kurangi kecepatan dengan '+k('brake')+' sesuai kebutuhan. Ketuk '+k('hand')+' saat berbelok untuk memulai selip. Lepas rem tangan dan balas setir untuk meluruskan mobil.'):
    'Gunakan gamepad standar. Atur sudut dengan stik kiri, tarik rem tangan dengan A dan jaga gas dengan RT. Gunakan keyboard atau mouse di menu.';
  return `<section class="dialog wide instructions">
    ${header('Panduan  /  '+layouts[o.layout],'Kontrol')}
    ${tabs('helpTab',{keys:'Keyboard',pad:'Gamepad',city:'Kota & karier'},g.helpTab,'tabbar')}
    ${g.helpTab==='city'?`<div class="city-guide">
      ${row('Cari aktivitas',key(k('map')),'Pilih ikon atau klik jalan di peta. Tekan X untuk menandai rute dan ikuti panah biru.')}
      ${row('Masuk lokasi',key(k('interact')),'Berhenti di dekat SPBU, garasi, acara atau lokasi paket. Berhenti di tujuan untuk mengantar.')}
      ${row('Jelajah',icon('pin'),'Lewati radar di atas target, salip bersih, dan kumpulkan delapan stempel.')}
      ${row('Karier',icon('record'),'Selesaikan tantangan harian dan tiga klub. Menangi drag untuk membuka sirkuit. Menangi duel dan sirkuit untuk maju ke final.')}
      ${row('Perawatan',icon('wrench'),'Periksa bensin, nitro, mesin dan ban di pit stop. Di bawah satu liter tersedia bantuan lewat peta.')}
      ${row('Penyimpanan',icon('home'),'Ekspor melalui Karier › Profil jika ingin pindah berkas atau browser.')}
    </div>`:`<div class="controls">${controls.map(([name,...keys])=>`<div><b>${name}</b><span>${keys.map(key).join(' ')}</span></div>`).join('')}</div>
    <div class="tip"><b>${icon('drift')} Coba drift</b>
      <p>${note}</p><p>Poin dimulai dari 22 km/jam dan sudut 10°. Luruskan selama 1,2 detik untuk menyimpannya. Benturan keras atau berputar bisa menghapus poin sementara.</p></div>`}
    <div class="dialog-tail"><span class="sub">${kb&&!old?'Hindari Ctrl + W karena bisa menutup tab. '+(lookup.KeyZ==='clutch'?'Gunakan Z untuk kopling.':'Atur kopling di Pengaturan › Tombol.'):'Ubah pemetaan di Pengaturan › Tombol.'}</span>${action('back','Mengerti','check',true)}</div>
  </section>`;
}
function practiceList(g){
  const s=g.run,stats=s.practiceRuns||{},active=g.settings.edition;
  const cells=Object.keys(editions).map(id=>{
    const t=stats[id],selected=id===active;
    const turn=t?Math.round(Math.min(180,Math.abs(t.sweep)*180/Math.PI)):0;
    const name=id==='base'?'R6':'R6 '+id.toUpperCase();
    return `<button class="practice-car" data-action="${selected?'restart':'practiceCar:'+id}" aria-pressed="${selected}"
        title="Ulangi dengan ${editions[id].name}" style="--paint:${PAINTS[(selected?g.settings:g.parked[id]||editions[id]).paint][1]}">
        <b>${name}</b><span>${t?Math.round(t.entry)+' km/j':'—'}</span><span>${t?Math.round(t.peak)+'°':'—'}</span>
        <span>${t?(turn?t.sweep>0?'↗ ':'↖ ':'')+turn+'°':'—'}</span>
    </button>`;
  });
  return `<div class="practice-list">
    <strong>Ulangi latihan dengan mobil pilihanmu</strong>
    <div class="practice-label"><span>Mobil</span><span>Masuk</span><span>Selip maks.</span><span>Arah laju</span></div>
    ${cells.join('')}
    <small>Hasil terakhir sejak rem tangan ditarik pada 15 km/j atau lebih.</small>
  </div>`;
}
function pause(g){
  return `<section class="dialog slim pause-content">
  ${header(sessions[g.run.id],'Jeda')}
  <nav class="menu">
    ${action('resume','Lanjutkan','play',true)}
    ${g.run.id==='practice'?practiceList(g):action('restart','Ulangi sesi','reset')}
    ${action('map','Peta kota','map')}
    ${action('career','Karier','record')}
    ${action('photo','Mode foto','camera')}
    ${action('help','Kontrol','keys')}
    ${action('settings','Pengaturan','settings')}
    ${action('home','Menu utama','home')}
  </nav></section>`;
}
function mapPanel(g){return cityMapView(g,places,mapSVG)}
function finish(g){
  const s=g.run,{medal,score,improved,previous}=s.result,format=v=>!s.scored?timeString(v):points(v)+' PT';
  return `<section class="dialog result">
    <div class="kicker">${badge} ${sessions[s.id]}</div>
    <div class="medal">${icon('record')} ${medal}${improved?' · Rekor pribadi':''}</div>
    <h2>${format(score)}</h2>
    <div class="rows">
      ${row('Rekor sebelumnya',previous!==undefined?format(previous):'—')}
  ${!s.scored?row('Gerbang',s.gate+' / '+s.course.gates.length)+row('Penalti pemulihan','+'+s.penalty+' dtk'):row('Drift terbaik',points(s.drift.best)+' PT')+row('Drift terlama',s.drift.longest.toFixed(1)+' dtk')}
      ${s.result.place?row('Posisi',s.result.place+' / '+(s.rivals.length+1)):''}
      ${s.id==='drag'?row('Reaksi start',s.launch?.toFixed(3)+' dtk')+row('Pindah sempurna',s.perfect):''}
      ${s.lead?row('Drift searah',s.lead.seconds.toFixed(1)+' dtk'):''}
      ${s.scored?row('Transisi',s.changes)+(s.id==='zones'?row('Drift zona',s.clips):''):''}
      ${row('Kecepatan tertinggi',Math.round(s.topSpeed)+' km/j')}
      ${row('Hadiah','+'+points(s.result.paid)+' CR · '+s.result.xp+' XP',s.result.first?'Kemenangan pertama':s.result.clean?'Tanpa benturan':'')}
      ${s.result.bonuses.map(([name,amount])=>row(name,'+'+points(amount)+' CR')).join('')}
    </div>
    ${action('restart','Coba lagi','reset',true)}
    ${action('races','Pilih balapan','flag')}
    ${action('home','Menu utama','home')}
  </section>`;
}
function credits(g){
  return `<section class="dialog credits">
    ${header('Aoba City','Yoru Drive')}
    <p>Balap pemain tunggal di Kota Aoba. Kaze R6, kota, desain panel dan suara mesin dibuat untuk Yoru Drive.</p>
    <h3>Fisika kendaraan</h3>
    <p><a href="https://github.com/lisphm/A-Chassis/tree/4b54eaa2f4f8cf9dcf6e76caad197ad32fdb3d0a/Scripts" target="_blank" rel="noopener">A-Chassis 1.7.2</a> · Kontributor A-Chassis · MPL 2.0<br>
    Adaptasi JavaScript untuk kemudi, pedal, diferensial dan ban.<br>
    <button class="textlink" data-action="acSource">Unduh kode adaptasi A-Chassis</button></p>
    <h3>Tekstur & pencahayaan</h3>
    <p>Poly Haven · CC0<br>Rob Tuytel — <a href="https://polyhaven.com/a/asphalt_02" target="_blank" rel="noopener">Asphalt 02</a>, <a href="https://polyhaven.com/a/concrete" target="_blank" rel="noopener">Concrete</a><br>Greg Zaal — <a href="https://polyhaven.com/a/shanghai_bund" target="_blank" rel="noopener">Shanghai Bund</a></p>
    <h3>Grafis & tipografi</h3>
    <p>Three.js · MIT<br>Barlow Condensed, Rajdhani, Plus Jakarta Sans, Noto Sans JP · SIL OFL</p>
    <details><summary>Lisensi lengkap</summary><pre id="license-data"></pre></details>
    <div class="dialog-tail">${back()}</div>
  </section>`;
}
const pages={home,races,garage,settings,help,pause,map:mapPanel,finish,credits,career:calendar,photo,property,service};
export function screen(g) {
  return pages[g.page]?.(g)||'';
}
