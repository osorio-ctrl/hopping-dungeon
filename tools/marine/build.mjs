import {writeFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import sharp from 'sharp';
import {marine} from '../../web/fauna/marine.js';
import {sculpt} from './sculpt.mjs';
const sat=x=>Math.min(1,Math.max(0,x));
function weights(id,b,x,u,z){
 const w=marine[id][1];
 const head=id==='sperm-whale'?.313:id==='walrus'?.225:.201;
 if(b===9)return [8,9,sat((head-u)/.092)];
 if(b===8)return [8,8,0];
 if(b===10||b===12){
   const start=marine[id][0],elbow=marine[id][2];
   const f=Math.hypot(x<0?x+w:x-w,u-start,(z-elbow)*.87);
   if(f<.056)return [0,b,sat((Math.abs(x)-w*.62)/.05)];
   return [b,b+1,sat((f-.063)/.089)];
 }
 if(b>=14)return [id==='walrus'?7:3,b,.96];
 if(b===7&&id!=='walrus'&&!id.includes('shark')&&u>.82){
   return [7,x<0?14:15,sat((Math.abs(x)-.02)/.059)];
 }
 if(u<head+.065)return [8,0,sat(.5+(u-head)/.13)];
 const stations=[.31,.38,.47,.555,.64,.72,.794,.855];
 for(let i=1;i<stations.length;i++)if(u<stations[i])return [i-1,i,sat((u-stations[i-1])/(stations[i]-stations[i-1]))];
 return [7,7,0];
}
function level(id,N,palette){
 const {voxels,key}=sculpt(id,N),verts=[],indices=[],cache=new Map();
 const shared=new Map();
 const blocks=[...voxels.values()];
 const length=Math.max(...blocks.map(v=>v.i))+1;
 const first=Math.min(0,...blocks.filter(v=>id!=='narwhal'||v.i>=0).map(v=>v.i));
 function point(coord,axis,sign,c,b){
   // Grid axes (aft, right, up) map to ENU (right, forward, up).
   const [i,j,k]=coord,x=j/length,u=(i+.5-first)/length,z=k/length;
   const code=coord.join(',')+'_'+axis+sign+'_'+c+'_'+b;
   if(cache.has(code))return cache.get(code);
   const data=Buffer.alloc(16);
   for(const [i,v] of [x,.5-u,z].entries())data.writeInt16LE(Math.round(16000*v),2*i);
   data.writeInt8(126*sign*(axis===0?-1:1),6+[1,0,2][axis]);
   if(!palette.has(c))palette.set(c,palette.size);
   const n=palette.get(c);
   data.writeUInt16LE(4096+(n%8)*8192,9);
   data.writeUInt16LE(4096+Math.floor(n/8)*8192,11);
   // Adjacent faces must use identical weights at common corners.
   const spatial=coord.join(',');
   if(!shared.has(spatial))shared.set(spatial,weights(id,b,x,u,z));
   const [a,q,t]=shared.get(spatial);
   data[13]=a;data[14]=q;data[15]=Math.round(255*t);
   cache.set(code,verts.length);verts.push(data);return verts.length-1;
 }
 for(const {i,j,k,c,b} of blocks)for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
   const v=[i,j,k];v[axis]+=sign;
   if(voxels.has(key(...v)))continue;
   v[axis]-=sign*.5;
   const face=[];
   for(const [a,d] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
     const p=v.slice();
     p[(axis+1)%3]+=sign*a*.5;p[(axis+2)%3]+=d*.5;
     face.push(point(p,axis,sign,c,b));
   }
   indices.push(face[0],face[1],face[2],face[2],face[3],face[0]);
 }
 const header=Buffer.alloc(4);
 if(indices.length>65535||verts.length>65535)throw Error(id+' '+indices.length);
 header.writeUInt16LE(verts.length);header.writeUInt16LE(indices.length,2);
 return Buffer.concat([header,...verts,Buffer.from(Uint16Array.from(indices).buffer)]);
}
for(const id of Object.keys(marine)){
 const colors=new Map(),res=id==='walrus'?66:82;
 const lod=[res,44].map(n=>level(id,n,colors));
 const atlas=Buffer.alloc(64*64*3);
 for(const [col,n] of colors)for(let y=0;y<8;y++)for(let x=0;x<8;x++){
   const i=3*((Math.floor(n/8)*8+y)*64+(n%8)*8+x);
   atlas[i]=col>>16;atlas[i+1]=col>>8;atlas[i+2]=col;
 }
 const image=await sharp(atlas,{raw:{width:64,height:64,channels:3}}).webp({lossless:true}).toBuffer();
 const data=gzipSync(Buffer.concat([Buffer.from('HDW2'),...lod,image]),{level:9});
 await writeFile('web/fauna/models/'+id+'.bin',data);
 console.log(id,lod[0].readUInt16LE(),lod[0].readUInt16LE(2)/3,data.length);
}
