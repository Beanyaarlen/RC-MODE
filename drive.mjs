import {cityMap} from '../map.mjs';
import {World,dist,dir} from '../src/world.js';
import {Session,startingOptions} from '../src/session.js';
import {clamp,angle,rad,STEP} from '../src/physics.js';
const world=new World(cityMap());
export function drive(id,{assist='sport',debug=false,max=42,capture=null,delay=0}={}){
  const settings=startingOptions();settings.transmission='auto';settings.assist=assist;
  const run=new Session(world,settings,{},e=>{if(debug&&['impact','gate'].includes(e.type))console.log(e.type,run.elapsed.toFixed(1),c.x.toFixed(),c.y.toFixed(),c.kmh.toFixed(),run.gate)});
  run.start(id);
  const c=run.car;
  const track=run.course.points;
  const line=[];
  let distance=0;
  for(let i=1;i<track.length;i++){
    const a=track[i-1],b=track[i],step=dist(a,b),n=Math.ceil(step/2);
    for(let k=0;k<n;k++){
      line.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n,dir(a,b),distance]);
      distance+=step/n;
    }
  }
  line.push([...track.at(-1),line.at(-1)[2],distance]);
  const target=line.map((p,i)=>{
    let speed=max;
    for(let j=i;j<Math.min(i+103,line.length-1);j++){
      const turn=Math.abs(angle(line[j+1][2]-line[Math.max(0,j-1)][2]));
      if(turn<.003)continue;
      const cornerSpeed=turn>.5?8.5:Math.sqrt(6.45*(line[j+1][3]-line[Math.max(0,j-1)][3])/turn);
      speed=Math.min(speed,Math.sqrt(cornerSpeed**2+12.8*Math.max(0,line[j][3]-p[3]-9)));
    }
    return speed;
  });
  let idx=0;
  let input={};
  for(let i=0;!run.ended&&i<300*360;i++) {
    if(i%9===0){
      const pos=[c.x,c.y];
      for(let j=idx;j<Math.min(line.length,idx+12);j++)if(dist(pos,line[j])<dist(pos,line[idx]))idx=j;
      const ahead=Math.round(5+c.speed*.214);
      let look=line[Math.min(idx+ahead,line.length-1)];
      const err=angle(dir(pos,look)-c.a-c.beta*.35);
      const capacity=.032+settings.tune.angle*rad/(1+(Math.abs(c.u)/8.4)**1.88);
      const steering=clamp(Math.atan2(5.2*Math.sin(err),Math.max(5,dist(pos,look)))/capacity,-1,1);
      input={gas:clamp((target[idx]-c.speed)*.55+.17,0,1-Math.abs(steering)*.56),brake:clamp((c.speed-target[idx])*.42),steer:steering,analog:true};
      if(debug && i%720===0)console.log(idx,run.elapsed.toFixed(1),c.kmh.toFixed(),Math.round(c.beta/rad),c.x.toFixed(),c.y.toFixed(),run.gate);
    }
    if(delay && i<(3+delay)*360)input={};
    if(capture && i%9===0)capture.push(input);
    run.step(input);
    if(run.elapsed>5&&c.kmh<.5)break;
  }
  return run;
}
if(process.argv[1]?.endsWith('drive.mjs')) {
  for(let event of ['sprint','bay','touge']){
    let r=drive(event,{debug:process.argv.includes(event)});
    console.log({event,ended:r.ended,gate:r.gate,time:r.clock,top:r.topSpeed,touches:r.touches,medal:r.result?.medal});
  }
}
