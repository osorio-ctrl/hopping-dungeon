import {garden} from './garden.js';
import {whaleViewer} from '../water/whaleViewer.js';
import {districts,visibleDistricts,localPlants} from './streetView.js';
import {castsIsland} from './shadow.js';
import {deckSPH} from './deckSPH.js';
import {addTraffic,motorStride} from './traffic.js';
import {hydraulics} from './hydraulics.js';
import {foliageStencil} from '../mage/visibility.js';
import {waves} from './waves.js';
import {attributes,landVertex,landFragment} from './landMaterial.js';
import {withinPatch,terrainViews} from './landscape.js';

// [position, tint/material, normal or leaf card] plus [root/scale, yaw/pin].
// Non-vehicle draws alias the unused axes to the root to keep attribute
// locations consistent on WebGL and Cesium without padding the plant data.
const isWater=p=>[4,5,30,32].includes(p.mesh.points[6])||p.name==='displacement'||p.name==='overflow';
const layout=motor=>[[3,0],[4,3],[4,7],[4,0],[motor?4:2,4],[3,motor?8:0],[3,motor?11:0]];

export function gardenViewer(gl,model,program,camera,bones){
 const flow=hydraulics(model,deckSPH(model)),cars=addTraffic(model,flow);
 model.advance=(dt,spine)=>{flow.update(dt,spine);cars?.update(dt,spine)};
 const header='#version 300 es\n'+camera;
 const drawWater=whaleViewer(gl,program,header,flow);
 const shader=program(gl,header+landVertex(false),header+landFragment(false));
 gl.uniformBlockBinding(shader,gl.getUniformBlockIndex(shader,'Spine'),0);
 gl.bindBufferBase(gl.UNIFORM_BUFFER,0,bones);
 gl.useProgram(shader);
 gl.uniform1i(gl.getUniformLocation(shader,'waterTile'),1);
 const slots=Object.keys(attributes).map(key=>gl.getAttribLocation(shader,key));
 function buffer(data,type=gl.ARRAY_BUFFER,dynamic=false){
   const buf=gl.createBuffer();gl.bindBuffer(type,buf);
   gl.bufferData(type,data,dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);return buf;
 }
 const meshes=new Map(),instances=new Map();
 // The bestiary opens on the whole whale. Avoid uploading the street
 // meshes and close vegetation while the camera is kilometres away.
 const batches=terrainViews(model.landscape).map(p=>({p,vao:null}));
 function prepare(p){
   const {mesh,roots}=p;
   const vao=gl.createVertexArray();gl.bindVertexArray(vao);
   if(!meshes.has(mesh))meshes.set(mesh,buffer(mesh.points,gl.ARRAY_BUFFER,p.dynamic));
   if(!instances.has(roots))instances.set(roots,buffer(roots,gl.ARRAY_BUFFER,p.motor));
   layout(p.motor).forEach(([n,offset],i)=>{
     const instanced=i>2,slot=slots[i];
     gl.bindBuffer(gl.ARRAY_BUFFER,instanced?instances.get(roots):meshes.get(mesh));
     gl.enableVertexAttribArray(slot);
     gl.vertexAttribPointer(slot,n,gl.FLOAT,false,instanced?(p.motor?motorStride*4:24):44,4*offset);
     gl.vertexAttribDivisor(slot,instanced?1:0);
   });
   if(mesh.indices)buffer(mesh.indices,gl.ELEMENT_ARRAY_BUFFER);
   gl.bindVertexArray(null);
   return vao;
 }
 return (use,station,range,actor,cut)=>{

   if(cut)return;
   use(shader);gl.disable(gl.CULL_FACE);
   const blend=gl.isEnabled(gl.BLEND);
   for(const batch of batches){
     const {p}=batch;
     if(!withinPatch(p,station,range)||p.count===0||p.instances===0)continue;
     const vao=batch.vao??=prepare(p);
     if(p.motor){
       gl.bindBuffer(gl.ARRAY_BUFFER,instances.get(p.roots));
       gl.bufferSubData(gl.ARRAY_BUFFER,0,p.roots,0,p.instances*motorStride);
     }
     if(p.dynamic&&p.uploaded!==flow.version){
       gl.bindBuffer(gl.ARRAY_BUFFER,meshes.get(p.mesh));
       gl.bufferSubData(gl.ARRAY_BUFFER,0,p.mesh.points,0,p.mesh.indices?p.mesh.points.length:p.count*11);
       p.uploaded=flow.version;
     }
     const water=isWater(p);
     if(water){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)}
     gl.bindVertexArray(vao);
     if(p.mesh.indices)gl.drawElementsInstanced(gl.TRIANGLES,p.mesh.indices.length,gl.UNSIGNED_INT,0,p.instances??p.roots.length/6);
     else gl.drawArraysInstanced(gl.TRIANGLES,0,p.count??p.mesh.points.length/11,p.roots.length/6);
     if(water&&!blend)gl.disable(gl.BLEND);
   }
   drawWater(use);gl.enable(gl.CULL_FACE);
 };
}

export function gardenGlobe(C,context,model,uniforms,modelMatrix,boundingVolume){
 const flow=hydraulics(model,deckSPH(model)),cars=addTraffic(model,flow);
 const shaderProgram=C.ShaderProgram.fromCache({context,vertexShaderSource:landVertex(true),
   fragmentShaderSource:landFragment(true),attributeLocations:attributes});
 const deckWind=new C.Cartesian2();
 // Cesium's unsigned-byte texture path uses an unsized internal format.
 // Expand the 64x64 height tile to portable RGBA instead of unsized RED.
 const samples=atob(waves),rgba=new Uint8Array(samples.length*4);
 for(let i=0;i<samples.length;i++)rgba[4*i]=samples.charCodeAt(i);
 const tile=new C.Texture({context,flipY:false,
   source:{arrayBufferView:rgba,width:64,height:64},
   sampler:new C.Sampler({wrapS:C.TextureWrap.REPEAT,wrapT:C.TextureWrap.REPEAT,
     minificationFilter:C.TextureMinificationFilter.LINEAR_MIPMAP_LINEAR})});
 tile.generateMipmap();
 let coverTrees=0;
 const roomEye=new C.Cartesian3(-20000,0,0);
 const uniformMap={...uniforms,forestDeck:()=>coverTrees>=2,roomEye:()=>roomEye,deckWind:()=>deckWind,waterTile:()=>tile};
 const renderState=C.RenderState.fromCache({depthTest:{enabled:true},depthMask:true,cull:{enabled:false}});
 const plantState=C.RenderState.fromCache({depthTest:{enabled:true},depthMask:true,cull:{enabled:false},...foliageStencil(C)});
 const waterState=C.RenderState.fromCache({depthTest:{enabled:true},depthMask:false,
   blending:C.BlendingState.ALPHA_BLEND,cull:{enabled:false}});
 const buffers=new Map();
 function buffer(data,dynamic=false){
   if(!buffers.has(data))buffers.set(data,C.Buffer.createVertexBuffer({context,
      usage:dynamic?C.BufferUsage.DYNAMIC_DRAW:C.BufferUsage.STATIC_DRAW,typedArray:data}));
   return buffers.get(data);
 }
 const vegetation=garden(model);
 const batches=terrainViews(model.landscape).concat(vegetation.patches).filter(p=>p.mesh.points[6]!==5&&!p.name.startsWith('WATER')&&!["jet","falls"].includes(p.name)).map(p=>{
   const {mesh,roots}=p;
   const tiles=mesh.tiles||(p.name.startsWith('Barrios')?districts(mesh):null);
   const plant=['trees','grass','understory'].includes(p.name);
   // Near and far trees share their original roots but need distinct
   // instance buffers when showing both levels at street height.
   const instances=plant&&!p.local?roots.slice():roots;
   const flex=plant&&!p.from&&(p.local||p.name!=='grass')?new Float32Array(roots.length):null;
   function upload(){
     const indexBuffer=mesh.indices?C.Buffer.createIndexBuffer({context,usage:C.BufferUsage.STATIC_DRAW,
       typedArray:mesh.indices,indexDatatype:C.IndexDatatype.UNSIGNED_INT}):undefined;
     return new C.VertexArray({context,indexBuffer,attributes:layout(p.motor).map(([n,offset],index)=>({
       index,vertexBuffer:buffer(index>4&&flex?flex:index>2?instances:mesh.points,index>2?p.motor||plant:p.dynamic),componentDatatype:C.ComponentDatatype.FLOAT,
       componentsPerAttribute:n,offsetInBytes:index===6&&flex?12:offset*4,strideInBytes:index>2?(p.motor?motorStride*4:24):44,instanceDivisor:index>2?1:0}))});
   }
   const cmd=new C.DrawCommand({vertexArray:p.nearTerrain||plant?undefined:upload(),shaderProgram,uniformMap:{...uniformMap,treeBatch:()=>p.name==='trees',plantFlex:()=>!!flex},modelMatrix,boundingVolume,renderState:isWater(p)?waterState:plant?plantState:renderState,
     pass:C.Pass.OPAQUE,count:mesh.indices?.length??mesh.points.length/11,instanceCount:roots.length/6});
   const b={p,cmd,upload,tiles,runs:[],plants:plant?instances:null,x:Infinity,z:Infinity,flex,used:0};
   if(p.local)p.batch=b;
   if(flex&&mesh.blocks){
     b.blocks=mesh.blocks.map(v=>{const t=v.slice();t[1]*=-1;return t});
     b.gone=new Set();b.roots=[0,0,0,0,0,1,0];
   }
   return b;
 });
 return {
   island:{source:landVertex(true),attributes,draws:batches.filter(({p})=>!p.nearTerrain&&castsIsland(p)).map(b=>b.cmd)},
   flow,cars,stats:vegetation.stats,
   wind(u,v,dt){
     const f=1-Math.exp(-2.4*dt);
     deckWind.x+=(u-deckWind.x)*f;deckWind.y+=(v-deckWind.y)*f;
   },
   draw(list,station,distance,q,visible){
     C.Cartesian3.fromElements(q?.x??-20000,q?.y??0,q?.z??0,roomEye);
     coverTrees=0;
     if(distance>52000)return;
     const moved=q&&vegetation.select(q);
     for(const batch of batches){
       const {p,cmd,plants,tiles,runs}=batch;
       if(p.farTerrain&&q)continue;
       if(p.nearTerrain){
         if(!q&&!withinPatch(p,station,distance))continue;
         cmd.vertexArray??=batch.upload();
       }
       // Calm surveyed water is only the passenger's local skin. The
       // dynamic ocean and SPH remain available to exterior cameras.
       if(p.mesh.points[6]===4){
         if(q&&!q.dryCity&&Math.abs(q.x-p.x)<p.reach+1800)list.push(cmd);
         continue;
       }
       if(q&&isWater(p))continue;
       if(p.count===0||p.instances===0)continue;
       // Wait for the matching LOD before allocating leaf, branch and
       // flex buffers. Shadow casters are already resident above.
       if(plants&&!cmd.vertexArray){
         if(!q&&(p.local||!withinPatch(p,station,distance)))continue;
         cmd.vertexArray=batch.upload();
       }
       if(p.local){
         if(!q)continue;
         if(moved){
           cmd.instanceCount=p.count;
           buffers.get(plants).copyFromArrayView(plants.subarray(0,p.count*6));
           vegetation.register(batch);
         }
         list.push(cmd);continue;
       }
       if(q&&tiles){
         let i=0;
         visibleDistricts(tiles,(x,y,z,r)=>Math.hypot(x-q.x,z-q.z)<2600+r+distance&&visible(x,y,z,r),(offset,count)=>{
           const run=runs[i++]??=C.DrawCommand.shallowClone(cmd);
           run.offset=offset;run.count=count;list.push(run);
         });
         continue;
       }
       if(q&&plants){
         if(moved||!Number.isFinite(batch.x)){
           batch.x=q.x;batch.z=q.z;
           cmd.instanceCount=localPlants(p,q,plants);
           if(moved)vegetation.register(batch);
           if(cmd.instanceCount)buffers.get(plants).copyFromArrayView(plants.subarray(0,cmd.instanceCount*6));
         }
         if(!cmd.instanceCount)continue;
         if(p.name==='trees'&&!p.from&&q.treeEye&&coverTrees<2){
           const eye=q.treeEye,dx=eye.x-q.x,dz=eye.z-q.z,len=Math.max(.01,dx*dx+dz*dz);
           for(let k=0;k<cmd.instanceCount*6&&coverTrees<2;k+=6){
             const x=plants[k]-q.x,z=plants[k+2]-q.z,size=plants[k+3];
             const t=Math.max(0,Math.min(1,(x*dx+z*dz)/len));
             const h=(q.y+1.46)*(1-t)+eye.y*t-plants[k+1];
             const radius=.14+size*(h>size*.46?.26:.04);
             if(h>=0&&h<=size*1.1&&(x-t*dx)**2+(z-t*dz)**2<radius*radius)coverTrees++;
           }
         }
       }else{
         if(!(q&&p.motor)&&!withinPatch(p,station,distance))continue;
         if(plants&&Number.isFinite(batch.x)){
           batch.x=Infinity;cmd.instanceCount=p.roots.length/6;
           buffers.get(plants).copyFromArrayView(p.roots);
         }
       }
       if(p.motor){
         cmd.instanceCount=p.instances;
         buffers.get(p.roots).copyFromArrayView(p.roots.subarray(0,p.instances*motorStride));
       }
       if(p.dynamic&&p.uploaded!==flow.version){
         const data=p.mesh.points;
         cmd.count=p.count;
         buffers.get(data).copyFromArrayView(p.mesh.indices?data:data.subarray(0,p.count*11));
         p.uploaded=flow.version;
       }
       list.push(cmd);
     }
     if(q)vegetation.animate(q,batches,q.plantDt||0,(buf,data)=>buffers.get(buf).copyFromArrayView(data));
   },
   destroy(){
     for(const {cmd} of batches)cmd.vertexArray?.destroy();
     shaderProgram.destroy();tile.destroy();
   }
 };
}
