import {bedSample} from '../rocks/relief.js';
import {clamp} from '../world.js';

function ease(x){
  x=clamp(x,0,1);
  return x*x*(3-2*x);
}

// Sample the world's rock beds at the footprint of a one metre height texel.
// Preserve the sign outside this function so excavation uses exactly the
// same facets and falloff as deposition. All profiles meet the DEM at rest.
export function profile(e,x,y,fields){
  const radius=Math.hypot(x,y);
  if(radius>=1)return 0;
  if(e.shape==='paw')return ease((1-radius)*4);
  const lod=clamp(Math.round(Math.log2(128/e.r)),0,5);
  const bed=fields?.[e.kind]?.[lod],n=512>>lod;
  const relief=(u,v)=>bed?bedSample(bed,n,(1+u)*n*.5,(1+v)*n*.5)/40000:0;
  const band=relief(x,y),detail=band-relief(x+.08,y-.07);
  const a=Math.atan2(y,x);
  const d=radius*(1+.045*Math.sin(a*5+e.kind)+.028*Math.sin(a*9+radius*5)+.055*detail);
  const fade=ease((1-radius)*5);
  const edge=Math.max(Math.abs(x+.14*y),Math.abs(.86*y-.16*x),.72*Math.abs(x-y));
  const shelf=ease((.85-edge)*2.1);
  let z;
  switch(e.shape){
    case 'cone': {
      // Eroded radial flanks, raised lip, then a recessed vent.
      const r=d+.012*Math.sin(a*7+e.kind)*ease(radius*6);
      const flank=clamp((1-r)/.72,0,1);
      const gullies=Math.pow(.5+.5*Math.sin(a*15+3*r+band*2),4);
      z=flank*(.94+.1*band-.14*gullies*ease((r-.3)*5))
        +.08*Math.exp(-(((r-.29)/.085)**2))-.89*ease((.305-r)/.19);
      break;
    }
    case 'pit':
      z=ease((.72-d)/.57)*(.94+.13*band)-.27*Math.exp(-(((d-.74)/.13)**2));break;
    case 'ridge':
      z=ease((.62-Math.abs(y+.095*Math.sin(x*6)))/.52)*ease((1-Math.abs(x))/.57)
        *(.93+.16*band+.07*Math.cos(x*12));break;
    case 'ring':z=ease((.255-Math.abs(d-.64))/.21)*(.91+.14*band);break;
    case 'bed':z=.79*band+.27*shelf;break;
    case 'cut':case 'bench':z=.82*shelf+.39*band;break;
    default:z=ease(1-d)*(.96+.18*band);
  }
  return z*fade;
}
