import {nearReef} from './lakeReef.js';
import {meadows} from './meadow.js';
import {londonDeck,drawTown} from './londonDeck.js';
import {dorsal} from './voxelHull.js';
import {whaleViewer} from '../water/whaleViewer.js';
import {districts,visibleDistricts,localPlants,meadowView} from './streetView.js';
import {castsIsland} from './shadow.js';
import {deckSea,globeSea} from './deckSea.js';
import {deckFade} from './deckFade.js';
import {deckSPH} from './deckSPH.js';
import {addTraffic,motorStride} from './traffic.js';
import {hydraulics} from './hydraulics.js';
import {foliageStencil} from '../mage/visibility.js';
import {harvest} from './harvest.js';
import {leafPixels} from '../flora/leaves.js';
import {waves} from './waves.js';
import {attributes,landVertex,landFragment} from './landMaterial.js';
import {withinPatch} from './landscape.js';

// [position, tint/material, normal or leaf card] plus [root/scale, yaw/pin].
// Non-vehicle draws alias the unused axes to the root to keep attribute
// locations consistent on WebGL and Cesium without padding the plant data.
const isWater=p=>[4,5,30,32].includes(p.mesh.points[6])||p.name==='displacement'||p.name==='overflow';
// SPH suppresses its seed surfaces. Draw the three continuous, unpinned
// water meshes as well, without changing the solver's draw counts or buffers.
export function deckLayers(model){
 const chart=dorsal(model);
 let terrain=chart?.mesh;
 return model.landscape.flatMap(p=>{
   const kind=p.mesh.points[6];
   if(kind===3&&model.wild){
     if(!terrain)return [];
     const mesh=terrain;terrain=null;
     return [{...p,mesh,count:mesh.indices.length}];
   }
   if(kind===4)return p.roots[5]<0&&p.mesh.indices?[{...p,count:p.mesh.indices.length}]:[];
   if(kind===5||p.name==='jet'||p.name==='falls')return [];
   return [p];
 }).concat(chart?.reef??[],chart?londonDeck(chart).layers:[]);
}
const layout=motor=>[[3,0],[4,3],[4,7],[4,0],[motor?4:2,4],[3,motor?8:0],[3,motor?11:0]];

// One atlas shared by all addresses. Gutters keep distant signs from
// leaking colour into neighbouring masonry mip levels.
function townAtlas(chart){
 const canvas=document.createElement('canvas');
 const tiles=chart?londonDeck(chart).tiles:[];
 canvas.width=canvas.height=tiles.length?2048:1;
 const ctx=canvas.getContext('2d');
 tiles.forEach((tile,i)=>{
   if(!tile)return;
   const x=i%16*128,y=Math.floor(i/16)*128;
   ctx.drawImage(tile,x,y,128,128);
   ctx.drawImage(tile,x+4,y+4,120,120);
 });
 return canvas;
}
export function gardenViewer(gl,model,program,camera,bones){
 const flow=hydraulics(model,deckSPH(model)),cars=addTraffic(model,flow);
 model.advance=(dt,spine)=>{flow.update(dt,spine);cars?.update(dt,spine)};
 const header='#version 300 es\n'+camera;
 const drawWater=whaleViewer(gl,program,header,flow);
 const shader=program(gl,header+landVertex(false),header+landFragment(false));
 gl.uniformBlockBinding(shader,gl.getUniformBlockIndex(shader,'Spine'),0);
 gl.bindBufferBase(gl.UNIFORM_BUFFER,0,bones);
 gl.activeTexture(gl.TEXTURE2);
 const leaves=gl.createTexture();
 gl.bindTexture(gl.TEXTURE_2D,leaves);
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1024,1024,0,gl.RGBA,gl.UNSIGNED_BYTE,leafPixels());
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
 gl.generateMipmap(gl.TEXTURE_2D);gl.activeTexture(gl.TEXTURE0);
 gl.activeTexture(gl.TEXTURE3);
 const signs=gl.createTexture();
 gl.bindTexture(gl.TEXTURE_2D,signs);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,townAtlas(dorsal(model)));
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.generateMipmap(gl.TEXTURE_2D);gl.activeTexture(gl.TEXTURE0);
 gl.useProgram(shader);
 gl.uniform1i(gl.getUniformLocation(shader,'townSheet'),3);
 gl.uniform1i(gl.getUniformLocation(shader,'leafSheet'),2);
 gl.uniform1i(gl.getUniformLocation(shader,'waterTile'),1);
 const slots=Object.keys(attributes).map(key=>gl.getAttribLocation(shader,key));
 function buffer(data,type=gl.ARRAY_BUFFER,dynamic=false){
   const buf=gl.createBuffer();gl.bindBuffer(type,buf);
   gl.bufferData(type,data,dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);return buf;
 }
 const meshes=new Map(),instances=new Map();
 const meadow=meadows(dorsal(model)),center=gl.getUniformLocation(shader,'meadowCenter');
 const layers=deckLayers(model).concat(meadow.layers),fade=deckFade(layers);
 const sea=deckSea(gl,layers,matchMedia('(pointer: coarse)').matches);
 const localSea=gl.getUniformLocation(shader,'localDeckSea');
 const upload=p=>{
   const {mesh,roots}=p;
   const vao=gl.createVertexArray();gl.bindVertexArray(vao);
   if(!meshes.has(mesh))meshes.set(mesh,buffer(mesh.points,gl.ARRAY_BUFFER,p.dynamic));
   if(!instances.has(roots))instances.set(roots,buffer(roots,gl.ARRAY_BUFFER,p.motor||p.meadow));
   layout(p.motor||p.town).forEach(([n,offset],i)=>{
     const instanced=i>2,slot=slots[i];
     gl.bindBuffer(gl.ARRAY_BUFFER,instanced?instances.get(roots):meshes.get(mesh));
     gl.enableVertexAttribArray(slot);
     gl.vertexAttribPointer(slot,n,gl.FLOAT,false,instanced?(p.motor||p.town?motorStride*4:24):44,4*offset);
     gl.vertexAttribDivisor(slot,instanced?1:0);
   });
   if(mesh.indices)buffer(mesh.indices,gl.ELEMENT_ARRAY_BUFFER);
   gl.bindVertexArray(null);
   return {p,vao,meadow:p.meadow?meadowView(p):null,near:p.name==='lakeReef'?roots.slice():null};
 };
 const batches=layers.map(p=>p.town&&p.near?{p}:upload(p));
 const render=(use,station,range,actor,cut,eye,dt,across,visible)=>{

   if(cut)return;
   const opacity=fade.update(actor.spine,eye,null,false,dt);
   sea.locate(actor.spine,eye,fade.nearest,actor.time*1000,p=>p[1]);
   use(shader);gl.disable(gl.CULL_FACE);
   gl.uniform1i(localSea,sea.active);
   meadow.update(station,across,range<1800,range);
   gl.uniform2fv(center,meadow.center);
   gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,leaves);gl.activeTexture(gl.TEXTURE0);
   gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,signs);gl.activeTexture(gl.TEXTURE0);
   const blend=gl.isEnabled(gl.BLEND);
   for(const batch of batches){
     if(batch.p.town&&!drawTown(batch.p,station,range,null,across))continue;
     if(!batch.vao)Object.assign(batch,upload(batch.p));
     const {p,vao,near}=batch;
     if(near){
       const at=fade.nearest;
       if(!at||range>100||p.internal)continue;
       if(batch.at!==at){
         batch.at=at;
         batch.count=nearReef(p,at,near);
         gl.bindBuffer(gl.ARRAY_BUFFER,instances.get(p.roots));
         if(batch.count)gl.bufferSubData(gl.ARRAY_BUFFER,0,near,0,batch.count*6);
       }
       if(!batch.count)continue;
     }
     if(!withinPatch(p,station,range)||p.count===0||p.instances===0)continue;
     if(batch.meadow){
       if(batch.meadow.update(visible)){
         batch.count=batch.meadow.count;
         if(batch.count){
           gl.bindBuffer(gl.ARRAY_BUFFER,instances.get(p.roots));
           gl.bufferSubData(gl.ARRAY_BUFFER,0,batch.meadow.data,0,batch.count*6);
         }
       }
       if(!batch.count)continue;
     }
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
     if(p.mesh.indices)gl.drawElementsInstanced(gl.TRIANGLES,p.mesh.indices.length,gl.UNSIGNED_INT,0,batch.count??p.instances??p.roots.length/6);
     else gl.drawArraysInstanced(gl.TRIANGLES,0,p.count??p.mesh.points.length/11,batch.count??p.instances??p.roots.length/6);
     if(water&&!blend)gl.disable(gl.BLEND);
   }
   const pending=drawWater(use,opacity,dt);
   gl.enable(gl.CULL_FACE);
   return fade.changing||pending;
 };
 return Object.assign(render,{sea});
}

export function gardenGlobe(C,context,model,uniforms,modelMatrix,boundingVolume,scene){
 const flow=hydraulics(model,deckSPH(model)),cars=addTraffic(model,flow);
 const shaderProgram=C.ShaderProgram.fromCache({context,vertexShaderSource:landVertex(true),
   fragmentShaderSource:landFragment(true),attributeLocations:attributes});
 const sheet=new C.Texture({context,source:{arrayBufferView:leafPixels(),width:1024,height:1024},
   flipY:true,sampler:new C.Sampler({minificationFilter:C.TextureMinificationFilter.LINEAR_MIPMAP_LINEAR})});
 sheet.generateMipmap();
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
 const meadow=meadows(dorsal(model)),center=new C.Cartesian2(-20000,0);
 const chart=dorsal(model);
 const signs=new C.Texture({context,source:townAtlas(chart),flipY:false,
   sampler:new C.Sampler({minificationFilter:C.TextureMinificationFilter.LINEAR_MIPMAP_LINEAR})});
 signs.generateMipmap();
 const cuts=chart&&(chart.cuts=harvest(chart,meadow));
 const layers=deckLayers(model).concat(meadow.layers),sea=globeSea(C,scene,layers);
 if(cuts)layers.push(cuts.batch);
 const uniformMap={...uniforms,meadowCenter:()=>center,localDeckSea:()=>sea.active,insideLake:()=>!!scene.diveDepth&&roomEye.x>0.,forestDeck:()=>coverTrees>=2,roomEye:()=>roomEye,townSheet:()=>signs,leafSheet:()=>sheet,waterTile:()=>tile};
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
 const upload=p=>{
   const {mesh,roots}=p;
   const tiles=mesh.tiles??(p.name.startsWith('Barrios')?districts(mesh):null);
   const plant=['trees','grass','understory','lakeReef'].includes(p.name);
   // Near and far trees share their original roots but need distinct
   // instance buffers when showing both levels at street height.
   const instances=plant?roots.slice():roots;
   const indexBuffer=mesh.indices?C.Buffer.createIndexBuffer({context,usage:C.BufferUsage.STATIC_DRAW,
     typedArray:mesh.indices,indexDatatype:C.IndexDatatype.UNSIGNED_INT}):undefined;
   const vertexArray=new C.VertexArray({context,indexBuffer,attributes:layout(p.motor||p.town||p.fragments).map(([n,offset],index)=>({
     index,vertexBuffer:buffer(index>2?instances:mesh.points,index>2?p.motor||plant||p.meadow||p.fragments:p.dynamic),componentDatatype:C.ComponentDatatype.FLOAT,
     componentsPerAttribute:n,offsetInBytes:offset*4,strideInBytes:index>2?(p.motor||p.town||p.fragments?motorStride*4:24):44,instanceDivisor:index>2?1:0}))});
   const cmd=new C.DrawCommand({vertexArray,shaderProgram,uniformMap:{...uniformMap,treeBatch:()=>p.name==='trees'},modelMatrix,boundingVolume,renderState:isWater(p)?waterState:plant?plantState:renderState,
     pass:C.Pass.OPAQUE,count:indexBuffer?mesh.indices.length:mesh.points.length/11,instanceCount:p.town?p.instances:roots.length/6});
   return {p,cmd,tiles,runs:[],meadow:p.meadow?meadowView(p):null,plants:plant?instances:null,x:Infinity,y:Infinity,z:Infinity};
 };
 // Interior instance buffers are uploaded only for districts reached
 // by this camera. Their compact collision index stays available on CPU.
 const batches=layers.map(p=>p.town&&p.near?{p}:upload(p));
 return {
   island:{source:landVertex(true),attributes,draws:batches.filter(({p})=>p.name!=='lakeReef'&&!p.meadow&&!p.fragments&&castsIsland(p)).map(b=>b.cmd)},
   flow,cars,sea,fade:deckFade(layers),
   draw(list,station,distance,q,visible,exterior,dt=0){
     C.Cartesian3.fromElements(q?.x??-20000,q?.y??0,q?.z??0,roomEye);
     coverTrees=0;
     if(distance>52000)return;
     const focus=q??exterior;
     meadow.update(focus?.x??station,focus?.z??0,!!focus&&!focus.inside&&!focus.flank,
       q?distance:exterior?.clearance??distance);
     cuts?.update(dt,focus);
     center.x=meadow.center[0];center.y=meadow.center[1];
     for(const batch of batches){
       if(batch.p.town&&!drawTown(batch.p,station,distance,q))continue;
       if(!batch.cmd)Object.assign(batch,upload(batch.p));
       const {p,cmd,plants,tiles,runs}=batch;
       if(p.count===0||p.instances===0)continue;
       if(batch.meadow){
         if(batch.meadow.update(visible)){
           cmd.instanceCount=batch.meadow.count;
           if(cmd.instanceCount)buffers.get(p.roots).copyFromArrayView(batch.meadow.data.subarray(0,cmd.instanceCount*6));
         }
         if(!cmd.instanceCount)continue;
       }else if(p.fragments&&p.uploaded!==p.revision){
         cmd.instanceCount=p.instances;
         buffers.get(p.roots).copyFromArrayView(p.roots.subarray(0,p.instances*motorStride));
         p.uploaded=p.revision;
       }
       if(visible&&tiles){
         let i=0;
         visibleDistricts(tiles,visible,(offset,count)=>{
           const run=runs[i++]??=C.DrawCommand.shallowClone(cmd);
           run.offset=offset;run.count=count;list.push(run);
         });
         continue;
       }
       if(p.name==='lakeReef'&&(!q||distance>p.until||(!p.internal&&(q.y<810||q.y>1040))))continue;
       if(q&&plants){
         const reef=p.name==='lakeReef';
         if(batch.change!==p.change||(batch.x-q.x)**2+(batch.z-q.z)**2+(reef?(batch.y-q.y)**2:0)>=18**2){
           batch.change=p.change;batch.y=q.y;
           batch.x=q.x;batch.z=q.z;
           cmd.instanceCount=(reef?nearReef:localPlants)(p,q,plants);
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
   },
   destroy(){
     for(const {cmd} of batches)cmd?.vertexArray.destroy();
     sea.destroy();shaderProgram.destroy();tile.destroy();sheet.destroy();signs.destroy();
   }
 };
}
