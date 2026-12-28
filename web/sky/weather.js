import {clamp} from '../world.js';
import {rad} from './solar.js';

// Representative base and thickness in km, air level and coverage bias.
// The ten genera in the Bureau of Meteorology reference, from low to high.
export const types=[
  ['auto','Clima local'],['st','Estratos',.26,.46,0,.23],
  ['sc','Estratocúmulos',.8,1.1,0,.08],['cu','Cúmulos',1,2.2,0,0],
  ['ns','Nimboestratos',.5,4.1,1,.24],['as','Altoestratos',3.3,1.25,1,.15],
  ['ac','Altocúmulos',3.7,1,1,.01],['cs','Cirroestratos',8,1.4,2,.14],
  ['ci','Cirros',9,1.1,2,-.015],['cc','Cirrocúmulos',7.7,.76,2,0],
  ['cb','Cumulonimbos',.85,10.6,0,-.04]
];
export function cloudBase(temp,rh){
  const gamma=Math.log(clamp(rh,1,100)*.01)+17.625*temp/(243.04+temp);
  const dew=243.04*gamma/(17.625-gamma);
  return clamp(.125*(temp-dew),.075,3.6);
}
export function profile(id,air,amount,heat){
  const [low,mid,high]=air;
  // The temperature control changes sensible heat at constant dew point.
  const base=clamp(cloudBase(low.temp,low.rh)+.125*heat,.075,3.6);
  const instability=low.temp+heat-mid.temp;
  const kind=id||(mid.w>.4&&instability>20&&low.rh>70?10:
    low.rh>93&&mid.rh>85?4:low.rh>93?1:low.rh>70?2:mid.rh>76?6:3);
  const [,,z,width,layer,bias]=types[kind];
  const level=air[layer],rise=clamp(level.w+.25*mid.w,-2,2);
  const bottom=Math.max(.055,z+(base-1)*(layer===0?.59:.24)+
    Math.max(0,low.z)*.001*(layer===0?.88:.38)+.16*rise);
  const depth=width*clamp(1+.16*rise+.002*(level.rh-60),.65,1.45);
  const cover=clamp(amount+bias+(id?0:(.58*low.cloud+.42*mid.cloud-46)*.004),.01,.98);
  return {kind,layer,bottom,depth,cover,rise};
}
export function advection(){
  const offset=types.slice(0,3).map(()=>[0,0,0]);
  let bottom,thickness;
  return function update(air,lon,lat,dt,band,reset=false){
    const a=lon*rad,b=lat*rad;
    const e=[-Math.sin(a),Math.cos(a),0],n=[-Math.sin(b)*Math.cos(a),-Math.sin(b)*Math.sin(a),Math.cos(b)];
    for(let i=0;i<3;i++)for(let j=0;j<3;j++)
      offset[i][j]+=(air[i].u*e[j]+air[i].v*n[j])*dt*.001;
    const k=bottom===undefined||reset?1:1-Math.exp(-dt/15);
    bottom=clamp((bottom??0)*(1-k)+k*band.bottom+band.rise*dt*.001,.045,14);
    thickness=(thickness??0)*(1-k)+k*band.depth;
    return {offset,bottom,thickness};
  };
}

// One lookup obtains four interpolated neighbours of consecutive 3D slices.
export function noiseTable(){
  const out=new Uint8Array(256*256*4);
  let x=71231;
  for(let i=0;i<out.length;i+=4){
    x=(Math.imul(x,1664525)+1013904223)>>>0;
    out[i]=x>>>24;out[i+3]=255;
  }
  for(let y=0;y<256;y++)for(let x=0;x<256;x++)
    out[(y*256+x)*4+1]=out[(((y+17)%256)*256+(x+37)%256)*4];
  return out;
}
