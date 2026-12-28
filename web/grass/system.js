import {visibleRoots,reusable} from './visibility.js';
import {traceHorizon,grassPlan,surfaceHeight} from './horizon.js';
// Beyond the Last Dawn's nested grass sampling on a read-only Cesium globe.
// Instance buffers and textures are independent of the heightmap provider.
import {CHUNK_SIZE as S,CELLS} from './grassGrid.js';
import {plantBuffer} from './plants.js';
import {createGrassNoise} from './noise.js';
import {createGrassTextures} from './atlas.js';
import {vertexShaderSource,fragmentShaderSource} from './material.js';
import {clamp,sample} from '../world.js';

const smooth=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const attributes={corner:0,grassRoot:1,grassSize:2,groundNormal:3,grassInfo:4};
const rad=Math.PI/180;
export function grassLayer(C,scene,data,mobile){
  const {context,globe}=scene;
  const chunks=new Map(),player=new C.Cartesian3(),view=new C.Cartesian3();
  const info={submitted:0,pending:0,instances:0,chunks:0,rays:0,margin:0,planned:0,horizon:0};
  const material=globe.material,reach=mobile?96:142;
  let queue=[],lastScan=-Infinity,previousHeading=0;
  const lastPlayer=new C.Cartesian3(),lastView=new C.Cartesian3();
  let anchorPoint,frame,inverse,noise,atlas,wind,shader,uniformMap;
  let seconds=0,visibility=0,enabled=false,settled=false,epoch=0;
  const work=new C.Cartographic(),point=new C.Cartesian3();
  let corners,worker,sequence=0;
  const tasks=new Map(),waiting=new Map();
  const ready=createGrassTextures().then(image=>{
    noise=createGrassNoise(187);
    corners=C.Buffer.createVertexBuffer({context,usage:C.BufferUsage.STATIC_DRAW,
      typedArray:new Float32Array([-.5,0,.5,0,-.5,1,.5,1])});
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
    uniformMap={grassAtlas:()=>atlas,grassNoise:()=>wind,player:()=>player,viewPos:()=>view,
      surfaceAtlas:()=>material._textures.atlas??context.defaultTexture,
      seconds:()=>seconds,visibility:()=>visibility,reach:()=>reach};
  });
  const renderState=C.RenderState.fromCache({depthTest:{enabled:true},depthMask:true,cull:{enabled:false}});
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
      c.buffer=old.buffer;
      const draw=old.draw;
      draw.instanceCount=count;
      draw.boundingVolume=c.bounds;
      return draw;
    }
    const floats=C.ComponentDatatype.FLOAT;
    const vertexBuffer=c.buffer=C.Buffer.createVertexBuffer({context,
      sizeInBytes:instances.byteLength,usage:C.BufferUsage.DYNAMIC_DRAW});
    const attrs=[{index:0,vertexBuffer:corners,componentsPerAttribute:2,componentDatatype:floats}];
    let offset=0;
    for(const size of [3,2,3,3]){
      attrs.push({index:attrs.length,vertexBuffer,componentsPerAttribute:size,componentDatatype:floats,
        offsetInBytes:offset,strideInBytes:44,instanceDivisor:1});
      offset+=4*size;
    }
    const vertexArray=new C.VertexArray({context,attributes:attrs});
    return new C.DrawCommand({vertexArray,instanceCount:count,count:4,
      modelMatrix:frame,primitiveType:C.PrimitiveType.TRIANGLE_STRIP,
      shaderProgram:shader,uniformMap:{...uniformMap,cellColor:()=>c.color,growth:()=>smooth(seconds-born,0,.38)},
      renderState,pass:C.Pass.OPAQUE,boundingVolume:c.bounds});
  }
  // Cache one-metre surface samples, interpolating the base of each plant.
  function ground(x,y){
    C.Cartesian3.fromElements(x,y,0,point);
    C.Matrix4.multiplyByPoint(frame,point,point);
    C.Cartographic.fromCartesian(point,C.Ellipsoid.WGS84,work);
    const h=surfaceHeight(C,globe,work);
    // Transform elevation back to tangent height, including Earth's curvature.
    return Number.isFinite(h)?h-work.height:NaN;
  }
  // Each geographic texel covers kilometres. Cache its original RGB once
  // per cell. Keep the per-root shader path close to every cell boundary.
  const pixel=document.createElement('canvas');
  pixel.width=pixel.height=1;
  const ctx=pixel.getContext('2d',{willReadFrequently:true});
  let lastCell,lastColor;
  const perRoot=new C.Cartesian3(-1,-1,-1);
  function colorAt(lon,lat){
    const u=(lon+180)*10,v=(90-lat)*10;
    if(Math.abs(u-Math.round(u))<.04||Math.abs(v-Math.round(v))<.04)return perRoot;
    const x=Math.floor(u),y=Math.floor(v),key=y*3600+x;
    if(key!==lastCell){
      ctx.drawImage(material.uniforms.atlas,x,y,1,1,0,0,1,1);
      const rgb=ctx.getImageData(0,0,1,1).data;
      lastColor=new C.Cartesian3(rgb[0]/255,rgb[1]/255,rgb[2]/255);
      lastCell=key;
    }
    return lastColor;
  }
  function blocked(x,y){
    C.Cartesian3.fromElements(x,y,0,point);
    C.Matrix4.multiplyByPoint(frame,point,point);
    C.Cartographic.fromCartesian(point,C.Ellipsoid.WGS84,work);
    return sample(data,work.longitude/rad,work.latitude/rad).id===3;
  }
  function prepare(c){
    const {i:cx,j:cy,tier}=c;
    const spacing=tier===0?4:tier===1?2:1;
    const x0=cx*S,y0=cy*S,side=S/spacing+1,heights=new Float64Array(side*side);
    let low=Infinity,high=-Infinity;
    for(let j=0;j<side;j++)for(let i=0;i<side;i++){
      const h=ground(x0+i*spacing,y0+j*spacing);
      heights[j*side+i]=h;
      if(Number.isFinite(h)){low=Math.min(low,h);high=Math.max(high,h);}
    }
    if(high<.65||low>2950)return null;
    if(Math.abs(work.latitude)>rad*73)return null;
    // Only chunks straddling a geographic cell need per-root biome lookups.
    const lon=work.longitude/rad,lat=work.latitude/rad;
    const edge=Math.abs(lon*10-Math.round(lon*10))<.007||Math.abs(lat*10-Math.round(lat*10))<.002;
    if(!edge&&sample(data,lon,lat).id===3)return null;
    c.mid=(low+high)/2;
    const center=C.Matrix4.multiplyByPoint(frame,new C.Cartesian3(x0+S/2,y0+S/2,c.mid),new C.Cartesian3());
    c.bounds=new C.BoundingSphere(center,Math.hypot(S*.71,(high-low)/2)+2);
    c.color=colorAt(lon,lat);
    const patch={cx,cy,tier,heights};
    if(!worker||edge)return plantBuffer(patch,noise,edge?blocked:null);
    c.patch=patch;
    const id=++sequence;
    waiting.set(c.key,c);tasks.set(id,c);
    worker.postMessage({id,patch});
  }
  function install(c,values){
    const old=chunks.get(c.key);
    if(old?.draw)info.instances-=old.roots.length/11;
    c.draw=values?command(c,values,old):null;
    if(old?.draw&&old.draw!==c.draw)old.draw.vertexArray.destroy();
    delete c.patch;
    delete c.values;
    chunks.set(c.key,c);
  }
  function scan(heading,t){
    const f=scene.camera.frustum;
    const fov=2*Math.atan(Math.tan(f.fovy/2)*f.aspectRatio);
    const profile=traceHorizon(view,heading,fov,ground,mobile);
    info.rays=profile.samples;
    info.horizon=Math.round(profile.furthest);
    const plan=grassPlan(player,profile,mobile,S);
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
      const tier=c.d<30+(old?.tier===2?4:0)?2:c.d<59+(old?.tier>=1?4:0)?1:0;
      const pending=waiting.get(c.key);
      if(pending&&pending.epoch===epoch&&pending.tier===tier)continue;
      if(pending)waiting.delete(c.key);
      if(old&&old.tier===tier&&old.epoch===epoch)continue;
      queue.push({...c,tier,epoch});
    }
    lastScan=t;previousHeading=heading;
    C.Cartesian3.clone(player,lastPlayer);
    C.Cartesian3.clone(view,lastView);
  }
  function tick({lon,lat,range,heading},height,t){
    seconds=t/1000;
    material.uniforms.grassTime=seconds;
    visibility=(1-smooth(range,100,240))*material.uniforms.meadows;
    // Warm actual cards while descending, before they are large enough to see.
    const warm=range<370&&!!shader&&height<3100&&height>.2;
    enabled=warm&&visibility>0;
    if(!warm){
      if(chunks.size||tasks.size)clear();
      lastScan=-Infinity;queue=[];
      return;
    }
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
    if(refined||t-lastScan>1200||((heightChanged||moved||turning)&&t-lastScan>100)){
      if(refined||heightChanged)epoch++;
      scan(heading,t);
    }
    const start=performance.now();
    // Limit the worker backlog and GPU uploads, retaining the previous
    // density until the replacement is ready. Ignore obsolete epochs.
    for(const [id,c] of tasks){
      if(!c.values)break;
      tasks.delete(id);
      if(waiting.get(c.key)!==c)continue;
      waiting.delete(c.key);
      if(c.epoch===epoch&&Math.hypot(c.x-player.x,c.y-player.y)<=reach+40)install(c,c.values);
      if(performance.now()-start>2)break;
    }
    while(queue.length&&tasks.size<12&&performance.now()-start<=2){
      const c=queue.shift(),values=prepare(c);
      if(values!==undefined)install(c,values);
    }
    info.pending=tasks.size+queue.length;
    info.chunks=chunks.size;
  }
  const localPlanes=[],transpose=new C.Matrix4();
  const packed=new Float32Array(CELLS*CELLS*11);
  function compact(c){
    if(reusable(c,player,localPlanes))return;
    const length=visibleRoots(c.roots,player,reach,localPlanes,packed);
    c.selection??=[];
    for(let i=0;i<localPlanes.length;i++)
      c.selection[i]=C.Cartesian4.clone(localPlanes[i],c.selection[i]);
    c.px=player.x;c.py=player.y;
    if(length)c.buffer.copyFromArrayView(packed.subarray(0,length));
    c.draw.instanceCount=length/11;
  }
  let destroyed=false;
  scene.primitives.add({
    isDestroyed(){return destroyed;},
    update(state){
      if(!state.passes.render)return;
      info.submitted=0;
      if(!enabled)return;
      // Transform just the four side planes to the same ENU frame as the roots.
      C.Matrix4.transpose(frame,transpose);
      const planes=state.cullingVolume.planes;
      for(let i=0;i<4;i++){
        localPlanes[i]??=new C.Cartesian4();
        C.Matrix4.multiplyByVector(transpose,planes[i],localPlanes[i]);
      }
      for(const c of chunks.values()){
        if(!c.draw||Math.hypot(c.x-player.x,c.y-player.y)>reach+S*.71)continue;
        if(state.cullingVolume.computeVisibility(c.bounds)===C.Intersect.OUTSIDE)continue;
        compact(c);
        if(!c.draw.instanceCount)continue;
        info.submitted+=c.draw.instanceCount;
        state.commandList.push(c.draw);
      }
    },
    destroy(){destroyed=true;clear();worker?.terminate();corners?.destroy();wind?.destroy();shader?.destroy();}
  });
  return {tick,info,ready};
}
