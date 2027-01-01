import {obstacleHeader,apertureMap} from '../mage/visibility.js';
// All equipment, including the swept edge and the projectile, is specified
// in the same right-handed east, north, up frame measured in metres.
import {arrowColors} from './quiver.js';
const {sin,cos,hypot,min,max}=Math;
export const add=(a,b,s=1)=>[a[0]+s*b[0],a[1]+s*b[1],a[2]+s*b[2]];
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
export const unit=a=>{const d=hypot(...a)||1;return [a[0]/d,a[1]/d,a[2]/d]};
export const forward=(yaw,pitch=0)=>[sin(yaw)*cos(pitch),cos(yaw)*cos(pitch),sin(pitch)];
const up=[0,0,1];
export function assistAxis(raw,to,weight,limit){
 const diff=add(to,raw,-1),d=hypot(...diff);
 if(d>1.85||!weight)return raw;
 return unit(add(raw,diff,min(weight,limit/(d||1))));
}
export function swordGrip(joints){
 const hand=joints[14],axis=unit(add(hand,joints[26],-1));
 return {hand,axis,tip:add(hand,axis,1.99)};
}
export function bowLine(grip,nock){return unit(add(grip,nock,-1))}
export function edge(tool,hand,heading){
 const a=heading+tool.x*1.48,p=tool.y*1.19+.08;
 const axis=forward(a,p);
 return {hand,axis,tip:add(hand,axis,1.99)};
}
export function sweep(previous,current,hit){
 const dh=add(current.hand,previous.hand,-1),dp=add(current.tip,previous.tip,-1);
 const n=min(40,max(1,Math.ceil(hypot(...dp)/.155)));
 for(let k=1;k<=n;k++){
   const hand=add(previous.hand,dh,k/n);
   const tip=add(previous.tip,dp,k/n);
   const line=add(tip,hand,-1);
   for(let j=2;j<=13;j++)if(hit(add(hand,line,j/13),.115))return true;
 }
 return false;
}
// The large mounts use the same flight law with a heavier, faster bolt.
export const mountedRange=1350,mountedDrag=.00012;
export const arrowSpeed=(draw,mounted=false)=>mounted?200+320*draw:28+20*draw;
export const arrowDrag=.0017,arrowGravity=9.81,arrowRest=.05;
export function shot(origin,axis,draw,mounted=false){
 const v=unit(axis).map(x=>x*arrowSpeed(draw,mounted));
 return {p:origin.slice(),v,age:0,mounted,draw,distance:0,axis:unit(axis),stuck:false};
}
export function fly(a,dt,wind,hit){
 a.age+=dt;
 if(a.stuck)return;
 const steps=max(1,Math.ceil(dt*hypot(...a.v)/.14)),h=dt/steps;
 for(let i=0;i<steps;i++){
   const vx=a.v[0],vy=a.v[1],vz=a.v[2];
   const dx=wind[0]-vx,dy=wind[1]-vy,dz=wind[2]-vz,drag=(a.mounted?mountedDrag:arrowDrag)*hypot(dx,dy,dz);
   const ax=dx*drag,ay=dy*drag,az=-arrowGravity+dz*drag,hh=.5*h*h;
   const p=[a.p[0]+vx*h+ax*hh,a.p[1]+vy*h+ay*hh,a.p[2]+vz*h+az*hh];
   a.v=[vx+ax*h,vy+ay*h,vz+az*h];
   if(a.mounted){
     a.distance+=hypot(p[0]-a.p[0],p[1]-a.p[1],p[2]-a.p[2]);
     if(a.distance>mountedRange){a.expired=true;return}
   }
   if(hit(p,a.p,a.v)){
     // Keep the rendered tip at the sample that actually hit the voxel.
     a.p=p;a.axis=unit(a.v);a.stuck=true;a.age=0;return;
   }
   a.p=p;
 }
 a.axis=unit(a.v);
}
const mix=(a,b,t)=>add(a,add(b,a,-1),t);
export function perchPoint(joints){
 // The folded feet sit 24 cm below the chest. Add the forearm half thickness.
 return add(mix(joints[24],joints[25],.78),up,.332);
}
export function heldSword(joints,yaw,guard,tool){
 const sign=tool?.preview?1:-1;
 const grip=swordGrip(joints);
 if(tool?.shield||tool?.offHandBusy){
   const pitch=max(-1.22,min(1.43,.39+tool.y*1.25+tool.vy*.12));
   grip.axis=forward(yaw+sign*(tool.x*1.33+tool.vx*.17),pitch);
   if(tool.assist)grip.axis=assistAxis(grip.axis,unit(add(tool.assist.point,grip.hand,-1)),tool.assist.weight,1.08);
   grip.tip=add(grip.hand,grip.axis,1.99);
 }
 if(!guard)return grip;
 const axis=unit(mix(grip.axis,forward(yaw-sign*1.17,.62),guard));
 return {...grip,axis,tip:add(grip.hand,axis,1.99)};
}
export function heldBow(joints,yaw,guard,sign=-1){
 const grip=mix(joints[26],joints[14],guard);
 const dir=unit(mix(bowLine(joints[26],joints[14]),forward(yaw-sign*1.22,-.28),guard));
 const length=hypot(...add(joints[26],joints[14],-1));
 return {grip,dir,nock:add(grip,dir,-(length*(1-guard)+.34*guard))};
}
export function guardFrame(joints,yaw,raised,angle=0,sign=-1,twoHands=false){
 const elbow=joints[24],wrist=joints[25],axis=unit(add(wrist,elbow,-1));
 const t=Number(raised);
 // Local +X is the shield arm. Rotate the outer face forward to parry.
 const carry=twoHands?1-t:0;
 const desired=forward(yaw+sign*(1.46+.34*carry)*(1-t)-angle*t,.1*t-.64*carry);
 const dot=axis.reduce((v,a,i)=>v+a*desired[i],0);
 const front=unit(add(desired,axis,-.94*dot));
 const side=unit(cross(front,up)),vertical=cross(side,front);
 return {front,side,vertical,axis,hub:add(mix(elbow,wrist,.53-.20*carry),front,.215)};
}
// A single stream of faceted prisms, shared by the globe and the inspector.
export function weaponMesh(capacity=9800){
 const vertices=new Float32Array(capacity*6);
 // Reuse corners and topology across the bow, shield and all moving shafts.
 const corners=new Float64Array(24);
 const faces=[0,1,2,0,2,3,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7];
 const light=[.7,1,.72,.88,1,.83];
 let used=0,revision=0;
 function segment(a,b,w,d,color,flat=up,end=1){
   if(used+216>vertices.length)return;
   const z=unit(add(b,a,-1)),u=cross(z,flat);
   const x=unit(hypot(...u)<.01?cross(z,Math.abs(z[1])>.98?[1,0,0]:[0,1,0]):u),y=cross(x,z);
   for(let v=0;v<8;v++){
     const t=v>=4,r=(t?end:1)*.5,p=t?b:a;
     const dx=((v+1)&2)?w*r:-w*r,dy=(v&2)?d*r:-d*r;
     for(let j=0;j<3;j++)corners[v*3+j]=p[j]+x[j]*dx+y[j]*dy;
   }
   const red=((color>>16)&255)/255,green=((color>>8)&255)/255,blue=(color&255)/255;
   for(let f=0;f<6;f++){
     const r=red*light[f],g=green*light[f],b=blue*light[f];
     for(let k=6*f;k<6*f+6;k++){
       const i=3*faces[k];
       vertices[used++]=corners[i];vertices[used++]=corners[i+1];vertices[used++]=corners[i+2];
       vertices[used++]=r;vertices[used++]=g;vertices[used++]=b;
     }
   }
 }
 // Surface quads share the equipment vertex format and shadow pass.
 function face(p,frame,c,i,cell,col,k){
   if(used+36>vertices.length)return;
   const [x,y,z]=frame,u=frame[(i+1)%3],v=frame[(i+2)%3];
   const r=(col>>16)*k/255,g=((col>>8)&255)*k/255,b=(col&255)*k/255;
   for(let j=0;j<3;j++){
     const o=p[j]+x[j]*c[0]+y[j]*c[1]+z[j]*c[2],s=u[j]*cell*.5,t=v[j]*cell*.5;
     corners[j]=o-s-t;corners[j+3]=o+s-t;corners[j+6]=o+s+t;corners[j+9]=o-s+t;
   }
   for(let j=0;j<6;j++){
     const m=faces[j]*3;
     vertices[used++]=corners[m];vertices[used++]=corners[m+1];vertices[used++]=corners[m+2];
     vertices[used++]=r;vertices[used++]=g;vertices[used++]=b;
   }
 }
 function sword({hand,axis,scale=1}){
   const side=unit(cross(axis,up)),n=unit(cross(side,axis));
   const at=(f,w=0)=>add(add(hand,axis,f>.28?f*scale:f),side,w);
   segment(at(-.49),at(.25),.116,.108,0x4b3029,n);
   for(let i=0;i<5;i++)segment(at(-.28+.094*i),at(-.249+.094*i),.129,.122,0x967046,n);
   segment(at(-.57),at(-.46),.16,.15,0xefbd64,n);
   segment(at(.17,-.34),at(.17,.34),.115,.118,0xe4ad5e,n);
   segment(at(.09),at(.28),.21,.165,0xf3cf84,n);
   segment(at(.13),at(.23),.115,.19,0x50c9bb,n);
   segment(at(.28),at(1.71),.202,.069,0xd5e3e8,n);
   segment(at(.28),at(1.71),.087,.078,0x83a1b0,n);
   segment(at(.28,.095),at(1.71,.095),.028,.08,0xffffff,n);
   segment(at(1.7),at(1.99),.20,.066,0xe8f6f9,n,.03);
 }
 function shield(joints,yaw,raised,angle=0,sign=-1,twoHands=false){
   const {front,side,hub,vertical,axis}=guardFrame(joints,yaw,raised,angle,sign,twoHands);
   // Two separate enarmes run from the back of the board around the forearm.
   for(const f of [-.12,.12]){
     const strap=add(hub,axis,f),base=add(strap,front,-.21);
     const across=unit(cross(front,axis));
     segment(add(base,across,-.1),add(base,across,.1),.053,.049,0x6d4228,front);
     for(const sign of [-1,1])segment(add(base,across,sign*.1),add(strap,across,sign*.1),.046,.046,0x976639,axis);
   }
   for(let i=-6;i<=6;i++){
     const h=.084*i,half=.54*Math.sqrt(1-(i/6.7)**2);
     const p=add(hub,vertical,h),at=d=>add(p,side,d);
     segment(at(-half),at(half),.105,.089,Math.abs(i)===6?0xe9b85e:i%2?0x355858:0x2d4c4c,vertical);
     for(const sign of [-1,1])segment(at(sign*(half-.065)),at(sign*(half+.018)),.145,.108,0xedbe72,vertical);
   }
   segment(add(hub,front,.04),add(hub,front,.13),.32,.32,0xd7a35b,vertical,.63);
   segment(add(hub,front,.13),add(hub,front,.16),.16,.16,0x70dfd3);
 }
 function flute(joints,down,yaw=0,sign=-1){
   const a=joints[14],b=joints[26];
   const dir=down?forward(yaw-sign*1.32,-1.14):unit(add(a,b,-1));
   // Keep the right hand on the same key even when the left arm is occupied.
   const at=t=>add(a,dir,t);
   segment(at(-.78),at(.34),.067,.068,0x508682);
   for(const x of [-.78,-.70,-.11,.23,.3])segment(at(x),at(x+.042),.087,.089,0xffd384);
   for(let i=0;i<6;i++)segment(at(-.16-i*.082),add(at(-.16-i*.082),up,.053),.04,.043,0xffefbd);
 }
 function arrow(tip,axis,type){
   const at=t=>add(tip,axis,t);
   if(type&&type!=='plain'){
     const col=arrowColors[type];
     segment(at(-.37),at(-.16),.138,.138,col);
     if(type==='blast')segment(at(-.31),at(-.24),.17,.17,0x4e3020);
     if(type==='rope')for(let k=0;k<4;k++)segment(at(-.42-.045*k),at(-.39-.045*k),.11,.11,col);
     if(type==='taser')for(const s of [-1,1]){
       const side=unit(cross(axis,up));segment(add(at(-.24),side,.082*s),add(tip,side,.082*s),.032,.032,col);
     }
   }
   segment(at(-1.25),at(-.11),.037,.037,0xe9c28a);
   segment(at(-.185),tip,.135,.098,0xc8d8da,up,.06);
   segment(at(-1.21),at(-1.025),.14,.035,arrowColors[type]??0x53caba,up,.42);
   segment(at(-1.21),at(-1.025),.036,.134,0xf3cb79,up,.42);
 }
 function bow(grip,draw,axis,loaded=true,cant=-.14,type){
   const side=unit(cross(axis,up)),vertical=unit(add(cross(side,axis),side,cant));
   for(const s of [-1,1]){
     let last=grip;
     for(const [h,f,w,tint] of [[.17,0,.119,0x493927],[.23,.015,.142,0xeac17c],[.56,.055,.093,0xab6939],[.88,-.061,.079,0x895437],[1.04,-.19,.063,0x966342],[1.14,-.16,.056,0xe4be7a]]){
       const p=add(add(grip,vertical,s*h),axis,f);
       segment(last,p,w,w,tint,side,.88);last=p;
     }
     segment(last,draw,.014,.014,0xffedca);
   }
   if(loaded)arrow(add(draw,axis,1.25),axis,type);
 }
 return {clear(){used=0;revision++},get revision(){return revision},array:()=>vertices.subarray(0,used),sword,bow,arrow,shield,flute,segment,face};
}
const prepared=new WeakSet();
export function weaponRenderer(C,scene,capacity=9800,radius=420,casts=true,occluder=false){
 const mesh=weaponMesh(capacity),context=scene.context;
 const buffer=C.Buffer.createVertexBuffer({context,sizeInBytes:capacity*24,usage:C.BufferUsage.DYNAMIC_DRAW});
 const vertexArray=new C.VertexArray({context,attributes:[0,1].map(index=>({index,vertexBuffer:buffer,
   componentsPerAttribute:3,componentDatatype:C.ComponentDatatype.FLOAT,strideInBytes:24,offsetInBytes:index*12}))});
 const shaderProgram=C.ShaderProgram.fromCache({context,attributeLocations:{position:0,tint:1},
   vertexShaderSource:'in vec3 position;in vec3 tint;out vec3 rgb;void main(){rgb=tint;gl_Position=czm_modelViewProjection*vec4(position,1.);}',
   fragmentShaderSource:(occluder?obstacleHeader:'')+`in vec3 rgb;void main(){
     ${occluder?'if(hdForeground(mageWindow))discard;':''}
     out_FragColor=vec4(rgb,1.);}`});
 const command=new C.DrawCommand({vertexArray,shaderProgram,uniformMap:occluder?apertureMap(scene):undefined,pass:C.Pass.OPAQUE,
   renderState:C.RenderState.fromCache({depthTest:{enabled:true},depthMask:true}),boundingVolume:new C.BoundingSphere()});
 // Submit a zero-vertex draw under the loading screen. Cesium prepares
 // its log-depth shader once instead of blocking on the first weapon.
 let destroyed=false,uploaded=-1;
 scene.primitives.add({isDestroyed:()=>destroyed,destroy(){destroyed=true;vertexArray.destroy();shaderProgram.destroy()},
   update(frame){
     const data=mesh.array();
     if(!frame.passes.render)return;
     if(!prepared.has(context)){
       prepared.add(context);
       if(!data.length){
         const setup=C.DrawCommand.shallowClone(command);
         setup.count=0;setup.boundingVolume=undefined;
         frame.commandList.push(setup);
         return;
       }
     }
     if(!data.length||!command.modelMatrix)return;
     if(uploaded!==mesh.revision||command.count!==data.length/6){
       buffer.copyFromArrayView(data);command.count=data.length/6;uploaded=mesh.revision;
     }
     if(casts)scene.localShadows?.cast(command);
     frame.commandList.push(command);
   }});
 return {mesh,setFrame(m){
   command.modelMatrix=m;
   C.Matrix4.getTranslation(m,command.boundingVolume.center);command.boundingVolume.radius=radius;
 }};
}
