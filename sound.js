import {clamp} from './physics.js';
import {inTunnel} from './world.js';
import {rng} from './art.js';
import {Radio} from './radio.js';
// The crankshaft fundamental, three combustion pulses per rotation and a
// broadband exhaust layer share the same throttle and engine telemetry.
export class Sound {
  constructor(){this.ctx=null;this.paused=true;this.cut=0;this.rpm=940;this.wasGas=0;this.noiseSeed=rng(1029)}
  wake(){
    if(this.ctx){if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});return}
    if(!window.AudioContext)return;
    try{
      const c=this.ctx=new AudioContext({latencyHint:'interactive'});
      const compressor=c.createDynamicsCompressor();
      compressor.threshold.value=-16;compressor.ratio.value=4;compressor.knee.value=10;compressor.attack.value=.006;compressor.release.value=.19;
      compressor.connect(c.destination);
      const master=this.master=c.createGain();master.gain.value=0;master.connect(compressor);
      this.motor=c.createGain();this.motor.gain.value=0;this.motor.connect(master);
      // Diffuse, short reflections when the engine is under the concrete roof.
      this.echo=c.createGain();this.echo.gain.value=0;this.echo.connect(master);
      for(let t of [.041,.076,.127]){
        const delay=c.createDelay(.18);delay.delayTime.value=t;
        const feedback=c.createGain();feedback.gain.value=.39;
        const filter=c.createBiquadFilter();filter.type='lowpass';filter.frequency.value=1890;
        this.motor.connect(delay);delay.connect(filter);filter.connect(this.echo);
        filter.connect(feedback);feedback.connect(delay);
      }
      this.bus=c.createBiquadFilter();this.bus.type='lowpass';this.bus.frequency.value=740;this.bus.Q.value=.62;
      this.bus.connect(this.motor);
      const wave=(harmonics)=>{
        let r=new Float32Array(harmonics.length+1),i=new Float32Array(r.length);
        for(let j=1;j<r.length;j++){r[j]=harmonics[j-1]*Math.sin(j*1.142);i[j]=harmonics[j-1]*Math.cos(j*1.142)}
        return c.createPeriodicWave(r,i);
      };
      const engine=(harmonics,vol)=>{
        const o=c.createOscillator(),amp=c.createGain();
        o.setPeriodicWave(wave(harmonics));o.frequency.value=47;amp.gain.value=vol;
        o.connect(amp);amp.connect(this.bus);o.start();
        return {o,amp};
      };
      this.base=engine([.36,.22,1,.29,.14,.58,.1,.16,.52,.08,.073,.18,.12,.066,.11,.052,.04,.07],.57);
      this.exhaust=engine([1,.41,.38,.34,.086,.11,.08,.07,.051,.04,.08,.033,.042,.026,.021],.51);
      this.intake=engine([.41,.9,.74,.28,.19,.21,.12,.14,.11,.05,.09,.045,.027,.016],.22);
      const data=this.buffer=c.createBuffer(1,c.sampleRate*2,c.sampleRate);
      const n=data.getChannelData(0);for(let i=0;i<n.length;i++)n[i]=this.noiseSeed()*2-1;
      const noise=(type,f,q,dest=master)=>{
        const o=c.createBufferSource();o.buffer=data;o.loop=true;
        const filter=c.createBiquadFilter();filter.type=type;filter.frequency.value=f;filter.Q.value=q;
        const a=c.createGain();a.gain.value=0;
        o.connect(filter);filter.connect(a);a.connect(dest);o.start(0,this.noiseSeed());
        return {o,filter,a};
      };
      this.wind=noise('lowpass',460,.48);this.rain=noise('highpass',3300,.48);
      this.grain=noise('bandpass',170,1.15,this.bus);this.hiss=noise('bandpass',3100,2.4);
      this.rubber=noise('bandpass',1140,4);this.squeal=noise('bandpass',900,22);
      this.radio=new Radio(c,master,data);
      this.horn=c.createGain();this.horn.gain.value=0;this.horn.connect(master);
      for(const f of [402,493]){
        const oscillator=c.createOscillator();oscillator.type='triangle';oscillator.frequency.value=f;
        oscillator.connect(this.horn);oscillator.start();
      }
      this.turbo=c.createOscillator();this.turbo.type='sine';
      this.whine=c.createGain();this.whine.gain.value=0;this.turbo.connect(this.whine);this.whine.connect(master);this.turbo.start();
    }catch(err){this.ctx=null;console.warn('Audio tidak tersedia',err)}
  }
  loadMusic(files,failed){
    if(this.track){this.track.pause();this.track.onended=null;this.track.onerror=null}
    this.playlist=files;this.index=-1;this.track=new Audio();this.track.preload='metadata';
    this.track.onended=()=>this.nextMusic();
    this.track.onerror=()=>{this.blocked=true;failed()};
    this.nextMusic();
  }
  nextMusic(){
    if(!this.track)return;
    this.track.pause();this.blocked=false;this.playing=false;
    if(this.sourceURL)URL.revokeObjectURL(this.sourceURL);
    this.index=(this.index+1)%this.playlist.length;
    this.sourceURL=URL.createObjectURL(this.playlist[this.index]);this.track.src=this.sourceURL;
  }
  volume(options) {
    if(this.track)this.track.volume=options.mute?0:Math.min(1,options.volume*options.radioLevel*.008);
    if(!this.ctx)return;
    this.master.gain.setTargetAtTime(options.mute?0:options.volume,this.ctx.currentTime,.045);
  }
  ping(freq=660,interval=.085,level=.12,ending=freq,offset=0){
    if(!this.ctx)return;
    const c=this.ctx,t=c.currentTime+offset,o=c.createOscillator(),a=c.createGain();
    o.type='sine';o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(10,ending),t+interval);
    a.gain.setValueAtTime(.0001,t);a.gain.linearRampToValueAtTime(level,t+.006);a.gain.exponentialRampToValueAtTime(.0001,t+interval);
    o.connect(a);a.connect(this.master);o.start(t);o.stop(t+interval+.02);
  }
  noise(freq,len,vol,to=75,offset=0){
    if(!this.ctx)return;
    const c=this.ctx,t=c.currentTime+offset,o=c.createBufferSource(),a=c.createGain(),f=c.createBiquadFilter();
    o.buffer=this.buffer;f.type='lowpass';
    f.frequency.setValueAtTime(freq,t);f.frequency.exponentialRampToValueAtTime(to,t+len);
    a.gain.setValueAtTime(.0001,t);a.gain.linearRampToValueAtTime(vol,t+.005);a.gain.exponentialRampToValueAtTime(.0001,t+len);
    o.connect(f);f.connect(a);a.connect(this.master);o.start(t,this.noiseSeed());o.stop(t+len+.01);
  }
  cue(type,strength=0){
    if(type==='count')this.ping(620,.17,.16);
    if(type==='go'){this.ping(1110,.46,.21);this.ping(1665,.27,.072)}
    if(type==='shift'){this.noise(1150,.12,.72);this.ping(126,.096,.13,44);this.noise(744,.12,.29,146,.092)}
    if(type==='impact'){
      this.noise(2480,.48,clamp(strength/8,.42,1.6));this.ping(88,.31,.37,26);
      this.noise(3600,.29,.29,142,.086);
    }
    if(type==='bank'||type==='gate'){this.ping(730,.14,.102);this.ping(1080,.19,.092,1080,.082)}
    if(type==='finish'){[523,659,784,1046].forEach((n,i)=>this.ping(n,.43,.16,n,i*.082))}
    if(type==='city'||type==='clip'||type==='transition'){this.ping(812,.14,.086);this.ping(1209,.19,.057,1210,.08)}
    if(type==='click')this.ping(570,.075,.083,715);
    if(type==='lost')this.ping(307,.21,.085,123);
    if(type==='stall')this.noise(490,.36,.43);
  }
  update(c,options,running,dt){
    if(!this.ctx)return;
    const t=this.ctx.currentTime;
    const smooth=(p,v,time=.037)=>p.setTargetAtTime(v,t,time);
    const on=running&&!this.paused;
    this.volume(options);
    this.radio.update(this.ctx,options,on);
    if(this.track){
      const play=on&&options.radio===3&&!this.blocked;
      if(play&&!this.playing)this.track.play().catch(()=>{});
      else if(!play&&this.playing)this.track.pause();
      this.playing=play;
    }
    smooth(this.horn.gain,on&&c.horn?.106:0,.012);
    const rpm=c.rpm,gas=c.throttle,rev=rpm/7750;
    const crank=Math.max(10,rpm/60)*(1+.0039*Math.sin(t*31)+.0014*Math.sin(t*117));
    smooth(this.motor.gain,on&&!c.stalled?.329+gas*.25+.05*rev:0,.04);
    smooth(this.base.o.frequency,crank);
    smooth(this.exhaust.o.frequency,crank*3.004);
    smooth(this.intake.o.frequency,crank*1.501);
    smooth(this.intake.amp.gain,.073+gas*.16+rev*.035);
    smooth(this.exhaust.amp.gain,.286+gas*.365);
    smooth(this.bus.frequency,152+rev*(on?1240:0)+gas*480);
    smooth(this.grain.filter.frequency,102+rev*463);smooth(this.grain.a.gain,.39+gas*.44);
    smooth(this.wind.filter.frequency,195+c.speed*10);
    smooth(this.wind.a.gain,on?.029+clamp(c.speed/56)*.33:0);
    const covered=inTunnel(c.x,c.y);
    smooth(this.echo.gain,on&&covered?.197:0,on?.12:.03);
    smooth(this.rain.a.gain,on&&options.rain&&!options.reduced&&!covered?.009:0);
    smooth(this.hiss.a.gain,on?c.boost*.058+c.nitroFlow*.12:0);
    smooth(this.turbo.frequency,900+rev*1490);smooth(this.whine.gain,on?c.boost*.009:0);
    const skid=clamp(Math.max(...c.wheels.map(w=>w.skid)))*clamp((c.kmh-6)/18);
    smooth(this.rubber.a.gain,on?skid*.52:0);
    smooth(this.rubber.filter.frequency,736+c.speed*12+Math.sin(t*19)*41);
    smooth(this.squeal.a.gain,on?skid*.48:0);
    smooth(this.squeal.filter.frequency,805+190*skid+Math.sin(t*28)*19+Math.sin(t*75)*29);
    if(on&&this.wasGas>.66&&c.gas<.49&&rev>.42&&this.cut<0){
      for(let i=0;i<3;i++)this.noise(4600-i*550,.128,.082*rev,1550,.057*i);
      this.cut=.41;
    }
    this.cut-=dt;this.wasGas=c.gas;this.rpm=rpm;
  }
  hush(){
    if(!this.ctx)return;
    this.master.gain.setTargetAtTime(0,this.ctx.currentTime,.023);
    if(this.track){this.track.pause();this.playing=false}
  }
}
