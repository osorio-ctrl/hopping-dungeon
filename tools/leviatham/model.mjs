// Restore object order after GPU level-of-detail batching.
import {build} from '../../web/leviatham/geometry.js';
import {mkdir,writeFile} from 'node:fs/promises';
const {groups,batches,count}=build();
const layers=new Uint8Array(count);
for(const b of batches)for(const id of b.indices)layers[id]=b.layer;
const values=new Float32Array(count*18);
for(const b of batches)b.indices.forEach((id,i)=>values.set(b.values.subarray(i*18,i*18+18),id*18));
await mkdir('outputs',{recursive:true});
await writeFile('outputs/leviatham.layers',layers);
await writeFile('outputs/leviatham.f32',values);
await writeFile('outputs/leviatham.json',JSON.stringify(groups));
