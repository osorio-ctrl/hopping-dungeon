import {asset} from '../assets.js';
const W=2160,HALF=60;
let pending;
function load() {
  pending??=fetch(asset('terrain/polar-etopo.bin')).then(async r=>{
    if(!r.ok)throw Error('ETOPO polar HTTP '+r.status);
    const b=await r.arrayBuffer();
    if(b.byteLength!==W*HALF*4)throw Error('ETOPO polar incompleto');
    const data=new DataView(b);
    return {data,poles:[0,HALF*2-1].map(row=>{
      let sum=0;
      for(let i=0;i<W;i++)sum+=data.getInt16((row*W+i)*2,true);
      return sum/W;
    })};
  }).catch(e=>{pending=undefined;throw e});
  return pending;
}

export function samplePolar({data,poles},lon,lat) {
  const x=((lon+180)/360*W-.5+W)%W,y=Math.max(0,Math.min(HALF-1,(90-Math.abs(lat))*6-.5));
  const x0=Math.floor(x),y0=Math.floor(y);
  const get=(i,j)=>data.getInt16(((lat>=0?j:2*HALF-1-j)*W+i)*2,true);
  const row=j=>get(x0,j)*(1-x+x0)+get((x0+1)%W,j)*(x-x0);
  const mean=poles[lat>=0?0:1];
  const taper=Math.max(0,Math.min(1,(90-Math.abs(lat))*6));
  return mean*(1-taper)+(row(y0)*(1-y+y0)+row(Math.min(y0+1,HALF-1))*(y-y0))*taper;
}

export async function mergePolar(bounds,side,values) {
  if(bounds[3]<82&&bounds[1]>-82)return values;
  const raster=await load(),[w,s,e,n]=bounds;
  return Float32Array.from({length:side*side},(_,i)=>{
    const lon=w+(i%side)*(e-w)/(side-1);
    const lat=Math.max(-90,Math.min(90,n-Math.floor(i/side)*(n-s)/(side-1)));
    const t=Math.max(0,Math.min(1,(Math.abs(lat)-82)/3));
    const weight=t*t*(3-2*t);
    const h=values?.[i]??0;
    if(!weight)return h;
    return h*(1-weight)+samplePolar(raster,lon,lat)*weight;
  });
}
