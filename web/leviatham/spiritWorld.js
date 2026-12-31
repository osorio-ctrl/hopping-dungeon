import {apertureHeader,apertureMap} from '../mage/visibility.js';
import {collideHull} from './collision.js';
import {offset,point} from '../magic/coordinates.js';
import {ghostMeshes,spiritDepth} from './ghostMesh.js';
import {courseVector,streetFrame} from './footing.js';
import {contact} from '../combat/injury.js';
import {delta} from '../fauna/ecology.js';
import {guard,hitEscort,wound,orbit} from './escort.js';
import {spectral,spectralIn,spectralOut} from './spectral.js';

// Wounded and summoned spirits use already-deformed triangles.
const streamCaster={attributes:{motePosition:0,moteColor:1,moteSize:2},fragment:spiritDepth,
 vertex:spectralIn+'void main(){gl_Position=projectLocal(motePosition);tint=moteColor;}'};

export function spiritWorld(C,scene,field){
 const {context}=scene,V=C.Cartesian3,M=C.Matrix4,realm=guard((...args)=>field.hurtPlayer?.(...args),false);
 const {group}=realm;
 field.spirits=group;
 field.blastSpirit=(q,r,power)=>{
   if(active)for(const a of group)if(a.hp&&delta(a,q).d<r+1.5*a.size){
     const hit=contact(a,q,r);
     if(hit)wound(a,power,hit);
   }
 };
 const hud=document.getElementById('guardLife');
 const place=new V(),local=new V(),frame=new M(),inverse=new M();
 const sphere=new C.BoundingSphere(new V(),1);
 const light={...apertureMap(scene),ghostPhase:()=>Math.sin(realm.clock*1.7),ghostDive:()=>scene.diveDepth>0?1:0};
 const gpu=ghostMeshes(C,context,frame,light);
 const batch=spectral((...args)=>scene.fragment?.(...args),gpu,(bird,tips,front,size,fade)=>{
   scene.wingWind?.emit(bird,frame,tips,front,size,bird.z>0?fade*.72:0);
 },(a,body)=>scene.aimTarget?.(a,body,true));
 let shader,disposed=false,active=false;
 const commands=[];
 field.hitSpirit=(q,b,dt)=>active&&hitEscort(group,q,b,dt);
 function make(i,bytes){
   const buf=C.Buffer.createVertexBuffer({context,sizeInBytes:bytes,usage:C.BufferUsage.DYNAMIC_DRAW});
   const vertexArray=new C.VertexArray({context,attributes:[3,4,1].map((n,k)=>({
     index:k,vertexBuffer:buf,componentsPerAttribute:n,componentDatatype:C.ComponentDatatype.FLOAT,
     strideInBytes:32,offsetInBytes:[0,12,28][k]}))});
   function pass(extra){
     return new C.DrawCommand({vertexArray,modelMatrix:frame,boundingVolume:sphere,shaderProgram:shader,
       uniformMap:light,
       pass:C.Pass.OPAQUE,primitiveType:i===2?C.PrimitiveType.POINTS:C.PrimitiveType.TRIANGLES,
       renderState:C.RenderState.fromCache({depthTest:{enabled:true},cull:{enabled:false},...extra})});
   }
   const blend=C.BlendingState.ALPHA_BLEND;
   const draws=i===1?[pass({colorMask:{red:false,blue:false,green:false,alpha:false}}),
     pass({depthTest:{enabled:true,func:C.DepthFunction.EQUAL},depthMask:false,blending:C.BlendingState.PRE_MULTIPLIED_ALPHA_BLEND})]:
     [pass({depthMask:i!==2,blending:blend})];
   return {draws,vertexArray,buf,bytes};
 }
 scene.primitives.add({isDestroyed:()=>disposed,destroy(){
   disposed=true;gpu.destroy();shader?.destroy();for(const entry of commands)entry?.vertexArray.destroy();
 },update(state){
   if(!active||!state.passes.render)return;
   gpu.submit(state.commandList,scene.localShadows);
   for(let i=0;i<3;i++){
     const data=batch.layers[i].data;
     if(!data.length)continue;
     shader??=C.ShaderProgram.fromCache({context,attributeLocations:{motePosition:0,moteColor:1,moteSize:2},
       vertexShaderSource:spectralIn+`
       void main(){
         gl_Position=czm_modelViewProjection*vec4(motePosition,1.);
         eyeVector=motePosition;gl_PointSize=max(1.,moteSize);dotSize=moteSize;tint=moteColor;
       }`,fragmentShaderSource:apertureHeader+spectralOut+'void main(){if(hdForeground(mageWindow))discard;out_FragColor=spiritColor();}'});
     if(!commands[i]||commands[i].bytes<data.byteLength){
       commands[i]?.vertexArray.destroy();
       commands[i]=make(i,2**Math.ceil(Math.log2(data.byteLength)));
     }
     const entry=commands[i];
     entry.buf.copyFromArrayView(data);
     for(const draw of entry.draws){draw.count=data.length/8;state.commandList.push(draw)}
     if(i!==2)scene.localShadows?.cast(entry.draws[0],streamCaster);
   }
 }});
 return function tick(boss,animals,player,ground,dt,utc){
   const eye=scene.camera.positionWC,p=boss.pose;
   const spine=boss.visible?boss.spine:null;
   field.weaponSpirits=[];
   if(boss.dead){active=false;hud.hidden=true;return}
   if(!spine&&!active){hud.hidden=true;return}
   if(boss.frozen)dt=0;
   else{
     // Only the large, independently moving hunters have enough momentum
     // to excavate rock. Orbiting escorts share the host's course.
     const mobile=group.filter(a=>a.size>=12&&a.mode==='chase'&&!a.resident&&a.hp>0);
     for(const a of mobile)a.previous={lon:a.lon,lat:a.lat,z:a.z};
     // During a boss fight the cast owns dispatch and its shared hit
     // window. Do not send two extra independent hunters at the player.
     realm.update(p,spine,animals,boss.provoked?null:player,ground,dt,utc,boss.streets);
     if(dt>0&&!boss.previewing)for(const a of mobile){
       if(a.mode!=='chase'||!a.hp)continue;
       const from=a.previous,[dx,dy]=offset(from,a),dz=a.z-from.z;
       const speed=Math.hypot(dx,dy,dz)/dt;
       if(speed>3){
         const hit=collideHull(a,{speed,heading:a.heading},{field,strike:wound,surface:q=>{
           const z=ground(q).h;
           return {wet:!(z>.2),z};
         }},dt);
         if(hit&&!hit.fatal)a.avoid={time:.8,turn:hit.turn,brake:hit.brake};
       }
       if(!a.avoid)continue;
       const k=a.avoid.time/.8,turn=k*a.avoid.turn*.95,c=Math.cos(turn),s=Math.sin(turn);
       const f=1-a.avoid.brake*k;
       Object.assign(a,point(from,(dx*c+dy*s)*f,(dy*c-dx*s)*f));
       a.z=from.z+f*dz+Math.abs(turn)*dt*3;
       a.heading+=turn*dt;
       a.avoid.time-=dt;
       if(a.avoid.time<=0)delete a.avoid;
     }
   }
   active=!!spine||group.some(a=>a.mode==='chase'||a.mode==='burst');
   const locked=group.filter(a=>a.hp&&(a.mode==='chase'&&a.target===player||a.resident&&a.pursuing&&player?.deck));
   hud.hidden=!player||!locked.length||!!player.dead;
   if(!hud.hidden)hud.textContent='Ánimas × '+locked.length;
   if(!active)return;
   batch.clear(realm.clock);
   C.Transforms.eastNorthUpToFixedFrame(eye,C.Ellipsoid.WGS84,frame);M.inverseTransformation(frame,inverse);
   V.clone(eye,sphere.center);sphere.radius=1;
   const cam=scene.camera;
   const frustum=cam.frustum.computeCullingVolume(eye,cam.directionWC,cam.upWC);
   const bounds=new C.BoundingSphere();
   const toEye=boss.chart&&M.multiply(inverse,boss.chart,new M());
   const localAxis=v=>{
     const axis=M.multiplyByPointAsVector(toEye,V.fromArray(courseVector(p,v)),new V());
     return [axis.x,axis.y,axis.z];
   };
   const extra=boss.arena.entities.filter(b=>b.kind==='spirit'&&!b.borrow&&b.age>=0).map(b=>b.spirit);
   field.weaponSpirits=extra.length?group.concat(extra):group;
   for(const a of field.weaponSpirits){
     if(a.mode==='lost'||!spine&&a.mode!=='chase'&&a.mode!=='burst'||!Number.isFinite(a.lon))continue;
     const stunned=a.stiffUntil>performance.now();
     if(stunned)a.staticClock??=realm.clock;else delete a.staticClock;
     const fixed=!stunned&&!boss.frozen&&spine&&toEye&&['orbit','forming'].includes(a.mode)?orbit(a,spine,realm.clock):null;
     if(fixed||a.ward&&spine){
       // Render in the exact ECEF deck frame used by arrows and blades.
       // The geographic approximation can be metres off near the poles.
       const point=fixed?fixed.pos:streetFrame(spine,a.ward[0],a.ward[2],-a.ward[1]).pos;
       M.multiplyByPoint(boss.chart,V.fromArray(courseVector(p,point)),place);
       const g=C.Cartographic.fromCartesian(place);
       a.lon=g.longitude*180/Math.PI;a.lat=g.latitude*180/Math.PI;a.z=g.height;
     }else V.fromDegrees(a.lon,a.lat,a.z,C.Ellipsoid.WGS84,place);
     const d=V.distance(eye,place);
     if(d>57000||scene.diveDepth&&d>155+a.size&&!boss.tracking&&!a.summoned&&!extra.includes(a))continue;
     // Preserve AI and hit coordinates before culling the procedural pose.
     V.clone(place,bounds.center);
     bounds.radius=Math.max(a.size*(a.drops?3:1.45),a.resident?0:d*.065);
     if(!a.attack&&frustum.computeVisibility(bounds)===C.Intersect.OUTSIDE)continue;
     if(player?.deck&&a.resident&&d>Math.max(180,36*a.size))continue;
     sphere.radius=Math.max(sphere.radius,d+bounds.radius+100);
     M.multiplyByPoint(inverse,place,local);
     if(fixed){
       batch.put(a,[local.x,local.y,local.z],localAxis(fixed.R),localAxis(fixed.F),localAxis(fixed.U),d,realm.clock,dt);
       continue;
     }
     const h=a.heading,u=Math.sin(h),v=Math.cos(h),c=Math.cos(a.pitch),s=Math.sin(a.pitch);
     batch.put(a,[local.x,local.y,local.z],[v,-u,0],[u*c,v*c,s],[-u*s,-v*s,c],d,a.staticClock??realm.clock,stunned?0:dt);
   }
 };
}
