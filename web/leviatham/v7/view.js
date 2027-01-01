import {gabineteView} from './gabineteView.js';
import {vertex,fragment} from '../../caves/mesh.js';
import {apertureMap} from '../../mage/visibility.js';
import {triangles} from './tri.js';
import {Trial} from './sim.js';
const {abs,min,max,cos,sin,hypot,atan2}=Math;
const vs=`in vec3 pos, pigment;
out vec3 tint;
void main(){gl_Position=czm_modelViewProjection*vec4(pos,1.0);tint=pigment;}`;
const fs=`in vec3 tint;
void main(){out_FragColor=vec4(tint,1.);}`;
function rgb(c){return typeof c==='string'?parseInt(c.slice(1),16):c}
export function roomView(C,scene){
 const ctx=scene.context,M=C.Matrix4,V=C.Cartesian3;
 let buffer,vao,cmd,shade,caveCmd,caveShader,caveBuffer,oldMesh,clock=0;
 const gabinete=gabineteView(C,scene);
 // Reuse staging memory. Cesium consumes the active prefix only.
 let xyz=new Float32Array(65536),used=0,stable=null,fading=false;
 const quad=(a,b,c,d,col,k=1)=>{
 const n=rgb(col)||0x846449,r=(n>>16&255)*k/255,g=(n>>8&255)*k/255,l=(n&255)*k/255;
 if(used+36>xyz.length){const next=new Float32Array(xyz.length*2);next.set(xyz);xyz=next}
 for(let p of [a,b,c,c,d,a]){
   xyz[used++]=p[0];xyz[used++]=-p[2];xyz[used++]=p[1];
   xyz[used++]=r;xyz[used++]=g;xyz[used++]=l;
 }
 };
 function box(x,y,z,w,h,d,col,a=0,slope=0){
 const u=cos(a)*w/2,v=sin(a)*w/2,i=-sin(a)*d/2,j=cos(a)*d/2;
 const f=(t,s,h)=>[x+t*u+s*i,y+h+t*slope*.5,z+t*v+s*j];
 const p=[f(-1,-1,0),f(1,-1,0),f(1,1,0),f(-1,1,0)],q=p.map(([x,y,z])=>[x,y+h,z]);
 quad(...q,col,1.14);for(let t=0;t<4;t++){let n=(t+1)%4;quad(p[t],p[n],q[n],q[t],col,.7+.09*t)}
 }
 const cut=new Map();
 function drawFloor(rec,f,q,inside,dt){
 const m=rec.m,[x,h,z]=m.originXYZ,Y=h+f.base,sc=f.scene,eye=(q.v7||q.crown).eye;
 const verts=m.footprint;
 for(let t of rec.tris){
 const a=t.map(i=>[x+verts[i][0],Y,z+verts[i][1]]);
 quad(...a,a[2],inside?0xbc906a:0x695952);
 }
 let show=new Set();
 if(inside){
 let current=f.rooms.find(r=>Trial.inside(q.x-x,q.z-z,r.polygon));
 if(current){rec.seen.add(current.id);show.add(current.id)}
 for(let d of sc.doors)if(current&&d.connects.includes(current.id))for(let id of d.connects)show.add(id);
 }
 for(let b of sc.blocks){
 if(b.dead)continue;
 let bx=x+b.x,bz=z+b.z,by=Y+b.y,H=b.h,d=b.d;
 if(b.isWall||b.leaf){
 let k=1;
 if(inside){
 const dx=bx-q.x,dz=bz-q.z;
 const front=dx*eye[0]+dz*eye[1],edge=abs(b.c*eye[1]-b.s*eye[0]);
 const cross=abs(dx*eye[1]-dz*eye[0]);
 let key=m.plotId+'/'+f.k+'/'+b.id,last=cut.get(key)??{hide:false,t:1};
 const hide=front>(last.hide?-.1:.1)&&((b.skin&&edge>.07)||cross<b.w*.5*edge+3);
 k=last.t+((hide?0:1)-last.t)*(1-Math.exp(-dt*21));
 if(Math.abs(k-Number(!hide))>.001)fading=true;else k=Number(!hide);
 cut.set(key,{hide,t:k});H*=k;by=Y+b.y*k;
 if(k<.012)continue;
 }
 const color=b.leaf?0x794829:b.skin?0x9c4f38:0xd6bf98;
 box(bx,by,bz,b.w,H,d,color,b.a);
 if(H>.35)box(bx,by+H-.15,bz,b.w,.15,d+.09,0x66432d,b.a)
 }else if(inside&&(!show.size||show.has(b.room)||rec.seen.has(b.room))){
 const c=b.color||0x916643;
 if(/Mesa|Escritorio|Pupitre|Silla/.test(b.name)){
 const seat=/Silla/.test(b.name),h=seat?H*.48:H;
 box(bx,by+h-.12,bz,b.w,.13,d,c);
 for(let i of [-1,1])for(let j of [-1,1])box(bx+i*b.w*.38,by,bz+j*d*.38,.13,h,.13,0x56382b);
 if(seat)box(bx,by+h,bz-.4*d,b.w,H-h,.13,c)
 }else box(bx,by,bz,b.w,H,d,c,b.a)
 }
 }
 
 }
 function render(q,list,s,dt){
 clock+=dt;used=0;fading=false;
 const matrix=M.multiplyByTranslation(q.frame,new V(-q.x,q.z,-q.y-s.body.lift-.025),new M());
 const v=q.v7||q.crown,inside=v.room;
 const details=gabinete.render(q,list,matrix);
 // Geometry is in deck coordinates. Updating the model matrix alone
 // preserves the movement of the whale for stationary observers.
 const key=!v.cave&&!v.route?[v,v.near,v.revision,inside,v.level,
   (inside||v.cut)&&q.x,(inside||v.cut)&&q.y,(inside||v.cut)&&q.z,inside&&v.eye[0],inside&&v.eye[1],v.cut,[...details].join(',')]:null;
 if(key&&stable&&cmd&&key.every((x,i)=>x===stable[i])){
   cmd.modelMatrix=matrix;list.push(cmd);return;
 }
 stable=null;
 if(inside||v.cave||v.cut){
 const [x,y,z]=[q.x,q.y-35,q.z];
 quad([x-350,y,z-350],[x+350,y,z-350],[x+350,y,z+350],[x-350,y,z+350],0x172b30);
 }
 if(v.cave){
 let mesh=v.cave.mesh;
 if(oldMesh!==mesh){
 oldMesh=mesh;caveCmd?.vertexArray.destroy();
 caveShader??=C.ShaderProgram.fromCache({context:ctx,attributeLocations:{rockPosition:0,detail:1},vertexShaderSource:vertex,fragmentShaderSource:fragment});
 caveBuffer=C.Buffer.createVertexBuffer({context:ctx,typedArray:mesh.vertices,usage:C.BufferUsage.DYNAMIC_DRAW});
 const ib=C.Buffer.createIndexBuffer({context:ctx,usage:C.BufferUsage.STATIC_DRAW,typedArray:mesh.indices,indexDatatype:C.IndexDatatype.UNSIGNED_INT});
 caveCmd=new C.DrawCommand({vertexArray:makeVA(caveBuffer,ib),shaderProgram:caveShader,renderState:rs,pass:C.Pass.OPAQUE,cull:false,
 uniformMap:{...apertureMap(scene),floorOffset:()=>0,caveTime:()=>clock,caveSun:()=>.82,subsea:()=>v.cave?.net.marine?1:0,sectionLens:()=>section}});
 }
 const patch=mesh.refresh?.(mesh.vertices,96);
 if(patch)caveBuffer.copyFromArrayView(patch.data,patch.offset);
 const [x,y,z]=v.cave.at;
 section.x=q.x-x;section.y=z-q.z;section.z=q.y-y+2;section.w=v.cut?1:0;
 caveCmd.modelMatrix=M.multiplyByTranslation(matrix,new V(x,-z,y),new M());
 list.push(caveCmd);return;
 }
 if(inside){
 const f=inside.m.floors[v.level];if(!details.has(inside.m.plotId))drawFloor(inside,f,q,true,dt);
 if(v.level>0)for(let t of inside.tris){
 const m=inside.m,[x,h,z]=m.originXYZ,a=t.map(i=>[x+m.footprint[i][0],h+m.floors[v.level-1].base,z+m.footprint[i][1]]);
 quad(...a,a[2],0x413935)
 }
 }else{
 if(!v.route&&v.chart.vault){
 const {x,y,z}=v.prev||q;
 const vault=v.chart.vault;
 for(let i=Math.floor(x/2)-38;i<=Math.floor(x/2)+38;i++)for(let j=Math.floor(z/2)-38;j<=Math.floor(z/2)+38;j++){
   const a=i*2+1,b=j*2+1,t=vault.at(a,b,y);
   if(!t||t.height>y+12||t.ceiling<y-3)continue;
   const tint=0x84605c;
   if(t.ceiling>y+7&&t.ceiling<y+92)quad([a-1,t.ceiling,b-1],[a+1,t.ceiling,b-1],[a+1,t.ceiling,b+1],[a-1,t.ceiling,b+1],tint,.72);
   for(const [u,w] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const next=vault.at(a+2*u,b+2*w,y),top=next?min(t.ceiling,next.height):min(t.ceiling,y+32);
    if(top<=t.height+.3)continue;
    const X=a+u,Z=b+w;
    quad([X-w,t.height,Z-u],[X+w,t.height,Z+u],[X+w,top,Z+u],[X-w,top,Z-u],tint,u?.9:.76);
   }
 }
 }
 for(let p of v.route?[]:v.near){
 const rec=v.loaded.get(p.id);
 if(p.kind==='wheel'&&!rec?.fall)for(const s of [-1,1])for(let j=0;j<16;j++){
   box(p.center[0]+24*s,p.floor-.12,p.center[1]-2.55-.5*j,7,.25*(j+1),.51,j%2?0xd1b68b:0xe2cba4);
 }
 if(!rec||rec.fall){
 const drop=rec?.fall;
 if(!drop){
  let roof=v.roofs.get(p.id);
  if(!roof){roof=triangles(p.foot);v.roofs.set(p.id,roof)}
  const high=p.floor+p.spec.height;
  for(const t of roof){
   const a=t.map(i=>[p.foot[i][0],high,p.foot[i][1]]);
   quad(...a,a[2],0x565859)
  }
 }
 for(let i=0;i<p.foot.length;i++){
 let [x,z]=p.foot[i],[a,b]=p.foot[(i+1)%p.foot.length];
 for(let f of drop?.floors||[{y:0,i:0,roll:0}]){
 let h=drop?rec.m.pitch:p.spec.height,r=f.state==='escombro';
 let y=max(0,f.y+(x-p.center[0])*f.roll);
 box((a+x)/2+f.roll*h,p.floor+y,(z+b)/2,hypot(a-x,b-z),r?.52:h,r?1.24:.44,0xa25c43,atan2(b-z,a-x),r?0:f.roll*(a-x))
 }
 }
 }else if(!details.has(rec.m.plotId))for(let f of rec.m.floors)drawFloor(rec,f,q,false,dt)
 }
 for(let t of v.links){
 if(t.guide)continue;
 if(v.route&&v.route.id!==t.id)continue;
 const c=t.kind==='Puente'?0x966442:t.kind==='Metro'?0x626868:0xb0997b;
 if(t.kind&&t.id!==v.route?.id&&t.kind!=='Puente')continue;
 box(t.x+t.dx/2,t.y+t.dy/2-.22,t.z+t.dz/2,t.len+.1,.25,t.width,c,atan2(t.dz,t.dx),t.dy)
 }
 if(v.surface?.shaft)box(v.route.axis[0][0],q.y-.45,v.route.axis[0][2],v.route.w,.45,v.route.w,0x61554b);
 for(let part of v.route?.parts||[]){
 const p=v.surface.changes.get(part.id)||part;
 if(p.dead)continue;
 const [x,y,z]=p.freed?v.route.at(p.x,p.z,p.y):p.world;
 if(p.role==='canal'||p.mat==='agua'||hypot(x-q.x,z-q.z)>95||abs(y-q.y)>70)continue;
 const g=v.route.segments.find(t=>(p.x??part.s)<=t.end)||v.route.segments.at(-1);
 if(g.type==='ascensor'||p.role==='enlace')continue;
 let angle=atan2(-g.nx,g.nz);
 if(v.cut&&(p.role==='bóveda'||p.role==='planta alta'||p.y>5||p.y+p.h>1.4&&abs(p.z)>v.route.w*.36&&(x-q.x)*v.eye[0]+(z-q.z)*v.eye[1]>0))continue;
 box(x,y,z,p.w,p.h,p.d,p.color,angle,g.slope*p.w)
 }
 }
 for(const p of inside?[inside.p]:v.near){
 const rec=v.loaded.get(p.id);if(!rec)continue;
 const [x,h,z]=rec.m.originXYZ;
 for(const f of rec.m.floors)if(!inside||v.level===f.k)
 for(const b of f.phy?.engine.bits||[])box(x+b.x-4000,h+f.base+b.y-1300,z+b.z,b.size,b.size,b.size,b.color,b.angle)
 }
 if(!used)return;
 if(!fading)stable=key;
 const n=used*4;
 if(!buffer||buffer.sizeInBytes<n){
 vao?.destroy();shade??=C.ShaderProgram.fromCache({context:ctx,attributeLocations:{pos:0,pigment:1},vertexShaderSource:vs,fragmentShaderSource:fs});
 buffer=C.Buffer.createVertexBuffer({context:ctx,sizeInBytes:2**Math.ceil(Math.log2(n)),usage:C.BufferUsage.DYNAMIC_DRAW});
 vao=makeVA(buffer);
 cmd=new C.DrawCommand({vertexArray:vao,shaderProgram:shade,renderState:rs,pass:C.Pass.OPAQUE,cull:false});
 }
 buffer.copyFromArrayView(xyz.subarray(0,used));cmd.count=used/6;cmd.modelMatrix=matrix;list.push(cmd);
 }
 function makeVA(vertexBuffer,indexBuffer){return new C.VertexArray({context:ctx,indexBuffer,attributes:[0,1].map(index=>({index,vertexBuffer,componentsPerAttribute:3,componentDatatype:C.ComponentDatatype.FLOAT,strideInBytes:24,offsetInBytes:index*12}))})}
 const section=new C.Cartesian4(),rs=C.RenderState.fromCache({depthTest:{enabled:true},depthMask:true,cull:{enabled:false}});
 return {render,destroy(){gabinete.destroy();vao?.destroy();shade?.destroy();caveCmd?.vertexArray.destroy();caveShader?.destroy()}}
}
