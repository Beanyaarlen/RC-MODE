// Small-angle sprung-body simulation on a planar road. SI units.
// Compression, nose-up pitch and left-side compression are positive.
// Each contact supplies force to both the sprung mass and the tyre model.
// Geometry is taken from the actual wheel positions. Gravity is included
// in the static preload; integrate only deviations about the rest pose.
const gravity=9.81;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
export function restPose(){
  return {heave:0,vertical:0,pitch:0,pitchRate:0,roll:0,rollRate:0,load:0};
}
export function suspensionStep(c,dt){
  const {mass,h,springs}=c.spec,wheels=c.wheels,p=c.bodyMotion;
  const length=wheels[0].y-wheels[2].y,track=wheels[1].x-wheels[0].x;
  const staticF=-mass*gravity*wheels[2].y/length;
  // Part of the moment acts immediately through the suspension links.
  // The sprung fraction is resisted by the four springs, dampers and bars.
  const pitchMoment=mass*h*c.ax,rollMoment=mass*h*c.ay;
  const antiPitch=.23,rollCenter=.28;
  const longitudinal=pitchMoment*antiPitch/length;
  const transverse=rollMoment*rollCenter/track;
  let lift=0,moment=0,roll=0,total=0;
  for(let i=0;i<4;i++){
    const w=wheels[i],{x,y}=w,front=i<2;
    const axle=front?springs.front:springs.rear;
    const preload=(front?staticF:mass*gravity-staticF)*.5;
    const travel=p.heave-p.pitch*y-p.roll*x;
    const rate=p.vertical-p.pitchRate*y-p.rollRate*x;
    // Bump stops stiffen beyond the prescribed travel. A fully extended
    // tyre can unload, but it cannot pull down on the road.
    const stop=travel-clamp(travel,-springs.droop,springs.bump);
    const spring=axle.spring*(travel+4.5*stop);
    const damper=axle.damper*rate*(rate<0?1.13:.91);
    const sway=-2*x*axle.bar*p.roll;
    const fixed=(front?-.5:.5)*longitudinal-Math.sign(x)*transverse*(front?c.spec.rollBias:1-c.spec.rollBias);
    const force=Math.max(-preload-fixed,spring+damper+sway);
    w.load=Math.max(0,preload+force+fixed);
    w.compression=travel;
    w.dampingForce=damper;
    w.camber=(front?c.spec.front:c.spec.rear).camber-travel*12;
    lift+=force;moment+=y*force;roll+=x*force;total+=w.load;
  }
  const sprung=.9*mass;
  p.vertical-=dt*lift/sprung;
  p.pitchRate+=dt*((1-antiPitch)*pitchMoment+moment)/(mass*1.14);
  p.rollRate+=dt*((1-rollCenter)*rollMoment+roll)/(mass*.39);
  p.heave+=dt*p.vertical;
  p.pitch+=dt*p.pitchRate;
  p.roll+=dt*p.rollRate;
  p.load=total;
}
