// Run in the browser against the same Three.js geometry used for play.
// A collider replay alone misses scenery between the chase camera and car.
export function sceneryClearance(){
  // Static scenery includes structures without collision hulls. Sample their
  // low edges at 1 m spacing in the same coordinate system as the road mesh.
  const grid=new Map(),key=(x,y)=>Math.floor(x/32)+128*Math.floor(y/32);
  for(const s of game.world.lanes){
    const r=s.road.r;
    for(let x=Math.min(s.ax,s.bx)-r;x<Math.max(s.ax,s.bx)+r+32;x+=32)
      for(let y=Math.min(s.ay,s.by)-r;y<Math.max(s.ay,s.by)+r+32;y+=32){
        const k=key(x,y);
        if(!grid.has(k))grid.set(k,[]);
        grid.get(k).push(s);
      }
  }
  const closest={};
  for(const m of game.view.worldArt.children){
    const a=m.geometry?.attributes;
    if(!a?.tile)continue;
    const p=a.position;
    for(let i=0;i<p.count;i++){
      const j=(i%4===3?i-3:i+1);
      const low=p.getY(i),high=p.getY(j);
      if(Math.min(low,high)>5||Math.max(low,high)<.3)continue;
      const x=p.getX(i),y=-p.getZ(i),dx=p.getX(j)-x,dy=-p.getZ(j)-y;
      const dz=high-low;
      let from=0,to=1;
      if(dz){
        const ta=(.3-low)/dz,tb=(5-low)/dz;
        from=Math.max(0,Math.min(ta,tb));
        to=Math.min(1,Math.max(ta,tb));
      }
      const n=Math.max(1,Math.ceil(Math.hypot(dx,dy)*(to-from)));
      for(let k=0;k<=n;k++){
        const q=from+(to-from)*k/n;
        const u=x+dx*q,v=y+dy*q;
        const list=grid.get(key(u,v));
        if(!list)continue;
        for(const s of list){
          const t=Math.max(0,Math.min(1,((u-s.ax)*s.dx+(v-s.ay)*s.dy)/(s.len*s.len)));
          const d=Math.hypot(u-s.ax-t*s.dx,v-s.ay-t*s.dy),name=s.road.name;
          const gap=d-s.road.r;
          if(!closest[name]||closest[name].gap>gap)closest[name]={gap,x:u,y:v,z:low+dz*q};
        }
      }
    }
  }
  return {closest,roads:game.world.roads.length};
}
