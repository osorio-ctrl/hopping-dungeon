import {surfaceHeight} from '../grass/horizon.js';
import {wrap,clamp} from '../world.js';
import {loadMaps,candidates,density,models} from './habitat.js';
import {vertexShaderSource,fragmentShaderSource} from './material.js';

const rad=Math.PI/180;
export function vegetation(C,scene,mobile,shift,inLake){
  const {context,globe}=scene;
  const info={trees:0,understory:0,submitted:0,fallen:0,bare:0,site:null};
  let lookup,enabled=false,destroyed=false,seconds=0,detached=0,visibility=0;
  const ready=loadMaps().then(fn=>{lookup=fn;});
  const focus=new C.Cartesian3(),eye=new C.Cartesian3(),point=new C.Cartesian3();
  const pos=new C.Cartographic(),uniforms=globe.material.uniforms;
  const shader=C.ShaderProgram.fromCache({context,vertexShaderSource,fragmentShaderSource,
    attributeLocations:{point:0,pigment:1,root:2,traits:3}});
  const renderState=C.RenderState.fromCache({depthTest:{enabled:true},depthMask:true,cull:{enabled:false}});
  const uniformMap={seconds:()=>seconds,detached:()=>detached,focus:()=>focus,eyeLocal:()=>eye,
    visibility:()=>visibility,localMap:()=>uniforms.localMap,airShift:()=>shift,sunWorld:()=>uniforms.sunWorld};
  const batches=new Map();
  function batch(vertices,count){
    const buf=C.Buffer.createVertexBuffer({context,usage:C.BufferUsage.STATIC_DRAW,typedArray:vertices});
    const instances=C.Buffer.createVertexBuffer({context,usage:C.BufferUsage.DYNAMIC_DRAW,
      sizeInBytes:32*Math.max(32,2**Math.ceil(Math.log2(count)))});
    const attr=(index,vertexBuffer,n,stride,offset,instanceDivisor=0)=>({index,vertexBuffer,
      componentsPerAttribute:n,componentDatatype:C.ComponentDatatype.FLOAT,strideInBytes:stride,
      offsetInBytes:offset,instanceDivisor});
    const vertexArray=new C.VertexArray({context,attributes:[
      attr(0,buf,3,28,0),attr(1,buf,4,28,12),attr(2,instances,4,32,0,1),attr(3,instances,4,32,16,1)]});
    const draw=new C.DrawCommand({vertexArray,shaderProgram:shader,uniformMap,renderState,pass:C.Pass.OPAQUE,
      primitiveType:C.PrimitiveType.TRIANGLES,count:vertices.length/7});
    return {draw,instances};
  }
  function release(key){
    batches.get(key).draw.vertexArray.destroy();
    batches.delete(key);
  }
  // Cull whole plants against the four side planes before running leaf shaders.
  const planes=Array.from({length:4},()=>new C.Cartesian4()),transpose=new C.Matrix4();
  function compact(b){
    let n=0;
    const src=b.roots,out=b.packed;
    next:for(let i=0;i<src.length;i+=8){
      const x=src[i],y=src[i+1],size=src[i+3],z=src[i+2]+.5*size;
      const radius=size*(src[i+6]===2?1.45:1.13)+.5;
      for(const p of planes)if(x*p.x+y*p.y+z*p.z+p.w < -radius)continue next;
      for(let j=0;j<8;j++)out[n++]=src[i+j];
    }
    if(n)b.instances.copyFromArrayView(out.subarray(0,n));
    b.draw.instanceCount=n/8;
  }
  let current,pending,revision=0;
  const distance=(a,b)=>111195*Math.hypot(wrap(a.lon-b.lon)*Math.cos(b.lat*rad),a.lat-b.lat);
  function height(x,y){
    pos.longitude=x*rad;pos.latitude=y*rad;
    return surfaceHeight(C,globe,pos,false);
  }
  function* populate(plan){
    const {lon,lat,groups,inverse,counts}=plan;
    for(const tree of [false,true]){
      const radius=tree?(mobile?158:208):(mobile?38:55);
      if(!tree&&plan.range>165)continue;
      let index=0;
      for(const c of candidates(lon,lat,tree,radius,lookup)){
        if(++index%32===0)yield;
        const {lng,phi,angle,env,id,condition,light}=c;
        if(inLake(lng,phi))continue;
        const h=height(lng,phi);
        if(c.threshold>=density(env,tree,phi,h))continue;
        let size=c.size*clamp((radius-c.distance)/(tree?28:8),.01,1);
        let slope=0;
        if(tree){
          const reach=condition===2?size*.78:1.9;
          const end=height(lng+Math.cos(angle)*reach/(111195*Math.cos(phi*rad)),phi+Math.sin(angle)*reach/111195);
          if(Number.isFinite(end))slope=(end-h)/reach;
          if(Math.abs(slope)>(condition===2?.34:.94))continue;
          if(condition===2)counts.fallen++;
          if(condition===1)counts.bare++;
          counts.trees++;
        }else counts.understory++;
        const far=plan.range>(tree?105:48)||c.distance>(tree?(mobile?36:52):(mobile?16:23));
        const variant=id+(far?10:0),key=env.biome*20+variant;
        if(!groups.has(key))groups.set(key,{variant,biome:env.biome,values:[]});
        C.Cartesian3.fromDegrees(lng,phi,h-.015,C.Ellipsoid.WGS84,point);
        C.Matrix4.multiplyByPoint(inverse,point,point);
        groups.get(key).values.push(point.x,point.y,point.z,size,angle,light,condition,slope);
      }
    }
  }
  async function commit(plan){
    const loaded=new Map();
    for(const {biome} of plan.groups.values())if(!loaded.has(biome))loaded.set(biome,models(biome));
    await Promise.all(loaded.values());
    if(plan!==pending||destroyed)return;
    for(const key of batches.keys())if(!plan.groups.has(key))release(key);
    for(const [key,{variant,biome,values}] of plan.groups){
      const vertices=(await loaded.get(biome))[variant];
      if(batches.has(key)&&batches.get(key).instances.sizeInBytes<values.length*4)release(key);
      if(!batches.has(key))batches.set(key,batch(vertices,values.length/8));
      const b=batches.get(key),draw=b.draw;
      b.roots=new Float32Array(values);
      b.packed=new Float32Array(values.length);
      draw.modelMatrix=plan.frame;
      draw.boundingVolume=plan.bounds;
    }
    Object.assign(info,plan.counts);
    current=plan;pending=null;
  }
  // Reproject after new terrain tiles settle, even if the camera hasn't moved.
  const off=globe.tileLoadProgressEvent.addEventListener(()=>revision++);
  function tick(observer,floor,ms){
    const {lon,lat,range}=observer;
    seconds=ms*.001;detached=Number.isFinite(observer.clearance)?1:0;
    enabled=false;
    if(!lookup)return;
    info.site=lookup(lon,lat);
    if(range>560){
      info.trees=info.understory=info.fallen=info.bare=0;
      pending=current=null;
      for(const key of batches.keys())release(key);
      return;
    }
    visibility=clamp((560-range)/190,0,1);
    if(pending&&distance(pending,observer)>55)pending=null;
    const tier=range>165?3:range>105?2:range>48?1:0;
    if(!pending&&(!current||distance(current,observer)>4||tier!==current.tier||
       (ms-current.time>550&&(revision!==current.revision||Math.abs(current.floor-floor)>.25||
          (!current.counts.trees&&!current.counts.understory&&ms-current.time>2200))))){
      const center=C.Cartesian3.fromDegrees(lon,lat,floor);
      const frame=C.Transforms.eastNorthUpToFixedFrame(center);
      pending={lon,lat,range,tier,floor,frame,time:ms,revision,groups:new Map(),
        inverse:C.Matrix4.inverseTransformation(frame,new C.Matrix4()),bounds:new C.BoundingSphere(center,430),
        counts:{trees:0,understory:0,fallen:0,bare:0}};
      pending.job=populate(pending);
    }
    if(pending?.job){
      const until=performance.now()+2.6;
      do{
        if(pending.job.next().done){
          pending.job=null;
          commit(pending).catch(error=>{console.warn('Vegetación',error);pending=null;});
          break;
        }
      }while(performance.now()<until);
    }
    if(!current||distance(current,observer)>65||Math.abs(current.floor-floor)>4)return;
    info.floor=current.floor;
    enabled=true;
    C.Cartesian3.fromDegrees(lon,lat,floor,C.Ellipsoid.WGS84,point);
    C.Matrix4.multiplyByPoint(current.inverse,point,focus);
    C.Matrix4.multiplyByPoint(current.inverse,scene.camera.positionWC,eye);
  }
  scene.primitives.add({
    isDestroyed:()=>destroyed,
    update(state){
      if(!state.passes.render)return;
      info.submitted=0;
      if(!enabled)return;
      C.Matrix4.transpose(current.frame,transpose);
      for(let i=0;i<4;i++)C.Matrix4.multiplyByVector(transpose,state.cullingVolume.planes[i],planes[i]);
      for(const b of batches.values()){
        compact(b);
        const {draw}=b;
        if(!draw.instanceCount)continue;
        state.commandList.push(draw);
        info.submitted+=draw.instanceCount;
      }
    },
    destroy(){destroyed=true;off();for(const key of batches.keys())release(key);shader.destroy();}
  });
  return {ready,tick,info};
}
