import {categories,destinations,locations,available,pointIcon,colors} from './city.js';
import {events,properties} from './career.js';
import {icon} from './icons.js';
import {action,back,header,glyph,key,tabs} from './ui.js';
import {dist} from './world.js';
import {meters,instructions} from './navigation.js';
import {timeString,points,sessions} from './session.js';
import {label} from './controls.js';

const path=points=>'M'+points.map(p=>Math.round(p[0])+','+Math.round(-p[1])).join('L');
const strip=(id,name,active,extra='')=>`<button class="map-item" data-action="${id}" aria-pressed="${active}">${name}${extra}</button>`;
const meta=(p,d)=>{
  if(d.fuel)return 'Bensin, nitro, ban & servis';
  if(d.property)return p.homes[d.id]?'Garasi milikmu':points(properties[d.id].cost)+' CR';
  if(d.target)return d.target+' km/j · rekor '+(p.cameras[d.id]||'—');
  if(d.event)return events[d.event].kind;
  if(d.end)return d.to+'  ·  '+points(d.pay)+' CR';
  return d.group==='custom'?'Titik pilihan':'Lewati untuk mengambil';
};
function pin(d,selected){
  const [x,y]=d.pos;
  const scale=selected?1.25:1;
  return `<g class="pin-target" transform="translate(${x} ${-y}) scale(${scale})" data-action="pin:${d.id}">
    <title>${d.name}</title>
    ${selected?`<circle r="48" fill="${d.color}" opacity=".25"/><circle r="42" stroke="white" stroke-width="4" fill="none"/>`:''}
    <circle r="33" stroke="#0b1727" stroke-width="6" fill="${d.color}"/>
    <g transform="translate(-20 -20) scale(1.67)" color="#07182d">${icon(pointIcon(d)).replace('viewBox','width="24" height="24" viewBox')}</g>
  </g>`;
}
export function cityMapView(g,places,mapSVG){
  const s=g.run,p=g.player,c=s.car,city=s.city,job=city.job,m=g.mapCamera;
  const tab=job?'jobs':g.mapTab,travel=tab==='travel'&&!s.timed,from=[c.x,c.y];
  const locked=s.timed||job;
  const filtered=destinations.filter(d=>d.group===tab&&available(p,d));
  const pick=g.pin==='pin'?g.custom:locations[g.pin];
  const current=locked?job&&city.active:pick&&available(p,pick)?pick:filtered[0];
  if(!locked&&!travel)g.pin=current?.id||null;
  let route=null;
  if(current&&!travel)route=city.graph.route(from,city.graph.destination(current.pos));
  const walk=route?instructions(route,c.a):null;
  const info=route?`<path d="${path(route)}" fill="none" stroke="#062139" stroke-linejoin="round" stroke-width="21"/>
    <path d="${path(route)}" fill="none" stroke="#4deaff" stroke-width="13" stroke-linejoin="round" stroke-linecap="round"/>`:'';
  const items=locked?'':travel?Object.entries(places).map(([k,[name,x,y]],i)=>
    `<g class="pin-target" data-action="warp:${k}" transform="translate(${x} ${-y})">
      <title>${name}</title><circle r="41" fill="#ff2858" stroke="#061624" stroke-width="8"/>
      <text fill="#fff" text-anchor="middle" y="18" font-family="Raj" font-size="54">${i+1}</text></g>`).join(''):
    filtered.filter(d=>d!==current).map(d=>pin(d,false)).join('');
  const pins=items+(current&&!travel?pin(current,true):'');
  const svg=mapSVG(g.world,s,s.course,s.id==='practice'||s.id==='drift',true)
    .replace('class="routes" viewBox="-846 -694 1730 1380"',`class="routes city-map" viewBox="${m.x-865/m.z} ${m.y-690/m.z} ${1730/m.z} ${1380/m.z}"`)
    .replace('<g pointer-events="none">',info+'<g pointer-events="none">')
    .replace('</g>\n  </svg>','</g>'+pins+'</svg>');
  let body='';
  if(s.timed){
    body=`<div class="kicker">${icon('flag')} Balapan aktif</div><h3>${sessions[s.id]}</h3>
      <p>${s.lead?'Ikuti mobil merah dan meluncur searah pada jarak 3–27 meter.':s.course?'Gerbang '+(s.gate+1)+' dari '+s.course.gates.length+' ditandai kuning. Lewati secara berurutan.':'Kumpulkan poin drift sebanyak mungkin sebelum waktu habis.'}</p>
      <p class="sub">Perjalanan cepat dan penanda tersedia di luar balapan.</p>`;
  }else if(job){
    body=`<div class="kicker">${icon('package')} Pengiriman</div><h3>${job.place.to}</h3>
      <p>${meters(walk.distance)} · ${timeString(job.time)}</p><p>Kondisi ${job.place.loan?'mobil':'paket'} ${Math.round(job.health)}%. Berhenti di tujuan untuk menyelesaikan pengiriman.</p>
      ${action('cancelJob','Batalkan pengiriman','close')}`;
  }else if(travel){
    body=`<div class="map-list travel-list">${Object.entries(places).map(([k,[name]],i)=>strip('warp:'+k,`<b class="pin-no">${i+1}</b>${name}`,false,icon('next'))).join('')}</div>
      <p class="sub">Pilih lokasi untuk berpindah dan kembali ke Jelajah kota.</p>`;
  }else{
    body=`<div class="map-list">
    ${filtered.map(d=>strip('pin:'+d.id,icon(pointIcon(d))+`<span>${d.name}<small>${meta(p,d)}</small></span>`,current===d,icon('next'))).join('')||'<p>Semua stempel telah ditemukan.</p>'}
    </div>`;
    if(current){
      const d=current;
      body+=`<div class="pin-detail"><div><b>${d.name}</b><strong>${meters(walk.distance)}</strong></div>
        <p class="sub">${d.end?'Batas '+d.limit+' dtk'+(p.courier[d.id]?' · terbaik '+timeString(p.courier[d.id]/100):'')+' · ambil di lokasi':
        d.group==='race'?events[d.event].kind:d.target?'Lewati di atas '+d.target+' km/j':d.group==='collect'?'Lewati stempel untuk mengambilnya':d.property?properties[d.id].info:d.fuel?'Berhenti, lalu tekan '+label(g.settings,'interact'):'Titik pilihan di jalan terdekat'}</p>
        <div class="map-actions">${action('route:'+d.id,'Rute  ·  X','pin',true)}
        ${d.property||d.event?`<button class="chip" data-action="showSite:${d.id}">${d.event?'Balapan':'Properti'}</button>`:''}</div>
      </div>`;
    }
  }
  return `<section class="dialog wide gps-panel">
    ${header(g.world.district(c.x,c.y)+' / '+(g.world.length/1000).toFixed(1).replace('.',',')+' km','Peta Aoba')}
    ${locked?'':tabs('mapTab',{...categories,travel:'Pindah'},tab,'tabbar')}
    <div class="split fullmap">
      <div class="map-box">${svg}
      <div class="map-tools">${glyph('zoom:1.4','plus','Perbesar')}${glyph('zoom:0.714','minus','Perkecil')}${glyph('centerMap','reset','Pusatkan')}</div>
      <div class="map-caption">${locked?'Gulir untuk zoom · Seret peta':'Klik jalan untuk menandai · Gulir untuk zoom · Seret peta'}</div></div>
      <div class="map-options" style="--pin:${colors[tab]||'var(--ice)'}">${body}</div>
    </div>
    <div class="dialog-tail">
      ${p.state.fuel<1&&s.id!=='practice'?'<button class="chip price" data-action="rescue">Bantuan bensin · 3 L gratis</button>':
      city.active&&!job?`<button class="textlink" data-action="clearRoute">${icon('close')} Hapus GPS · ${city.active.name}</button>`:
      `<span class="map-key"><i></i> Posisi kamu ${s.course?'<i class="orange"></i> Gerbang':s.timed?'':' · '+key(label(g.settings,'interact'))+' Interaksi saat berhenti'}</span>`}
      ${action('back','Kembali','back',true)}
    </div>
  </section>`;
}
