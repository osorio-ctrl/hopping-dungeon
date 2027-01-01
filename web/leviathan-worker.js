// Runs at the site root so valley and elevation URLs are identical to the viewer.
import {build} from './leviatham/geometry.js';
import {loadDorsal} from './leviatham/wild.js';
import {dorsal} from './leviatham/voxelHull.js';

async function bake(){
 const model=build(await loadDorsal());
 model.survey=dorsal(model,true);
 // Keep scene objects, saves, ground probes and GPU ownership on the main thread.
 delete model.floor;
 delete model.city.pavement;
 const buffers=new Set(),seen=new WeakSet();
 function collect(v){
   if(!v||typeof v!=='object'||seen.has(v))return;
   seen.add(v);
   if(ArrayBuffer.isView(v))buffers.add(v.buffer);
   else if(v instanceof Map)for(const [key,value] of v){collect(key);collect(value)}
   else for(const key in v)collect(v[key]);
 }
 collect(model);
 self.postMessage({model},[...buffers]);
}
bake().catch(error=>self.postMessage({error:String(error)}));
