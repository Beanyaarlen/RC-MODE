// Kaze R6 wet-road tyre model. Compact Magic Formula with combined slip.
// B,C,D,E set stiffness, shape, peak force and curvature. The coefficients
// below are gameplay calibration, not measured parameters for a real tyre.
const clamp=x=>Math.min(1,Math.max(0,x));
export const LONGITUDINAL=Object.freeze({B:.86,C:1.48,D:1,E:.23});
export const LATERAL=Object.freeze({B:.98,C:1.73,D:1.35,E:.40});
export function magic(slip,coeff){
  const z=coeff.B*slip;
  return coeff.D*Math.sin(coeff.C*Math.atan(z-coeff.E*(z-Math.atan(z))));
}
export function combinedTyre(w,x,y,normal,speed){
  // x and y are non-dimensional slip ratio and slip angle scaled by
  // wheel stiffness. The shared radius enforces the friction ellipse.
  const q=Math.sqrt(x*x+y*y);
  if(q<1e-9){w.longForce=w.latForce=w.force=0;return}
  const fx=magic(q,LONGITUDINAL);
  const fy=magic(q,LATERAL);
  // On a slow powered slide the tyre can still develop lateral force.
  // This transition depends on patch motion, never the keyboard state.
  const blend=(.81-.455*clamp((speed-13.1)/3))*clamp((Math.abs(w.alpha)-.20)/.14);
  const side=fy+blend*(LATERAL.D-fy);
  w.longForce=normal*fx*x/q;
  w.latForce=normal*side*y/q;
  w.force=Math.hypot(fx*x/LONGITUDINAL.D,side*y/LATERAL.D)/q;
}
