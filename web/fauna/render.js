import {apertureHeader,apertureMap} from '../mage/visibility.js';
import {growth} from './nursery.js';
import {cutGLSL,cutSheet,bindWildlife} from '../combat/skin.js';
import {atlas,coatIndex,coatCount} from './coats.js';
import {visibleGroups,wildlifeLimit,colonyLimit} from '../anywater/depth.js';
import {bytes} from '../assets.js';
import {bones,decode,pose} from './rig.js';
import {airborne,wingTips} from './wing-wind.js';
import {species,displaySize} from './species.js';
import {distance,maturity,season} from './ecology.js';
import {clamp} from '../world.js';

const animalPose=`
in vec3 animalVertex;
in vec3 animalNormal;
in vec2 animalUV;
in vec3 weights;
in vec4 placement;
in vec4 rotation;
in vec4 life;
in vec2 coatPage;
uniform sampler2D palette;
uniform vec3 cameraLocal;
out vec2 st;
out vec3 restCell;
flat out int woundRow;
out vec3 normal;
out vec4 tone;
out vec3 eyeSpace;
mat3x4 skin(int b){
  ivec2 p=ivec2(3*b,int(rotation.w));
  return mat3x4(texelFetch(palette,p,0),texelFetch(palette,p+ivec2(1,0),0),texelFetch(palette,p+ivec2(2,0),0));
}
void main(){
  restCell=animalVertex*28.+vec3(16.,16.,1.);
  woundRow=coatPage.y<0.?int(rotation.w):-1;
  mat3x4 joints=skin(int(weights.x));
  if(weights.z>0.)joints=joints*(1.-weights.z)+skin(int(weights.y))*weights.z;
  vec3 p=vec4(animalVertex,1.)*joints;
  vec3 n=vec4(animalNormal,0.)*joints;
  float c=cos(rotation.x),s=sin(rotation.x);
  mat3 yaw=mat3(c,-s,0.,s,c,0.,0.,0.,1.);
  vec3 right=normalize(vec3(1.,0.,rotation.y));
  vec3 up=normalize(vec3(-rotation.y,-rotation.z,1.));
  mat3 frame=yaw*mat3(right,cross(up,right),up);
  vec3 v=placement.xyz+frame*p*placement.w;
`;
const vs=animalPose+`
  float depth=0.,clarity=1.;
  // The water is an opaque globe material. Intersect the ray to a submerged
  // vertex with the water surface, preserving its projected size and position.
  if(life.z>0.){
    float level=placement.z+life.z;
    depth=max(0.,level-v.z);
    if(depth>0.&&cameraLocal.z>level+.08){
      float incidence=(cameraLocal.z-level)/max(.01,length(cameraLocal-v));
      clarity=exp(-depth*.26/max(.04,incidence));
      v=mix(v,cameraLocal,(depth+.035)/(cameraLocal.z-v.z));
    }
  }
  tone=vec4(life.x*clarity,life.y,depth,life.w);
  normal=mat3(czm_model)*frame*n;
  st=vec2(animalUV.x,sign(animalUV.y)*(abs(animalUV.y)+coatPage.x)/abs(coatPage.y));
  eyeSpace=(czm_modelView*vec4(v,1.)).xyz;
  gl_Position=czm_projection*vec4(eyeSpace,1.);
}`;
const animalMask=`
uniform sampler2D coat;
uniform vec4 lightDir;
in vec2 st;
in vec3 restCell;
flat in int woundRow;
uniform sampler2D cuts;
${cutGLSL}
in vec3 normal;
in vec4 tone;
in vec3 eyeSpace;

void main(){
  if(woundRow>=0&&missingBlock(cuts,restCell,woundRow,ivec2(32)))discard;
  float mask=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.005837))));
  if(mask>tone.x)discard;
  if(tone.w>1.&&fract(dot(floor(restCell),vec3(.727,.341,.561)))<tone.w-1.)discard;
  vec4 sampleColor=texture(coat,abs(st));
  if(textureSize(coat,0).x==16&&sampleColor.a<.5)discard;
`;
const fs=apertureHeader+animalMask+`
  if(hdForeground(mageWindow))discard;
  vec3 pigment=sampleColor.rgb,col=pigment;
  vec3 n=normalize(normal);
  float sun=max(0.,dot(n,lightDir.xyz));
  float lit=clamp(lightDir.w,.13,1.);
  col*=vec3(.4,.48,.62)*(.59+.64*lit)+vec3(.65,.57,.45)*sun*lit;
  col*=tone.y;
  if(st.y<0.)col=max(col,pigment*1.16);
  col=mix(col,vec3(.23,.14,.092),clamp(tone.w,0.,1.)*.61);
  col+=vec3(.33,.067,.005)*max(0.,-tone.w);
  float submerged=1.-exp(-tone.z*.83);
  col=mix(col,col*vec3(.28,.8,.92)+vec3(.015,.18,.21),submerged);
  out_FragColor=vec4(col,1.);
}`;
// Project before the camera-only displacement onto the water surface.
const animalCaster={
  attributes:{animalVertex:0,animalNormal:1,animalUV:2,weights:3,placement:4,rotation:5,life:6,coatPage:7},
  vertex:animalPose+`
  st=vec2(animalUV.x,sign(animalUV.y)*(abs(animalUV.y)+coatPage.x)/abs(coatPage.y));
  tone=life;
  gl_Position=projectLocal(v);
}`,
  fragment:animalMask+'writeDepth();}'
};
const stride=14,states=11;
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
export function renderer(C,scene,mobile,info){
  const {context}=scene,V=C.Cartesian3,M=C.Matrix4,limit=wildlifeLimit(mobile)+colonyLimit(mobile)+(mobile?62:115);
  const cuts=cutSheet(C,context,limit);
  const data=new Float32Array(limit*bones*12);
  const palette=new C.Texture({context,width:bones*3,height:limit,flipY:false,
    pixelFormat:C.PixelFormat.RGBA,pixelDatatype:C.PixelDatatype.FLOAT,
    sampler:new C.Sampler({minificationFilter:C.TextureMinificationFilter.NEAREST,magnificationFilter:C.TextureMagnificationFilter.NEAREST})});
  const shader=C.ShaderProgram.fromCache({context,vertexShaderSource:vs,fragmentShaderSource:fs,
    attributeLocations:animalCaster.attributes});
  const state=C.RenderState.fromCache({depthTest:{enabled:true},depthMask:true,cull:{enabled:false}});
  let frame,inverse,anchor,sun,destroyed=false,running=0,now=0,last=-1;
  const cameraLocal=new V(),temp=new V(),cache=new Map(),loads=new Set(),prepared=[];
  const queue=new Map(),live=new Set(),list=[];
  const attributes=(vertexBuffer,index,n,size,off,instanceDivisor=0)=>({index,vertexBuffer,componentsPerAttribute:n,
    componentDatatype:C.ComponentDatatype.FLOAT,strideInBytes:size*4,offsetInBytes:off*4,instanceDivisor});
  function batch(level,coat){
    const vertex=C.Buffer.createVertexBuffer({context,usage:C.BufferUsage.STATIC_DRAW,typedArray:level.vertices});
    const indexBuffer=C.Buffer.createIndexBuffer({context,usage:C.BufferUsage.STATIC_DRAW,
      typedArray:level.indices,indexDatatype:C.IndexDatatype.UNSIGNED_SHORT});
    const packed=new Float32Array(limit*stride);
    const instances=C.Buffer.createVertexBuffer({context,usage:C.BufferUsage.DYNAMIC_DRAW,sizeInBytes:packed.byteLength});
    const vertexArray=new C.VertexArray({context,indexBuffer,attributes:[
      attributes(vertex,0,3,states,0),attributes(vertex,1,3,states,3),attributes(vertex,2,2,states,6),attributes(vertex,3,3,states,8),
      ...[0,1,2].map(j=>attributes(instances,4+j,4,stride,4*j,1)),attributes(instances,7,2,stride,12,1)]});
    const draw=new C.DrawCommand({vertexArray,shaderProgram:shader,pass:C.Pass.OPAQUE,renderState:state,
      boundingVolume:new C.BoundingSphere(),cull:false,
      count:level.indices.length,primitiveType:C.PrimitiveType.TRIANGLES,
      uniformMap:{...apertureMap(scene),cuts:()=>cuts.texture,coat:()=>coat,palette:()=>palette,cameraLocal:()=>cameraLocal,lightDir:()=>sun}});
    return {packed,instances,draw,count:0};
  }
  function dispose(b){for(const l of b.levels)l.draw.vertexArray.destroy();b.coat.destroy();}
  async function load(id){
    loads.add(id);running++;
    try{
      let buffer=species[id]?.procedural?null:await bytes('fauna/models/'+id+'.bin');
      if(buffer&&new DataView(buffer).getUint16(0)===0x1f8b){
        const stream=new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
        buffer=await new Response(stream).arrayBuffer();
      }
      const model=decode(buffer,species[id]??{id,body:'fixed'});
      const image=await atlas(model,id);
      if(destroyed)image.close();else prepared.push({id,model,image});
    }catch(error){console.warn('Fauna',id,error);info.errors++;loads.delete(id);}
    finally{running--;}
  }
  function upload(){
    if(!prepared.length)return;
    const {id,model,image}=prepared.shift();
    const coat=new C.Texture({context,source:image,flipY:false,
      sampler:new C.Sampler({minificationFilter:C.TextureMinificationFilter.NEAREST,magnificationFilter:C.TextureMagnificationFilter.NEAREST})});
    image.close();
    cache.set(id,{source:model,levels:model.levels.map(level=>batch(level,coat)),rig:model.rig,height:model.height,coat,used:now});
    loads.delete(id);
  }
  function tick(observer,floor,actors,t,utc,beam,ground,deckFrame){
    now=t;sun=beam;list.length=0;queue.clear();
    const dt=last<0?0:clamp((t-last)*.001,0,.15);last=t;
    if(deckFrame){
      anchor=null;frame=deckFrame;
      inverse=M.inverseTransformation(frame,inverse??new M());
    }else if(!anchor||distance(anchor,observer)>350){
      anchor={lon:observer.lon,lat:observer.lat};
      frame=C.Transforms.eastNorthUpToFixedFrame(V.fromDegrees(anchor.lon,anchor.lat,floor));
      inverse=M.inverseTransformation(frame,new M());
    }
    M.multiplyByPoint(inverse,scene.camera.positionWC,cameraLocal);
    upload();
    const eye=scene.camera.positionWC,dir=scene.camera.directionWC;
    const cutoff=Math.cos(Math.min(1.55,scene.camera.frustum.fov*.59+.16));
    let pending=0;
    const reduced=scene.seaDetailReduction||0;
    for(const a of actors){
      a.contact=null;
      const s=species[a.kind],d=distance(a,observer);
      const max=s.small?(mobile?56:82):298;
      if(d>max+54)continue;
      const model=cache.get(s.id);
      if(!model&&!loads.has(s.id))queue.set(s.id,Math.min(d,queue.get(s.id)??Infinity));
      if(!model&&d<(s.small?46:85))pending++;
      if(!model||d>max)continue;
      model.used=t;
      const g=ground(a);
      if(!g||s.body==='fungus'&&g.water||!a.ragdoll&&!a.dorsal&&s.water&&!g.water&&!s.shore&&s.id!=='walrus')continue;
      const size=displaySize(s,model.height)*growth(a,utc)*
        (a.dead?clamp(Math.cbrt(a.mass/Math.max(.025,s.size*s.size*.48)),.32,1):1);
      a.dry=!!(s.body==='bird'?a.dry:s.id==='walrus'||s.shore)&&!g.water&&!a.ragdoll;
      const alt=a.alt;
      const rooted=!a.ragdoll&&(s.bottom&&!(s.id==='dancer'&&a.action==='huida')||s.body==='star'||s.id==='common-octopus'&&a.action!=='huida'&&a.alt< -g.depth+.5);
      // The crab stays on the lower floor even when the roof becomes walkable.
      const height=(s.body==='bird'||a.nestling)&&!a.ragdoll&&!a.afloat&&Number.isFinite(a.flyZ)?Math.max(g.h,a.flyZ):a.den?a.den.base-a.den.unit*a.den.layers:g.h+(s.body==='bird'&&!a.ragdoll?a.dry?0:a.afloat&&g.water?-size*(model.rig.joints[0].z-.027):alt:a.dry?a.perched?a.alt:0:rooted?-(g.depth||0):s.water?
        Math.max(-(g.depth??200)+.025,alt-model.height*size*(s.body==='whale'?.76:.55)):alt);
      if(d<43&&s.body!=='fungus')a.contact={size,height:Math.max(.06,model.height*size),z:height};
      if(!scene.diveDepth&&g.h-height>model.height*size+9)continue;
      const pos=deckFrame?M.multiplyByPoint(frame,V.fromElements(a.x-observer.x,observer.z-a.z,height-floor,temp),temp):
        V.fromDegrees(a.lon,a.lat,height,C.Ellipsoid.WGS84,temp);
      const ex=pos.x-eye.x,ey=pos.y-eye.y,ez=pos.z-eye.z;
      const length=Math.sqrt(ex*ex+ey*ey+ez*ez);
      // Distant silhouettes must not displace nearby
      // swimmers from the limited underwater draw budget.
      const waterLimit=(scene.boss?.tracking?112:mobile?76:98)+size*1.6;
      if(scene.diveDepth&&(!s.water&&height>g.h||length>waterLimit))continue;
      const facing=ex*dir.x+ey*dir.y+ez*dir.z;
      // Keep one focused skeleton live as it crosses the edge of the view.
      const tracked=!!a.actor&&a.actor===scene.bowFocus;
      // Register nearby animals before frustum and pose-budget culling.
      // The animated heart replaces this cheap centre if the model is drawn.
      if(!deckFrame&&a.actor&&(tracked||d<47)&&s.body!=='fungus'&&(a.fade??1)>.2)
        scene.focusCandidate?.(a.actor,pos,size);
      if(!tracked&&!a.attack&&facing+size*1.55<length*cutoff)continue;
      const depthFade=scene.diveDepth?smooth((waterLimit-length)/24):1;
      const fade=smooth((max-d)/(max*.29))*depthFade*(a.fade??1);
      if(fade<=0)continue;
      M.multiplyByPoint(inverse,pos,pos);
      list.push({a,s,model,x:pos.x,y:pos.y,z:pos.z,height,depth:g.h-height,length,fade,size,priority:tracked?-1:length/(Math.min(size,4)+.75)*(t-a.lastSeen<125?.85:1)});
    }
    const work=[...queue].sort((a,b)=>a[1]-b[1]);
    for(const [id] of work){
      if(running>=3||prepared.length>4)break;
      load(id);
      if(species[id]?.procedural)break;
    }
    info.loading=loads.size+queue.size;
    info.ready=!pending;
    for(const [id,b] of cache)if(cache.size>(mobile?24:38)&&t-b.used>22000){dispose(b);cache.delete(id);}
    list.sort((a,b)=>a.priority-b.priority);
    live.clear();
    const chosen=visibleGroups(list,mobile);
    // Reuse the nearest hatchlings' skinned poses in the low-detail batch.
    // Each extra instance keeps its own world transform, tint and fade.
    const wave=[];
    for(let i=0;i<chosen.length;i++)if(chosen[i].a.hatch&&!chosen[i].a.dead)wave.push(i);
    const count=chosen.length;
    for(let i=0;i<count;i++){
      const {a,s,model,x,y,z,length,size,depth}=chosen[i];
      // Stagger late atlas uploads and budget changes without re-fading
      // animals when the camera briefly leaves and returns to the flock.
      if(a.firstSeen==null||t-a.lastSeen>1200)a.firstSeen=t;
      a.lastSeen=t;
      const fade=chosen[i].fade*(a.attack||a.ragdoll||length<5?1:smooth((t-a.firstSeen+16)/460));
      const detail=a.haulout?14:(size*(mobile?15:23)+4)/(1+reduced*.48);
      const underwater=scene.diveDepth&&!scene.boss?.tracking;
      const level=model.levels[+(length>(underwater?Math.min(detail,32-reduced*8):detail))];
      if(!live.has(level)){
        level.count=0;live.add(level);
        // Instances share a draw command. Restrict it to depth frusta
        // that actually contain the batch, especially for nearby kelp.
        V.clone(eye,level.draw.boundingVolume.center);
        level.draw.boundingVolume.radius=0;
      }
      const bounds=level.draw.boundingVolume;
      bounds.radius=Math.max(bounds.radius,length+size*(model.height+4));
      if(s.body==='crab')a.legScale=size;
      a.rigSize=size;a.rigZ=chosen[i].height;
      const rigid=(a.actor??a).stiffUntil>performance.now();
      const start=i*bones*12;
      if(rigid&&a.stillPose)data.set(a.stillPose,start);
      else{
        pose(s,model.rig,a,t/1000,data,start,scene.boss?.frozen?0:dt);
        if(rigid)a.stillPose=data.slice(start,start+bones*12);
        else if(a.stillPose)delete a.stillPose;
      }
      const jet=['longfin-squid','cuttlefish','common-octopus'].includes(s.id)&&a.action==='huida';
      const h=a.heading+(s.body==='crab'?Math.PI*.5:jet?Math.PI:0),cs=Math.cos(h),sn=Math.sin(h);
      const tilt=clamp((a.slopeX||0)*cs-(a.slopeY||0)*sn,-.78,.78);
      const pitch=clamp((a.slopeX||0)*sn+(a.slopeY||0)*cs,-.85,.85);
      const l=level.count++*stride,p=level.packed;
      p[l]=x;p[l+1]=y;p[l+2]=z;p[l+3]=size;p[l+4]=h;
      p[l+5]=tilt;p[l+6]=s.water&&!a.dry?(a.pitch||0):pitch;p[l+7]=i;
      if(s.body==='bird'&&scene.wingWind){
        // Match the instance's yaw and terrain basis from the vertex shader.
        const j=p[l+6],r=Math.hypot(1,tilt),u=Math.hypot(1,tilt,j);
        const tips=wingTips(model.rig,data,i*bones*12).map(([a,b,c])=>{
          const right=a/r-b*j*tilt/(u*r)-c*tilt/u,front=b*r/u-c*j/u;
          return [x+size*(cs*right+sn*front),y+size*(cs*front-sn*right),
            z+size*(a*tilt/r+b*j/(u*r)+c/u)];
        });
        const power=airborne(a)?fade*(1-(a.coast?.fold||0)):0;
        if(a.contact)a.contact.wings=tips.map(tip=>[tip[0]-x,tip[1]-y,tip[2]-z]);
        scene.wingWind.emit(a,frame,tips,[sn,cs,0],size,power);
      }
      p[l+12]=s.habit?coatIndex(s.id,a,maturity(a,utc)<1,season(utc,a.lat)):coatIndex(s.id,a);p[l+13]=coatCount(s.id);
      if(a.actor||deckFrame){
        const actor=a.actor??a;
        const body=bindWildlife(a,model,s,chosen[i].height,size,h,tilt,p[l+6],data.subarray(i*bones*12),deckFrame?undefined:scene.fragment);
        if(actor.wound){cuts.sync(actor.wound,i);p[l+13]*=-1}
        if(a.actor&&fade>.2&&s.body!=='fungus')scene.aimTarget?.(a.actor,body);
      }
      p[l+8]=fade;p[l+9]=.94+.15*a.variation;p[l+10]=s.water&&!scene.diveDepth?depth:0;if(!deckFrame&&a.decay&&length<55){
        const stage=Math.floor(a.decay*32);
        if(stage>(a.shed||0)){
          const spread=Math.min(1.8,size*.32);
          scene.fragment?.({...a,lon:a.lon+spread*Math.cos(stage*2.4)/111195,
            lat:a.lat+spread*Math.sin(stage*2.4)/111195,z:chosen[i].height+spread*.5},
            Math.min(.22,Math.max(.045,size*.11)),stage%2?0x86533b:0x5d4137,[0,0,.4]);
          a.shed=stage;
        }
      }
      p[l+11]=a.dead?1+(a.decay||0):-Math.min(1,a.burning||0);
    }
    let extras=0;
    if(wave.length)for(const row of list){
      const {a,x,y,z,length,size,model,fade,depth}=row;
      if(!a.hatch||a.dead||length>46||chosen.includes(row))continue;
      const level=model.levels[1];
      if(level.count>=limit)break;
      if(!live.has(level)){
        level.count=0;live.add(level);
        V.clone(eye,level.draw.boundingVolume.center);level.draw.boundingVolume.radius=50;
      }
      level.draw.boundingVolume.radius=Math.max(50,level.draw.boundingVolume.radius);
      const k=level.count++*stride,slot=wave[Math.floor(a.variation*wave.length)%wave.length];
      level.packed.set([x,y,z,size,a.heading,0,a.pitch||0,slot,fade,.94+.15*a.variation,
        scene.diveDepth?0:depth,0,coatIndex(row.s.id,a),coatCount(row.s.id)],k);
      extras++;
    }
    info.hatchInstances=extras;
    info.submitted=count;info.reef=scene.reefCount||0;info.models=cache.size;
    info.nearby=chosen.filter(v=>v.length<42&&!v.a.dead).length;
    return info.ready;
  }
  scene.primitives.add({
    isDestroyed:()=>destroyed,
    update(state){
      if(!state.passes.render||!live.size)return;
      const height=info.submitted;
      palette.copyFrom({source:{width:bones*3,height,arrayBufferView:data.subarray(0,height*bones*12)}});
      for(const b of live){
        b.instances.copyFromArrayView(b.packed.subarray(0,b.count*stride));
        b.draw.instanceCount=b.count;b.draw.modelMatrix=frame;
        scene.localShadows?.cast(b.draw,animalCaster,b.packed,stride);
        state.commandList.push(b.draw);
      }
    },
    destroy(){
      destroyed=true;
      for(const b of cache.values())dispose(b);
      for(const b of prepared)b.image.close();
      cuts.destroy();palette.destroy();shader.destroy();
    }
  });
  return {tick,hide(){live.clear();info.submitted=0;}};
}
