// Replay independent keyboard events through the production listeners.
// Frame timestamps are synthetic so that the same key durations can be
// compared at different refresh rates, including a frame slower than a tap.
import {chromium} from 'playwright-core';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {sequence,brakeFirst,streetBrakeFirst,acBrakeFirst,acOverlap,dynamicBrakeFirst,dynamicOverlap,replay} from './drift.mjs';
import {heldTurn} from './handbrake.mjs';
const b=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true});
try{
  const p=await b.newPage({offline:true,viewport:{width:1280,height:720}});
  const errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  await p.goto(pathToFileURL(resolve('qa/test.html')).href+'#freeze',{timeout:95000});
  await p.waitForFunction(()=>window.ready,undefined,{timeout:70000});
  const cases=[];
  for(const side of [-1,1]){
    for(const i of [1,0,3]){
      cases.push({...sequence(brakeFirst[i],side,{overlap:i===1?.08:0}),roadModel:'yoru2'});
    }
    cases.push(sequence(streetBrakeFirst[1],side,{overlap:.08}));
    cases.push(sequence(streetBrakeFirst[3],side));
    for(const index of [3,5,7])cases.push(heldTurn(index,side,28));
    for(const i of [0,1,3]){
      for(const rows of [acBrakeFirst,acOverlap])cases.push({...sequence(rows[i],side,{overlap:.08}),roadModel:'ac'});
    }
    for(const index of [5,7,8])cases.push({...heldTurn(index,side,28,'ac'),roadModel:'ac'});
    for(const rows of [dynamicBrakeFirst,dynamicOverlap])for(const approach of rows)
      cases.push({...sequence(approach,side,{overlap:.08}),roadModel:'ac25'});
    for(const index of [5,7,8])cases.push({...heldTurn(index,side,28,'ac25'),roadModel:'ac25'});
  }
  const results=await p.evaluate(cases=>{
    const g=game,r=g.run,c=g.car;
    g.settings.traffic=false;g.settings.quality='low';
    const p0=structuredClone(g.player),results=[];
    g.apply();g.start('free');g.frozen=false;
    const fire=(type,code,timeStamp)=>{
      const e=new KeyboardEvent(type,{code,bubbles:true,cancelable:true});
      Object.defineProperty(e,'timeStamp',{value:timeStamp});window.dispatchEvent(e);
    };
    const deg=a=>Math.atan2(Math.sin(a),Math.cos(a))*180/Math.PI;
    for(const [index,q] of cases.entries())for(const fps of [10,24,30,60,90,144]){
      const t0=500,stamp=i=>t0+i*1000/360;
      g.keys.clear();g.acc=g.autoSave=0;g.inputTime=t0;
      g.player=r.player=r.city.player=structuredClone(p0);
      g.settings.roadModel=q.roadModel||'street';
      r.start('free',q.start);
      let next=0,peak=0,front=0,simultaneous=0;
      for(let frame=1;;frame++){
        const now=Math.min(stamp(q.end),t0+1000*frame/fps);
        while(next<q.events.length&&stamp(q.events[next].i)<=now){
          const e=q.events[next++],at=stamp(e.i);
          if(e.shift){fire('keydown','ShiftRight',at);fire('keyup','ShiftRight',at)}
          for(const key of e.up||[])fire('keyup',key,at);
          for(const key of e.down||[])fire('keydown',key,at);
        }
        g.advanceTo(now);
        peak=Math.max(peak,Math.abs(deg(c.beta)));
        if(q.continuous&&now>=stamp(q.entry+1)&&now<stamp(q.correction)){
          const {hand,gas,steer}=r.controls;
          if(hand===1&&gas===1&&steer===q.side)simultaneous++;
        }
        if(now>=stamp(q.correction))front=Math.max(front,-q.side*deg(c.steer));
        if(now>=stamp(q.end))break;
      }
      const heading=q.side*deg(Math.atan2(c.vx,c.vy)-q.start[2]);
      results.push({index,fps,simultaneous,heading,peak,front,slip:Math.abs(deg(c.beta)),score:r.drift.score,
        hits:r.touches,x:c.x,y:c.y,ticks:Math.round(r.elapsed*360)});
    }
    g.frozen=true;
    return results;
  },cases);
  for(const [index,q] of cases.entries()){
    const set=results.filter(t=>t.index===index),base=set[0];
    const reference=q.roadModel?.startsWith('ac')?replay(q,true,{roadModel:q.roadModel}):null;
    for(const result of set){
      const desc=JSON.stringify(result);
      assert.equal(result.ticks,q.end,desc);
      assert.equal(result.hits,0,desc);
      assert.ok(result.peak>15&&result.peak<55&&result.slip<1.5,desc);
      assert.ok(result.heading>87&&result.heading<93&&result.front>6,desc);
      if(reference){
        assert.ok(result.score>500,desc);
        assert.equal(result.score,reference.points,desc);
        assert.ok(Math.abs(result.x-reference.x)<.0001&&Math.abs(result.y-reference.y)<.0001,desc);
      }else assert.ok(result.score>(q.continuous&&q.speed===60?370:550),desc);
      if(q.continuous)assert.ok(result.simultaneous>=Math.floor(q.hold*result.fps/360)-1,desc);
      assert.ok(Math.abs(result.x-base.x)<.0001&&Math.abs(result.y-base.y)<.0001,desc);
      assert.equal(result.score,base.score,desc);
    }
    console.log(q.name,q.side===-1?'left':'right',set.map(v=>v.fps).join('/'),'Hz',base.score,'PT',base.heading.toFixed(2),'deg',base.hits,'contacts');
  }
  assert.deepEqual(errors,[]);console.log(results.length,'timed keyboard runs passed');
}finally{await b.close()}
