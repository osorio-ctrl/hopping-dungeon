// Run after chart.py. Only this offline step requires meshoptimizer.
import {MeshoptSimplifier as S,MeshoptEncoder as E} from 'meshoptimizer';
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
await Promise.all([S.ready,E.ready]);
const read=name=>readFileSync('outputs/chart/'+name);
const parts=JSON.parse(read('parts.json'));
for(const city of [false,true]){
 const body=[],header=[];
 for(const [id,{name,kind,city:urban}] of parts.entries()){
   if(city!==urban)continue;
   const v=read(id+'.xyz'),p=new Float32Array(v.buffer,v.byteOffset,v.length/4),rgb=read(id+'.rgb');
   const faces=read(id+'.tri');
   let tri=new Uint32Array(faces.buffer,faces.byteOffset,faces.length/4);
   const valley=name.startsWith('Valle'),buildings=kind===8;
   const ratio=valley?.22:buildings?.28:name==='The_shard'?.012:name==='Trees'?.12:
     name==='Frame'?.09:name==='TERRAIN'?.52:name.startsWith('Acantilado')?.65:1;
   if(ratio<1){
     const flags=['ErrorAbsolute',...(!city||name==='TERRAIN'?['LockBorder']:['Prune'])];
     const lock=new Uint8Array(p.length/3);
     // Keep the river banks, survey boundaries and every cliff seam.
     if(valley)for(let i=0;i<lock.length;i++){
       const j=i%241;
       if([0,20,109,110,130,131,220,240].includes(j)||p[i*3]===3000||p[i*3]===5600)lock[i]=1;
     }
     [tri]=S.simplifyWithAttributes(tri,p,3,new Float32Array(0),0,[],lock,
       3*Math.floor(tri.length*ratio/3),valley?6:name==='TERRAIN'?.32:3.2,flags);
   }
   if(!tri.length)continue;
   const [map,n]=E.reorderMesh(tri,true,true);
   const data=Buffer.alloc(n*9);
   for(let i=0;i<map.length;i++){
     const j=map[i];if(j>=n)continue;
     data.writeUInt16LE(Math.round((p[i*3]-(city?2980:0))*(city?16:4)),j*9);
     data.writeUInt16LE(Math.round(p[i*3+1]*16),j*9+2);
     data.writeInt16LE(Math.round(p[i*3+2]*16),j*9+4);
     rgb.copy(data,j*9+6,i*3,i*3+3);
   }
   const codes=[];let prev=0;
   for(const v of tri){
     const d=v-prev;prev=v;
     let x=(d<<1)^(d>>31);
     while(x>=128){codes.push(128|(x&127));x>>>=7}
     codes.push(x);
   }
   console.log(name,n,tri.length/3);
   header.push([name,kind,n,tri.length]);
   body.push(data,Buffer.from(codes));
 }
 if(!city)body.push(read('trees'));
 const meta=Buffer.from(JSON.stringify(header));
 const size=Buffer.alloc(4);size.writeUInt32LE(meta.length);
 const blob=gzipSync(Buffer.concat([size,meta,...body]),{level:9});
 const file=city?'tq3280':'valley';
 writeFileSync('web/leviatham/'+file+'.bin',blob);
 console.log(file,blob.length);
}
