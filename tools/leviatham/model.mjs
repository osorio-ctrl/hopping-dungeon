import {loadDorsal} from '../../web/leviatham/dorsal.js';
import {readFile} from 'node:fs/promises';
// Restore object order after GPU level-of-detail batching.
import {build} from '../../web/leviatham/geometry.js';
import {mkdir,writeFile} from 'node:fs/promises';
const {groups,batches,count,landscape}=build(await loadDorsal(async path=>new Blob([await readFile('web/'+path)]).stream()));
const layers=new Uint8Array(count);
for(const b of batches)for(const id of b.indices)layers[id]=b.layer;
const values=new Float32Array(count*18);
for(const b of batches)b.indices.forEach((id,i)=>values.set(b.values.subarray(i*18,i*18+18),id*18));
await mkdir('outputs',{recursive:true});
await writeFile('outputs/leviatham.layers',layers);
await writeFile('outputs/leviatham.f32',values);
await writeFile('outputs/leviatham.json',JSON.stringify(groups));
// Export rest-space triangles and instances once. Blender generates its own
// fountain jets and spray, and does not need the distant foliage LOD.
const patches=landscape.filter(p=>!p.from&&p.name!=='jet');
const meshes=[...new Set(patches.map(p=>p.mesh))];
await writeFile('outputs/leviatham.land.json',JSON.stringify({
 meshes:meshes.map(({points,indices})=>[Array.from(points),indices?Array.from(indices):null]),
 patches:patches.map(({name,x,mesh,roots})=>[name,x,meshes.indexOf(mesh),Array.from(roots)])
}));
