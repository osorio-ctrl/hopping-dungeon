import {courseVector} from './footing.js';
import {contact} from '../combat/injury.js';
import {delta} from '../fauna/ecology.js';
import {guard,hitEscort,wound,orbit} from './escort.js';
import {spectral,spectralIn,spectralOut} from './spectral.js';

export function spiritWorld(C,scene,field){
 const {context}=scene,V=C.Cartesian3,M=C.Matrix4,realm=guard((...args)=>field.hurtPlayer?.(...args)),batch=spectral((...args)=>scene.fragment?.(...args));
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
       pass:C.Pass.OPAQUE,primitiveType:i===2?C.PrimitiveType.POINTS:C.PrimitiveType.TRIANGLES,
       renderState:C.RenderState.fromCache({depthTest:{enabled:true},cull:{enabled:false},...extra})});
   }
   const blend=C.BlendingState.ALPHA_BLEND;
   const draws=i===1?[pass({colorMask:{red:false,blue:false,green:false,alpha:false}}),
     pass({depthTest:{enabled:true,func:C.DepthFunction.EQUAL},depthMask:false,blending:blend})]:
     [pass({depthMask:i!==2,blending:blend})];
   return {draws,vertexArray,buf,bytes};
 }
 scene.primitives.add({isDestroyed:()=>disposed,destroy(){
   disposed=true;shader?.destroy();for(const entry of commands)entry?.vertexArray.destroy();
 },update(state){
   if(!active||!state.passes.render)return;
   for(let i=0;i<3;i++){
     const data=batch.layers[i].data;
     if(!data.length)continue;
     shader??=C.ShaderProgram.fromCache({context,attributeLocations:{motePosition:0,moteColor:1,moteSize:2},
       vertexShaderSource:spectralIn+`
       void main(){
         gl_Position=czm_modelViewProjection*vec4(motePosition,1.);
         gl_PointSize=moteSize;dotSize=moteSize;tint=moteColor;
       }`,fragmentShaderSource:spectralOut+'void main(){out_FragColor=spiritColor();}'});
     if(!commands[i]||commands[i].bytes<data.byteLength){
       commands[i]?.vertexArray.destroy();
       commands[i]=make(i,2**Math.ceil(Math.log2(data.byteLength)));
     }
     const entry=commands[i];
     entry.buf.copyFromArrayView(data);
     for(const draw of entry.draws){draw.count=data.length/8;state.commandList.push(draw)}
   }
 }});
 return function tick(boss,animals,player,ground,dt,utc){
   const eye=scene.camera.positionWC,p=boss.pose;
   const spine=boss.visible?boss.spine:null;
   if(boss.dead){active=false;hud.hidden=true;return}
   if(!spine&&!active){hud.hidden=true;return}
   realm.update(p,spine,animals,player,ground,dt,utc,boss.streets);
   active=!!spine||group.some(a=>a.mode==='chase'||a.mode==='burst');
   const locked=group.filter(a=>a.hp&&(a.mode==='chase'&&a.target===player||a.resident&&a.pursuing&&player?.deck));
   hud.hidden=!player||!locked.length||!!player.dead;
   if(!hud.hidden)hud.textContent='Ánimas × '+locked.length;
   if(!active)return;
   batch.clear(realm.clock);
   C.Transforms.eastNorthUpToFixedFrame(eye,C.Ellipsoid.WGS84,frame);M.inverseTransformation(frame,inverse);
   V.clone(eye,sphere.center);sphere.radius=1;
   const toEye=boss.chart&&M.multiply(inverse,boss.chart,new M());
   const localAxis=v=>{
     const axis=M.multiplyByPointAsVector(toEye,V.fromArray(courseVector(p,v)),new V());
     return [axis.x,axis.y,axis.z];
   };
   for(const a of group){
     if(a.mode==='lost'||!spine&&a.mode!=='chase'&&a.mode!=='burst'||!Number.isFinite(a.lon))continue;
     const fixed=spine&&toEye&&['orbit','forming'].includes(a.mode)?orbit(a,spine,realm.clock):null;
     if(fixed){
       M.multiplyByPoint(boss.chart,V.fromArray(courseVector(p,fixed.pos)),place);
       const g=C.Cartographic.fromCartesian(place);
       a.lon=g.longitude*180/Math.PI;a.lat=g.latitude*180/Math.PI;a.z=g.height;
     }else V.fromDegrees(a.lon,a.lat,a.z,C.Ellipsoid.WGS84,place);
     const d=V.distance(eye,place);
     if(d>57000||scene.diveDepth&&d>155+a.size&&!boss.tracking)continue;
     sphere.radius=Math.max(sphere.radius,d+2*a.size+100);
     M.multiplyByPoint(inverse,place,local);
     if(fixed){
       batch.put(a,[local.x,local.y,local.z],localAxis(fixed.R),localAxis(fixed.F),localAxis(fixed.U),d,realm.clock,dt);
       continue;
     }
     const h=a.heading,u=Math.sin(h),v=Math.cos(h),c=Math.cos(a.pitch),s=Math.sin(a.pitch);
     batch.put(a,[local.x,local.y,local.z],[v,-u,0],[u*c,v*c,s],[-u*s,-v*s,c],d,realm.clock,dt);
   }
 };
}
