import {gameStore} from '../saves.js';
import {drop} from '../items/yields.js';
import {gustUniforms} from '../weather/gust-map.js';
import {shoots} from './shoots.js';
import {bendGrass,uploadTilts,visitStems} from './contact.js';
import {brushMap} from '../flora/contact.js';
import {corners as boxCorners} from '../blocks.js';
import {offset} from '../magic/coordinates.js';
import {shadeMap} from '../mage/shadows.js';
import {foliageStencil,apertureMap} from '../mage/visibility.js';
import {plantUniforms} from '../magic/surface.js';
import {visibleRoots,reusable,meadowBands,patchDetail,markPioneers} from './visibility.js';
import {traceHorizon,grassPlan,surfaceHeight} from './horizon.js';
// Beyond the Last Dawn's nested grass sampling on a read-only Cesium globe.
// Instance buffers and textures are independent of the heightmap provider.
import {CHUNK_SIZE as S,CELLS,CELL_SIZE} from './grassGrid.js';
import {plantBuffer} from './plants.js';
import {createGrassNoise} from './noise.js';
import {createGrassTextures} from './atlas.js';
import {vertexShaderSource,fragmentShaderSource} from './material.js';
import {clamp} from '../world.js';

const smooth=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const attributes={corner:0,grassRoot:1,grassSize:2,groundNormal:3,grassInfo:4,stemTilt:5};
const rad=Math.PI/180;
export function grassLayer(C,scene,mobile,shift,inLake,field,runoff){
  const {context,globe}=scene;
  const key='hd.grass.cuts.1';
  let scars=[],pendingSave=false;
  function saveCuts(){
    if(!pendingSave)return;
    pendingSave=false;
    try{gameStore().setItem(key,JSON.stringify(scars))}catch{}
  }
  try{scars=JSON.parse(gameStore().getItem(key)||'[]').slice(-384)}catch{}
  const chunks=new Map(),player=new C.Cartesian3(),view=new C.Cartesian3();
  const info={submitted:0,pending:0,instances:0,chunks:0,rays:0,margin:0,planned:0,horizon:0};
  const material=globe.material,bands=meadowBands(mobile),reach=bands[3];
  const distances=new C.Cartesian4(...bands);
  const uploadBudget=mobile?.85:1.15;
  let queue=[],lastScan=-Infinity,previousHeading=0,previousFov=0;
  const lastPlayer=new C.Cartesian3(),lastView=new C.Cartesian3();
  let anchorPoint,frame,inverse,noise,atlas,wind,shader,uniformMap;
  let seconds=0,visibility=0,enabled=false,settled=false,epoch=0;
  const work=new C.Cartographic(),point=new C.Cartesian3();
  let corners,indices,worker,sequence=0;
  const tasks=new Map(),waiting=new Map();
  const pool=new C.Cartesian3();
  let current,mapBytes,revision=-1,lastFlow,lastUpload=-Infinity;
  function flowAtRoots(lon,lat,t){
    const water=runoff?.();
    pool.z=0;
    if(!water?.active)return;
    const {nx,dx,h,ice,u,v,low,high}=water.grid;
    const [x,y]=offset(water.anchor,{lon,lat});
    if(Math.max(Math.abs(x),Math.abs(y))>nx*dx)return;
    if(revision!==water.revision&&(lastFlow!==water.anchor||t-lastUpload>50)){
      mapBytes??=new Uint8Array(nx*nx*4);
      mapBytes.fill(0);
      for(let i=low;i<high;i++){
        if(h[i]<.001||ice[i]>.02)continue;
        const j=i*4;
        mapBytes[j]=clamp(128+u[i]*16,0,255);
        mapBytes[j+1]=clamp(128+v[i]*16,0,255);
        mapBytes[j+2]=Math.min(255,255*Math.sqrt(h[i]));
        mapBytes[j+3]=255;
      }
      const source={arrayBufferView:mapBytes,width:nx,height:nx};
      if(current)current.copyFrom({source});
      else current=new C.Texture({context,source,flipY:false});
      revision=water.revision;lastUpload=t;lastFlow=water.anchor;
    }
    C.Cartesian3.fromElements(x,y,1/(nx*dx),pool);
  }
  const ready=createGrassTextures().then(image=>{
    noise=createGrassNoise(187);
    const {vertices,order}=shoots();
    // One opaque, camera-facing rectangle in distant patches. Adjacent
    // roots still share the same wind field, pigments and magic response.
    const strip=boxCorners(0,0,.36,.36,0,.72);
    for(const i of [0,1,5,4])vertices.push(...strip[i],6);
    order.push(16,17,18,16,18,19);
    indices=C.Buffer.createIndexBuffer({context,usage:C.BufferUsage.STATIC_DRAW,
      typedArray:new Uint16Array(order),indexDatatype:C.IndexDatatype.UNSIGNED_SHORT});
    indices.vertexArrayDestroyable=false;
    corners=C.Buffer.createVertexBuffer({context,usage:C.BufferUsage.STATIC_DRAW,
      typedArray:new Float32Array(vertices)});
    corners.vertexArrayDestroyable=false;
    try{
      const url=globalThis.HD_WORKERS?.['grass-worker.js']??'./grass/grass-worker.js';
      worker=new Worker(url,{type:'module'});
      worker.onmessage=({data:{id,values}})=>{
        const c=tasks.get(id);
        if(c)c.values=values;
      };
      worker.onerror=event=>{
        event.preventDefault();
        worker.terminate();
        worker=null;
        // Heights were cloned, so even the interrupted jobs can be retried.
        for(const c of tasks.values())c.values??=plantBuffer(c.patch,noise);
      };
    }catch{worker=null;}
    const texture=(pixels,width,height,sampler)=>new C.Texture({context,flipY:false,sampler,
      source:{arrayBufferView:pixels,width,height}});
    wind=texture(noise.pixels,noise.resolution,noise.resolution,
      new C.Sampler({wrapS:C.TextureWrap.REPEAT,wrapT:C.TextureWrap.REPEAT}));
    atlas=texture(image.pixels,image.width,image.height,new C.Sampler({
      minificationFilter:C.TextureMinificationFilter.LINEAR_MIPMAP_LINEAR}));
    atlas.generateMipmap();
    material.uniforms.tuftAtlas=atlas;
    shader=C.ShaderProgram.fromCache({context,vertexShaderSource,fragmentShaderSource,attributeLocations:attributes});
    uniformMap={...gustUniforms(scene),...shadeMap(material.uniforms),...plantUniforms(material.uniforms),airWind:()=>material.uniforms.airWind,airShift:()=>shift,localMap:()=>material.uniforms.localMap,
      ...apertureMap(scene),...brushMap(scene),
      grassNoise:()=>wind,pool:()=>pool,currentMap:()=>current||context.defaultTexture,player:()=>player,viewPos:()=>view,
      sunWorld:()=>material.uniforms.sunWorld,
      surfaceAtlas:()=>material._textures.atlas??context.defaultTexture,
      seconds:()=>seconds,visibility:()=>visibility,grassBands:()=>distances};
  });
  const renderState=C.RenderState.fromCache({...foliageStencil(C),depthTest:{enabled:true},depthMask:true,cull:{enabled:false}});
  function remove(key){
    const chunk=chunks.get(key);
    if(chunk.draw){
      info.instances-=chunk.roots.length/11;
      chunk.draw.vertexArray.destroy();
    }
    chunks.delete(key);
    info.chunks=chunks.size;
  }
  function clear(){
    tasks.clear();waiting.clear();
    info.pending=0;
    for(const key of chunks.keys())remove(key);
  }
  function command(c,instances,old){
    if(!instances.length)return null;
    const count=instances.length/11;
    const born=old?.draw?old.born:seconds;
    c.born=born;
    info.instances+=count;
    c.roots=instances;
    if(old?.draw&&old.tier===c.tier&&old.buffer.sizeInBytes>=instances.byteLength){
      c.buffer=old.buffer;c.tiltBuffer=old.tiltBuffer;c.tiltDirty=true;
      const draw=old.draw;
      draw.instanceCount=count;
      draw.boundingVolume=c.bounds;
      return draw;
    }
    const floats=C.ComponentDatatype.FLOAT;
    const vertexBuffer=c.buffer=C.Buffer.createVertexBuffer({context,
      sizeInBytes:instances.byteLength,usage:C.BufferUsage.DYNAMIC_DRAW});
    const attrs=[{index:0,vertexBuffer:corners,componentsPerAttribute:4,componentDatatype:floats}];
    let offset=0;
    for(const size of [3,2,3,3]){
      attrs.push({index:attrs.length,vertexBuffer,componentsPerAttribute:size,componentDatatype:floats,
        offsetInBytes:offset,strideInBytes:44,instanceDivisor:1});
      offset+=4*size;
    }
    c.tiltBuffer=C.Buffer.createVertexBuffer({context,sizeInBytes:count*2,usage:C.BufferUsage.DYNAMIC_DRAW});
    attrs.push({index:5,vertexBuffer:c.tiltBuffer,componentsPerAttribute:2,componentDatatype:C.ComponentDatatype.BYTE,
      normalize:true,strideInBytes:2,instanceDivisor:1});
    const vertexArray=new C.VertexArray({context,indexBuffer:indices,attributes:attrs});
    return new C.DrawCommand({vertexArray,instanceCount:count,count:6,offset:60,
      modelMatrix:frame,primitiveType:C.PrimitiveType.TRIANGLES,
      shaderProgram:shader,uniformMap:{...uniformMap,growth:()=>smooth(seconds-born,0,.62)},
      renderState,pass:C.Pass.OPAQUE,boundingVolume:c.bounds});
  }
  // Cache one-metre surface samples, interpolating the base of each plant.
  function ground(x,y,continuous=false){
    C.Cartesian3.fromElements(x,y,0,point);
    C.Matrix4.multiplyByPoint(frame,point,point);
    C.Cartographic.fromCartesian(point,C.Ellipsoid.WGS84,work);
    if(inLake(work.longitude/rad,work.latitude/rad))return NaN;
    const h=surfaceHeight(C,globe,work,false,continuous);
    // Transform elevation back to tangent height, including Earth's curvature.
    return Number.isFinite(h)?h-work.height:NaN;
  }
  function prepare(c){
    const {i:cx,j:cy,tier}=c;
    const spacing=tier===0?4:tier===1?2:1;
    const x0=cx*S,y0=cy*S,side=S/spacing+1,heights=new Float64Array(side*side);
    let low=Infinity,high=-Infinity;
    for(let j=0;j<side;j++)for(let i=0;i<side;i++){
      // Test the underlying slope, not the risers between voxel treads.
      // Project accepted blades onto the visible steps after sampling.
      const h=ground(x0+i*spacing,y0+j*spacing,true);
      heights[j*side+i]=h;
      if(Number.isFinite(h)){low=Math.min(low,h);high=Math.max(high,h);}
    }
    // A global tile-load event need not mean that this patch changed.
    // Matching samples preserve the existing roots, visibility and GPU data.
    const old=chunks.get(c.key);
    if(old&&old.tier===tier&&old.sparse===c.sparse&&
       heights.every((h,i)=>Object.is(h,old.heights[i]))){
      old.epoch=c.epoch;
      return;
    }
    c.heights=heights;
    if(high<1.4||low>2950||Math.abs(work.latitude)>rad*71.1)return null;
    c.mid=(low+high)/2;
    const center=C.Matrix4.multiplyByPoint(frame,new C.Cartesian3(x0+S/2,y0+S/2,c.mid),new C.Cartesian3());
    c.bounds=new C.BoundingSphere(center,Math.hypot(S*.71,(high-low)/2)+2);
    const patch={cx,cy,tier,heights,sparse:c.sparse};
    if(!worker)return plantBuffer(patch,noise);
    c.patch=patch;
    const id=++sequence;
    waiting.set(c.key,c);tasks.set(id,c);
    worker.postMessage({id,patch});
  }
  function clip(c,local,r,emit){
    const d=r+.08;
    if(!c?.roots||Math.abs(local.x-c.x)>S*.5+d||Math.abs(local.y-c.y)>S*.5+d)return 0;
    const a=c.roots;
    let count=0;
    visitStems(c,Math.floor(local.x-d),Math.floor(local.y-d),Math.floor(local.x+d),Math.floor(local.y+d),i=>{
      const z=local.z-a[i+2],span=r+Math.min(.08,a[i+3]*.16);
      if(z< -r||z>a[i+4]+r||a[i+4]<=0||(a[i]-local.x)**2+(a[i+1]-local.y)**2>span*span)return;
      const left=Math.max(0,Math.floor((z-r)*16)/16);
      if(left>=a[i+4])return;
      if(emit&&count<4)scene.fragment?.(emit,.058,0x81ae38,[1,0,2]);
      a[i+4]=left;
      if(left===0){a[i+3]=0;a[i+7]=-1}
      count++;
    });
    if(count)c.selection=null;
    return count;
  }
  const localCut=q=>C.Matrix4.multiplyByPoint(inverse,C.Cartesian3.fromDegrees(q.lon,q.lat,q.z),new C.Cartesian3());
  function strike(q,r,weapon){
    if(!enabled||!inverse)return false;
    const radius=Math.max(r,weapon==='arrow'?.09:.26),p=localCut(q);
    let count=0;
    const d=radius+.08;
    if(!Number.isFinite(p.x+p.y+p.z+d))return false;
    for(let j=Math.floor((p.y-d)/S);j<=Math.floor((p.y+d)/S);j++)
    for(let i=Math.floor((p.x-d)/S);i<=Math.floor((p.x+d)/S);i++)
      count+=clip(chunks.get(i+'/'+j),p,radius,q);
    if(!count)return false;
    drop(q,'grass',1,'turf');
    scars.push({lon:q.lon,lat:q.lat,z:q.z,r:radius});
    if(scars.length>384)scars.shift();
    // One write for all substeps of all weapons in this frame.
    if(!pendingSave){pendingSave=true;queueMicrotask(saveCuts)}
    return true;
  }
  field.grassStrike=strike;
  function install(c,values){
    const old=chunks.get(c.key);
    if(old?.draw)info.instances-=old.roots.length/11;
    // The sampler uses a smooth 1 m stencil to reject steep slopes.
    // Put nearby roots on their actual tread after that calculation.
    if(values)for(let i=c.sampled||0;i<values.length;i+=11){
      const h=ground(values[i],values[i+1]);
      if(Number.isFinite(h))values[i+2]=h-.032;
    }
    if(values)markPioneers(values,c.i*S,c.j*S,CELL_SIZE);
    c.draw=values?command(c,values,old):null;
    if(c.draw)for(const q of scars)clip(c,localCut(q),q.r);
    if(old?.draw&&old.draw!==c.draw)old.draw.vertexArray.destroy();
    delete c.patch;
    delete c.values;
    chunks.set(c.key,c);
  }
  function scan(heading,t){
    const f=scene.camera.frustum;
    const fov=2*Math.atan(Math.tan(f.fovy/2)*f.aspectRatio);
    const profile=traceHorizon(view,heading,fov,ground,mobile,reach+Math.hypot(view.x-player.x,view.y-player.y)+35);
    info.rays=profile.samples;
    info.horizon=Math.round(profile.furthest);
    const plan=grassPlan(player,profile,mobile,S,reach);
    info.planned=plan.length;
    info.margin=plan.filter(c=>c.zone==='margin').length;
    // Keep the previous view warm. Releasing old lateral patches only after
    // crossing a distance guard prevents churn when the player turns around.
    for(const [key,c] of chunks){
      if(Math.hypot(c.x-player.x,c.y-player.y)>reach+40)remove(key);
    }
    queue=[];
    for(const c of plan){
      const old=chunks.get(c.key);
      const {tier,sparse}=patchDetail(c.d,bands,old);
      const pending=waiting.get(c.key);
      if(pending&&pending.epoch===epoch&&pending.tier===tier&&pending.sparse===sparse)continue;
      if(pending)waiting.delete(c.key);
      if(old&&old.tier===tier&&old.epoch===epoch&&old.sparse===sparse)continue;
      queue.push({...c,tier,epoch,sparse});
    }
    lastScan=t;previousHeading=heading;previousFov=fov;
    C.Cartesian3.clone(player,lastPlayer);
    C.Cartesian3.clone(view,lastView);
  }
  function tick({lon,lat,range,heading,follow},height,t){
    // Combat can point the camera independently of the player's heading.
    heading=follow?.heading??heading;
    seconds=t/1000;
    material.uniforms.grassTime=seconds;
    visibility=(1-smooth(range,65,125))*material.uniforms.meadows;
    // Warm actual cards while descending, before they are large enough to see.
    const warm=Math.abs(lat)<71&&range<145&&!!shader&&height<3100&&height>.2;
    enabled=warm&&visibility>0;
    if(!warm){
      if(chunks.size||tasks.size)clear();
      lastScan=-Infinity;queue=[];
      return;
    }
    flowAtRoots(lon,lat,t);
    const pos=C.Cartesian3.fromDegrees(lon,lat,height);
    if(!anchorPoint||C.Cartesian3.distance(pos,anchorPoint)>1500){
      clear();
      lastScan=-Infinity;
      anchorPoint=pos;
      const origin=C.Cartesian3.fromDegrees(Math.round(lon*500)/500,Math.round(lat*500)/500,0);
      frame=C.Transforms.eastNorthUpToFixedFrame(origin);
      inverse=C.Matrix4.inverseTransformation(frame,new C.Matrix4());
    }
    C.Matrix4.multiplyByPoint(inverse,pos,player);
    C.Matrix4.multiplyByPoint(inverse,scene.camera.positionWC,view);
    const refined=globe.tilesLoaded&&!settled;
    settled=globe.tilesLoaded;
    const heightChanged=Math.abs(player.z-lastPlayer.z)>1.5&&
      Math.hypot(player.x-lastPlayer.x,player.y-lastPlayer.y)<1;
    const moved=C.Cartesian3.distance(player,lastPlayer)>3||C.Cartesian3.distance(view,lastView)>6;
    const turning=Math.abs(heading-previousHeading)>.08;
    const f=scene.camera.frustum;
    const resized=previousFov!==2*Math.atan(Math.tan(f.fovy/2)*f.aspectRatio);
    if(lastScan===-Infinity||refined||(!settled&&t-lastScan>1200)||
       ((heightChanged||moved||turning||resized)&&t-lastScan>100)){
      if(refined||heightChanged)epoch++;
      scan(heading,t);
    }
    const start=performance.now();
    // Limit the worker backlog and GPU uploads, retaining the previous
    // density until the replacement is ready. Ignore obsolete epochs.
    for(const [id,c] of tasks){
      if(!c.values)break;
      if(c.epoch===epoch&&waiting.get(c.key)===c){
        const a=c.values;
        let i=c.sampled||0;
        for(;i<a.length;i+=11){
          if(i%704===0&&performance.now()-start>uploadBudget)break;
          const h=ground(a[i],a[i+1]);
          if(Number.isFinite(h))a[i+2]=h-.032;
        }
        c.sampled=i;
        if(i<a.length)break;
      }
      tasks.delete(id);
      if(waiting.get(c.key)!==c)continue;
      waiting.delete(c.key);
      if(c.epoch===epoch&&Math.hypot(c.x-player.x,c.y-player.y)<=reach+40)install(c,c.values);
      if(performance.now()-start>uploadBudget)break;
    }
    while(queue.length&&tasks.size<8&&performance.now()-start<=uploadBudget){
      const c=queue.shift(),values=prepare(c);
      if(values!==undefined)install(c,values);
    }
    info.pending=tasks.size+queue.length;
    info.chunks=chunks.size;
  }
  const localPlanes=[],transpose=new C.Matrix4();
  const packed=new Float32Array(CELLS*CELLS*11);
  function compact(c){
    if(reusable(c,player,localPlanes)&&(!c.stems?.size||c.slots))return uploadTilts(c);
    if(c.stems?.size){c.slots??=new Int32Array(c.roots.length/11);c.tiltDirty=true}
    const length=visibleRoots(c.roots,player,reach,localPlanes,packed,3,c.slots,bands);
    c.selection??=[];
    for(let i=0;i<localPlanes.length;i++)
      c.selection[i]=C.Cartesian4.clone(localPlanes[i],c.selection[i]);
    c.px=player.x;c.py=player.y;
    if(length)c.buffer.copyFromArrayView(packed.subarray(0,length));
    c.draw.instanceCount=length/11;
    uploadTilts(c);
  }
  let destroyed=false;
  scene.primitives.add({
    isDestroyed(){return destroyed;},
    update(state){
      if(!state.passes.render)return;
      info.submitted=0;
      if(!enabled||scene.onLeviathan)return;
      // Transform just the four side planes to the same ENU frame as the roots.
      C.Matrix4.transpose(frame,transpose);
      const planes=state.cullingVolume.planes;
      for(let i=0;i<4;i++){
        localPlanes[i]??=new C.Cartesian4();
        C.Matrix4.multiplyByVector(transpose,planes[i],localPlanes[i]);
      }
      for(const c of chunks.values()){
        if(!c.draw)continue;
        const nearest=Math.hypot(c.x-player.x,c.y-player.y)-S*Math.SQRT1_2;
        if(nearest>reach)continue;
        if(state.cullingVolume.computeVisibility(c.bounds)===C.Intersect.OUTSIDE)continue;
        compact(c);
        if(!c.draw.instanceCount)continue;
        // Swap indices only once every plant in this patch has finished
        // the shader transition. Use live distance even during a worker job.
        const strip=c.tier<2||nearest>=16;
        c.draw.offset=strip?60:0;
        c.draw.count=strip?6:!mobile&&nearest<8?60:30;
        info.submitted+=c.draw.instanceCount;
        state.commandList.push(c.draw);
      }
    },
    destroy(){destroyed=true;clear();worker?.terminate();corners?.destroy();indices?.destroy();current?.destroy();wind?.destroy();shader?.destroy();}
  });
  function react(paths,dt){
    info.bending=enabled?bendGrass(chunks,player,paths,dt):0;
  }
  return {tick,info,ready,strike,react};
}
