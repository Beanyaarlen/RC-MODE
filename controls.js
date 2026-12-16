// Physical KeyboardEvent.code is important: the left and right modifier
// keys are different controls. No pedal or steering command requires a chord.
export const layouts={street:'Street PC',hill:'Touge',yoru:'Yoru 1.2'};
export const actions={
  gas:'Gas',brake:'Rem kaki',left:'Belok kiri',right:'Belok kanan',hand:'Rem tangan',
  clutch:'Kopling',up:'Naik gigi',down:'Turun gigi',neutral:'Netral',reverse:'Mundur / maju',
  boost:'Nitro',half:'Gas separuh',tc:'Kontrol traksi',abs:'Rem ABS',mode:'Transmisi',engine:'Starter mesin',
  lamp:'Lampu depan',horn:'Klakson',hazard:'Lampu hazard',camera:'Kamera',rear:'Lihat belakang',
  map:'Peta',interact:'Interaksi',recover:'Pulihkan posisi',hud:'Tampilkan HUD',data:'Telemetri',
  traffic:'Lalu lintas',profile:'Profil kemudi',photo:'Mode foto',music:'Radio',help:'Panduan',pause:'Jeda'
};
const pc={
  gas:'KeyW',brake:'KeyS',left:'KeyA',right:'KeyD',hand:'Space',
  clutch:'ControlLeft',up:'ShiftRight',down:'ControlRight',neutral:'KeyN',reverse:'KeyX',
  boost:'ShiftLeft',half:'KeyF',tc:'KeyT',abs:'F2',mode:'KeyG',engine:'KeyI',
  lamp:'KeyL',horn:'KeyH',hazard:'KeyJ',camera:'KeyC',rear:'KeyV',
  map:'KeyM',interact:'Enter',recover:'KeyR',hud:'KeyO',data:'KeyY',
  traffic:'KeyU',profile:'KeyK',photo:'KeyP',music:'KeyB',help:'F1',pause:'Escape'
};
const yoru={...pc,up:'KeyE',down:'KeyQ',clutch:'ShiftLeft',boost:'KeyB',
  mode:'KeyM',map:'Tab',help:'KeyH',data:'KeyT',tc:'KeyY',traffic:'KeyL',lamp:'KeyU',
  photo:'F2',music:'KeyZ',horn:'F3',abs:'F4'};
const hill={...pc,up:'KeyE',down:'KeyQ',clutch:'ShiftLeft',boost:'ShiftRight',
  mode:'KeyM',map:'Tab',abs:'KeyY',data:'KeyG'};
const layoutFor=id=>id==='hill'?hill:id==='yoru'?yoru:pc;
const fixed={Escape:'pause',NumpadEnter:'interact',NumpadDecimal:'gearR',
  ArrowUp:'gas',ArrowDown:'brake',ArrowLeft:'left',ArrowRight:'right'};
for(let i=0;i<=7;i++)fixed['Numpad'+i]='gear'+i;
const aliases={street:{KeyE:'up',KeyQ:'down',KeyZ:'clutch',Tab:'map'},hill:{},yoru:{ShiftRight:'clutch',F1:'help',KeyP:'pause'}};
const display={ShiftLeft:'Shift kiri',ShiftRight:'Shift kanan',ControlLeft:'Ctrl kiri',
  ControlRight:'Ctrl kanan',Escape:'Esc',Space:'Spasi',Enter:'Enter',Tab:'Tab',
  ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',Backquote:'~',Comma:',',Period:'.',Slash:'/',Semicolon:';',Quote:"'",Minus:'−',Equal:'=',BracketLeft:'[',BracketRight:']'};
export function keyName(code){
  return display[code]||code?.replace(/^Key|^Digit/,'').replace('Numpad','Num ')||'—';
}
export function validCode(code){
  return typeof code==='string'&&/^(Key[A-Z]|Digit[0-9]|Shift(Left|Right)|Control(Left|Right)|Tab|Enter|Space|F[1-4]|Comma|Period|Slash|Backquote|Semicolon|Quote|Minus|Equal|BracketLeft|BracketRight)$/.test(code);
}
export function baseLayout(id){return {...layoutFor(id)}}
export function cleanBindings(id,values){
  const map=baseLayout(id);
  if(!values||typeof values!=='object')return map;
  const trial={...map};
  for(const name of Object.keys(map))if(name!=='pause'&&validCode(values[name]))trial[name]=values[name];
  // Preserve an older custom profile that already uses the new ABS key.
  if(!values.abs){
    const used=new Set(Object.keys(trial).filter(k=>k!=='abs').map(k=>trial[k]));
    if(used.has(trial.abs))trial.abs=['F4','F2','F3',...Array.from({length:10},(_,i)=>'Digit'+i),...Object.values(map)]
      .find(k=>k!=='Escape'&&!used.has(k));
  }
  return new Set(Object.values(trial)).size===Object.keys(map).length?trial:map;
}
export function bindKey(options,name,code){
  if(!validCode(code)||name==='pause'||!Object.hasOwn(actions,name))return false;
  const b=cleanBindings(options.layout,options.bindings);
  const other=Object.keys(b).find(k=>b[k]===code);
  if(other)b[other]=b[name];
  b[name]=code;options.bindings=b;
  return true;
}
export function mapping(o){
  const id=Object.hasOwn(layouts,o.layout)?o.layout:'street',out={...aliases[id],...fixed};
  for(const [name,code] of Object.entries(o.bindings||baseLayout(id)))out[code]=name;
  return out;
}
export const label=(o,k)=>keyName(o.bindings?.[k]||layoutFor(o.layout)[k]);
export function keyInput(keys,lookup,classic=false){
  const value={gas:0,brake:0,hand:0,clutch:0,steer:0,boost:0,horn:0,rear:0};
  let left=false,right=false,half=false;
  for(const code of keys){
    const action=lookup[code];
    if(action==='left'){left=true;value.steer=-1}
    else if(action==='right'){right=true;value.steer=1}
    else if(action==='half')half=true;
    else if(Object.hasOwn(value,action))value[action]=1;
  }
  if(classic&&left&&right)value.steer=0;
  if(half&&value.gas)value.gas=.51;
  return value;
}
export function analogAxis(axis,dead=.098,curve=1.36){
  return Math.sign(axis)*Math.min(1,Math.max(0,(Math.abs(axis)-dead)/(1-dead)))**curve;
}
