import {unpack} from './habitat.js';
import {wrap,clamp,seed} from '../world.js';

const side=256;
const cell=360/32768;
export function tileOf(x,y){return (x>>>12)+8*(y>>>12);}
export function forestBit(bytes,x,y){
  const k=(y&4095)*4096+(x&4095);
  return (bytes[k>>>3]>>>(7-(k&7)))&1;
}
// One bit per 0.011 degree cell. Keep only the quadrants in the local window.
export function woodland(C,context){
  const texture=new C.Texture({context,width:side,height:side,flipY:false});
  const window=new C.Cartesian4();
  const tiles=new Map();
  let request,last,revision=0,available=false;
  const X=lon=>Math.floor((wrap(lon)+180)/cell)&32767;
  const Y=lat=>clamp(Math.floor((90-lat)/cell),0,16383);
  function sample(lon,lat){
    const x=X(lon),y=Y(lat),data=tiles.get(tileOf(x,y));
    return data?forestBit(data,x,y):undefined;
  }
  function update(lon,lat){
    const x=X(lon),y=Y(lat);
    if(last&&Math.abs(x-last.x)<48&&Math.abs(y-last.y)<48)return;
    // Preserve the previous overlapping mask until the replacement is uploaded.
    if(!last||Math.abs(x-last.x)>96||Math.abs(y-last.y)>96){
      window.w=0;available=false;
    }
    const token=request={x,y};last=token;
    const ids=new Set();
    for(const dx of [-128,127])for(const dy of [-128,127])
      ids.add(tileOf((x+dx)&32767,clamp(y+dy,0,16383)));
    const entries=[...ids];
    Promise.all(entries.map(i=>tiles.get(i)??unpack('woods/'+i).then(b=>new Uint8Array(b)))).then(data=>{
      if(token!==request)return;
      tiles.clear();
      entries.forEach((i,k)=>tiles.set(i,data[k]));
      const pixels=new Uint8Array(side*side*4);
      for(let j=0;j<side;j++)for(let i=0;i<side;i++){
        const a=(x+i-128)&32767,b=clamp(y+j-128,0,16383);
        pixels[4*(j*side+i)]=forestBit(tiles.get(tileOf(a,b)),a,b)*255;
      }
      texture.copyFrom({source:{width:side,height:side,arrayBufferView:pixels}});
      C.Cartesian4.fromElements(x*cell-180,90-y*cell,1/(side*cell),1,window);
      available=true;revision++;
    }).catch(e=>console.warn('Cobertura forestal',e));
  }
  return {update,sample,texture,window,get available(){return available;},get revision(){return revision;},destroy(){request=null;texture.destroy();}};
}

// Fixed geographic cells, in metres. The camera only selects the rings.
export function* groveCells(lon,lat,range,near,scale=1){
  const bands=[[18,range>950?0:near-52,560],[52,range>2400?0:470,1610],
    [116,range>5700?0:1400,3540],[250,range>12500?0:3110,7610],
    [540,6650,16100],[1100,14200,33500]];
  for(let band=0;band<bands.length;band++){
    if(range<[0,165,480,1050,2600,6200][band])break;
    if(range>[2400,5700,12500,Infinity,Infinity,Infinity][band])continue;
    const [step,inner,outer]=bands[band].map(r=>r*scale);
    const n=Math.ceil(outer/step)+1,mid=Math.floor(lat*111195/step);
    for(let j=mid-n;j<=mid+n;j++){
      const y=(j+.5)*step/111195;
      if(Math.abs(y)>85)continue;
      const count=Math.round(360*111195*Math.cos(y*Math.PI/180)/step);
      const col=Math.floor((lon+180)*count/360);
      for(let k=col-n;k<=col+n;k++){
        const i=(k+count)%count;
        const lng=(i+.12+.76*seed(i,j,197))/count*360-180;
        const phi=(j+.12+.76*seed(i,j,207))*step/111195;
        const d=Math.hypot(wrap(lng-lon)*count*step/360,(phi-lat)*111195);
        if(d<inner||d>=outer)continue;
        const edge=Math.min(1,(outer-d)/(step*2.8),inner?(d-inner)/(step*1.2):1);
        yield {band,lng,phi,step,edge,i,j};
      }
    }
  }
}
