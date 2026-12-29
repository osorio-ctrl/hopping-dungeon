import {writeFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import sharp from 'sharp';
import {marine,mouths} from '../../web/fauna/marine.js';
import {sculpt} from './sculpt.mjs';
const sat=x=>Math.min(1,Math.max(0,x));
function weights(id,b,x,u,z){
 const w=marine[id][1];
 const head=id==='sperm-whale'?.313:id==='walrus'?.225:.201;
 if(b===9)return [9,9,0];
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
   const spatial=coord.join(',')+(b===9?'jaw':'');
   if(!shared.has(spatial))shared.set(spatial,weights(id,b,x,u,z));
   const [a,q,t]=shared.get(spatial);
   data[13]=a;data[14]=q;data[15]=Math.round(255*t);
   cache.set(code,verts.length);verts.push(data);return verts.length-1;
 }
 for(const {i,j,k,c,b} of blocks)for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
   const v=[i,j,k];v[axis]+=sign;
   const other=voxels.get(key(...v));
   if(other&&(other.b===9)===(b===9))continue;
   let shade=c;
   if(other){
     const type=mouths[id][4],lower=b===9;
     const edge=!voxels.has(key(i,j+Math.sign(j||1),k))||
       (voxels.get(key(i,j+Math.sign(j||1),k)).b===9)!==lower||i===Math.round(mouths[id][3]*N);
     shade=type==='lower'?0xffecd6:type==='filter'?0x452436:lower?0xb85b68:0x512438;
     if(edge&&axis===2){
       if(type==='baleen'&&!lower)shade=i%2?0x192230:0x435267;
       if(['blade','cone','cusps','fine','lower'].includes(type)&&(lower||type!=='lower')&&
         (i+j+Number(lower))%2===0)shade=0xfff4de;
     }
   }
   v[axis]-=sign*.5;
   const face=[];
   for(const [a,d] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
     const p=v.slice();
     p[(axis+1)%3]+=sign*a*.5;p[(axis+2)%3]+=d*.5;
     face.push(point(p,axis,sign,shade,b));
   }
   indices.push(face[0],face[1],face[2],face[2],face[3],face[0]);
 }
 // Stepped crowns on the arcade, recessed from the lip. They nest inside
 // the opposite jaw at rest. The rorqual has dark combs instead of teeth.
 const [end,line,,start,type]=mouths[id];
 function block(i,j,k,l,w,h,color,b){
   for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
     const size=[l,w,h],p=[i,j,k],q=(axis+1)%3,r=(axis+2)%3;
     p[axis]+=sign*size[axis]/2;
     const face=[];
     for(const [a,d] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
       const v=p.slice();v[q]+=sign*a*size[q]/2;v[r]+=d*size[r]/2;
       face.push(point(v,axis,sign,color,b));
     }
     indices.push(face[0],face[1],face[2],face[2],face[3],face[0]);
   }
 }
 const count=({blade:10,fine:19,lower:20,cone:11,baleen:22,cusps:8})[type];
 for(let n=0;n<count;n++)for(const side of [-1,1])for(const lower of [0,1]){
   if(type==='lower'&&!lower||type==='baleen'&&lower)continue;
   const u=start+(end-start)*(.065+.84*(n+.43*lower)/count);
   const i=Math.round(N*u),split=Math.round(N*(line-.005*Math.sin(Math.PI*(i/N-start)/(end-start))));
   let width=0;
   while(voxels.get(key(i,side*(width+1),split-1))?.b===9)width++;
   const j=side*Math.max(.26,width-(lower?.55:.16)),b=lower?9:8;
   const h=N*({blade:.018,fine:.005,lower:.012,cone:.011,baleen:.031,cusps:.007})[type];
   const l=N*(end-start)/count*.71,k=split-.5,dir=lower?1:-1;
   const color=type==='baleen'?(n%2?0x1b2939:0x354456):0xfff2d2;
   if(type==='blade'||type==='cusps'){
     // A broad, stepped cutting edge in profile. Upper white-shark
     // crowns are wider than lower ones, with alternating positions.
     const width=l*(lower?.94:1.19);
     for(let row=0;row<4;row++){
       const taper=1-.23*row;
       block(i+.013+n*.0001+row*l*.03,j,k+dir*h*(.08+.25*row),
         width*taper,l*.47*taper,h*.29,color,b);
     }
     continue;
   }
   block(i+.013+n*.0001,j,k+dir*h*.22,l,l*.78,h*.62,color,b);
   block(i+.013+n*.0001,j,k+dir*h*.72,l*(type==='baleen'?.91:.5),l*.51,h*.57,color,b);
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

await import('./reef.mjs');
