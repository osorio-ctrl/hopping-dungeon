// Verify all 192 level-11 children before accepting a correction to a
// Terrarium source tile. No geographic bounding box or sea-level heuristic.
import {execFile} from 'node:child_process';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {promisify} from 'node:util';
import {PNG} from 'pngjs';
import {oceanTiles} from '../web/terrain/dem.js';
const dir='outputs/shorefix/tiles',queue=new Set(),curl=promisify(execFile);
await mkdir(dir,{recursive:true});
for(const key of oceanTiles){
  const [z,x,y]=key.split('/').map(Number),n=2**(11-z);
  for(let j=y*n;j<(y+1)*n;j++)for(let i=x*n;i<(x+1)*n;i++)queue.add('11/'+i+'/'+j);
}
const keys=[...queue];
await Promise.all(Array.from({length:6},async()=>{
  while(keys.length){
    const key=keys.pop(),name=dir+'/'+key.replaceAll('/','-')+'.png';
    let bytes=await readFile(name).catch(()=>null);
    if(!bytes){
      bytes=(await curl('curl',['-fsSL','--retry','2','https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+key+'.png'],{encoding:'buffer'})).stdout;
      await writeFile(name,bytes);
    }
    const {width,height,data}=PNG.sync.read(bytes);
    if(width!==256||height!==256)throw Error(key);
    for(let i=0;i<data.length;i+=4){
      if(data[i+3]!==255||data[i]*65536+data[i+1]*256+data[i+2]>8388608)throw Error('Revisar '+key);
    }
  }
}));
console.log(queue.size,'teselas con todas las muestras a nivel del mar o por debajo');
