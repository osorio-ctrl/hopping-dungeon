// Depth is measured at the eye, in metres. The player may be on the
// opposite bank. A 4 cm deadband prevents toggling at the interface.
export function immersion(eye,level,previous=0){
 const d=level-eye;
 if(!Number.isFinite(d)||d<=(previous>.001?-.02:.02))return 0;
 return Math.max(.002,d);
}
export function surfaceCoupling(depth){
 return depth>=8?0:Math.exp(-Math.max(0,depth));
}
