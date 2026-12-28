// A fusion keeps the physical contributions of both glyphs, including wards.
const includes=(list,op)=>list.split(' ').includes(op);
const cache=new WeakMap();
export function traits(p){
  if(cache.has(p))return cache.get(p);
  const has=(...ids)=>ids.includes(p.a)||ids.includes(p.b);
  const {op,family:f}=p;
  const fire=has(0,4,8,12)||includes('fire light lava',f)||includes('inferno ash thunder',op);
  const water=has(1,13)||includes('water mud ice mist',f)||includes('waterspout cyclone frost',op);
  const wind=has(2,5,6,14)||includes('wind twister storm',f)||op==='blast';
  const earth=has(3,7,8,11,15)||includes('stone void mud lava',f);
  const swirl=f==='twister'||includes('gale vortex veil',op);
  const heat=f==='ice'||op==='frost'?-16:fire?13:water?-5:wind?(op==='breeze'?-2:-7):0;
  const result={fire,water,wind,earth,swirl,heat};
  cache.set(p,result);return result;
}
