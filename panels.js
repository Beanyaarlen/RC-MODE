import {editions,editionFor} from './variants.js';
import {vehicleOptions} from './garage.js';
import {PAINTS} from './vehicle.js';
import {speedAt} from './physics.js';
import {key,glyph,action,back,header,row,segmented,toggle,range,tabs} from './ui.js';
import {badge,icon} from './icons.js';
import {points,timeString} from './session.js';
import {properties,cups,completed,events,eventIds,awards,tasks,level,xpTarget,driverTitle,estimate} from './career.js';
import {buildSpec,advanced,parts,rubber,blends,tank,tankSeconds} from './chassis.js';
import {actions,layouts,label,mapping,keyName} from './controls.js';
import {motorSetup} from './dyno.js';
import {currentModel} from './a-chassis.js';
import {stations} from './commands.js';
const money=n=>points(n)+' CR';
const dec=n=>Number(n).toFixed(1).replace('.',',');
const pill=(op,text,disabled=false,cls='')=>`<button class="chip ${cls}" data-action="${op}" ${disabled?'disabled':''}>${text}</button>`;
const bar=(current,total,color='var(--ice)')=>`<div class="meter" style="--fill:${color}"><i style="width:${Math.min(100,Math.max(0,current/total*100))}%"></i></div>`;
const health=n=>bar(n,100,n<21?'#ff4460':n<50?'#ffc564':'#55e5c8');
export function profileChip(p){
  return `<button class="profile" data-action="career" title="Karier, tantangan dan simpanan">
    <span>${icon('record')} Karier <b>LV ${level(p.xp)}</b></span><strong>${money(p.credits)}</strong>
  </button>`;
}
function pay(p,action,id,label='',off=false){
  const cost=estimate(p,action,id);
  return pill('pay:'+action+':'+(id||''),label||money(cost),off||cost===null||cost>p.credits,'price');
}
const setupNames=Object.fromEntries(Object.entries(advanced).map(([k,[name]])=>[k,name]));
function carList(g){
  const o=g.settings,p=g.player;
  return `<div class="car-list">${Object.entries(editions).map(([id,v])=>{
    const active=id===o.edition;
    const car=active?o:g.parked[id]||vehicleOptions(id);
    const spec=buildSpec(car.setup,active?p.fitted:car.fitted,null,id);
    const atFive=Math.round(speedAt(4,car.tune.final,5000,spec.ratios));
    return `<button class="car-choice" data-action="car:${id}" aria-pressed="${active}" style="--paint:${PAINTS[car.paint][1]}">
      <span class="car-name"><b>${v.name}</b>${active?'<em>'+icon('check')+' Dipakai</em>':icon('next')}</span>
      <span class="car-details">${v.description}</span>
      <span class="car-data"><span>${spec.mass} kg</span><span>Setir ${car.tune.angle}°</span><span>Gigi 4 · ${atFive} km/j</span></span>
    </button>`;
  }).join('')}
  <p class="sub">Laju gigi 4 dihitung pada 5.000 rpm. Setelan, bensin dan kondisi ban tersimpan per mobil.</p></div>`;
}
export function workshop(g){
  const p=g.player,o=g.settings;
  if(g.garageTab==='cars')return carList(g);
  if(g.garageTab==='parts')return `<div class="parts">
    <div class="part-note"><span>Beli dan pasang hingga tahap 2</span>${pill('service','Servis')}</div>
    ${Object.entries(parts).map(([k,item])=>{
      const installed=p.fitted[k],own=p.owned[k];
      return `<div class="part">
        <div class="stage"><b>${item.name}</b>
          ${[0,1,2].map(n=>`<button class="stage-key" title="${n?'Tahap '+n:'Bawaan'}" data-action="fit:${k}:${n}" aria-pressed="${installed===n}" ${own<n?'disabled':''}>${n||'S'}</button>`).join('')}
        </div>
        ${own<2?pay(p,'buy',k):'<span class="done">Lengkap</span>'}
        <small>${item.detail}</small>
      </div>`;
    }).join('')}
    <p class="sub">S mengembalikan komponen bawaan. Pilih angka untuk memasang kembali komponen yang kamu miliki.</p>
  </div>`;
  if(g.garageTab==='slots')return `<div class="slots">
    <p class="sub">Simpan kombinasi performa, suspensi, tekanan ban, dan rasio gigi. Komponen dan kondisi ban tetap mengikuti mobil.</p>
    ${g.slots.map((slot,i)=>`<div class="loadout"><b>Setelan 0${i+1}</b><span>${slot?'Tenaga '+slot.tune.power+'% · final '+slot.tune.final.toFixed(2):'Kosong'}</span>
      <div class="stage">${pill('slot:store:'+i,slot?'Timpa':'Simpan')}${pill('slot:use:'+i,'Pasang',!slot)}</div></div>`).join('')}
    ${action('service','Bensin, ban & servis','fuel')}
  </div>`;
  if(g.garageTab==='dyno')return motorSetup(g);
  const motor=g.tuneTab==='motor',dynamic=o.roadModel===currentModel;
  const list=advanced[g.tuneTab][1].filter(([k])=>dynamic||k!=='rearDamping');
  const tips={
    flywheel:'Atur laju perubahan rpm saat kopling terbuka.',
    bitePoint:'Persentase saat pedal mulai dilepas dan pelat kopling mulai menghubungkan mesin ke roda.',
    revMatch:'Bantuan menambah gas ketika turun gigi dengan kopling otomatis.',
    damping:'Redaman menahan gerakan suspensi ketika beban ban berubah.',
    rearDamping:'Redaman belakang memengaruhi waktu pemulihan setelah berganti arah.'
  };
  return `<div class="tuning setup">
    ${segmented('tuneTab',setupNames,g.tuneTab)}
    ${motor&&!dynamic?motorSetup(g):''}
    ${motor&&!dynamic?'':list.map(([k,name,min,max,step,,unit])=>range(k,k==='damping'&&!dynamic?'Redaman':name,min,max,step,o.setup[k],unit,tips[k])).join('')}
    ${motor&&dynamic?`<div class="engine-tips">
      <p>Inersia lebih kecil membuat rpm lebih cepat naik dan turun saat mesin bebas.</p>
      <p>Titik gigit menentukan seberapa jauh pedal perlu dilepas sebelum kopling menyalurkan torsi.</p>
      <p>Gas saat turun gigi berlaku untuk kopling otomatis. Saat memakai Manual + kopling, kamu mengatur gas sendiri.</p></div>`:''}
    ${g.tuneTab==='ratios'&&p.fitted.gearbox<2?'<p class="sub">Gigi 7 aktif dengan transmisi tahap 2.</p>':''}
    ${motor&&!dynamic?'':pill('stock','Pulihkan '+setupNames[g.tuneTab].toLowerCase())}
  </div>`;
}
function fluids(p){
  const s=p.state;
  return `<div class="consumes">
    <div class="tank-status"><div>${icon('fuel')} <b>${blends[s.blend].name}</b><strong>${dec(s.fuel)} / ${tank} L</strong></div>${bar(s.fuel,tank,s.fuel<5?'#ff6253':'#5de6cb')}</div>
    ${s.fuel<1?row('Bantuan darurat',pill('rescue','3 L gratis',false,'price'),'Bensin reguler'):''}
    ${row('Tambah 5 liter',pay(p,'top','',null,s.fuel>=tank),'Pertahankan jenis bensin saat ini')}
    ${Object.entries(blends).map(([id,t])=>row('Penuh · '+t.name,pay(p,'fuel',id,null,s.fuel>=tank&&s.blend===id),
      money(t.price)+' / L  ·  '+(id==='normal'?'Torsi standar':'Torsi +4,5%  ·  konsumsi +8%'))).join('')}
    <p class="sub">Saat ganti jenis, sisa bensin dihitung senilai harga reguler tanpa uang kembali.</p>
    ${row('Isi nitro',pay(p,'nitro','',null,s.nitro>=tankSeconds(p)),dec(s.nitro)+' / '+tankSeconds(p)+' detik')}
    ${row('Perbaiki mesin',pay(p,'repair','',null,s.engineHealth>=100),'Kondisi '+dec(s.engineHealth)+'%'+health(s.engineHealth))}
  </div>`;
}
function tyres(g){
  const p=g.player,s=p.state;
  return `<div class="tyre-shop">
    <div class="axles">${['front','rear'].map(axle=>{
      const n=s[axle+'Health'],type=s[axle+'Tire'];
      return `<div><div class="kicker">${axle==='front'?'Depan':'Belakang'}</div>
      <h3>${rubber[type].name} <small>${dec(n)}%</small></h3>${health(n)}
      ${Object.entries(rubber).map(([k,t])=>`<div class="purchase"><div><b>${t.name}</b><small>Grip ${Math.round(t.grip*100)}% · umur ${Math.round(t.life*100)}%</small></div>
        ${pay(p,axle,k,null,k===type&&n===100)}</div>`).join('')}</div>`;
    }).join('')}</div>
    ${row('Ganti otomatis',toggle('replaceTires',g.settings.replaceTires),'Saat sisa ban 20% dan kredit cukup')}
    <p class="sub">Harga untuk sepasang ban. ${p.homes.warehouse?'Diskon Gudang Aoba 20% sudah termasuk.':'Gunakan ban Drift di belakang agar lebih mudah selip.'}</p>
  </div>`;
}
export function service(g){
  return `<section class="dialog service-panel">
    ${header('Layanan Aoba  /  '+money(g.player.credits),'Pit stop')}
    ${tabs('serviceTab',{fluids:'Bensin & mesin',tires:'Ban'},g.serviceTab,'tabbar')}
    ${g.serviceTab==='fluids'?fluids(g.player):tyres(g)}
    <div class="dialog-tail"><span class="sub">Perubahan tersimpan otomatis</span>${action('back','Selesai','check',true)}</div>
  </section>`;
}
export function property(g){
  const p=g.player,id=g.site,h=properties[id],owned=p.homes[id];
  return `<section class="dialog property">${header('Properti  /  '+money(p.credits),h.name)}
    <div class="facility">${icon('garage')}<div><h3>${h.info}</h3>
    <p>${owned?'Garasi milikmu. Kamu bisa menetapkan tempat ini sebagai titik awal jelajah.':'Beli untuk membuka garasi, akses perjalanan cepat, dan titik awal baru.'}</p></div></div>
    ${owned?row('Titik awal',pill('setHome:'+id,p.home===id?'Aktif':'Pilih',p.home===id)):row('Beli properti',pay(p,'property',id))}
    ${id==='garage'&&owned?row('Pendapatan',pill('collectProfit','Ambil '+money(p.profit),!p.profit)):''}
    <div class="dialog-tail">${back()}${owned&&g.history.includes('play')&&!g.run.timed&&!g.run.city.job?action('travel:'+id,'Ke garasi','pin',true):''}</div>
  </section>`;
}
function clubs(p){
  return `<div class="club-cards">${cups.map((c,i)=>{
    const n=c.races.filter(id=>p.wins[id]).length;
    return `<article class="club" style="--accent:${['#51c9ff','#fd689a','#ffcf77'][i]}">
      <div class="club-head">${icon(['timer','drift','flag'][i])}<span>0${i+1} / 03</span></div>
      <h3>${c.name}</h3><p>${c.rule}</p>
      ${bar(n,c.races.length,'var(--accent)')}
      <div class="club-info">${n}/${c.races.length}<strong>${completed(p,c)?'Selesai':'+'+money(c.bonus)}</strong></div>
      <div class="club-list">${c.races.map(id=>`<button data-action="race:${id}">${icon(p.wins[id]?'check':'next')}${events[id].name}</button>`).join('')}</div>
    </article>`;
  }).join('')}</div>`;
}
function stats(g){
  const p=g.player;
  const lines=[['Jarak tempuh',dec(p.distance/1000)+' km'],['Rekor kecepatan',Math.floor(p.top)+' km/j'],['Acara selesai',points(p.races)],['Drift terbaik',points(p.slide)+' PT'],['Salip bersih',points(p.passes)],['Pengiriman',points(p.delivery)],['Radar',Object.keys(p.cameras).length+'/3'],['Stempel',Object.keys(p.stamps).length+'/8']];
  return `<div class="career-stats">${lines.map(([name,v])=>`<div>${name}<b>${v}</b></div>`).join('')}</div>
    <div class="score-board">
      <div class="records">${eventIds.map(id=>pill('pick:book:'+id,events[id].name,false,id===g.book?'current':'')).join('')}</div>
      <div class="board"><h3>${events[g.book].name}</h3><p class="sub">Lima hasil terbaik di profil ini</p>
       ${(p.leader[g.book]||[]).map(({score,medal,place},i)=>row('#0'+(i+1)+'  ·  '+['Selesai','Perunggu','Perak','Emas'][medal],events[g.book].levels?points(score)+' PT':timeString(score),place?'Posisi '+place:'')).join('')||'<p>Belum ada hasil baru.</p>'}
      </div>
    </div>`;
}
function challenges(p){
  return `<div class="challenge-grid">
    <div><h3>Target harian</h3>${tasks.map(([k,name,n,prize])=>`<div class="task">
      <div><b>${name}</b><span>${p.daily.paid[k]?icon('check'):'+'+money(prize)}</span></div>
      ${bar(p.daily[k]||0,n)}</div>`).join('')}</div>
    <div><h3>Pencapaian · ${Object.keys(p.earned).length}/${awards.length}</h3>
      <div class="trophies">${awards.map(([k,name,desc,,cash])=>row(name,p.earned[k]?icon('check'):money(cash),desc)).join('')}</div></div>
  </div><p class="sub">Hadiah masuk otomatis setelah target tercapai. Target harian diperbarui mengikuti tanggal PC.</p>`;
}
export function calendar(g){
  const p=g.player,lv=level(p.xp),tab=g.careerTab;
  let body=tab==='clubs'?clubs(p):tab==='stats'?stats(g):tab==='tasks'?challenges(p):tab==='homes'?
    `<div class="properties">${Object.entries(properties).map(([id,h])=>row(h.name,pill('showSite:'+id,p.homes[id]?p.home===id?'Titik awal':'Dimiliki':money(h.cost)),h.info)).join('')}
    ${p.homes.garage?row('Pendapatan bengkel',pill('collectProfit','Ambil '+money(p.profit),!p.profit)):''}</div>`:
    `<div class="save-info"><h3>Profil di browser ini</h3><p>Progres disimpan otomatis. Ekspor profil sebelum memindahkan berkas HTML atau mengganti browser. Impor mengembalikan setelan, garasi, rekor dan karier.</p>
      ${g.importing?`<div class="tip"><b>Ganti profil aktif?</b><p>Profil yang dipilih berada di level ${level(g.importing.player.xp)} dengan ${money(g.importing.player.credits)}. Profil aktif akan ditimpa.</p>
        <div class="stage">${pill('loadConfirm:no','Batal')}${pill('loadConfirm:yes','Gunakan profil ini')}</div></div>`:
        `<div class="stage">${pill('download','Ekspor profil')}${pill('load','Impor profil')}</div>`}
    </div>`;
  return `<section class="dialog wide career">
    ${header(editionFor(g.settings.edition).name+'  /  '+driverTitle(p),'Karier')}
    <div class="level-head"><b>LV ${lv}</b><div>${bar(p.xp-xpTarget(lv-1),xpTarget(lv)-xpTarget(lv-1))}</div>
      <span>${points(p.xp)} / ${points(xpTarget(lv))} XP</span><strong>${money(p.credits)}</strong></div>
    ${tabs('careerTab',{clubs:'Klub',tasks:'Tantangan',stats:'Rekor',homes:'Properti',data:'Profil'},tab,'tabbar')}
    ${body}
    <div class="dialog-tail">${back()}${g.history.includes('play')?'':action('races','Balapan','flag',true)}</div>
  </section>`;
}
export function bindings(g){
  const o=g.settings,lookup=mapping(o);
  return `<div class="binding-panel">
    ${row('Pemetaan',segmented('layout',layouts,o.layout))}
    <p class="sub">Klik tombol untuk menggantinya. Jika sudah dipakai, kedua fungsi bertukar tombol. Esc membatalkan.</p>
    <div class="warning">Ctrl + W bisa menutup tab browser. Gunakan ${key(lookup.KeyZ==='clutch'?'Z':label(o,'clutch'))} atau pilih tombol selain Ctrl untuk kopling.</div>
    <div class="key-grid">${Object.entries(actions).map(([k,n])=>`<button data-action="binding:${k}" ${k==='pause'?'disabled':''} aria-pressed="${g.listening===k}">
      <span>${n}</span>${key(g.listening===k?'Tekan tombol':label(o,k))}</button>`).join('')}</div>
    <p class="sub">Tombol tambahan tetap aktif selama belum dipakai fungsi lain. Tombol angka di numpad disediakan untuk gigi.</p>
    ${pill('resetKeys','Pulihkan pemetaan')}
    ${row('Zona mati stik',range('deadzone','Stik kiri',0,35,1,o.deadzone,'%'))}
    ${row('Kurva kemudi',range('curve','Respons',70,225,1,o.curve,'%'))}
  </div>`;
}
export function photo(g){
  return `<div class="photo-top">${badge} MODE FOTO</div>
    <div class="photo-panel">${back()}<div class="sub">Seret untuk memutar · Gulir untuk zoom</div>
      ${range('fov','Sudut pandang',24,85,1,g.view.photo.fov,'°')}
      ${glyph('resetPhoto','reset','Atur ulang kamera')}${pill('savePhoto',icon('camera')+' Simpan PNG')}
    </div>`;
}
export function radio(g){
  const o=g.settings;
  return `<div class="radio">
    ${row('Radio',segmented('radio',g.audio.track?stations:stations.slice(0,3),o.radio))}
    ${range('radioLevel','Volume musik',0,100,1,o.radioLevel,'%')}
    <div class="stage">${pill('track',icon('music')+' Pilih audio lokal')}${g.audio.track?pill('nextTrack','Berikutnya'):''}</div>
    <p class="sub">${key(label(o,'music'))} Ganti stasiun saat berkendara. Lagu pilihanmu hanya diputar di sesi ini.</p>
  </div>`;
}
