// Loaded only into the offline test page. Real-time canvas.captureStream can
// skip a whole handbrake tap on busy machines. Encode each simulation sample
// exactly once and schedule the ordinary game synthesizer on the same clock.
window.createMovie=function(canvas,sound,seconds,view=window,bitrate=7200000){
  const fps=30,hz=48000;
  let time=0,frames=0,failure;
  const mix=new OfflineAudioContext(2,Math.ceil(seconds*hz),hz);
  const previous=view.AudioContext;
  try{
    view.AudioContext=function(){return mix};
    sound.wake();
  }finally{view.AudioContext=previous}
  if(sound.ctx!==mix)throw Error('Recording requires a fresh sound graph');
  sound.ctx=new Proxy(mix,{get(ctx,key){
    if(key==='currentTime')return time;
    const value=ctx[key];
    return typeof value==='function'?value.bind(ctx):value;
  }});

  const video=[],audio=[];
  function sink(list){
    return {
      output(packet,info){
        const data=new Uint8Array(packet.byteLength);
        packet.copyTo(data);
        if(info.decoderConfig?.description)list.config=new Uint8Array(info.decoderConfig.description);
        list.push({data,key:packet.type==='key',timestamp:packet.timestamp});
      },
      error(err){failure=err}
    };
  }
  const encoder=new VideoEncoder(sink(video));
  const {width,height}=canvas;
  encoder.configure({codec:'avc1.42001f',width,height,bitrate,framerate:fps,
    avc:{format:'avc'},latencyMode:'quality'});
  async function picture(){
    if(failure)throw failure;
    const frame=new VideoFrame(canvas,{timestamp:Math.round(frames*1e6/fps)});
    encoder.encode(frame,{keyFrame:frames%fps===0});frame.close();frames++;
    while(encoder.encodeQueueSize>8&&!failure)await new Promise(r=>setTimeout(r,2));
    time=frames/fps;
  }
  async function finish(){
    await encoder.flush();encoder.close();
    if(failure)throw failure;
    if(video.length!==frames||video.some((f,i)=>f.timestamp!==Math.round(i*1e6/fps)))
      throw Error('Video encoder dropped or reordered frames');
    const pcm=await mix.startRendering();
    const aac=new AudioEncoder(sink(audio));
    aac.configure({codec:'mp4a.40.2',sampleRate:hz,numberOfChannels:2,bitrate:160000});
    for(let i=0;i<pcm.length;i+=1024){
      const data=new Float32Array(2048);
      for(let ch=0;ch<2;ch++)data.set(pcm.getChannelData(ch).subarray(i,i+1024),ch*1024);
      const sample=new AudioData({format:'f32-planar',sampleRate:hz,numberOfFrames:1024,
        numberOfChannels:2,timestamp:Math.round(i*1e6/hz),data});
      aac.encode(sample);sample.close();
      while(aac.encodeQueueSize>16&&!failure)await new Promise(r=>setTimeout(r,2));
    }
    await aac.flush();aac.close();
    if(failure)throw failure;
    if(!audio.length||!video.config)throw Error('No encoded media');
    return mp4();
  }

  // Two fixed-duration tracks, baseline AVC without B-frames and stereo
  // AAC-LC. Every access unit is one chunk. Put the sample index first.
  function mp4(){
    const join=(...parts)=>{
      const data=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));
      let offset=0;
      for(const part of parts){data.set(part,offset);offset+=part.length}
      return data;
    };
    const bytes=(...v)=>new Uint8Array(v);
    const empty=n=>new Uint8Array(n);
    const shorts=(...v)=>bytes(...v.flatMap(n=>[n>>8,n]));
    const ints=(...v)=>bytes(...v.flatMap(n=>[n>>>24,n>>>16,n>>>8,n]));
    const text=s=>new TextEncoder().encode(s);
    const box=(type,...payload)=>join(ints(payload.reduce((n,p)=>n+p.length,8)),text(type),...payload);
    const full=(type,flags,...payload)=>box(type,ints(flags),...payload);
    const identity=ints(65536,0,0,0,65536,0,0,0,0x40000000);
    const header=box('ftyp',text('isom'),ints(512),text('isomiso2avc1mp41'));
    const samples=[...video,...audio].sort((a,b)=>a.timestamp-b.timestamp);
    let size=0;
    for(const s of samples){s.offset=size;size+=s.data.length}
    const visual=box('avc1',empty(6),shorts(1),empty(16),shorts(width,height),
      ints(0x480000,0x480000,0),shorts(1),empty(32),shorts(24,65535),box('avcC',video.config));
    const desc=(id,...p)=>{
      const data=join(...p);
      if(data.length>=128)throw Error('Unexpected descriptor length');
      return join(bytes(id,data.length),data);
    };
    const es=desc(3,shorts(2),bytes(0),desc(4,bytes(64,21,0,8,0),ints(192000,160000),
      desc(5,audio.config||bytes(0x11,0x90))),desc(6,bytes(2)));
    const sonic=box('mp4a',empty(6),shorts(1),empty(8),shorts(2,16,0,0),ints(hz*65536),full('esds',0,es));
    function index(start){
      const duration=Math.round(1000*Math.max(video.length/fps,audio.length*1024/hz));
      const mvhd=full('mvhd',0,ints(0,0,1000,duration,65536),shorts(256),empty(10),identity,empty(24),ints(3));
      function track(list,isVideo){
        const rate=isVideo?fps:hz,delta=isVideo?1:1024,len=list.length*delta;
        const tkhd=full('tkhd',3,ints(0,0,isVideo?1:2,0,Math.round(len*1000/rate)),
          empty(8),shorts(0,0,isVideo?0:256,0),identity,ints(isVideo?width*65536:0,isVideo?height*65536:0));
        const mdhd=full('mdhd',0,ints(0,0,rate,len),shorts(0x55c4,0));
        const hdlr=full('hdlr',0,ints(0),text(isVideo?'vide':'soun'),empty(12),text('Yoru Drive\0'));
        const mode=isVideo?full('vmhd',1,empty(8)):full('smhd',0,ints(0));
        const dinf=box('dinf',full('dref',0,ints(1),full('url ',1)));
        const keys=isVideo?list.flatMap((s,i)=>s.key?[i+1]:[]):[];
        const stbl=box('stbl',full('stsd',0,ints(1),isVideo?visual:sonic),
          full('stts',0,ints(1,list.length,delta)),full('stsc',0,ints(1,1,1,1)),
          full('stsz',0,ints(0,list.length,...list.map(s=>s.data.length))),
          full('stco',0,ints(list.length,...list.map(s=>start+s.offset))),
          isVideo?full('stss',0,ints(keys.length,...keys)):empty(0));
        return box('trak',tkhd,box('mdia',mdhd,hdlr,box('minf',mode,dinf,stbl)));
      }
      return box('moov',mvhd,track(video,true),track(audio,false));
    }
    const table=index(header.length+index(0).length+8);
    return new Blob([header,table,ints(size+8),text('mdat'),...samples.map(s=>s.data)],{type:'video/mp4'});
  }
  return {picture,finish};
};
