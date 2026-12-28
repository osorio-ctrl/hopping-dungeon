import {bytes} from '../assets.js';
import {seed,wrap,clamp} from '../world.js';
import {regions} from './regions.js';
import {biomes} from './catalog.js';

export async function unpack(...names){
  const parts=await Promise.all(names.map(n=>bytes('flora/'+n+'.bin')));
  const stream=new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}
export function decodeModels(buffer){
  const data=new DataView(buffer),models=[];
  let p=0;
  for(let m=0;m<20;m++){
    const n=data.getUint32(p,true);
    p+=4;
    const vertices=new Float32Array(n*7);
    for(let i=0;i<n;i++,p+=10){
      for(let j=0;j<3;j++){
        vertices[7*i+j]=data.getInt16(p+2*j,true)/12000;
        vertices[7*i+3+j]=data.getUint8(p+6+j)/255;
      }
      vertices[7*i+6]=data.getUint8(p+9);
    }
    models.push(vertices);
  }
  if(p!==data.byteLength)throw Error('Datos de vegetación incompletos');
  return models;
}
const cache=new Map();
export function models(id){
  if(!cache.has(id)){
    if(cache.size>=3)cache.delete(cache.keys().next().value);
    cache.set(id,unpack(id).then(decodeModels).catch(e=>{cache.delete(id);throw e;}));
  }
  return cache.get(id);
}
export async function loadMaps(){
  return habitat(...await Promise.all([unpack('ecoregions0','ecoregions1'),unpack('habitat0','habitat1')]));
}
export function habitat(eco,land){
  const index=new Uint32Array(eco,0,7201),runs=new Uint16Array(eco,7201*4);
  const data=new Uint8Array(land);
  return (lon,lat)=>{
    const u=(wrap(lon)+180)/360,v=clamp((90-lat)/180,0,.99999999);
    const x=Math.floor(u*14400),y=Math.floor(v*7200);
    let lo=index[y],hi=index[y+1];
    while(lo<hi){
      const mid=(lo+hi)>>1;
      if(x<runs[mid*2])hi=mid;
      else lo=mid+1;
    }
    const region=runs[lo*2+1], [name,biome,realm]=regions[region];
    const cover=data[(v*2048|0)*4096+(u*4096|0)];
    const green=data[8388608+(v*512|0)*1024+(u*1024|0)]/255;
    const observations=data[8912896+(v*128|0)*256+(u*256|0)];
    return {region,name,biome:realm==='X'?0:biome,realm,cover,green,observations};
  };
}

// Stable, nested gaps in the canopy. The grid wraps around the antimeridian.
function patch(x,y,period){
  const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
  const at=k=>seed(i,k,75)*(1-a)+seed((i+1)%period,k,75)*a;
  return at(j)*(1-b)+at(j+1)*b;
}
const treeCover=[0,1,1,.92,.9,1,.14,.04,.56,.24,.055,.19,.014,0,.12,0,.008];
const herbCover=[0,.76,.96,.64,.86,.84,.85,.52,.83,.78,.71,.8,.16,0,.45,0,.055];
export function density({biome,cover,green},tree,lat,h){
  if(!biome||!Number.isFinite(h)||h<(biome===14?.28:1.6)||h>5450)return 0;
  let d=(tree?treeCover:herbCover)[cover]??0;
  if(tree){
    if(biome===11&&cover>5)return 0;
    const limit=clamp(4650-Math.max(0,Math.abs(lat)-22)*99,120,4650);
    d*=clamp((limit+110-h)/350,0,1);
  }
  return d*clamp(.38+green*1.15,.38,1);
}
const choices=new Map();
function species({biome,realm},tree){
  const key=biome+realm+tree;
  if(!choices.has(key)){
    const ids=tree?[0,1,2,3,4]:[5,6,7,8,9];
    const local=ids.filter(i=>biomes[biome].species[i].realm.includes(realm));
    // For realms without a reference, use a similar growth form from that biome.
    choices.set(key,local.length?local:ids);
  }
  return choices.get(key);
}
export function* candidates(lon,lat,tree,radius,lookup,streaming=false){
  const step=tree?8.8:2.35,metres=111195;
  const row=Math.floor(lat*metres/step),n=Math.ceil(radius/step)+1;
  for(let j=row-n;j<=row+n;j++){
    // Give the frame back even on barren tiles that never yield a plant.
    if(streaming&&(j-row+n)%4===0)yield null;
    const parallel=(j+.5)*step/metres;
    if(Math.abs(parallel)>=89.95)continue;
    const count=Math.round(360*metres*Math.cos(parallel*Math.PI/180)/step);
    const col=Math.floor((lon+180)*count/360);
    for(let k=col-n;k<=col+n;k++){
      const i=(k+count)%count;
      const x=(i+.1+.8*seed(i,j,17))/count;
      const phi=(j+.1+.8*seed(i,j,18))*step/metres,lng=x*360-180;
      const distance=Math.hypot(wrap(lng-lon)*count*step/360,(phi-lat)*metres);
      if(distance>radius)continue;
      if(streaming&&distance>radius/3&&seed(i,j,301)>Math.max(.22,radius*radius/(9*distance*distance)))continue;
      const env=lookup(lng,phi);
      if(!env.biome||!(tree?treeCover:herbCover)[env.cover])continue;
      const p=Math.round(count*step/(tree?45:12));
      const clump=.72*patch(x*p,phi*metres/(tree?45:12),p)+.28*patch(x*p*3,phi*metres/(tree?15:4),p*3);
      const threshold=seed(i,j,19)/(.075+1.36*clamp((clump-.24)*2.9,0,1));
      if(threshold>=density(env,tree,phi,10))continue;
      const list=species(env,tree);
      const id=list[Math.floor((seed(i,j,23)<.42?seed(Math.floor(i/4),Math.floor(j/4),22):seed(i,j,20))*list.length)];
      const tall=tree&&env.cover<=5;
      const size=biomes[env.biome].species[id].height*(tall?.88+.62*seed(i,j,24):.54+.65*seed(i,j,24));
      const variant=seed(i,j,25);
      yield {lng,phi,distance,env,threshold,id,size,angle:seed(i,j,26)*Math.PI*2,
        light:.8+.38*seed(i,j,27),condition:tree?(variant<.028?2:variant<.071?1:0):0};
    }
  }
}

// Habitat examples, never inferred species counts from the GBIF intensity raster.
const faunaByRealm={
  '1S':'tucanes, monos, ranas arborícolas y abejas sin aguijón',
  '1F':'turacos, primates, murciélagos frugívoros y anfibios',
  '1I':'cálaos, primates, gecos y mariposas',
  '1A':'aves frugívoras, marsupiales y ranas arborícolas',
  '2F':'aves insectívoras, reptiles y polinizadores',
  '4P':'corzos, zorros, pájaros carpinteros y ardillas',
  '4N':'ciervos, mapaches, ardillas y pájaros carpinteros',
  '5P':'cérvidos, rapaces, ardillas y aves forestales',
  '5N':'ciervos, osos, córvidos y ardillas',
  '6P':'alces, liebres, linces y búhos',
  '6N':'alces, liebres, caribúes y aves granívoras',
  '7F':'antílopes, rapaces, termitas y aves terrestres',
  '7S':'armadillos, osos hormigueros, termitas y aves terrestres',
  '7A':'canguros, aves terrestres, lagartos y termitas',
  '8S':'ñandúes, zorros, roedores y aves de pastizal',
  '8N':'perritos de la pradera, coyotes, rapaces y aves de pastizal',
  '9S':'capibaras, caimanes, garzas y anfibios',
  '10S':'camélidos andinos, roedores y rapaces de altura',
  '12N':'coyotes, conejos, lagartos y aves de matorral',
  '12A':'marsupiales, lagartos y aves de matorral',
  '13A':'varanos, serpientes y marsupiales nocturnos',
  '14I':'cangrejos, saltarines del fango, garzas y moluscos'
};
export function fauna(id,site){
  return (id===site?.biome&&faunaByRealm[id+site.realm])||biomes[id].fauna;
}
