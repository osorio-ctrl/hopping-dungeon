import {CHUNK_SIZE as S,CELL_SIZE as stride,CELLS} from './grassGrid.js';
import {clamp} from '../world.js';
const smooth=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};

// Pure part of the Beyond sampler. Keep the original double precision until
// the final GPU buffer, independent of whether a worker is available.
export function plantBuffer({cx,cy,tier,heights,sparse=1},noise,blocked){
  const spacing=4>>tier,side=S/spacing+1,x0=cx*S,y0=cy*S;
  const instances=[],hash=noise.hash;
  const step=(4>>tier)*sparse;
  for(let j=0;j<CELLS;j+=step)for(let i=0;i<CELLS;i+=step){
    const gx=cx*CELLS+i,gz=cy*CELLS+j;
    const dx=(i+hash(gx,gz,1))*stride,dy=(j+hash(gx,gz,2))*stride;
    const x=x0+dx,y=y0+dy,z=-y;
    if(blocked?.(x,y))continue;
    const a=Math.floor(dx/spacing),b=Math.floor(dy/spacing),p=b*side+a,u=dx/spacing-a,v=dy/spacing-b;
    const h00=heights[p],h10=heights[p+1],h01=heights[p+side],h11=heights[p+side+1];
    const h=(h00*(1-u)+h10*u)*(1-v)+(h01*(1-u)+h11*u)*v;
    if(!Number.isFinite(h)||h<.65||h>2950)continue;
    const sx=((h10-h00)*(1-v)+(h11-h01)*v)/spacing;
    const sy=((h01-h00)*(1-u)+(h11-h10)*u)/spacing;
    if(sx*sx+sy*sy>1.21)continue;
    const distribution=.75*noise.sample(x*.065,z*.065,11)+.25*noise.sample(x*.24,z*.24,21);
    if(hash(gx,gz,31)>.30+.68*smooth(distribution,.12,.65))continue;
    const level=gx%4===0&&gz%4===0?0:gx%2===0&&gz%2===0?1:2;
    const seed=hash(gx,gz,41),accent=hash(gx,gz,42)<.015;
    const height=(.28+seed*.27+noise.sample(x*.18,z*.18,45)*.15)*1.3*(accent?1.35:1);
    instances.push(x,y,h-.025,clamp(height,.18,.95),height,-sx,-sy,1,
      seed,Number(accent),level);
  }
  return new Float32Array(instances);
}
