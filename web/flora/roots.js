import {archHeight} from '../magic/walls.js';

// Use the surface at the root, never a whole tunnel's footprint. A closed
// tunnel still supports vegetation on the summit above it.
export function uprooted(field,q,surface){
  const dz=field.delta(q);
  if(dz<-.09)return true;
  const top=surface+dz;
  return field.cuts.some(c=>top>c.z&&archHeight(c,q)>top);
}
