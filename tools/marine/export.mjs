// Standalone Y-up glTFs with the game's bind pose and normalized joint pairs.
// Real metres, no world exaggeration. Motion is evaluated by the JS solver.
import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import sharp from 'sharp';
import {decode} from '../../web/fauna/rig.js';
import {catalog} from '../../web/fauna/species.js';

const dir='outputs/Marine';
await mkdir(dir,{recursive:true});
await copyFile('web/fauna/marine.js',dir+'/marine.mjs');
const pad=(b,fill=0)=>Buffer.concat([b,Buffer.alloc((4-b.length%4)%4,fill)]);
await copyFile('web/fauna/soft.js',dir+'/soft.mjs');
await copyFile('web/fauna/stride.js',dir+'/stride.mjs');
for(const s of catalog){
 const {id,size:L}=s;
 const model=decode(s.procedural?null:Uint8Array.from(gunzipSync(await readFile('web/fauna/models/'+id+'.bin'))).buffer,s);
 const {vertices:v,indices}=model.levels[0],n=v.length/11;
 const {data,info}=s.procedural?{info:{width:16},data:model.colors.flatMap(c=>[c>>16,(c>>8)&255,c&255])}:await sharp(model.texture).removeAlpha().raw().toBuffer({resolveWithObject:true});
 const views=[],accessors=[],parts=[];
 let length=0;
 function view(bytes){
   const b=Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength);
   views.push({buffer:0,byteOffset:length,byteLength:b.length});parts.push(pad(b));length+=parts.at(-1).length;
   return views.length-1;
 }
 function array(bytes,type,count=n,extra={}){
   const componentType=bytes instanceof Float32Array?5126:bytes instanceof Uint16Array?5123:5121;
   accessors.push({type,componentType,count,bufferView:view(bytes),...extra});
   return accessors.length-1;
 }
 const pos=new Float32Array(n*3),norm=pos.slice(),rgb=pos.slice(),skin=new Uint8Array(n*4),weight=new Float32Array(n*4);
 const min=[Infinity,Infinity,Infinity],max=min.map(x=>-x);
 for(let i=0;i<n;i++){
   const j=i*11;
   pos.set([L*v[j],L*v[j+2],-L*v[j+1]],i*3);
   norm.set([v[j+3],v[j+5],-v[j+4]],i*3);
   const p=3*(Math.floor(v[j+6]*info.width)+info.width*Math.floor(v[j+7]*info.height));
   for(let k=0;k<3;k++){
     const c=data[p+k]/255;
     rgb[3*i+k]=c<.04045?c/12.92:((c+.055)/1.055)**2.4;
     min[k]=Math.min(min[k],pos[i*3+k]);max[k]=Math.max(max[k],pos[i*3+k]);
   }
   skin.set([v[j+8],v[j+9]],i*4);weight.set([1-v[j+10],v[j+10]],i*4);
 }
 const attributes={POSITION:array(pos,'VEC3',n,{min,max}),NORMAL:array(norm,'VEC3'),COLOR_0:array(rgb,'VEC3'),
   JOINTS_0:array(skin,'VEC4'),WEIGHTS_0:array(weight,'VEC4')};
 const primitive={attributes,indices:array(indices,'SCALAR',indices.length),material:0};
 const joints=model.rig.joints,bind=new Float32Array(joints.length*16);
 const xyz=joints.map(j=>[j.x*L,j.z*L,-j.y*L]);
 const nodes=joints.map((j,i)=>{
   const [x,y,z]=xyz[i];
   bind.set([1,0,0,0,0,1,0,0,0,0,1,0,-x,-y,-z,1],16*i);
   const node={name:j.name,translation:xyz[i].map((v,k)=>v-(xyz[j.parent]?.[k]??0))};
   const children=joints.flatMap((q,k)=>q.parent===i?[k]:[]);
   if(children.length)node.children=children;
   return node;
 });
 nodes.push({name:s.name,mesh:0,skin:0});
 const skinData={skeleton:0,joints:joints.map((_,i)=>i),inverseBindMatrices:array(bind,'MAT4',joints.length)};
 const gltf={asset:{version:'2.0',generator:'Hopping Dungeon'},scene:0,scenes:[{nodes:[0,joints.length]}],nodes,skins:[skinData],
   meshes:[{name:id,primitives:[primitive]}],materials:[{name:'Voxel',pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.73}}],
   accessors,bufferViews:views,buffers:[{byteLength:length}]};
 const json=pad(Buffer.from(JSON.stringify(gltf)),32);
 const header=Buffer.alloc(20),bin=Buffer.alloc(8);
 header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(length+json.length+28,8);
 header.writeUInt32LE(json.length,12);header.write('JSON',16);bin.writeUInt32LE(length);bin.write('BIN',4);
 await writeFile(dir+'/'+id+'.glb',Buffer.concat([header,json,bin,...parts]));
}
await copyFile('tools/marine/LEEME.md',dir+'/LEEME.md');
