import {chromium} from 'playwright-core';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const sharp=process.argv.includes('--sharp');
const grip=process.argv.includes('--grip'),haru=process.argv.includes('--haru');
const street=process.argv.includes('--street'),hand=process.argv.includes('--hand');
const steering=process.argv.includes('--steering'),drift=process.argv.includes('--drift'),lesson=process.argv.includes('--lesson');
const b=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
try{
  const p=await b.newPage({offline:true});
  await p.setContent('<input type="file"><video playsinline preload="auto"></video>');
  await p.locator('input').setInputFiles(sharp?'Yoru Drive - Drift Tajam 2.3.mp4':haru?'Yoru Drive - Drift Haru Pass 2.2.mp4':grip?'Yoru Drive - Traksi dan Haru Pass 2.2.mp4':hand?'Yoru Drive - Rem Tangan 2.1.mp4':street?'Yoru Drive - Aoba 2.0.mp4':lesson?'Yoru Drive - Belokan Pertama.mp4':drift?'Yoru Drive - Uji Drift.mp4':steering?'Yoru Drive - Uji Kemudi.mp4':'Yoru Drive - Cuplikan.mp4');
  const {grid,...info}=await p.evaluate(async ({steering,drift,lesson,street,hand,grip,haru,sharp})=>{
    const file=document.querySelector('input').files[0],video=document.querySelector('video');
    const ac=new AudioContext();
    let audio;
    try{
      const decoded=await ac.decodeAudioData(await file.arrayBuffer());
      const a=decoded.getChannelData(0);
      let sum=0,max=0;
      const windows=[];
      for(let i=0;i<a.length;i++){
        sum+=a[i]*a[i];max=Math.max(Math.abs(a[i]),max);
        if(i%decoded.sampleRate===decoded.sampleRate-1){
          windows.push(Number(Math.sqrt(sum/decoded.sampleRate).toFixed(4)));sum=0;
        }
      }
      audio={windows,peak:max,duration:decoded.duration};
    }catch(e){audio={error:String(e)}}
    await ac.close();
    function wait(ev){return new Promise((resolve,reject)=>{
      video.addEventListener(ev,resolve,{once:true});
      video.onerror=()=>reject(Error(video.error?.message||'Video error'));
    })}
    const ready=wait('loadeddata');
    video.src=URL.createObjectURL(file);
    await ready;
    const canvas=document.createElement('canvas');
    canvas.width=1120;canvas.height=632;
    const ct=canvas.getContext('2d');
    let idx=0;
    const decodedTime=[],buttons=[];
    const marks=sharp?[.55,1.70,3.34,5.78,8.45,9.48,10.78,12.02,12.68,14.32,15.75,16.56,18.11,19.45,21.08,23.18]:
      haru?[.51,1.9,2.9,4.3,5.37,6.7,8.7,9.6,11.5,12.6,13.63,16.8,18.6,20.5,23.7,25.5]:
      grip?[.5,3.4,5.76,6.38,6.95,8.6,11.3,12.3,13.66,15.88,17.68,23.17,28.15,33.62,47.35,58.63]:hand?[.42,1.8,2.65,3.55,4.68,6.35,8.03,9.25,11.1,12.82,14.18,15.49,17.12,19.39,20.03,21.7]:street?[1.05,2.45,3.32,4.5,6.08,6.94,8.73,10.6,13.9,16.32,17.85,20.22,23.38,26.42,29.28,31.54]:lesson?[.4,2.5,3.1,5,6.9,8,8.8,9.4,10.5,11.9,13.2,14.4,15,15.9,17,18.4]:
      drift?[.4,2.7,3.07,4.4,5.4,6.05,6.55,8.4,9.5,12.2,12.85,13.35,15.6,16.05,17.4,18.9]:
      steering?[.2,1.15,3.1,3.65,4.7,5.65,6.55,7.4,8.8,10.1,11.65,12,13.1,14.3,15,16]:
      [1,3.9,5.4,7.5,9.1,10.9,12.5,13.8,15.8,17.35,18.8,20,21.7,23.3,24.6,25.9];
    // A seeked event can precede presentation of the requested frame. Check
    // real playback, including the two different brake indicators in the demo.
    const strip=document.createElement('canvas');
    strip.width=380;strip.height=1;
    const pixels=strip.getContext('2d',{willReadFrequently:true});
    function sample(now,info){
      if(info.mediaTime>=marks[idx]-.001){
        ct.drawImage(video,idx%4*280,Math.floor(idx/4)*158,280,158);
        if(hand||grip||haru||sharp){
          pixels.drawImage(video,880,51,380,1,0,0,380,1);
          buttons.push([14,77,140,203,266].map((x,i)=>{
            const rgba=pixels.getImageData(x,0,1,1).data;
            return rgba[1]>160?'WASDH'[i]:'';
          }).join(''));
        }
        if(lesson||drift){
          pixels.drawImage(video,0,643,380,1,0,0,380,1);
          const lit=x=>Math.max(...pixels.getImageData(x,0,1,1).data.slice(0,3))>150;
          buttons.push([35,96,157,218,279].map((x,i)=>lit(x)?'WASDH'[i]:'').join(''));
        }
        decodedTime.push(+info.mediaTime.toFixed(3));idx++;
      }
      if(idx<marks.length)video.requestVideoFrameCallback(sample);
    }
    video.muted=true;
    if(hand)video.playbackRate=.5;
    const ended=wait('ended');
    video.requestVideoFrameCallback(sample);
    await video.play();await ended;
    const frames=video.getVideoPlaybackQuality().totalVideoFrames;
    return {width:video.videoWidth,height:video.videoHeight,duration:video.duration,audio,decodedTime,buttons,frames,grid:canvas.toDataURL('image/jpeg',.93)};
  },{steering,drift,lesson,street,hand,grip,haru,sharp});
  writeFileSync(sharp?'qa/sharp-contact.jpg':haru?'qa/curve-contact.jpg':grip?'qa/grip-contact.jpg':hand?'qa/hand-contact.jpg':street?'qa/street-contact.jpg':lesson?'qa/lesson-contact.jpg':drift?'qa/drift-contact.jpg':steering?'qa/steering-contact.jpg':'qa/contact.jpg',Buffer.from(grid.split(',')[1],'base64'));
  console.log(info);
  assert.equal(info.width,1280);assert.equal(info.height,720);
  const target=sharp?24:haru?26:grip?60:hand?22.5:street?33.8:lesson?18.72:drift?19.11:steering?16.66:28.42;
  assert.ok(Math.abs(info.duration-target)<.12);
  assert.ok(Math.abs(info.audio.duration-target)<.12);
  assert.equal(info.decodedTime.length,16);
  assert.ok(Math.abs(info.frames-info.duration*30)<2);
  if(lesson){
    assert.equal(info.buttons[4],'S');assert.equal(info.buttons[6],'H');
    assert.equal(info.buttons[8],'WA');assert.equal(info.buttons[11],'WD');
  }
  if(drift){
    assert.equal(info.buttons[1],'S');assert.equal(info.buttons[2],'AH');
    assert.equal(info.buttons[9],'S');assert.ok(info.buttons[10].includes('H'));
    assert.ok(info.buttons.every(s=>!s.includes('S')||!s.includes('H')));
  }
  if(sharp){
    assert.equal(info.frames,720);
    assert.deepEqual(info.buttons,['W','WDH','WDH','WDH','WDH','W','WAH','WAH','WD','W','SD','WDH','WDH','W','WD','W']);
  }
  if(haru){
    assert.equal(info.frames,780);
    assert.deepEqual(info.buttons,['W','SD','WDH','WDH','W','WD','W','WD','SD','SD','WDH','WDH','W','WD','WD','W']);
  }
  if(grip)assert.deepEqual(info.buttons,['WA','WA','WA','W','WA','WD','WD','W','WAH','WD','W','W','AS','SD','A','W']);
  if(hand)assert.deepEqual(info.buttons,['W','WAH','WAH','WAH','WD','W','W','WDH','WDH','WA','W','W','WAH','WDH','WDH','W']);
  assert.ok(info.audio.windows.slice(2,-2).every(x=>x>.001));
} finally {await b.close()}
