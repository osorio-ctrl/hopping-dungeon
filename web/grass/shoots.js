import {corners as boxCorners} from '../blocks.js';

// Y-up renderers swizzle the same rooted east/north/up mesh on the GPU.
export function shoots(){
  // Two solid shoots at close range, one for the outer rings. The base
  // is buried. Skip the underside and shade each exposed face separately.
  const vertices=[],order=[];
  for(const [x,y,w,h] of [[0,0,.19,.72],[.236,.125,.146,.47]]){
    const v=boxCorners(x,y,h*.5,w,w,h);
    // In WebGL the final index selects a flat varying. Make both
    // triangles end on the same corner to light each face independently.
    const base=vertices.length/4;
    for(let i=0;i<8;i++)vertices.push(...v[i],i<4?i+2:1);
    for(let i=0;i<4;i++){
      const a=base+i,b=base+(i+1)%4;
      order.push(b,b+4,a,b+4,a+4,a);
    }
    order.push(base+5,base+6,base+4,base+6,base+7,base+4);
  }
  return {vertices,order};
}
