import {icon,badge,logo} from '../icons.js';
import {editions} from '../variants.js';
import {PAINTS} from '../vehicle.js';
import {mapSVG} from '../screens.js';
import {action,glyph,header} from '../ui.js';
import {points,timeString} from '../session.js';
import {label} from '../controls.js';
import {colors,tracks,capacity,standing} from './shared.js';

const escape=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const seconds=ms=>(ms/1000).toFixed(1).replace('.',',')+' dtk';
const result=d=>d.finish!=null?timeString(d.finish/1000):d.out?'DNF':'G '+(d.gate+1);
const el=id=>document.getElementById(id);
const title='AOBA CITY   /   WI-FI';
const nameColor=(p)=>colors[p.slot];

export function joinPage(lan){
  const {hosted,waiting,name,pin,edition,game:g}=lan;
  const lock=waiting?'disabled':'';
  const buttons=Object.entries(editions).map(([id,info])=>{
    const opt=id===g.settings.edition?g.settings:g.parked[id]||info;
    return `<button data-action="lan:car:${id}" ${lock} aria-pressed="${edition===id}">
      <i style="--swatch:${PAINTS[opt.paint][1]}"></i>${info.name.replace('Kaze ','')}</button>`;
  }).join('');
  return `<div class="tint lan-shade"></div>
  <div class="home-top lan-top">
    <div class="place">${badge}<span class="topjp">夜走</span><span class="vline"></span>${title}</div>
    <button class="lan-secondary" data-action="home">${icon('home')} Menu solo</button>
  </div>
  <section class="lan-entry">
    ${logo}
    <div class="lan-eyebrow">${icon('wifi')} 2–4 PEMAIN <span></span> SATU JARINGAN</div>
    <h2>Main bareng</h2>
    ${hosted?`
    <div class="lan-form">
      <label for="lan-name">Nama panggilan<input id="lan-name" type="text" maxlength="14" autocomplete="off" spellcheck="false" value="${escape(name)}" placeholder="Nama kamu" ${lock}></label>
      <label for="lan-pin">PIN room<input id="lan-pin" type="text" inputmode="numeric" maxlength="6" autocomplete="off" value="${escape(pin)}" placeholder="6 angka" ${lock}></label>
    </div>
    <div class="lan-trim" role="group" aria-label="Pilih mobil">${buttons}</div>
    <p id="lan-model">${editions[edition].description}</p>
    ${action('lan:join',waiting?'Menghubungkan…':'Masuk kota','play',true,lock)}
    <p id="lan-error" role="alert" aria-live="polite">${escape(lan.error)}</p>
    <p class="lan-tip">Mulai di Dermaga Aoba. Tekan <b>Esc</b> untuk mengundang teman atau memilih rute balap.</p>
    `:`<p class="lan-guide">Di PC host, jalankan <b>Main Bareng.cmd</b> dari folder Yoru Wi-Fi. Buka tautan yang muncul dan bagikan tautan teman di Wi-Fi yang sama.</p>
    <p class="lan-guide">Kalau kamu diundang, langsung buka tautan dari host di Chrome atau Edge.</p>
    ${document.querySelector('meta[name="yoru-pages"]')?'<a class="lan-download" href="./Yoru-WiFi.zip" download>Unduh paket Wi-Fi untuk host '+icon('next')+'</a>':''}
    ${action('home','Main solo','home',true)}`}
  </section>`;
}

function map(lan){
  const track=lan.track;
  const svg=mapSVG(lan.game.world,null,track,false,true);
  return svg.replace('</svg>','<g id="lan-pins"></g></svg>');
}
const trackPicker=lan=>Object.values(tracks).map(t=>
  `<button data-action="lan:track:${t.id}" aria-pressed="${lan.race.track===t.id}" ${lan.id===lan.world.leader&&lan.race.phase==='free'?'':'disabled'}>
  <strong>${t.title}</strong><span>${t.detail}</span></button>`).join('');
function roster(lan){
  const {world,race}=lan;
  const order=standing(race.order);
  return world.players.map(p=>{
    const r=order.find(d=>d.id===p.id);
    const status=r&&race.phase!=='free'?result(r):p.ready?'Siap':p.idle?'Menunggu':p.pose.flags&32?'Menu':points(p.pose.score)+' PT';
    return `<div class="lan-row">
    <i style="background:${nameColor(p)}"></i><strong>${escape(p.name)}${p.id===lan.id?' <small>· Kamu</small>':''}</strong>
    <span>${editions[p.car.edition].name.replace('Kaze ','')}</span>
    <b ${p.ready?'class="lan-ok"':''}>${status}</b></div>`;
  }).join('');
}
const readyText=lan=>lan.race.phase==='free'?(lan.me.ready?'Batal siap':'Siap balap'):lan.race.phase==='result'?'Balapan selesai':'Sedang balapan';
const statusText=lan=>{
  const {world,race}=lan;
  if(race.phase==='result')return 'Hasil balapan tampil di layar. Balap lagi setelah hitung mundur usai.';
  if(race.phase!=='free')return 'Waktu tetap berjalan saat menu terbuka.';
  if(world.players.length<2)return 'Undang satu teman lagi untuk mulai balapan.';
  return world.players.filter(p=>p.ready).length+' dari '+world.players.length+' siap. Semua pemain harus siap untuk mulai.';
};
const leaderText=lan=>lan.id===lan.world.leader?'Kamu memilih rute':(lan.world.players.find(p=>p.id===lan.world.leader)?.name||'Host')+' memilih rute';
export function roomPage(lan){
  const {world,link,pin}=lan;
  const local=link.startsWith('http://127.0.0.1:');
  return `<section class="dialog wide lan-room">
    <div class="lan-room-head">
      <div><div class="kicker">${badge} ${title}</div><h2>Room teman</h2></div>
      <div class="lan-tools">${glyph('help','keys','Kontrol')}${glyph('settings','settings','Pengaturan')}${glyph('back','close','Kembali ke jalan · Esc')}</div>
    </div>
    <div class="lan-invite">
      <span>${icon('wifi')} PIN <strong>${escape(pin)}</strong></span>
      <input id="lan-invite" aria-label="Tautan undangan" value="${escape(link)}" readonly>
      <button data-action="lan:copy">${icon('copy')} Salin undangan</button>
    </div>
    ${local?'<p class="lan-local">Mode satu PC. Sambungkan host ke Wi-Fi dan jalankan ulang server untuk mengundang PC lain.</p>':''}
    <div class="lan-cols">
      <div>
        <div class="lan-cap"><b id="lan-total">Pemain · ${world.players.length}/${capacity}</b><span id="lan-rtt">${lan.ping||'–'} ms</span></div>
        <div id="lan-roster">${roster(lan)}</div>
        <div class="lan-achieve">${icon('drift')} Tandem terlama <b id="lan-best">${seconds(world.best)}</b></div>
        <div class="lan-cap"><b>Balap singkat</b><span id="lan-leader">${escape(leaderText(lan))}</span></div>
        <div class="lan-tracks" id="lan-tracks">${trackPicker(lan)}</div>
        <p id="lan-status">${statusText(lan)}</p>
        <div class="lan-actions">
          <button data-action="lan:ready" ${lan.race.phase==='free'?'':'disabled'}>${icon('flag')}<span id="lan-ready">${readyText(lan)}</span></button>
          <button data-action="lan:dock" ${lan.race.phase==='free'?'':'disabled'}>${icon('reset')} Ke dermaga</button>
        </div>
      </div>
      <div class="lan-map"><div id="lan-route">${map(lan)}</div>
        <p>Titik warna menandai pemain. Garis merah menunjukkan rute balapan.</p>
      </div>
    </div>
    <div class="lan-foot"><button data-action="lan:leave">${icon('back')} Keluar dari room</button>${action('lan:resume','Lanjut mengemudi','play',true)}</div>
  </section>`;
}

function replace(id,str){
  const node=el(id);
  if(node&&node.textContent!==str)node.textContent=str;
}
export function updateRoom(lan){
  const box=el('lan-roster');
  if(!box)return;
  const {world,race}=lan;
  const signature=world.leader+'|'+race.track+'|'+race.phase;
  if(box.dataset.track!==signature){
    box.dataset.track=signature;
    el('lan-route').innerHTML=map(lan);
    el('lan-tracks').innerHTML=trackPicker(lan);
    for(const op of ['ready','dock'])document.querySelector('[data-action="lan:'+op+'"]').disabled=race.phase!=='free';
  }
  const list=roster(lan);
  if(list!==box.lastList){box.innerHTML=box.lastList=list}
  replace('lan-total','Pemain · '+world.players.length+'/'+capacity);
  replace('lan-rtt',(lan.ping||'–')+' ms');replace('lan-best',seconds(world.best));
  replace('lan-status',statusText(lan));replace('lan-leader',leaderText(lan));replace('lan-ready',readyText(lan));
  const pins=el('lan-pins'),dots=world.players.slice().sort((a,b)=>(a.id===lan.id)-(b.id===lan.id)).map(p=>{
    const {x,y,a}=p.pose;
    return '<g transform="translate('+Math.round(x)+' '+Math.round(-y)+') rotate('+Math.round(a*180/Math.PI)+')">'+
    '<circle r="39" fill="'+colors[p.slot]+'" fill-opacity=".28"/><path d="M0 -31 22 24 0 14 -22 24Z" fill="'+colors[p.slot]+'" stroke="#06101c" stroke-width="6"/></g>';
  }).join('');
  if(pins.lastDots!==dots)pins.innerHTML=pins.lastDots=dots;
}

const white='#f3f8ff',soft='#c4d3e8',cyan='#69ecff',gold='#ffcb70';
export function scoreboard(lan,h,x){
  const {world,race:r,me,id,track}=lan;
  const free=r.phase==='free',order=standing(r.order),winner=order.find(d=>d.finish!==null);
  const list=free?world.players:order;
  const summary=(free?'WI-FI   '+list.length+' / '+capacity:track.title.toUpperCase())+'    ·    '+(lan.ping||'–')+' MS';
  h.text(summary,x+46,49,'700 19px Raj',white,'left',260);
  const mine=lan.myResult,elapsed=Math.max(0,lan.now-r.start);
  const headline=free?h.zone.toUpperCase():r.phase==='result'?'HASIL BALAP':timeString((mine?.finish??(elapsed+(mine?.penalty||0)))/1000);
  h.text(headline,x,89,'italic 800 39px Barlow',white,'left',290);
  const y=123;
  h.rect(x-9,y-14,273,list.length*27+8,7,'#040c1d99');
  list.forEach((p,i)=>{
    const py=y+i*27+3,local=p.id===id;
    let value=free?(p.ready?'SIAP':p.idle?'…':p.id!==id&&p.pose.flags&32?'MENU':points(p.pose.score)+' PT'):result(p);
    h.rect(x,py-7,4,13,1,colors[p.slot]);
    h.text((free?'':(i+1)+'  ')+p.name+(local?' •':''),x+13,py,'700 18px Raj',local?white:soft,'left',142);
    h.text(value,x+253,py,'700 18px Raj',p.ready?cyan:colors[p.slot],'right',103);
  });
  const bottom=y+list.length*27+19;
  if(free){
    const count=list.filter(p=>p.ready).length;
    h.text(track.title.toUpperCase()+'   /   '+count+' SIAP',x,bottom,'700 17px Raj',cyan);
    h.text((list.length<2?'Esc  ·  Undang teman':label(lan.game.settings,'interact')+'  ·  '+(me.ready?'Batal siap':'Siap balap')+'     Esc  ·  Room'),x,bottom+24,'700 17px Raj',white);
    if(me.pair&&me.chain>0){
      const mate=list.find(p=>p.id===me.pair);
      h.rect(x-8,bottom+42,273,35,6,'#0a2130ed');
      h.text('TANDEM   '+(mate?.name||''),x+4,bottom+60,'700 18px Raj',cyan,'left',165);
      h.text(seconds(me.chain),x+253,bottom+60,'700 18px Raj',gold,'right');
    }else if(me.best>0)h.text('TANDEM TERBAIK   '+seconds(me.best),x,bottom+50,'700 16px Raj',gold);
  }else if(r.phase==='result'){
    h.text(winner?'JUARA   '+winner.name:'TAK ADA YANG FINIS',x,bottom,'700 20px Raj',gold,'left',270);
    h.text('Jelajah lagi dalam '+Math.max(0,Math.ceil((r.until-lan.now)/1000))+' dtk',x,bottom+25,'700 18px Raj',soft);
  }else{
    const value=!mine?'Ikut balapan berikutnya':mine.finish?'Finis  ·  Menunggu teman':
      'Gerbang '+Math.min(track.gates.length,mine.gate+1)+' / '+track.gates.length+(mine.penalty?'    +'+mine.penalty/1000+' dtk':'');
    h.text(value,x,bottom,'700 19px Raj',cyan);
    if(r.phase==='run')h.text('Sisa waktu   '+Math.max(0,Math.ceil((r.until-lan.now)/1000))+' dtk',x,bottom+24,'700 17px Raj',soft);
  }
}
