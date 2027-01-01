import {foliageStencil,apertureMap,apertureSource} from '../../mage/visibility.js';
import './gabinete/light.js';
import {carveRuns} from './breach.js';
import './gabinete/food.js';
import './gabinete/kitchen.js';
import './gabinete/interaction.js';
import {SPH} from '../../water/sph.js';
import {ignite,burn,flameAlpha} from '../../magic/combustion.js';
const native={SPH,ignite,burn,flameAlpha};
import {liveCabinet,crownCabinet,compatible,voxelRuns} from './gabinete.js';

// Same instance layout, palette and material patterns as the portable V7 cabinet.
// Only the projection is replaced: coordinates are local to the moving whale.
const vs=`
in vec3 vert, nn, anchor, dim, rgb, bias;
in vec4 props;
uniform vec3 eye;
uniform float clipMode;
uniform vec3 avatar;
out vec3 normal,p,c,local,side,uvw;
flat out int mat;
void main(){
 float ca=props.x,sa=props.y;
 mat=int(props.z+.5);
 vec3 tangent=vec3(ca,0.,sa),norm=vec3(-sa,0.,ca);
 // Exteriors are closed, back-face culled boxes. Select the visible
 // sign of each axis, keeping winding and UVs. Interiors deform all six.
 vec3 corner=vert,face=nn;
 if(clipMode<.5){
   vec3 e=czm_inverseModelView[3].xyz;
   vec3 d=vec3(e.x,e.z,-e.y)-anchor;
   if(dot(vec3(dot(d,tangent),d.y,dot(d,norm)),nn)<0.){
     corner*=2.*nn.zxy-1.;
     face=-nn;
   }
 }
 vec3 pt=corner*dim;
 vec3 w=anchor+tangent*pt.x+norm*pt.z+vec3(0.,pt.y,0.);
 local=bias+pt;side=face;uvw=corner;
 float cut=props.w;
 if(clipMode>.5&&cut!=0.){
   float before=dot(norm,eye);
   if(clipMode>1.5||cut<1.5&&before>.015)w.y=min(.32,w.y*.055);
   else if(cut>1.5){
     vec2 delta=anchor.xz-avatar.xz;
     float crossView=abs(dot(delta,vec2(-eye.z,eye.x)));
     if(dot(delta,eye.xz)>.45&&crossView<2.0+dim.x*.5)w.y=min(.36,w.y*.065);
   }
 }
 c=rgb;normal=tangent*face.x+norm*face.z+vec3(0.,face.y,0.);p=w;
 gl_Position=czm_modelViewProjection*vec4(w.x,-w.z,w.y,1.);
}
`;
const fs=`uniform vec4 mageWindow;
${apertureSource}
in vec3 normal,p,c,local,side,uvw;
flat in int mat;
uniform vec3 eye;
uniform vec3 lit;
uniform float night;
const float unit=.043,edge=0.;
${globalThis.V7Light.shader}
float hash(vec2 v){vec3 a=fract(vec3(v.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
void main(){
 if(hdForeground(mageWindow))discard;
 vec3 n=normalize(normal);
 vec2 f=abs(side.y)>.5?local.xz:abs(side.x)>.5?local.zy:local.xy;
 vec2 q=floor(f/.043),uv=f/.043;
 float rough=hash(q)-.5;
 float detail=clamp(1.8-unit*.76,.0,1.);
 vec3 a=c;
 float dotN=dot(n,lit),k=max(dotN,0.);
 float s=1.;
 if(mat==1||mat==9||mat==8){
  vec2 d=mat==1?vec2(12.,5.):mat==9?vec2(19.,9.):vec2(8.,6.);
  vec2 br=uv/d; br.x+=.5*mod(floor(br.y),2.);
  vec2 v=fract(br)*d;
  float t=hash(floor(br));
  a*=.82+.3*t;
  a*=1.-.16*(1.-smoothstep(.5,1.65,v.y));
  if(v.x<.62||v.y<.64)a=mix(a,mat==8?vec3(.1,.13,.15):vec3(.87,.72,.56),mat==8?.44:.29);
  if(mat==8&&v.y>5.25)a*=1.36;
 }else if(mat==2){
  vec2 v=uv/vec2(46.,5.);
  v.x+=hash(vec2(floor(v.y)))*3.;
  a*=.9+.18*hash(floor(v))+.1*hash(vec2(floor(q.x/9.),q.y));
  if(fract(v.x)<.018||fract(v.y)<.09)a*=.64;
  if(mod(q.y,5.)==1.)a*=1.08;
 }else if(mat==3){
  if(min(mod(q.x,6.),mod(q.y,6.))<.5)a*=.72;
  if(mod(floor(q.x/6.)+floor(q.y/6.),2.)>.5)a*=.86;
 }else if(mat==4||mat==11){
  vec2 v=abs(side.y)>.5?uvw.xz:abs(side.x)>.5?uvw.zy:uvw.xy;
  float stripe=mod(q.x+q.y,2.);
  a*=.95+.11*stripe;
  if(mat==11){
   float d=max(abs(v.x),abs(v.y));
   float motif=abs(mod(q.x,10.)-5.)+abs(mod(q.y,10.)-5.);
   if(d>.44||d>.362&&d<.389||motif==4.||motif==0.)a=mix(a,vec3(1.,.73,.35),.78);
   if(d>.474||motif==2.)a*=.57;
  }else if(mod(q.x+q.y*2.,17.)==0.)a*=1.15;
 }else if(mat==5){
  float st=mod(q.x-q.y*.72,31.);
  a=mix(a,vec3(.72,.89,.88),.18+.38*step(26.,st)+.24*step(13.,st)*step(st,14.));
 }
 a*=1.+rough*(mat==10?.32:.126)*detail;
 if(edge>.5 && min(fract(uv.x),fract(uv.y))<.057)a*=.72;
 vec3 skylight=vec3(.68,.715,.78)+n.y*.17+n.x*.045;
 vec3 sun=vec3(1.,.89,.73)*(.51*k+.08);
 vec3 base=a*(skylight*(.86+.14*s)+sun*s);
 base*=mix(vec3(1.),vec3(.39,.49,.67),night);
 if(mat==7||mat==5)base+=.33*pow(max(0.,dot(reflect(-lit,n),eye)),18.)*s;
 if(mat==6&&switches.x>.5)base=a*(1.16+.18*night);
 if(mat==5)base+=a*.21*(1.-night);
 vec3 cam=czm_inverseModelView[3].xyz;
 vec3 ray=normalize(vec3(cam.x,cam.z,-cam.y)-p);
 base=illuminate(base,a,p,n,ray,night,k,mat==6&&switches.x>.5);
 if(switches.z>.5)base=max(base,a*vec3(.61,.63,.69)*(.92+.13*n.y));
 if(mat==10)base*=.97+.1*hash(floor(p.xz*5.));
 out_FragColor=vec4(base,mat==5?.52:1.);
}`;
const cube=[];
for(let s of [1,-1])for(let i=0;i<3;i++)for(let [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
 const p=[0,0,0],n=[0,0,0];n[i]=s;p[i]=s/2;p[(i+1)%3]=a/2;p[(i+2)%3]=b*s/2;cube.push(...p,...n)
}
const cubeIndices=new Uint16Array(Array.from({length:6},(_,i)=>[0,1,2,0,2,3].map(j=>4*i+j)).flat());
const unitCube=new Float32Array(cube);
export function intact(rec,level){
 if(rec.fall||rec.changed)return false;
 return !rec.m.floors.some((f,i)=>(level==null||level===i)&&f.phy?.revision>0);
}
export function gabineteView(C,scene,source=liveCabinet){
 const ctx=scene.context,M=C.Matrix4,V=C.Cartesian3;
 const states=new Map(),maxCache=15;
 let shader,dead=false,programFailed=false;
 const eye=new V(0,0,1),avatar=new V();
 const rs=C.RenderState.fromCache({...foliageStencil(C),depthTest:{enabled:true},depthMask:true,cull:{enabled:true},blending:C.BlendingState.ALPHA_BLEND});
 const names=['vert','nn','anchor','dim','rgb','props','bias'];
 const attributes=(buffer,sizes,start,div)=>{
   const stride=sizes.reduce((a,b)=>a+b)*4;let off=0;
   return sizes.map((size,i)=>{
     const a={index:start+i,vertexBuffer:buffer,componentsPerAttribute:size,componentDatatype:C.ComponentDatatype.FLOAT,strideInBytes:stride,offsetInBytes:off,instanceDivisor:div};
     off+=size*4;return a
   })
 };
 const lit=new V(-.61,.51,.61),up=new V(),sun=[lit.x,lit.y,lit.z];
 let night=0,worker,serial=0;
 function prepare(slot,data,inside){
   slot.data=data;slot.inside=inside;
   if(worker!==false&&typeof Worker!=='undefined'){
     try{
       if(!worker){
         worker=new Worker(new URL('./gabinete/light.js',import.meta.url));
         worker.onmessage=({data:{id,volume}})=>{
           for(const entry of states.values())if(entry.id===id){
            if(entry.cmd)entry.refresh=V7Light.restore(volume);
            else entry.volume=V7Light.restore(volume);
           }
         };
         worker.onerror=()=>{
           worker.terminate();worker=false;
           for(const entry of states.values())if(entry.data&&!entry.volume)entry.volume=V7Light.bake(entry.data,entry.inside,sun);
         };
       }
       slot.id=++serial;slot.inside=inside;
       worker.postMessage({id:slot.id,data,inside,sun});return;
     }catch(e){console.warn('Lighting worker unavailable',e)}
   }
   slot.volume=V7Light.bake(data,inside,sun);
 }
 function release(slot){
   slot.cmd?.vertexArray.destroy();slot.texture?.destroy();
 }
 // Keep the simulation and the glazing order intact. Reject only complete
 // exterior boxes, using conservative bounds in the moving deck frame.
 function upload(slot,live,inside){
   const data=V7Light.ordered(live);
   if(inside){slot.ib.copyFromArrayView(data);return}
   const bounds=[];
   for(let i=0;i<data.length;i+=16*32){
     let a=Infinity,b=Infinity,c=Infinity,d=-Infinity,e=-Infinity,f=-Infinity;
     const end=Math.min(data.length,i+16*32);
     for(let j=i;j<end;j+=16){
       const x=data[j],y=data[j+1],z=data[j+2],r=(Math.abs(data[j+3])+Math.abs(data[j+5]))*.5,h=Math.abs(data[j+4])*.5;
       a=Math.min(a,x-r);b=Math.min(b,y-h);c=Math.min(c,z-r);
       d=Math.max(d,x+r);e=Math.max(e,y+h);f=Math.max(f,z+r);
     }
     bounds.push({i,end,x:(a+d)/2,y:-(c+f)/2,z:(b+e)/2,r:Math.hypot(d-a,e-b,f-c)*.5+.05});
   }
   slot.groups={data,bounds,visible:new Float32Array(data.length)};
 }
 const worldBounds=new C.BoundingSphere();
 function submit(slot,volume){
   const {cmd,groups}=slot;
   if(!groups)return cmd.instanceCount>0;
   const {data,bounds,visible}=groups;
   const scale=M.getMaximumScale(cmd.modelMatrix);
   let changed=false;
   for(const g of bounds){
     V.fromElements(g.x,g.y,g.z,worldBounds.center);
     M.multiplyByPoint(cmd.modelMatrix,worldBounds.center,worldBounds.center);
     worldBounds.radius=g.r*scale;
     const show=volume.computeVisibility(worldBounds)!==C.Intersect.OUTSIDE;
     if(g.show!==show){g.show=show;changed=true}
   }
   if(changed){
     let end=0;
     for(const g of bounds)if(g.show){
       visible.set(data.subarray(g.i,g.end),end);end+=g.end-g.i;
     }
     if(end)slot.ib.copyFromArrayView(visible.subarray(0,end));
     cmd.instanceCount=end/16;
   }
   return bounds.length>0&&cmd.instanceCount>0;
 }
 function gpu(slot,inside){
   const {data,volume:f}=slot;
   if(programFailed)throw Error('Cabinet shader unavailable');
   if(!shader){
     try{
       const program=C.ShaderProgram.fromCache({context:ctx,attributeLocations:Object.fromEntries(names.map((n,i)=>[n,i])),vertexShaderSource:vs,fragmentShaderSource:fs});
       try{program._bind()}catch(e){program.destroy();throw e}
       shader=program;
     }catch(e){programFailed=true;throw e}
   }
   let vb,ib,va;
   try{
     // Initialise the actual program here; a failed optional detail shader must
     // not take down the world render loop.
     vb=C.Buffer.createVertexBuffer({context:ctx,typedArray:unitCube,usage:C.BufferUsage.STATIC_DRAW});
     ib=C.Buffer.createVertexBuffer({context:ctx,sizeInBytes:slot.reserve||slot.kit.out.byteLength,usage:C.BufferUsage.DYNAMIC_DRAW});
     slot.ib=ib;upload(slot,slot.kit.live,inside);
     va=new C.VertexArray({context:ctx,indexBuffer:C.Buffer.createIndexBuffer({context:ctx,typedArray:cubeIndices,
       indexDatatype:C.IndexDatatype.UNSIGNED_SHORT,usage:C.BufferUsage.STATIC_DRAW}),attributes:[...attributes(vb,[3,3],0,0),...attributes(ib,[3,3,3,4,3],2,1)]});
     const grid=new C.Cartesian4(...f.grid),base=new C.Cartesian4(...f.origin,f.step),switches=new V(1,1,inside?1:0);
     slot.grid=grid;slot.base=base;slot.switches=switches;
     slot.texture=new C.Texture({context:ctx,flipY:false,source:{width:f.width,height:f.height,arrayBufferView:f.bytes},
       sampler:new C.Sampler({minificationFilter:C.TextureMinificationFilter.LINEAR,magnificationFilter:C.TextureMagnificationFilter.LINEAR})});
     return new C.DrawCommand({vertexArray:va,shaderProgram:shader,renderState:rs,pass:C.Pass.OPAQUE,cull:false,count:inside?36:18,instanceCount:slot.kit.live.length/16,
       uniformMap:{...apertureMap(scene),avatar:()=>avatar,eye:()=>eye,clipMode:()=>inside?1:0,night:()=>night,lit:()=>lit,radianceMap:()=>slot.texture,volumeGrid:()=>grid,volumeBase:()=>base,switches:()=>switches}})
   }catch(e){
     slot.texture?.destroy();slot.texture=null;
     if(va)va.destroy();else{vb?.destroy();ib?.destroy()}
     throw e
   }
 }
 // A distant model only needs its world origin. Do not run the floor
 // planner, simulation or interaction registry for an aerial view.
 const aerial=new WeakMap();
 function shell(p){
   let r=aerial.get(p);
   if(!r){
    const z=p.foot.map(a=>a[1]);
    const originXYZ=[Math.min(...p.foot.map(a=>a[0])),p.floor,(Math.min(...z)+Math.max(...z))/2];
    aerial.set(p,r={p,aerial:true,m:{plotId:p.id,originXYZ}});
   }
   return r;
 }
 function request(rec,level){
   const key=rec.m.plotId+':'+(rec.aerial?'air':level??'ext');
   let slot=states.get(key);
   if(slot){states.delete(key);states.set(key,slot);return slot}
   slot={};states.set(key,slot);
   (rec.p.station!=null?crownCabinet:source).model(rec.m.plotId).then(model=>{
     if(dead||states.get(key)!==slot)return;
     if(rec.aerial&&model){
       const data=voxelRuns(model);
       slot.kit={out:data,live:data,store:{lit:true}};
       prepare(slot,data,false);return;
     }
     if(!model||!compatible(rec.m,model))throw Error('V7 cabinet footprint mismatch '+rec.m.plotId);
     const pins=[],data=voxelRuns(model,{interior:level!=null,level:level??0,contents:true,pins,stair:level!=null&&rec.m.floors[level].stair});
     const floor=rec.m.floors[level??0];
     const kit=slot.kit=V7Kit.create(data,pins,floor.usage??={},level==null?{doors:floor.scene.doors,solids:floor.scene.solids,blocks:floor.scene.blocks,things:[],exterior:true}:floor.scene,native);
     kit.tick(0);prepare(slot,carveRuns(kit.lighting(),rec.m,level),level!=null)
   }).catch(e=>{slot.error=true;console.warn('Cabinet detail unavailable:',e)});
   return slot
 }
 function render(q,list,matrix){
   const v=q.v7||q.crown,active=new Set(),selected=[];
   if(!v.cave&&(!v.ride||!v.cut||v.room)&&(!v.route||v.route.kind==='Puente')){
     if(v.room&&!v.room.fall)selected.push([v.room,v.level]);
     else if(!v.room){
       const candidates=v.near.map(p=>v.loaded.get(p.id)).filter(r=>r&&!r.fall&&Math.hypot(r.p.center[0]-q.x,r.p.center[1]-q.z)<(v.dorsal?185:82));
       candidates.sort((a,b)=>Math.hypot(a.p.center[0]-q.x,a.p.center[1]-q.z)-Math.hypot(b.p.center[0]-q.x,b.p.center[1]-q.z));
       // A large landmark must never evict the entrance at the player's feet.
       const dist=r=>Math.min(...r.m.floors[0].scene.doors.filter(d=>d.kind==='entrada').map(d=>Math.hypot(q.x-r.m.originXYZ[0]-d.center[0],q.z-r.m.originXYZ[2]-d.center[1])));
       candidates.sort((a,b)=>Number(dist(b)<12)-Number(dist(a)<12));
       for(const r of candidates.slice(0,v.dorsal?10:6))selected.push([r,null]);
       if(selected.length<12){
        const range=p=>Math.hypot(p.center[0]-q.x,p.center[1]-q.z);
        const distance=p=>range(p)*(['temple','wheel','castle','church'].includes(p.kind)?.32:1);
        const far=v.near.filter(p=>!v.loaded.get(p.id)?.fall&&!v.loaded.get(p.id)?.damage&&
          !selected.some(([r])=>p===r.p)&&range(p)<(v.dorsal?720:110));
        far.sort((a,b)=>distance(a)-distance(b));
        for(const p of far.slice(0,Math.min(8,12-selected.length)))selected.push([shell(p),null]);
       }
     }
   }
   const dir=scene.globe?.material?.uniforms?.sunWorld;
   if(dir&&selected.length){
     const elevation=V.dot(V.normalize(scene.camera.positionWC,up),dir);
     night=Math.min(1,Math.max(0,.5-elevation*3));
     // Inverse of the deck's orthogonal basis (x, -z, y), ignoring scale.
     const along=j=>(dir.x*matrix[j]+dir.y*matrix[j+1]+dir.z*matrix[j+2])/Math.hypot(matrix[j],matrix[j+1],matrix[j+2]);
     lit.x=sun[0]=along(0);lit.y=sun[1]=along(8);lit.z=sun[2]=-along(4);
   }
   v.kits=[];
   if(v.room){avatar.x=q.x-v.room.m.originXYZ[0];avatar.z=q.z-v.room.m.originXYZ[2]}
   eye.x=v.eye[0];eye.z=v.eye[1];
   for(const [rec,level] of selected){
     const slot=request(rec,level);
     if(slot.kit&&!rec.aerial){
       v.kits.push({rec,kit:slot.kit,level});
       if(slot.damage!==rec.damage){slot.damage=rec.damage;slot.kit.redraw=true;slot.lightDirty=true}
     }
     if(slot.data&&slot.volume&&!slot.error){
       try{slot.cmd=gpu(slot,level!=null);if(level!=null)slot.kit.redraw=true}catch(e){slot.error=true;console.warn('Cabinet GPU unavailable:',e)}
       delete slot.data;
     }
     if(slot.cmd&&!slot.error){
       const kit=slot.kit;
       
       if(kit.redraw){
        const damaged=data=>rec.damage||rec.m.floors[level]?.scene.openings?.length?carveRuns(data,rec.m,level):data;
        const live=damaged(kit.live);
        if(live.byteLength>slot.ib.sizeInBytes){
         slot.cmd.vertexArray.destroy();slot.texture.destroy();
         slot.reserve=live.byteLength*1.5;
         slot.cmd=gpu(slot,level!=null);
        }
        upload(slot,live,slot.inside);slot.cmd.instanceCount=live.length/16;kit.redraw=false;
        if(kit.relight()||slot.lightDirty){
         slot.lightDirty=false;const data=damaged(kit.lighting());
         if(worker){slot.id=++serial;worker.postMessage({id:slot.id,data,inside:slot.inside,sun})}
         else slot.refresh=V7Light.bake(data,slot.inside,sun);
        }
       }
       slot.switches.x=Number(kit.store.lit);
       if(slot.refresh){
        const f=slot.volume=slot.refresh;slot.refresh=null;
        const source={width:f.width,height:f.height,arrayBufferView:f.bytes};
        if(f.width===slot.texture.width&&f.height===slot.texture.height)slot.texture.copyFrom({source});
        else{
         const sampler=slot.texture.sampler;
         slot.texture.destroy();slot.texture=new C.Texture({context:ctx,source,flipY:false,sampler});
        }
        C.Cartesian4.fromArray(f.grid,0,slot.grid);C.Cartesian4.fromElements(...f.origin,f.step,slot.base);
       }
       const f=slot.volume;
       if(level!=null&&night<1&&f.sunlight(sun))slot.texture.copyFrom({source:{width:f.width,height:f.height,arrayBufferView:f.bytes}});
       const [x,h,z]=rec.m.originXYZ,y=h+(level==null?0:rec.m.floors[level].base);
       slot.cmd.modelMatrix=M.multiplyByTranslation(matrix,new V(x,-z,y),slot.cmd.modelMatrix||new M());
       if(submit(slot,scene.frameState.cullingVolume)){
         const bounds=slot.cmd.boundingVolume??=new C.BoundingSphere(),p=rec.p;
         V.fromElements(p.center[0],-p.center[1],p.floor+p.spec.height*.5,bounds.center);
         M.multiplyByPoint(matrix,bounds.center,bounds.center);
         bounds.radius=Math.hypot(p.spec.height,Math.max(...p.foot.map(([x,z])=>Math.hypot(x-p.center[0],z-p.center[1]))))+12;
         list.push(slot.cmd);
       }
       active.add(rec.m.plotId);
     }
   }
   // Evict resources as the player changes floor or walks across the city.
   while(states.size>maxCache){const key=states.keys().next().value,slot=states.get(key);release(slot);states.delete(key)}
   return active
 }
 return {render,destroy(){dead=true;if(worker)worker.terminate();for(const slot of states.values())release(slot);states.clear();shader?.destroy()}}
}
