// Rest pose in errant.js, in physical metres. Ignore screen-space enlargement.
export const chest=34/40*2.15;
export function swimDepth(depth,swimming=false){
  return depth>=(swimming?chest-.32:chest);
}

// Keep a continuous support for step and jump tests across the waterline.
// During the stroke transition, ease the animated origin up to the surface.
export function footing(level,depth,swimming=false){
  const column=Math.max(0,depth);
  return {height:level-Math.min(column,chest),water:swimDepth(column,swimming),level,column};
}
