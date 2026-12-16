import {icon,badge} from './icons.js';
export const key=t=>'<kbd>'+t+'</kbd>';
export const glyph=(action,id,hint)=>`<button class="glyph" data-action="${action}" aria-label="${hint}" title="${hint}">${icon(id)}</button>`;
export const action=(id,text,pic='arrow',main=false,extra='')=>`<button data-action="${id}" class="option ${main?'primary':''}" ${extra}><span class="optionfront">${icon(pic)}<span>${text}</span></span>${icon(main?'arrow':'next','tail')}</button>`;
export const back=()=>`<button class="back" data-action="back">${icon('back')} Kembali</button>`;
export const header=(tag,name)=>`<div class="heading"><div><div class="kicker">${badge} ${tag}</div><h2>${name}</h2></div>${glyph('back','close','Tutup · Esc')}</div>`;
export const guide=()=>`<div class="guide">${key('↑')}${key('↓')} Pilih<span></span>${key('Enter')} Buka</div>`;
export const row=(k,v,desc='')=>`<div class="row"><div><b>${k}</b>${desc?' <small>'+desc+'</small>':''}</div><div>${v}</div></div>`;
export const segmented=(group,opts,value,extra='')=>`<div class="segments ${extra}">${Object.entries(opts).map(([v,t])=>`<button data-action="pick:${group}:${v}" aria-pressed="${String(value)===v}">${t}</button>`).join('')}</div>`;
export const toggle=(name,v)=>`<button role="switch" aria-checked="${!!v}" data-action="toggle:${name}" class="switch" aria-label="${({cornerAssist:'Bantuan tikungan',driftAssist:'Bantuan drift',traffic:'Lalu lintas',ghost:'Mobil bayangan',rain:'Gerimis',reduced:'Kurangi gerakan',telemetry:'Telemetri kendaraan',hints:'Petunjuk',wing:'Spoiler',absOn:'ABS',arcade:'Mundur otomatis',replaceTires:'Ganti ban otomatis',markers:'Penanda kota',hideHud:'Sembunyikan HUD',mute:'Bisukan'})[name]}"><i></i></button>`;
export function range(id,name,min,max,step,v,format='',tip=''){
  const t=id==='volume'?Math.round(v*100):id==='final'?v.toFixed(2):id==='SteerSmoothing'?String(v).replace('.',','):v;
  return `<label class="range" for="input-${id}" title="${tip}"><span>${name}</span><output for="input-${id}" id="value-${id}">${t}${format}</output><input id="input-${id}" data-range="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${v}" style="--p:${(v-min)/(max-min)*100}%"/></label>`;
}
export const tabs=segmented;
