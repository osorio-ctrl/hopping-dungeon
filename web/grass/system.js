import {traceHorizon,grassPlan,surfaceHeight} from './horizon.js';
// Beyond the Last Dawn's nested grass sampling on a read-only Cesium globe.
// Instance buffers and textures are independent of the heightmap provider.
import {CHUNK_SIZE as S,CELL_SIZE as stride,CELLS} from './grassGrid.js';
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
  const info={instances:0,chunks:0,rays:0,margin:0,planned:0,horizon:0};
  const material=globe.material,reach=mobile?96:142;
  let queue=[],lastScan=-Infinity,previousHeading=0;
  const lastPlayer=new C.Cartesian3(),lastView=new C.Cartesian3();
  let anchorPoint,frame,inverse,noise,atlas,wind,shader,uniformMap;
  let seconds=0,visibility=0,enabled=false,settled=false,epoch=0;
  const work=new C.Cartographic(),point=new C.Cartesian3();
  const ready=createGrassTextures().then(image=>{
    noise=createGrassNoise(187);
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
      info.instances-=chunk.draw.instanceCount;
      chunk.draw.vertexArray.destroy();
    }
    chunks.delete(key);
    info.chunks=chunks.size;
  }
  function clear(){for(const key of chunks.keys())remove(key);}
  function command(instances,bounds,born){
    if(!instances.length)return null;
    const buffer=values=>C.Buffer.createVertexBuffer({context,typedArray:new Float32Array(values),usage:C.BufferUsage.STATIC_DRAW});
    const floats=C.ComponentDatatype.FLOAT;
    const corners=buffer([-.5,0,.5,0,-.5,1,.5,1]);
    const vertexBuffer=buffer(instances);
    const attrs=[{index:0,vertexBuffer:corners,componentsPerAttribute:2,componentDatatype:floats}];
    let offset=0;
    for(const size of [3,2,3,3]){
      attrs.push({index:attrs.length,vertexBuffer,componentsPerAttribute:size,componentDatatype:floats,
        offsetInBytes:offset,strideInBytes:44,instanceDivisor:1});
      offset+=4*size;
    }
    const vertexArray=new C.VertexArray({context,attributes:attrs});
    info.instances+=instances.length/11;
    return new C.DrawCommand({vertexArray,instanceCount:instances.length/11,count:4,
      modelMatrix:frame,primitiveType:C.PrimitiveType.TRIANGLE_STRIP,
      shaderProgram:shader,uniformMap:{...uniformMap,growth:()=>smooth(seconds-born,0,.38)},
      renderState,pass:C.Pass.OPAQUE,boundingVolume:bounds});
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
  function build(cx,cy,tier,born){
    const spacing=tier===0?4:tier===1?2:1;
    const x0=cx*S,y0=cy*S,side=S/spacing+1,heights=new Float64Array(side*side);
    const instances=[],hash=noise.hash;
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
    const step=4>>tier;
    for(let j=0;j<CELLS;j+=step)for(let i=0;i<CELLS;i+=step){
      const gx=cx*CELLS+i,gz=cy*CELLS+j;
      const dx=(i+hash(gx,gz,1))*stride,dy=(j+hash(gx,gz,2))*stride;
      const x=x0+dx,y=y0+dy,z=-y;
      if(edge){
        C.Cartesian3.fromElements(x,y,0,point);
        C.Matrix4.multiplyByPoint(frame,point,point);
        C.Cartographic.fromCartesian(point,C.Ellipsoid.WGS84,work);
        if(sample(data,work.longitude/rad,work.latitude/rad).id===3)continue;
      }
      const a=Math.floor(dx/spacing),b=Math.floor(dy/spacing),p=b*side+a,u=dx/spacing-a,v=dy/spacing-b;
      const h00=heights[p],h10=heights[p+1],h01=heights[p+side],h11=heights[p+side+1];
      const h=(h00*(1-u)+h10*u)*(1-v)+(h01*(1-u)+h11*u)*v;
      if(!Number.isFinite(h)||h<.65||h>2950)continue;
      const sx=((h10-h00)*(1-v)+(h11-h01)*v)/spacing;
      const sy=((h01-h00)*(1-u)+(h11-h10)*u)/spacing;
      if(sx*sx+sy*sy>1.21)continue;
      const distribution=.75*noise.sample(x*.065,z*.065,11)+.25*noise.sample(x*.24,z*.24,21);
      if(hash(gx,gz,31)>.30+.68*smooth(distribution,.12,.65))continue;
      const level=gx%4===0&&gz%4===0?0:gx%2===0&&gz%2===0?1:2;
      const seed=hash(gx,gz,41),accent=hash(gx,gz,42)<.015;
      const height=(.28+seed*.27+noise.sample(x*.18,z*.18,45)*.15)*1.3*(accent?1.35:1);
      instances.push(x,y,h-.025,clamp(height,.18,.95),height,-sx,-sy,1,
        seed,Number(accent),level);
    }
    if(!instances.length)return null;
    const center=C.Matrix4.multiplyByPoint(frame,new C.Cartesian3(x0+S/2,y0+S/2,(low+high)/2),new C.Cartesian3());
    return command(instances,new C.BoundingSphere(center,Math.hypot(S*.71,(high-low)/2)+2),born);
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
      if(chunks.size)clear();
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
    while(queue.length){
      const c=queue.shift(),old=chunks.get(c.key);
      c.born=old?.draw?old.born:seconds;
      const draw=build(c.i,c.j,c.tier,c.born);
      if(old)remove(c.key);
      c.draw=draw;
      chunks.set(c.key,c);
      if(performance.now()-start>2)break;
    }
    info.chunks=chunks.size;
  }
  let destroyed=false;
  scene.primitives.add({
    isDestroyed(){return destroyed;},
    update(state){
      if(enabled&&state.passes.render)for(const c of chunks.values())if(c.draw)state.commandList.push(c.draw);
    },
    destroy(){destroyed=true;clear();wind?.destroy();shader?.destroy();}
  });
  return {tick,info,ready};
}
