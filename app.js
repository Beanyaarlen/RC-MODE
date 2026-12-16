import {Lan} from './lan/client.js';
import {enginePlot} from './dyno.js';
import {currentModel,hasAC,acSetup,acRanges,acCounter,acAxis} from './a-chassis.js';
import {editionFor} from './variants.js';
import {STEP,clamp,presets,gearName} from './physics.js';
import {keyModes,keyRates,getRates,readSteer,previewAxis} from './steering.js';
import {World} from './world.js';
import {View} from './render.js';
import {loadAssets} from './art.js';
import {Effects} from './effects.js';
import {Sound} from './sound.js';
import {HUD} from './hud.js';
import {Session,startingOptions,points,timeString,sessions,freeStart} from './session.js';
import {screen,transNames,places,cameras,gearing,eventIds,acValue} from './screens.js';
import {icon,logo} from './icons.js';
import {readSave,saveKey,serialize} from './save.js';
import {keyInput,mapping,label,baseLayout,bindKey,actions} from './controls.js';
import {limits} from './chassis.js';
import {events,career,properties} from './career.js';
import {locations,customPoint,destinations,available} from './city.js';
import {drive,gamepad,input,command,locked} from './commands.js';

const el=id=>document.getElementById(id);
const loading=el('loading'),canvas=el('view'),layer=el('layer'),dash=el('dash'),toast=el('toast'),toolbar=el('playbar');
class Yoru {
  constructor(world,view){
    this.view=view;this.world=world;
    const saved=readSave();
    this.settings=saved.settings||startingOptions();
    if(!saved.settings)this.settings.reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
    this.records=saved.records||{};
    this.player=saved.player||career();this.slots=saved.slots||[null,null,null];this.parked=saved.parked||{};
    this.commands=mapping(this.settings);this.autoSave=0;this.importing=null;
    this.raceTab='trial';this.tuneTab='tires';this.mapTab='service';this.pin='fuel0';this.mapCamera={x:19,y:-4,z:1};
    this.careerTab='clubs';this.serviceTab='fluids';this.site='home';this.listening=null;this.book='sprint';
    this.run=new Session(world,this.settings,this.records,e=>this.onEvent(e),this.player);
    this.car=this.run.car;
    this.hud=new HUD(dash,world);this.audio=new Sound();this.effects=new Effects(view);
    this.page='home';this.history=[];this.selected='sprint';this.garageTab='tune';this.settingsTab='driver';this.helpTab='keys';
    this.keys=new Set();this.pointerBrake=false;this.pad={};this.padButtons=[];this.padEnabled=false;
    this.frameId=0;this.acc=0;this.lastTime=0;this.lastDraw=0;this.drawNeeded=true;
    this.autoQuality='medium';this.resolution=1;this.slow=0;this.fast=0;
    const gl=view.r.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
    this.software=!!(ext&&/swiftshader|software|llvmpipe|warp/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)));
    this.pausedByBlur=false;this.frozen=__TEST__&&location.hash.includes('freeze');this.ready=false;
    if(__WIFI__){this.lan=new Lan(this);if(this.lan.hosted)this.page='lan'}
    this.bind();this.apply();this.renderMenu();this.renderScene(.001,true);
    loading.hidden=true;this.ready=true;window.ready=true;
    if(!this.frozen)this.frameId=requestAnimationFrame(t=>this.loop(t));
  }
  save(){
    try{localStorage.setItem(saveKey,serialize(this))}
    catch{
      if(!this.warnedStorage){
        this.warnedStorage=true;this.notice('Penyimpanan browser tidak tersedia. Progres hanya untuk sesi ini.','warn',5);
      }
    }
  }
  notice(text,tone='',seconds=2.3){
    if(!text)return;
    toast.textContent=text;toast.dataset.tone=this.page==='play'?tone:'menu';toast.hidden=false;
    clearTimeout(this.toastTimer);this.toastTimer=setTimeout(()=>{toast.hidden=true},seconds*1000);
  }
  apply(){
    const o=this.settings;this.commands=mapping(o);this.run.options=o;this.run.setOptions();
    if(this.run.id==='free'&&this.run.traffic.enabled!==o.traffic)this.run.traffic.reset(this.car,o.traffic);
    this.view.model.refresh(this.paintOptions());this.view.reduced=o.reduced;
    document.body.classList.toggle('reduced',o.reduced);this.audio.volume(o);
    this.drawNeeded=true;
  }
  paintOptions(){
    if(this.page==='lan')return this.lan.selection();
    const d=this.run.city.job?.place;
    return d?.loan?{paint:d.paint,rim:1,wing:true}:this.settings;
  }
  onEvent(e){
    if(e.type==='vehicle'){this.view.model.refresh(this.paintOptions());return}
    this.audio.cue(e.type,e.strength);
    if(e.type==='city'){
      const earned=(e.cash||0)+(e.awards||[]).reduce((t,item)=>t+item[1],0);
      this.notice(e.text+(earned?'  ·  +'+points(earned)+' CR':''),e.bad?'warn':'good',2.25);
      if(earned)this.save();
    }else if(e.type==='alert')this.notice(e.text,'warn',3);
    else if(e.type==='empty')this.notice('Bensin habis. Buka peta untuk bantuan darurat.','warn',6);
    else if(e.type==='shift'&&e.perfect)this.notice('Pindah gigi sempurna'+(this.run.temporary?'':'  ·  +12 CR'),'good',.9);
    else if(e.type==='launch')this.notice('Start  ·  '+e.time.toFixed(2).replace('.',',')+' dtk',e.time<.35?'good':'',1.0);
    else if(e.type==='clip'&&!e.drift)this.notice('Zona terlewat  ·  Masuk sambil drift','warn',1.4);
    else if(e.type==='clip'||e.type==='transition')
      this.notice((e.type==='transition'?'Ganti arah':e.drift?'Drift zona':'Zona')+'  ·  +'+e.points+' PT','good',1.2);
    else if(e.type==='finish'){
      this.save();this.goto('finish',true);
    }else if(e.type==='recover'){
      this.effects.reset();this.view.oldMode=null;
      this.notice(e.penalty?'Posisi dipulihkan  ·  Penalti 3 dtk':'Mobil kembali ke jalan',e.penalty?'warn':'');
    }else if(e.type==='bank'&&!this.run.lead&&this.run.id!=='zones'){
      const cash=(e.cash||0)+(e.awards||[]).reduce((v,item)=>v+item[1],0);
      const peak=this.run.id==='practice'&&e.peakAngle?'  ·  Puncak '+Math.round(e.peakAngle)+'°':'';
      this.notice('+'+points(e.points)+' PT  ·  Drift '+e.duration.toFixed(1).replace('.',',')+' dtk'+peak+(cash?'  ·  +'+points(cash)+' CR':''),'good',1.54);
      if(cash)this.save();
    }else if(e.type==='lost'){
      this.notice((e.spin?'Mobil berputar':'Benturan')+'  ·  Drift terputus','warn',1.37);
    }else if(e.type==='gate' && e.delta!==null && this.settings.ghost){
      const diff=(e.delta>0?'+':'−')+Math.abs(e.delta).toFixed(2).replace('.',',')+' dtk';
      const other=this.run.high?'rekor':'rival';
      this.notice(Math.abs(e.delta)<.005?'Seimbang dengan '+other:diff+' dari '+other,e.delta<=0?'good':'warn',1.3);
    }else if(e.type==='lesson'&&e.index===5)this.audio.cue('finish');
  }
  renderMenu(){
    layer.dataset.page=this.page;
    layer.toggleAttribute('data-shade',!['home','lan','play','garage','photo'].includes(this.page));

    layer.innerHTML=this.lan?.screen()??screen(this);
    dash.hidden=this.page!=='play'||this.settings.hideHud;toolbar.hidden=dash.hidden;
    if(this.page==='credits')el('license-data').textContent=el('notices').content.textContent;
    this.updateToolbar();
    this.focusIndex=-1;this.axisPreview=0;
    if(this.page==='settings'&&this.settingsTab==='chassis')this.previewSteering(.12);
  }
  updateToolbar(){
    toolbar.innerHTML=[['map','map',(this.run.lan?'Room dan peta · ':'Peta · ')+label(this.settings,'map')],['help','keys','Kontrol · '+label(this.settings,'help')],['mute',this.settings.mute?'mute':'sound',this.settings.mute?'Aktifkan suara':'Bisukan suara'],['pause','pause',this.run.lan?'Room · Esc':'Jeda · Esc']]
      .map(([act,glyph,title])=>`<button class="glyph" data-action="${act}" aria-label="${title}" title="${title}">${icon(glyph)}</button>`).join('');
  }
  goto(name,fresh=false,back=false){
    if(this.run.lan&&name==='map')name='pause';
    if(this.page==='lan'&&name!=='lan')this.lan.cancel();
    if(this.page==='play')this.save();
    if(this.page==='play'&&name==='garage'&&this.run.city.job)return this.notice('Selesaikan pengiriman dahulu.');
    this.listening=null;this.importing=null;this.pointerLook=false;this.view.look=0;
    if(name==='photo'&&this.page!=='photo')this.resetPhoto();
    if(name==='map'&&this.page!=='map'){
      const active=this.run.city.active;
      if(active&&!active.drop){this.pin=active.id;this.mapTab=active.group==='custom'?'service':active.group}
      this.mapCamera={x:19,y:-4,z:1};
    }
    if(fresh)this.history=[];
    else if(!back&&name!==this.page)this.history.push(this.page);
    if(name==='home'||name==='garage'){
      this.view.dragAngle=0;
      if(name==='home'){
        this.run.start('free');this.effects.reset();
      }else if(!this.history.includes('play'))this.car.reset(...freeStart);
    }
    this.page=name;this.view.model.refresh(this.paintOptions());
    toast.hidden=true;this.keys.clear();this.pointerBrake=false;this.pad={};this.acc=0;
    this.inputTime=performance.now();
    this.lastTime=0;this.lastDraw=0;this.drawNeeded=true;this.view.rear=false;
    if(name!=='play')this.run.lan?.nearby.silence();
    this.audio.paused=name!=='play';this.audio.update(this.car,this.settings,name==='play',.016);
    this.renderMenu();
    if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
    if(this.frozen)this.renderScene(0,true);
  }
  back(){
    if(this.listening){this.listening=null;this.renderMenu();return}
    if(this.importing){this.importing=null;this.renderMenu();return}
    if(this.page==='home')return;
    if(this.page==='play'){this.goto('pause');return}
    if(this.page==='finish'){this.goto('home',true);return}
    const target=this.history.pop()||'home';this.goto(target,false,true);
  }
  start(id,location){
    const lock=locked(this,id);
    if(lock)return this.notice(lock,'warn');
    if(this.player.state.fuel<=0&&id!=='practice'&&id!=='free'){
      this.serviceTab='fluids';this.goto('service');return this.notice('Isi bensin sebelum memulai balapan.');
    }
    if(id==='free'&&!location)location=properties[this.player.home].at;
    this.run.start(id,location);this.effects.reset();this.autoSave=0;
    this.view.yaw=this.car.a;this.view.oldMode=null;this.view.speed=0;
    this.fast=this.slow=0;
    this.goto('play',true);
    if(this.run.timed)this.audio.cue('count');
  }
  action(code){
    const [op,a,b]=code.split(':');
    this.audio.wake();this.audio.volume(this.settings);this.audio.cue('click');
    if(this.lan?.action(op,a,b))return;
    if(op==='back'||op==='resume')return this.back();
    if(op==='home')return this.goto('home',true);
    if(op==='start')return this.start(a);
    if(op==='restart')return this.start(this.run.id,this.run.origin);
    if(op==='warp'){
      if(this.run.timed ||this.run.city.job|| !places[a])return;
      return this.start('free',places[a].slice(1));
    }
    if(op==='select'){this.selected=a;this.raceTab=events[a].group;this.renderMenu();return}
    if(command(this,op,a,b)!==false)return;
    if(op==='full'){
      const cmd=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();
      cmd?.catch(()=>this.notice('Layar penuh tidak didukung. Coba F11.'));return;
    }
    if(op==='mute'){
      this.settings.mute=!this.settings.mute;this.audio.volume(this.settings);this.save();
      if(this.page==='play'){this.updateToolbar();this.notice(this.settings.mute?'Suara nonaktif':'Suara aktif','',.9)}
      else this.renderMenu();return;
    }
    if(op==='pick'){
      if(['dynoGear','garageTab','settingsTab','helpTab','raceTab','mapTab','tuneTab','serviceTab','careerTab','book'].includes(a)){
        this[a]=b;this.listening=null;
        if(a==='raceTab')this.selected=eventIds.find(k=>events[k].group===b);
        if(a==='mapTab'){
          const d=destinations.find(d=>d.group===b&&available(this.player,d));
          this.pin=d?.id||null;
        }
      }else if(a==='layout'){
        this.settings.layout=b;this.settings.bindings=baseLayout(b);
      }else if(a==='radio')this.settings.radio=Number(b);
      else if(a==='preset'){
        this.settings.tune={...(b==='street'?editionFor(this.settings.edition).tune:presets[b])};this.settings.preset=b;
      }else this.settings[a]=a==='paint'||a==='rim'?Number(b):b;
    }else if(op==='toggle')this.settings[a]=!this.settings[a];
    else if(op==='acDefault'){
      this.settings.ac=acSetup();
      this.notice('Empat setelan A-Chassis dipulihkan.');
    }
    else if(op==='steerDefault'){
      this.settings.ac=acSetup();this.settings.roadModel=currentModel;this.settings.assist='sport';this.settings.tc='auto';
      this.settings.keyboard='responsive';this.settings.keyRates=keyRates('responsive');
      this.settings.cornerAssist=this.settings.driftAssist=true;
      this.notice('A-Chassis  ·  Kemudi Responsif dan traksi Adaptif');
    }
    else if(op==='defaults'){
      const {edition,paint,rim,wing,tune,preset,setup}=this.settings;
      this.settings={...startingOptions(),edition,paint,rim,wing,tune,preset,setup};
      this.resolution=1;this.autoQuality='medium';
      this.notice('Setelan berkendara, grafis, dan suara dipulihkan.');
    }else{
      if(op==='races'&&eventIds.includes(this.run.id)){
        this.selected=this.run.id;this.raceTab=events[this.selected].group;
      }
      return this.goto(op);
    }
    const scrolled=a?.endsWith('Tab')?0:layer.querySelector('.dialog,.tune-panel')?.scrollTop||0;
    this.apply();this.save();this.renderMenu();
    const existing=layer.querySelector('.dialog,.tune-panel');
    if(existing)existing.scrollTop=scrolled;
    if(this.frozen)this.renderScene(0,true);
  }
  range(t){
    const id=t.dataset.range,v=Number(t.value);
    if(!id)return;
    if(id==='dynoRPM'){
      this.dynoRPM=v;
      el('dyno-output').innerHTML=enginePlot(this);
      el('value-dynoRPM').textContent=v+' rpm';
      t.style.setProperty('--p',(v-Number(t.min))/(Number(t.max)-Number(t.min))*100+'%');
      return;
    }
    if(Object.hasOwn(acRanges,id)){
      this.settings.ac[id]=v;this.run.setOptions();
      if(this.frozen)this.previewSteering(.12);
    }else if(['turn','release','opposite'].includes(id)){
      if(this.settings.keyboard!=='custom')this.settings.keyRates=getRates(this.settings);
      this.settings.keyboard='custom';this.settings.keyRates[id]=v;this.run.setOptions();
      for(const btn of layer.querySelectorAll('[data-action^="pick:keyboard:"]')){
        btn.setAttribute('aria-pressed',String(btn.dataset.action==='pick:keyboard:custom'));
      }
    }else if(id==='fov'){
      this.view.photo.fov=v;this.drawNeeded=true;
      if(this.frozen)this.renderScene(0,true);
    }else if(['deadzone','curve','radioLevel'].includes(id)){
      this.settings[id]=v;this.audio.volume(this.settings);
    }else if(Object.hasOwn(limits,id)){
      this.settings.setup[id]=v;
      if(id==='damping'&&this.settings.roadModel!==currentModel)this.settings.setup.rearDamping=v;
      this.run.setOptions();
      if(el('gearing'))el('gearing').innerHTML=gearing(this.settings,this.player);
    }else if(id==='volume'){
      this.settings.volume=v;this.audio.volume(this.settings);
    }else{
      this.settings.tune[id]=v;this.settings.preset='custom';this.run.setOptions();
      if(el('gearing'))el('gearing').innerHTML=gearing(this.settings,this.player);
      layer.querySelectorAll('[data-action^="pick:preset:"]').forEach(b=>b.setAttribute('aria-pressed','false'));
    }
    if(el('dyno-output'))el('dyno-output').innerHTML=enginePlot(this);
    el('value-'+id).textContent=Object.hasOwn(acRanges,id)?acValue(id,v):limits[id]?v+limits[id][5]:id==='volume'?Math.round(v*100)+'%':id==='final'?v.toFixed(2):['angle','fov'].includes(id)?v+'°':v+'%';
    t.style.setProperty('--p',(v-Number(t.min))/(Number(t.max)-Number(t.min))*100+'%');this.save();
  }
  shift(g,pedal){
    const error=this.run.shift(g,pedal);
    if(error)this.notice(error,'warn',1.6);
  }
  driveKey(code){return drive(this,this.commands[code])}
  resetPhoto(){this.view.photo={yaw:.68,h:1.68,d:7.6,fov:38}}
  zoomMap(factor,px=.5,py=.5){
    const m=this.mapCamera,z=clamp(m.z*factor,1,5.5);
    m.x=clamp(m.x+(px-.5)*1730*(1/m.z-1/z),-846+865/z,884-865/z);
    m.y=clamp(m.y+(py-.5)*1380*(1/m.z-1/z),-694+690/z,686-690/z);
    m.z=z;this.updateMap();
  }
  updateMap(){
    const m=this.mapCamera,svg=layer.querySelector('svg.city-map');
    if(svg)svg.setAttribute('viewBox',[m.x-865/m.z,m.y-690/m.z,1730/m.z,1380/m.z].join(' '));
  }
  menuKey(e){
    const k=e.code,cmd=this.commands[k];
    if(this.lan?.menuKey(e,cmd))return;
    if(this.listening){
      e.preventDefault();const name=this.listening;
      if(k==='Escape'){this.listening=null;this.renderMenu();return}
      if(!bindKey(this.settings,name,k))return this.notice('Gunakan huruf, angka, Shift, Ctrl, Spasi, Tab, Enter, F1–F4 atau tanda baca.');
      this.listening=null;this.apply();this.save();this.renderMenu();this.notice(actions[name]+'  ·  '+label(this.settings,name));return;
    }
    if(k==='Escape'||cmd==='pause'&&this.page==='pause'||cmd==='help'&&this.page==='help'||cmd==='map'&&this.page==='map'||cmd==='photo'&&this.page==='photo'){
      e.preventDefault();this.back();return;
    }
    if(this.page==='map'&&k==='KeyX'&&this.pin&&this.mapTab!=='travel'&&!this.run.timed&&!this.run.city.job){
      e.preventDefault();this.action('route:'+this.pin);return;
    }
    if(cmd==='help'&&this.page==='home'){e.preventDefault();this.action('help');return}
    if(e.target.tagName==='INPUT'&&k.startsWith('Arrow'))return;
    if(this.page==='settings'&&(this.settingsTab==='steer'&&['gas','brake','hand','left','right'].includes(cmd)||
      this.settingsTab==='chassis'&&['left','right'].includes(cmd))){
      e.preventDefault();this.keys.add(k);return;
    }
    if(e.target.tagName==='INPUT')return;
    if(k==='ArrowDown'||k==='ArrowUp'||k==='ArrowRight'||k==='ArrowLeft'){
      e.preventDefault();let selector='button:not(:disabled)';
      if(this.page==='home'||this.page==='pause')selector='.menu button';
      const options=[...layer.querySelectorAll(selector)];
      if(!options.length)return;
      const idx=options.indexOf(document.activeElement);
      const inc=k==='ArrowDown'||k==='ArrowRight'?1:-1;
      const next=idx<0?(inc>0?0:options.length-1):(idx+inc+options.length)%options.length;
      options[next].focus();
    }
    if((k==='Enter'||k==='Space') && !['BUTTON','A','SUMMARY'].includes(e.target.tagName)){
      e.preventDefault();
      if(this.page==='pause')this.back();
      else layer.querySelector('.option.primary')?.click();
    }
  }
  bind(){
    for(const node of [layer,toolbar])node.addEventListener('click',e=>{
      if(this.skipClick&&performance.now()<this.skipClick&&e.target.closest('svg.city-map'))return;
      const target=e.target.closest('button[data-action],g.pin-target[data-action]');
      if(target)this.action(target.dataset.action);
    });
    layer.addEventListener('input',e=>{this.lan?.input(e.target);this.range(e.target)});
    layer.addEventListener('wheel',e=>{
      const svg=e.target.closest('svg.city-map');
      if(!svg)return;
      e.preventDefault();const r=svg.getBoundingClientRect();
      this.zoomMap(e.deltaY>0?.8:1.25,(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
    },{passive:false});
    layer.addEventListener('pointerdown',e=>{
      const svg=e.target.closest('svg.city-map');
      if(!svg||e.button||e.target.closest('.pin-target'))return;
      this.mapDrag=[e.clientX,e.clientY,this.mapCamera.x,this.mapCamera.y];
      svg.setPointerCapture(e.pointerId);
    });
    layer.addEventListener('pointermove',e=>{
      const svg=e.target.closest('svg.city-map');
      if(!svg||!svg.hasPointerCapture(e.pointerId)||!this.mapDrag)return;
      const [x,y,a,b]=this.mapDrag,m=this.mapCamera,k=svg.getScreenCTM().a;
      if(Math.hypot(x-e.clientX,y-e.clientY)>3){
        this.skipClick=performance.now()+200;
        m.x=a+(x-e.clientX)/k;m.y=b+(y-e.clientY)/k;this.zoomMap(1);
      }
    });
    layer.addEventListener('pointerup',e=>{
      const svg=e.target.closest('svg.city-map');
      if(!svg||!svg.hasPointerCapture(e.pointerId)||!this.mapDrag)return;
      const [x,y]=this.mapDrag;this.mapDrag=null;
      if(Math.hypot(x-e.clientX,y-e.clientY)>3||this.run.timed||this.run.city.job)return;
      const p=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM().inverse());
      this.custom=customPoint(this.world,p.x,-p.y);this.pin='pin';
      if(this.mapTab==='travel')this.mapTab='service';
      this.renderMenu();
    });
    document.addEventListener('fullscreenchange',()=>{if(this.page==='home')this.renderMenu();this.drawNeeded=true});
    window.addEventListener('keydown',e=>{
      if(!this.ready||e.metaKey||e.altKey||(e.ctrlKey&&this.page!=='play'&&!this.listening))return;
      const code=e.code;
      if(this.page!=='play'){
        if(!e.repeat||code.startsWith('Arrow'))this.menuKey(e);
        else if(this.keys.has(code))e.preventDefault();
        return;
      }
      if(!this.commands[code])return;
      e.preventDefault();
      if(e.repeat)return;
      if(!this.frozen)this.advanceTo(e.timeStamp);
      if(this.page!=='play')return;
      this.audio.wake();this.keys.add(code);
      this.driveKey(code);
    });
    window.addEventListener('keyup',e=>{
      if(!this.frozen&&this.page==='play'&&this.keys.has(e.code))this.advanceTo(e.timeStamp);
      this.keys.delete(e.code);
    });
    const pause=()=>{
      this.keys.clear();this.pointerBrake=false;this.pad={};
      if(this.page==='play')this.goto('pause');
      this.audio.hush();
    };
    window.addEventListener('blur',pause);
    window.addEventListener('pagehide',()=>{this.save();this.lan?.shutdown()});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else{this.lastTime=0;this.drawNeeded=true}});
    window.addEventListener('resize',()=>{this.drawNeeded=true;if(this.frozen)this.renderScene(0,true)});
    window.addEventListener('gamepaddisconnected',()=>{this.pad={};this.padButtons=[];if(this.padEnabled)pause();this.padEnabled=false});
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();pause();this.notice('Grafis terhenti. Menunggu pemulihan…','warn',10)});
    canvas.addEventListener('webglcontextrestored',()=>{this.view.probeOrigin.set(-999,-999,-999);this.drawNeeded=true});
    canvas.addEventListener('contextmenu',e=>{if(['play','photo'].includes(this.page))e.preventDefault()});
    canvas.addEventListener('wheel',e=>{
      if(this.page!=='photo')return;
      e.preventDefault();const p=this.view.photo;p.d=clamp(p.d*Math.exp(clamp(e.deltaY*.001,-.34,.34)),2.8,18);
      this.drawNeeded=true;if(this.frozen)this.renderScene(0);
    },{passive:false});
    // A separate mouse button gives keyboards with limited rollover an
    // alternative rear brake. Ignore the menu, map and toolbar entirely.
    const mouseBrake=(e,down)=>{
      if(this.page!=='play'||this.pointerBrake===down)return;
      if(!this.frozen)this.advanceTo(e.timeStamp);
      if(this.page==='play')this.pointerBrake=down;
    };
    canvas.addEventListener('mousedown',e=>{
      if(e.button!==0||this.page!=='play')return;
      e.preventDefault();mouseBrake(e,true);
    });
    window.addEventListener('mouseup',e=>{if(e.button===0)mouseBrake(e,false)});
    canvas.addEventListener('pointercancel',e=>mouseBrake(e,false));
    canvas.addEventListener('pointerdown',e=>{
      if(this.page==='play'){
        if(e.button!==2&&e.button!==0)return;
        this.pointerLook=e.button===2;
      }
      else if(!['home','garage','photo'].includes(this.page))return;
      this.dragX=e.clientX;this.dragY=e.clientY;canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('lostpointercapture',e=>{
      mouseBrake(e,false);this.pointerLook=false;this.view.look=0;
    });
    canvas.addEventListener('pointermove',e=>{
      if(this.pointerBrake&&!(e.buttons&1))mouseBrake(e,false);
      if(!canvas.hasPointerCapture(e.pointerId))return;
      const dx=e.clientX-this.dragX,dy=e.clientY-this.dragY;
      if(this.page==='play'&&this.pointerLook)this.view.look=clamp(this.view.look-dx*.008,-Math.PI,Math.PI);
      else if(this.page==='photo'){
        const p=this.view.photo;p.yaw-=dx*.009;p.h=clamp(p.h+dy*.021,.22,8);
      }else if(['home','garage'].includes(this.page))this.view.dragAngle-=dx*.008;
      this.dragX=e.clientX;this.dragY=e.clientY;this.drawNeeded=true;
      if(this.frozen)this.renderScene(0);
    });
    canvas.addEventListener('dblclick',()=>{this.view.dragAngle=0;this.drawNeeded=true});
  }
  gamepad(){return gamepad(this)}
  input(){return input(this)}
  // A handbrake tap or a quick correction can begin and end between frames.
  // Integrate the old command up to each event, then apply the new command.
  // DOM events and requestAnimationFrame timestamps share the same time origin.
  advanceTo(now){
    if(!Number.isFinite(now)||now<=this.inputTime||this.page!=='play')return;
    const dt=Math.min((now-this.inputTime)/1000,.16);
    this.inputTime=now;
    this.simulate(dt);
  }
  simulate(dt){
    if(this.run.lan)dt=this.lan.beforeStep(dt);
    const input=this.input();
    this.acc+=dt;
    while(this.acc+1e-10>=STEP && this.page==='play'){
      this.acc=Math.max(0,this.acc-STEP);this.run.step(input);
    }
    this.autoSave+=dt;
    if(this.autoSave>8){this.autoSave=0;this.save()}
  }
  tick(dt){
    this.simulate(dt);
    this.audio.update(this.car,this.settings,this.page==='play',dt);
  }
  renderScene(dt,reset=false){
    const active=this.page==='play'||this.history.includes('play')||this.page==='finish';
    const mode=this.page==='photo'?'photo':this.page==='garage'?'garage':active?this.settings.cam:'home';
    const adaptive=this.settings.quality==='auto';
    const quality=adaptive?(active?(this.software?'low':this.autoQuality):'high'):this.settings.quality;
    const factor=adaptive&&active?this.resolution:1;
    if(mode==='garage'&&(reset||this.view.oldMode!==mode||this.view.w!==innerWidth||this.view.h!==innerHeight)){
      this.view.panelEdge=layer.querySelector('.tune-panel').getBoundingClientRect().right/innerWidth;
    }
    this.view.checkResize(quality,factor);
    this.effects.update(this.run,dt,active&&this.page!=='garage',this.page==='photo');
    this.run.lan?.render(dt);
    this.view.lamps=this.settings.lamp;this.view.hazards=this.settings.hazards;
    this.view.draw(this.car,mode,dt,reset);
    if(this.page==='play'){
      if(!this.settings.hideHud)this.hud.draw(this.run);
      if(!toast.hidden)toast.classList.toggle('during-drift',this.run.drift.pending>1);
    }
    this.drawNeeded=false;
  }
  previewSteering(dt){
    if(this.page!=='settings'||!['steer','chassis'].includes(this.settingsTab))return;
    const gauge=el('axis-preview');
    if(!gauge)return;
    const input=keyInput(this.keys,this.commands,this.settings.keyboard==='classic');
    for(const name of ['gas','brake','hand']){
      const lit=String(+!!input[name]);
      if(gauge.dataset[name]!==lit)gauge.dataset[name]=lit;
    }
    const direction=input.steer;
    const o=this.settings;
    let value=this.axisPreview;
    if(this.settingsTab==='chassis'){
      // A 30-degree leftward slip has a lateral speed of -v/2. Use the
      // same threshold, units and response curve as the running car.
      const on=hasAC(o)&&o.driftAssist&&o.assist!=='raw'&&o.keyboard!=='classic';
      const cs=on?acCounter(-30/3.6,60,direction,o.ac):0;
      const status=direction?'Input manual':cs?'Koreksi otomatis':'Tanpa koreksi';
      if(el('axis-status').textContent!==status)el('axis-status').textContent=status;
      const rates=getRates(o);
      const target=direction||cs;
      const seconds=Math.min(.12,dt),steps=Math.max(1,Math.ceil(seconds/STEP));
      if(value===target&&gauge.dataset.dir===String(direction))return;
      if(!direction&&!this.axisPreview&&cs)value=cs;
      else for(let i=0;i<steps;i++)value=acAxis(value,target,60,seconds/steps,rates,o.ac,!direction);
    }else{
      if(!direction&&!this.axisPreview&&gauge.dataset.dir==='0')return;
      value=previewAxis(value,direction,o,Math.min(dt,.12),input);
    }
    this.axisPreview=value;
    gauge.style.setProperty('--axis',(50+50*value)+'%');
    gauge.dataset.dir=String(direction);
    el('axis-value').textContent=(value<0?'← ':value>0?'→ ':'')+Math.round(Math.abs(value)*100)+'%';
  }
  loop(now) {
    if(this.frozen)return;
    this.frameId=requestAnimationFrame(t=>this.loop(t));
    const elapsed=this.lastTime>0?(now-this.lastTime)/1000:.016;
    this.lastTime=now;
    this.gamepad();this.previewSteering(elapsed);
    if(this.page==='play'){
      if(elapsed>.86 && !this.software && this.run.elapsed>1.5){
        this.goto('pause');return;
      }
      if(this.settings.quality==='auto'){
        if(elapsed>.029){this.slow++;this.fast=0}
        else if(elapsed<.0185){this.fast++;this.slow=Math.max(0,this.slow-1)}
        if(this.slow>23){
          if(this.autoQuality==='medium')this.autoQuality='low';
          else this.resolution=Math.max(.65,this.resolution-.175);
          this.slow=0;
        }
        if(this.fast>280&&!this.software){
          if(this.resolution<1)this.resolution=Math.min(1,this.resolution+.175);
          else this.autoQuality='medium';
          this.fast=0;
        }
      }
      const dt=Math.min(elapsed,.16);
      this.advanceTo(now);
      this.audio.update(this.car,this.settings,this.page==='play',dt);
      this.renderScene(dt);
    }else if(this.drawNeeded||(!this.software&&!this.settings.reduced&&['garage','home','lan'].includes(this.page)&&now-this.lastDraw>1000/25)){
      this.renderScene(Math.min((now-this.lastDraw)/1000,.064),this.lastDraw===0);
      this.lastDraw=now;
    }
  }
  frame(id=this.page,quality='high'){
    if(!__TEST__)return;
    this.view.checkResize(quality);this.effects.update(this.run,0,id!=='home'&&id!=='garage');
    this.view.draw(this.car,id,.001,true);
  }
}
async function boot(){
  loading.innerHTML=logo+'<div class="load-line"></div><p>Menyiapkan Kota Aoba…</p>';
  await new Promise(r=>requestAnimationFrame(r));
  const assets=await loadAssets(DATA),world=new World(DATA.map);
  world.rivals=DATA.rivals;
  const view=new View(canvas,world,assets);
  const game=new Yoru(world,view);
  if(__TEST__)window.game=game;
}
boot().catch(err=>{
  console.error(err);
  loading.hidden=false;
  loading.innerHTML=logo+'<h2>Game belum bisa dibuka</h2><p>Gunakan Chrome atau Edge dengan WebGL 2 dan akselerasi grafis aktif.</p><p id="error-detail"></p><button class="option primary">Coba lagi</button>';
  el('error-detail').textContent=String(err?.message||err);
  loading.querySelector('button').onclick=()=>location.reload();
});
