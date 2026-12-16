// Two original instrumental loops. The sequencer uses audio time so a
// variable display rate cannot alter musical tempo. No samples or streams.
const music=[
  {bpm:112,bass:[38,34,41,36],chords:[[0,3,7,10],[0,4,7,11],[0,4,7,14],[0,4,7,9]],
    motif:[0,2,1,2,3,2,1,0,2,1,3,1,2,3,2,1],texture:'triangle'},
  {bpm:86,bass:[33,36,41,38],chords:[[0,3,7,14],[0,4,7,11],[0,4,7,14],[0,3,7,10]],
    motif:[2,-1,3,2,-1,1,0,-1,1,2,-1,3,0,-1,1,2],texture:'sine'}
];
const note=k=>440*2**((k-69)/12);
export class Radio {
  constructor(c,master,buffer){
    this.buffer=buffer;this.next=0;this.i=0;this.station=0;
    this.bus=c.createGain();this.bus.gain.value=0;this.bus.connect(master);
    this.delay=c.createDelay(.6);this.delay.delayTime.value=.32;
    const echo=c.createGain();echo.gain.value=.20;
    this.delay.connect(echo);echo.connect(this.bus);echo.connect(this.delay);
    const tone=c.createBiquadFilter();tone.type='lowpass';tone.frequency.value=1300;tone.Q.value=.65;
    tone.connect(this.bus);tone.connect(this.delay);this.tone=tone;
  }
  beat(c,time){
    const {bpm,bass,chords,motif,texture}=music[this.station-1],step=15/bpm;
    const i=this.i,k=i%16,bar=Math.floor(i/16)%4,root=bass[bar],chord=chords[bar],sync=this.station===1;
    const envelope=(dest,vol,len,attack=.005)=>{
      const g=c.createGain();g.connect(dest);
      g.gain.setValueAtTime(.00001,time);
      g.gain.linearRampToValueAtTime(vol,time+attack);
      g.gain.exponentialRampToValueAtTime(.00001,time+len);
      return g;
    };
    const play=(n,type,vol,len,attack=0.006)=>{
      const o=c.createOscillator();o.type=type;o.frequency.value=note(n);
      o.connect(envelope(this.tone,vol,len,attack));o.start(time);o.stop(time+len);
    };
    if(k===0||k===8){
      for(const x of chord)play(root+12+x,texture,.075,step*12,.09);
    }
    if((sync?[0,3,6,8,10,14]:[0,5,8,13]).includes(k))play(root+(k===14?12:0),'triangle',.33,step*3);
    if(k%2===0||k===15&&i%64===63){
      const m=motif[(i>>1)%motif.length];
      if(m>=0)play(root+24+chord[m]+(i%128>=96&&m<2?12:0),texture,.132,step*4.1);
    }
    if(sync?k%4===0:[0,7,10].includes(k)){
      const o=c.createOscillator();o.frequency.setValueAtTime(151,time);o.frequency.exponentialRampToValueAtTime(45,time+.093);
      o.connect(envelope(this.bus,.51,.32));o.start(time);o.stop(time+.32);
    }
    if(k%2===0){
      const snap=k%8===4,h=c.createBufferSource(),f=c.createBiquadFilter();
      h.buffer=this.buffer;f.type=snap?'bandpass':'highpass';f.frequency.value=snap?1850:7600;
      h.connect(f);f.connect(envelope(this.bus,snap?.21:sync?.067:.044,snap?.22:.086));
      h.start(time,(i%15)*.084);h.stop(time+.24);
    }
    this.i++;this.next+=step;
  }
  update(c,o,on){
    const station=on&&o.radio>0&&o.radio<=2?o.radio:0,t=c.currentTime;
    if(station!==this.station){
      this.station=station;this.next=t+.018;this.i=0;
    }
    this.bus.gain.setTargetAtTime(station?o.radioLevel*.01:0,t,.036);
    if(!station)return;
    if(this.next<t-.1)this.next=t+.002;
    while(this.next<t+.21)this.beat(c,this.next);
  }
}
