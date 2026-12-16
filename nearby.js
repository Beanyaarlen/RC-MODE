import {clamp} from '../physics.js';

// Recreate nearby cars from rpm, wheel slip and the horn bit. Audio itself
// never leaves the game. The existing master bus handles mute & volume.
function source(audio){
  const c=audio.ctx,pan=c.createStereoPanner(),level=c.createGain();
  level.gain.value=0;pan.connect(level);level.connect(audio.master);
  const motor=c.createOscillator(),volume=c.createGain(),horn=c.createGain();
  motor.setPeriodicWave(c.createPeriodicWave(new Float32Array(10),
    new Float32Array([0,.35,.19,1,.22,.1,.53,.09,.13,.27])));
  volume.gain.value=horn.gain.value=0;
  motor.connect(volume);volume.connect(pan);motor.start();
  horn.connect(pan);
  const horns=[404,495].map(f=>{
    const o=c.createOscillator();o.type='triangle';o.frequency.value=f;o.connect(horn);o.start();return o;
  });
  const road=c.createBufferSource(),filter=c.createBiquadFilter(),skid=c.createGain();
  road.buffer=audio.buffer;road.loop=true;filter.type='bandpass';filter.frequency.value=1060;filter.Q.value=5;
  skid.gain.value=0;road.connect(filter);filter.connect(skid);skid.connect(pan);road.start();
  return {pan,level,motor,volume,horn,horns,road,filter,skid};
}
export class Nearby {
  constructor(game){this.game=game;this.voices=[]}
  silence(){
    const t=this.game.audio.ctx?.currentTime||0;
    for(const v of this.voices)if(v)v.level.gain.setTargetAtTime(0,t,.02);
  }
  clear(){
    this.silence();
    const t=this.game.audio.ctx?.currentTime||0;
    for(const v of this.voices)if(v)for(const o of [v.motor,v.road,...v.horns])o.stop(t+.1);
    this.voices.length=0;
  }
  update(others){
    const g=this.game,c=g.audio.ctx,local=g.car;
    if(!c?.createStereoPanner||!g.audio.master||g.page!=='play'||g.settings.mute)return this.silence();
    const change=(param,value,speed=.052)=>param.setTargetAtTime(value,c.currentTime,speed);
    for(let i=0;i<Math.max(this.voices.length,others.length);i++){
      const p=others[i],d=p?.pose;
      const dx=d?d.x-local.x:0,dy=d?d.y-local.y:0;
      const dist=Math.max(1,Math.hypot(dx,dy));
      if(!p||dist>95||p.idle||(d.flags&32)){
        if(this.voices[i])change(this.voices[i].level.gain,0);
        continue;
      }
      const v=this.voices[i]??=source(g.audio);
      const approach=((local.vx-d.vx)*dx+(local.vy-d.vy)*dy)/dist;
      const doppler=clamp(343/(343-clamp(approach,-60,60)),.87,1.18);
      change(v.level.gain,(1-dist/95)/(1+dist*.092));
      change(v.pan.pan,.9*(dx*Math.cos(local.a)-dy*Math.sin(local.a))/dist);
      change(v.motor.frequency,Math.max(10,d.rpm/60)*doppler);
      change(v.volume.gain,d.rpm>100?.066+.052*d.gas:0);
      change(v.skid.gain,Math.min(1,d.skid)*clamp(Math.hypot(d.vx,d.vy)/8)*.32);
      change(v.horn.gain,d.flags&64?.098:0,.017);
    }
  }
}
