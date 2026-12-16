// Read-only instruments for the practice pad. Measure the bearing of the
// velocity vector, independently of the body, front wheels and chase camera.
import {STEP,angle,rad} from './physics.js';

export class PracticeTrace {
  constructor(results={},edition='base'){
    this.results=results;this.edition=edition;
    this.line=[];this.hand=false;this.turn=null;this.samples=0;
  }
  beforeStep(c,input){
    const hand=input.hand>.1;
    if(hand&&!this.hand){
      const bearing=Math.atan2(c.vx,c.vy);
      this.turn=c.u>2&&c.kmh>=15&&!c.contact?{
        x:c.x,y:c.y,entry:c.kmh,bearing,last:bearing,sweep:0,time:0,
        width:0,peak:0,done:false,age:0,straight:0
      }:null;
    }
    this.hand=hand;
  }
  afterStep(c,impact){
    // Eight seconds at 15 Hz are enough to see both arcs of a transfer.
    if(this.samples++%24===0){
      this.line.push([c.x,c.y]);
      if(this.line.length>120)this.line.shift();
    }
    const t=this.turn;
    if(!t)return;
    if(t.done){
      t.age+=STEP;
      if(t.age>5)this.turn=null;
      return;
    }
    const slip=Math.abs(c.slideAngle)/rad;
    t.straight=!this.hand&&slip<6?t.straight+STEP:0;
    if(impact||c.contact||c.kmh<10||c.u<=0||slip>69||t.time>10||t.straight>1.15){
      this.turn=null;return;
    }
    t.time+=STEP;
    const bearing=Math.atan2(c.vx,c.vy);
    t.sweep+=angle(bearing-t.last);t.last=bearing;
    t.peak=Math.max(t.peak,slip);
    // Sideways distance from the original line, independent of entry heading.
    t.width=Math.abs((c.x-t.x)*Math.cos(t.bearing)-(c.y-t.y)*Math.sin(t.bearing));
    t.done=Math.abs(t.sweep)>=Math.PI;
    // One live summary per car for the practice pause menu. No raw inputs
    // are stored. The last clean sample outlives the short HUD trace.
    if(t.time>=.15)this.results[this.edition]=t;
  }
}
