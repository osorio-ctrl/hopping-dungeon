import {bytes} from '../assets.js';
const local=new Map();
export async function prepareLocal(){
  await Promise.all(['global','local'].map(loadPack));
}
async function loadPack(name){
  const pack=new DataView(await bytes('terrain/'+name+'.bin'));
  for(let i=0;i<pack.byteLength;){
    const key=[pack.getUint8(i),pack.getUint16(i+1,true),pack.getUint16(i+3,true)].join('/');
    const size=pack.getUint32(i+5,true);
    i+=9;
    local.set(key,new Uint8Array(pack.buffer,i,size));
    i+=size;
  }
}
export const localDEM=key=>local.get(key);
export function sampleBase(data,lon,lat){
  const x=((lon+180)*10-.5+3600)%3600,y=Math.max(0,Math.min(1799,(90-lat)*10-.5));
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
  const get=(x,y)=>{const p=(y*3600+x)*4;return data[p]*256+data[p+1]-32768;};
  const row=y=>get(i,y)*(1-u)+get((i+1)%3600,y)*u;
  return row(j)*(1-v)+row(Math.min(1799,j+1))*v;
}
export function baseGrid(data,bounds,side){
  const [w,s,e,n]=bounds;
  const values=new Float32Array(side*side);
  for(let j=0;j<side;j++)for(let i=0;i<side;i++)
    values[j*side+i]=sampleBase(data,w+i*(e-w)/(side-1),n-j*(n-s)/(side-1));
  return values;
}
