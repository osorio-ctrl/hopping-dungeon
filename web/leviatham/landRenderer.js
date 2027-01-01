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
import {spillTexture} from './spill.js';
import {attributes,landVertex,landFragment} from './landMaterial.js';
import {withinPatch} from './landscape.js';

// [position, tint/material, normal or leaf card] plus [root/scale, yaw/pin].
// Non-vehicle draws alias the unused axes to the root to keep attribute
// locations consistent on WebGL and Cesium without padding the plant data.
export const translucentWater=p=>[5,30,32].includes(p.mesh.points[6])||p.name==='displacement'||p.name==='overflow';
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
   if(kind===4){
     const mesh=chart?.sheetsByMesh.get(p.mesh)??p.mesh;
     return p.roots[5]<0&&mesh.indices?[{...p,mesh,count:mesh.indices.length}]:[];
   }
   if(kind===5||p.name==='jet'||p.name==='falls')return [];
   return [p];
 }).concat(chart?.reef??[],chart?(chart.town??londonDeck(chart)).layers:[]);
}
const layout=motor=>[[3,0],[4,3],[4,7],[4,0],[motor?4:2,4],[3,motor?8:0],[3,motor?11:0]];

// One atlas shared by all addresses. Gutters keep distant signs from
// leaking colour into neighbouring masonry mip levels.
function townAtlas(chart){
 const canvas=document.createElement('canvas');
 const tiles=chart?(chart.town??londonDeck(chart)).tiles:[];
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
     const water=translucentWater(p);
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
 const flow=hydraulics(model,deckSPH(model,true)),cars=addTraffic(model,flow);
 const shaderProgram=C.ShaderProgram.fromCache({context,vertexShaderSource:landVertex(true),
   fragmentShaderSource:landFragment(true),attributeLocations:attributes});
 // Constant material per batch lets ANGLE remove unused vehicle, water
 // and foliage branches from the most frequently executed vertex shaders.
 const programs=new Map();
 function program(p){
   if(!p.meadow&&!p.town)return shaderProgram;
   const kind=p.town?34:p.mesh.points[6];
   if(!programs.has(kind))programs.set(kind,C.ShaderProgram.fromCache({context,
     vertexShaderSource:landVertex(true,kind),fragmentShaderSource:landFragment(true,kind),attributeLocations:attributes}));
   return programs.get(kind);
 }
 const sheet=new C.Texture({context,source:{arrayBufferView:leafPixels(),width:1024,height:1024},
   flipY:true,sampler:new C.Sampler({minificationFilter:C.TextureMinificationFilter.LINEAR_MIPMAP_LINEAR})});
 sheet.generateMipmap();
 const tile=spillTexture(C,context);
 const roomEye=new C.Cartesian3(-20000,0,0);
 const meadow=meadows(dorsal(model)),center=new C.Cartesian2(-20000,0);
 const chart=dorsal(model);
 const signs=new C.Texture({context,source:townAtlas(chart),flipY:false,
   sampler:new C.Sampler({minificationFilter:C.TextureMinificationFilter.LINEAR_MIPMAP_LINEAR})});
 signs.generateMipmap();
 const cuts=chart&&(chart.cuts=harvest(chart,meadow));
 const layers=deckLayers(model).concat(meadow.layers),sea=globeSea(C,scene,layers);
 if(cuts)layers.push(cuts.batch);
 let wet=0;
 const uniformMap={...uniforms,flatCity:()=>scene.level==='inside',deckDamp:()=>wet,deckWind:()=>scene.globe.material.uniforms.airWind,meadowCenter:()=>center,localDeckSea:()=>sea.active,insideLake:()=>!!scene.diveDepth&&roomEye.x>0.,roomEye:()=>roomEye,townSheet:()=>signs,leafSheet:()=>sheet,waterTile:()=>tile};
 const renderState=C.RenderState.fromCache({depthTest:{enabled:true},depthMask:true,cull:{enabled:false}});
 // Meadow solids use site.xzy, so their outward winding is reversed.
 const terrainState=C.RenderState.fromCache({depthTest:{enabled:true},depthMask:true,cull:{enabled:true}});
 const solidState=C.RenderState.fromCache({depthTest:{enabled:true},depthMask:true,cull:{enabled:true,face:C.CullFace.FRONT},...foliageStencil(C)});
 const plantState=C.RenderState.fromCache({depthTest:{enabled:true},depthMask:true,cull:{enabled:false},...foliageStencil(C)});
 // The distant lake is a continuous surface. Give it a depth sample
 // before drawing the skin, town and atmosphere. Spray stays translucent.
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
   const cmd=new C.DrawCommand({vertexArray,shaderProgram:program(p),uniformMap,modelMatrix,boundingVolume,renderState:translucentWater(p)?waterState:p.meadow&&mesh.points[6]===35?terrainState:p.meadow&&mesh.solids?solidState:plant?plantState:renderState,
     pass:C.Pass.OPAQUE,count:indexBuffer?mesh.indices.length:mesh.points.length/11,instanceCount:p.town?p.instances:roots.length/6});
   let caps;
   if(p.meadow&&mesh.points[6]===35&&!p.caps){
     const indices=new Uint32Array([...mesh.indices.slice(12,18),...mesh.indices.slice(24,30)]);
     caps=upload({...p,caps:true,roots:new Float32Array(roots.length),mesh:{points:mesh.points.slice(),indices}});
   }
   return {p,cmd,tiles,runs:[],caps,meadow:p.meadow&&!p.caps?meadowView(p,caps?.p.roots):null,plants:plant?instances:null,x:Infinity,y:Infinity,z:Infinity};
 };
 // Interior instance buffers are uploaded only for districts reached
 // by this camera. Their compact collision index stays available on CPU.
 const batches=layers.map(p=>p.town&&p.near?{p}:upload(p));
 // Submit the original island underside inside the hull, without any
 // exterior foliage, water, props or crowd batches.
 // Fill near depth first to avoid shading the buried survey and distant hills.
 const onBack=[...batches.filter(b=>b.p.meadow&&b.p.mesh.points[6]===35),
   ...batches.filter(b=>!b.p.meadow||b.p.mesh.points[6]!==35)];
 const rock=batches.find(b=>b.p.mesh===chart?.mesh);
 let local=null,localView=[],localZone,localDatum,worker,busy=false,ready,current,failed=false;
 // Generate heights, vegetation and culling batches off the main thread.
 // Retain the previous complete neighbourhood until its replacement arrives.
 scene.preloadMarket=()=>{
   if(busy||ready||current||failed)return;
   stream({chart:{datum:-383.7,layer:-384,zone:'plaza'}},{x:4600,z:-712},17);
 };
 function stream(v,q,range){
   const x=Math.round(q.x/16)*16,z=Math.round(q.z/16)*16,y=v.chart.datum,wide=range>340;
   const key=[x,z,v.chart.layer,+wide].join('/');
   if(!worker&&!failed){
     try{
       worker=new Worker(new URL('./v7/land-worker.js?v=176',import.meta.url),{type:'module'});
       worker.onmessage=e=>{ready=e.data;busy=false};
       worker.onerror=()=>{worker.terminate();worker=null;failed=true;busy=false};
     }catch{failed=true}
   }
   if(failed)return false;
   if(ready){
     if(Math.abs(ready.x-x)<96&&Math.abs(ready.z-z)<96&&ready.key.split('/')[2]===String(v.chart.layer)){
       ready.layers.forEach((l,i)=>{
         const b=localView[i];b.p.instances=l.packed.length/6;b.p.revision++;b.meadow.restore(l);
       });
       current=ready.key;center.x=ready.x;center.y=ready.z;
     }
     ready=null;
   }
   if(!busy&&current!==key){busy=true;worker.postMessage({x,y,z,wide,key,zone:v.chart.zone})}
   v.terrainReady=!!current&&Math.abs(center.x-x)<320&&Math.abs(center.y-z)<320&&current.split('/')[2]===String(v.chart.layer);
   if(v.terrainReady){v.terrainX=center.x;v.terrainZ=center.y}
   return true;
 }
 return {
   island:{source:landVertex(true),attributes,draws:batches.filter(({p})=>p.name!=='lakeReef'&&!p.meadow&&!p.fragments&&castsIsland(p)).map(b=>b.cmd)},
   warmup:()=>Array.from(new Map(batches.filter(b=>b.cmd&&(b.p.meadow||b.p.town)).map(b=>[b.cmd.shaderProgram,b.cmd])).values()),
   flow,cars,sea,fade:deckFade(layers),
   draw(list,station,distance,q,visible,exterior,dt=0){
     C.Cartesian3.fromElements(q?.x??-20000,q?.y??0,q?.z??0,roomEye);
     if(distance>52000)return;
     const focus=q??exterior;
     if(q&&scene.level==='back'){
       wet=q.waterColumn>1?1:Math.max(0,wet-dt/20);
       if(visible&&scene.diveDepth>10&&distance<100){
         // The underwater pass already attenuates beyond this envelope.
         const frustum=visible,limit=150+distance;
         visible=(x,y,z,r)=>Math.abs(x-q.x)<=limit+r&&Math.abs(z-q.z)<=limit+r&&frustum(x,y,z,r);
       }
     }else wet=0;
     if(q?.v7&&!local){local=meadows(q.v7.chart);localView=local.layers.map(upload)}
     const active=q?.v7?local:meadow;
     if(q?.v7?.chart.outdoor&&stream(q.v7,q,distance)){
       if(!q.v7.terrainReady)return;
       // Full terraced columns keep their sides. Co-planar surfaces
       // need only the upward (+Y) quad of the shared cube.
       for(const b of localView)if(b.caps){b.caps.cmd.count=6;b.caps.cmd.offset=6}
     }else{
     if(q?.v7){current=null;q.v7.terrainReady=true;for(const b of localView)if(b.caps){b.caps.cmd.count=12;b.caps.cmd.offset=0}}
     if(q?.v7&&(localZone!==q.v7.chart.zone||Math.abs(localDatum-q.v7.chart.datum)>4)){
       localZone=q.v7.chart.zone;localDatum=q.v7.chart.datum;
       local.update(0,0,false);
     }
     active.update(focus?.x??station,focus?.z??0,!!focus&&(!focus.inside||q?.v7?.column)&&!focus.flank,
       q?.v7?.column?Math.max(distance,Math.abs(q.y-q.v7.datum)):q?distance:exterior?.clearance??distance);
     if(!q?.v7)cuts?.update(dt,focus);
     center.x=active.center[0];center.y=active.center[1];
     }
     if(q?.v7&&scene.level!=='inside'&&rock?.cmd)list.push(rock.cmd);
     for(const batch of q?.v7?localView:q&&scene.level==='back'?onBack:batches){
       if(batch.p.town&&!drawTown(batch.p,station,distance,q))continue;
       const district=batch.p.district;
       if(visible&&district&&!visible(district.x,district.y,district.z,Math.max(180,batch.p.reach*2.5)))continue;
       if(!batch.cmd)Object.assign(batch,upload(batch.p));
       const {p,cmd,plants,tiles,runs}=batch;
       if(p.count===0||p.instances===0)continue;
       if(batch.meadow){
         const refreshed=batch.meadow.update(visible,q);
         if(q?.v7&&scene.level==='inside'){
           cmd.modelMatrix=C.Matrix4.multiplyByTranslation(q.frame,new C.Cartesian3(-q.x,q.z,-q.y-q.treeLift),cmd._flat??=new C.Matrix4());
           if(batch.caps)batch.caps.cmd.modelMatrix=cmd.modelMatrix;
         }
         if(batch.caps&&batch.meadow.capCount){
           const {cmd:flat,p:layer}=batch.caps;
           if(refreshed){
             flat.instanceCount=batch.meadow.capCount;
             buffers.get(layer.roots).copyFromArrayView(layer.roots.subarray(0,flat.instanceCount*6));
           }
           list.push(flat);
         }
         if(refreshed){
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
       if(p.name==='lakeReef'&&(!q||p.internal&&!q.inside||distance>p.until||(!p.internal&&(q.y<810||q.y>1040))))continue;
       if(q&&plants){
         const reef=p.name==='lakeReef';
         if(batch.change!==p.change||(batch.x-q.x)**2+(batch.z-q.z)**2+(reef?(batch.y-q.y)**2:0)>=18**2){
           batch.change=p.change;batch.y=q.y;
           batch.x=q.x;batch.z=q.z;
           cmd.instanceCount=(reef?nearReef:localPlants)(p,q,plants);
           if(cmd.instanceCount)buffers.get(plants).copyFromArrayView(plants.subarray(0,cmd.instanceCount*6));
         }
         if(!cmd.instanceCount)continue;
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
     delete scene.preloadMarket;worker?.terminate();for(const {cmd,caps} of [...batches,...(localView??[])]){cmd?.vertexArray.destroy();caps?.cmd.vertexArray.destroy()}
     flow.deck?.destroy();sea.destroy();for(const s of programs.values())s.destroy();shaderProgram.destroy();tile.destroy();sheet.destroy();signs.destroy();
   }
 };
}
