// Keep the original RGB Terrarium bytes. A directory allows individual tiles
// to be refreshed without replacing the remaining data.
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {mercator} from '../web/terrain/dem.js';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const curl=promisify(execFile);
const coasts=process.argv.includes('--coasts');
const seams=process.argv.includes('--seams');
const stripes=process.argv.includes('--stripes');
const tides=process.argv.includes('--tides');
if([coasts,seams,stripes,tides,process.argv.includes('--global')].filter(Boolean).length>1)throw Error('Choose one set of fixtures');
let locations=[[6.909,45.922],[-70.011,-32.653],[-43.25,-22.93]];
if(tides)locations=[[9.1394,41.3883],[6.5,46.45],[95.9381,4.2974],[178.7381,-37.7478],[178.6362,-37.7533]];
if(stripes)locations=[[-65.4153,-27.5558],[91.4714,38.5976]];
if(seams)locations=[[7.5452,45.9951]];
if(coasts)locations=[[-49.6998,71.0494],[6.5976,44.9034],[6.5813,44.8875],[12.5892,41.4867],[-52.8873,70.8345]];
const keys=new Set();
for(const [lon,lat] of locations)for(let z=4;z<=12;z++){
  const [cx,cy]=mercator(lon,lat,z).map(k=>(k+.5)/256);
  // The high alpine views need a much wider footprint than the beaches.
  const alpine=coasts&&lon>6&&lon<7&&z>=7;
  if(stripes&&lon>0&&z>9)continue;
  let halo=z===12?.9:.38;
  if(coasts)halo=alpine?(z===12?3.4:2.1):(z===12?.92:.52);
  if(seams)halo=z===12?1.4:.65;
  if(tides)halo=lon>150?(z>=10?1.5:1.1):.95;
  if(stripes)halo=lon>0?1.65:.75;
  for(let y=Math.floor(cy-halo);y<=cy+halo;y++)for(let x=Math.floor(cx-halo);x<=cx+halo;x++)keys.add([z,(x+2**z)%2**z,y].join('/'));
}
const root=tides?'outputs/tides/tiles':stripes?'outputs/stripes/tiles':seams?'outputs/seam/tiles':coasts?'outputs/coast/tiles':'web/terrain/tiles';
await mkdir(root,{recursive:true});
const globalPack=process.argv.includes('--global');
if(globalPack){
  keys.clear();
  for(let z=0;z<=3;z++)for(let x=0;x<2**z;x++)for(let y=0;y<2**z;y++)
    keys.add([z,(x+2**z)%2**z,y].join('/'));
}
const queue=[...keys];
const cached=[];
await Promise.all(Array.from({length:6},async()=>{
  while(queue.length){
    const k=queue.shift(),name=k.replaceAll('/','-')+'.png',file=root+'/'+name;
    try{
      let body=await readFile(file).catch(()=>null);
      if(!body){
        const url='https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+k+'.png';
        body=(await curl('curl',['-fsSL','--retry','2','--max-time','25',url],{encoding:'buffer'})).stdout;
        if(body.readUInt32BE(0)!==0x89504e47||body.readUInt32BE(16)!==256||body.readUInt32BE(20)!==256)throw Error('invalid DEM');
        await writeFile(file,body);
      }
      cached.push(k);
    }catch(e){console.warn(k,e.message);}
  }
}));
if(cached.length!==keys.size)throw Error('Faltan teselas, repite la descarga para completarla.');
await writeFile(root+(globalPack?'/global.json':'/manifest.json'),JSON.stringify(cached.sort(),null,2)+'\n');
console.log('Tiles',cached.length,'/',keys.size);
