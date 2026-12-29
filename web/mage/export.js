import {locks} from './attention.js';
import {pose} from './procedural.js';
import {actions as moves,duration as seconds} from './errant.js';
import {tails,airborne} from './hair.js';
// Keep the source performances for motion matching. Only bake the action
// previews on demand, reusing the skin, geometry and track layout.
import {decode} from './skin.js';
import {twist} from './procedural.js';
import {actions,actionDuration,sampleAction} from './handling.js';
import {rotation,unit,dot,pos} from './matching.js';

function decompose(m){
 const basis=m.slice();
 const scale=[0,4,8].map(k=>{
   const s=Math.hypot(m[k],m[k+1],m[k+2]);
   for(let j=k;j<k+3;j++)basis[j]/=s||1;
   return s;
 });
 return {translation:pos(m),scale,rotation:unit(rotation(basis))};
}

export function actionGlb(binary){
 const rig=decode(binary),{data,bones,offset}=rig,m=bones.map(b=>b.local);
 const chunks=[binary.subarray(offset)];
 let length=chunks[0].byteLength;
 function append(values,type,bounds={}){
   const bufferView=data.bufferViews.push({buffer:0,byteOffset:length,byteLength:values.byteLength})-1;
   chunks.push(values);length+=values.byteLength;
   const count=values.length/({SCALAR:1,VEC3:3,VEC4:4}[type]);
   return data.accessors.push({bufferView,componentType:5126,count,type,...bounds})-1;
 }
 const errant=bones.length>41,layout=[...data.animations[0].channels];
 if(errant)for(const node of locks)layout.push({target:{node,path:'translation'}});
 if(errant)for(let node=41;node<bones.length;node++)layout.push({target:{node,path:"translation"}});
 data.animations=Object.keys(errant?moves:actions).map(name=>{
   const step=errant&&pose(null,null,rig);
   const duration=errant?seconds(rig,name):actionDuration(rig,name),n=Math.ceil(duration*48);
   const times=Float32Array.from({length:n+1},(_,i)=>duration*i/n);
   const input=append(times,'SCALAR',{min:[0],max:[times[n]]});
   const frames=Array.from(times,(_,i)=>{
     if(errant)step(name,i/n,i?duration/n:0,{lon:0,lat:0,range:8},0,0,()=>0,{u:0,v:0});
     else sampleAction(rig,m,name,i/n,twist);
     return m.map(decompose);
   });
   const samplers=[],channels=[];
   for(const {target} of layout){
     if(airborne(name)&&tails.includes(target.node))continue;
     const {node,path}=target,isQuat=path==='rotation',width=isQuat?4:3;
     const values=new Float32Array((n+1)*width);
     let previous;
     frames.forEach((frame,i)=>{
       let v=frame[node][path];
       if(isQuat&&previous&&dot(v,previous)<0)v=v.map(x=>-x);
       values.set(v,i*width);previous=v;
     });
     const output=append(values,isQuat?'VEC4':'VEC3');
     channels.push({target,sampler:samplers.length});
     samplers.push({input,output,interpolation:'LINEAR'});
   }
   return {name,samplers,channels};
 });
 if(!errant)data.nodes[31].scale=[.00001,.00001,.00001];
 data.buffers[0].byteLength=length;
 const json=new TextEncoder().encode(JSON.stringify(data)),pad=(json.length+3)&~3;
 const glb=new Uint8Array(28+pad+length);
 new Uint32Array(glb.buffer,0,5).set([0x46546c67,2,glb.length,pad,0x4E4F534A]);
 glb.fill(32,20,20+pad);glb.set(json,20);
 new Uint32Array(glb.buffer,20+pad,2).set([length,0x004E4942]);
 let cursor=28+pad;
 for(const chunk of chunks){
   glb.set(new Uint8Array(chunk.buffer,chunk.byteOffset,chunk.byteLength),cursor);
   cursor+=chunk.byteLength;
 }
 return glb;
}
