import {cityView} from '../../citizens/world.js';
import {isRail} from './rail.js';
import {skyline} from './skyline.js';
import {drawStairs} from './stairs.js';
import {gabineteView} from './gabineteView.js';
import {vertex,fragment} from '../../caves/mesh.js';
import {foliageStencil,apertureMap,apertureSource} from '../../mage/visibility.js';
import {triangles} from './tri.js';
import {Trial} from './sim.js';
const {abs,min,max,cos,sin,hypot,atan2}=Math;
const vs=`in vec3 pos, pigment;
out vec3 tint;
void main(){gl_Position=czm_modelViewProjection*vec4(pos,1.0);tint=pigment;}`;
const fs=`in vec3 tint;
uniform vec4 mageWindow;
${apertureSource}
void main(){
  // A negative red component marks an exterior, never a street or rail.
  if(tint.r<0.&&hdForeground(mageWindow))discard;
  out_FragColor=vec4(abs(tint),1.);
}`;
function rgb(c){return typeof c==='string'?parseInt(c.slice(1),16):c}
export function roomView(C,scene){
 const ctx=scene.context,M=C.Matrix4,V=C.Cartesian3;
 let buffer,vao,cmd,shade,caveCmd,caveShader,caveBuffer,oldMesh,clock=0;
 const gabinete=gabineteView(C,scene);
 const citizens=cityView(C,scene);
 // Reuse staging memory. Cesium consumes the active prefix only.
 let exterior=false,xyz=new Float32Array(65536),used=0,stable=null,fading=false;
 const quad=(a,b,c,d,col,k=1)=>{
 const n=rgb(col)||0x846449,r=(n>>16&255)*k/255,g=(n>>8&255)*k/255,l=(n&255)*k/255;
 if(used+36>xyz.length){const next=new Float32Array(xyz.length*2);next.set(xyz);xyz=next}
 for(let p of [a,b,c,c,d,a]){
   xyz[used++]=p[0];xyz[used++]=-p[2];xyz[used++]=p[1];
   xyz[used++]=exterior?-max(r,.0001):r;xyz[used++]=g;xyz[used++]=l;
 }
 };
 function box(x,y,z,w,h,d,col,a=0,slope=0){
 const u=cos(a)*w/2,v=sin(a)*w/2,i=-sin(a)*d/2,j=cos(a)*d/2;
 const f=(t,s,h)=>[x+t*u+s*i,y+h+t*slope*.5,z+t*v+s*j];
 const p=[f(-1,-1,0),f(1,-1,0),f(1,1,0),f(-1,1,0)],q=p.map(([x,y,z])=>[x,y+h,z]);
 quad(...q,col,1.14);for(let t=0;t<4;t++){let n=(t+1)%4;quad(p[t],p[n],q[n],q[t],col,.7+.09*t)}
 }
 const skins=new WeakMap();
 function facade(p,q){
  const close=hypot(p.center[0]-q.x,p.center[1]-q.z)<(q.v7?160:360);
  let cache=skins.get(p);
  if(!cache)skins.set(p,cache=[]);
  const tier=q.v7&&hypot(p.center[0]-q.x,p.center[1]-q.z)>315?2:+close;
  if(!cache[tier]){
   const start=used;
   if(tier===2){
     const a=p.foot.map(([x,z])=>[x,p.floor+p.spec.height,z]);
     for(let j=0;j<a.length;j++){
       const u=a[j],w=a[(j+1)%a.length];
       quad(u,w,[w[0],p.floor-3,w[2]],[u[0],p.floor-3,u[2]],0x927f70,j%2?.85:.64);
     }
     for(const [i,j,k] of triangles(p.foot))quad(a[i],a[j],a[k],a[k],0x485565);
   }else if(!skyline(p,quad,close))return false;
   cache[tier]=xyz.slice(start,used);return true;
  }
  const arr=cache[tier];
  if(used+arr.length>xyz.length){
   const next=new Float32Array(2**Math.ceil(Math.log2(used+arr.length)));
   next.set(xyz);xyz=next;
  }
  xyz.set(arr,used);used+=arr.length;return true;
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
 if(b.dead||b.stored)continue;
 let bx=x+b.x,bz=z+b.z,by=Y+b.y,H=b.h,d=b.d;
 if(b.isWall||b.leaf){
 let k=1;
 if(inside){
 const dx=bx-q.x,dz=bz-q.z;
 const front=dx*eye[0]+dz*eye[1],edge=abs(b.c*eye[1]-b.s*eye[0]);
 const cross=abs(dx*eye[1]-dz*eye[0]);
 let key=m.plotId+'/'+f.k+'/'+b.id,last=cut.get(key)??{hide:false,t:1};
 const hide=!b.leaf&&front>(last.hide?-.1:.1)&&((b.skin&&edge>.07)||cross<b.w*.5*edge+3);
 k=last.t+((hide?0:1)-last.t)*(1-Math.exp(-dt*21));
 if(Math.abs(k-Number(!hide))>.001)fading=true;else k=Number(!hide);
 cut.set(key,{hide,t:k});H*=k;by=Y+b.y*k;
 if(b.y===0)H=max(.32,H);else if(k<.012)continue;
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
 if(isRail(v.route)||v.ride?.stationLift){stable=null;return}
 citizens.render(v,q,list,matrix,s,dt);
 const details=gabinete.render(q,list,matrix);
 // Geometry is in deck coordinates. Updating the model matrix alone
 // preserves the movement of the whale for stationary observers.
 const key=!v.cave&&!v.ride&&!v.route?[v,v.near,v.terrainReady,v.terrainX,v.terrainZ,v.revision,inside,v.level,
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
 list.push(caveCmd);
 if(hypot(q.x-x,q.z-z)>95)return;
 }
 if(inside){
 const f=inside.m.floors[v.level];if(!details.has(inside.m.plotId))drawFloor(inside,f,q,true,dt);
 drawStairs(inside.m,v.level,box);
 if(v.level>0)for(let t of inside.tris){
 const m=inside.m,[x,h,z]=m.originXYZ,a=t.map(i=>[x+m.footprint[i][0],h+m.floors[v.level-1].base,z+m.footprint[i][1]]);
 quad(...a,a[2],0x413935)
 }
 }else{
 if(!v.between&&v.chart.outdoor&&!v.cave&&(!v.ride||!v.cut)){
   const ready=v.terrainReady,x=ready?v.terrainX:Math.round(q.x/16)*16,z=ready?v.terrainZ:Math.round(q.z/16)*16;
   const y=v.chart.layer;
   // Continuous far field with a skirt on the streamed boundary. While
   // waiting for the first worker result the central patch stays walkable.
   function patch(i,j,k){
     const corner=(a,b)=>{
       const r=max(abs(a),abs(b));
       if(!ready&&r<=132)return [x+a,v.chart.sample(x+a,z+b).height-.04,z+b];
       const h=y-16+max(0,min(1,(r-640)/800))*(96+68*sin((x+a)*.013)+44*cos((z+b)*.019));
       return [x+a,h,z+b];
     };
     const a=corner(i,j),b=corner(i+k,j),c=corner(i+k,j+k),d=corner(i,j+k);
     quad(a,b,c,d,0x467750,.8+.065*sin(i*.012+j*.023));
     for(const [p,r] of [[a,b],[b,c],[c,d],[d,a]]){
       if(ready&&max(abs((p[0]+r[0])/2-x),abs((p[2]+r[2])/2-z))===640)
         quad(p,r,[r[0],y+12,r[2]],[p[0],y+12,p[2]],0x496e43);
     }
   }
   for(let i=-2304;i<2304;i+=128)for(let j=-2304;j<2304;j+=128)
     if(max(abs(i+64),abs(j+64))>640)patch(i,j,128);
   if(!ready){
     for(let i=-640;i<640;i+=32)for(let j=-640;j<640;j+=32)
       if(max(abs(i+16),abs(j+16))>128)patch(i,j,32);
     for(let i=-128;i<128;i+=4)for(let j=-128;j<128;j+=4)patch(i,j,4);
   }
 }
 if(!v.cave&&!v.route&&!v.ride&&v.chart.vault&&!v.chart.outdoor){
 const {x,y,z}=v.prev||q;
 const vault=v.chart.vault;
 for(let i=Math.floor(x/2)-38;i<=Math.floor(x/2)+38;i++)for(let j=Math.floor(z/2)-38;j<=Math.floor(z/2)+38;j++){
   const a=i*2+1,b=j*2+1,t=vault.at(a,b,y);
   if(!t||t.height>y+12||t.ceiling<y-3)continue;
   // A vault can share the plan coordinates of an outdoor street.
   // Emit side faces only for spans actually exposed on this floor.
   const surface=v.chart.sample(a,b);
   if(surface.edge||abs(surface.height-t.height)>.5)continue;
   const tint=0x84605c;
   if(t.ceiling>y+7&&t.ceiling<y+92)quad([a-1,t.ceiling,b-1],[a+1,t.ceiling,b-1],[a+1,t.ceiling,b+1],[a-1,t.ceiling,b+1],tint,.72);
   for(const [u,w] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const next=vault.at(a+2*u,b+2*w,y),top=next?min(t.ceiling,next.height):min(t.ceiling,y+32);
    if(top<=t.height+.3)continue;
    const adjacent=v.chart.sample(a+2*u,b+2*w);
    if(Number.isFinite(adjacent.height)&&adjacent.height<=t.height+.5)continue;
    const X=a+u,Z=b+w;
    quad([X-w,t.height,Z-u],[X+w,t.height,Z+u],[X+w,top,Z+u],[X-w,top,Z-u],tint,u?.9:.76);
   }
 }
 }
 const underground=v.cave||v.route&&v.route.kind!=='Puente';
 exterior=true;
 // Plaza and road materials are part of the terrain, including gardens.
 for(let p of v.near){
 if((underground||v.ride&&!v.between)&&p.floor>q.y+4)continue;
 const rec=v.loaded.get(p.id);
 if(p.kind==='wheel'&&!rec?.fall)for(const s of [-1,1])for(let j=0;j<16;j++){
   box(p.center[0]+24*s,p.floor-.12,p.center[1]-2.55-.5*j,7,.25*(j+1),.51,j%2?0xd1b68b:0xe2cba4);
 }
 if(details.has(p.id))continue;
 if(!rec?.fall&&!rec?.damage&&facade(p,q))continue;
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
 }else{
  for(let f of rec.m.floors)drawFloor(rec,f,q,false,dt);
  const high=p.floor+p.spec.wall;
  for(const t of rec.tris){
   const a=t.map(i=>[p.foot[i][0],high,p.foot[i][1]]);
   quad(...a,a[2],0x495469);
  }
 }
 }
 exterior=false;
 // One continuous carriageway for both near and distant bridges.
 // The detailed kit contributes the balusters, arches and cables.
 for(const t of v.links){
  if(t.kind!=='Puente'||t.vertical||!t.start||underground&&t.y>q.y+3)continue;
  const [a,b]=t.start,[d,c]=t.end;
  const down=([x,y,z])=>[x,y-.65,z];
  quad(a,b,c,d,0xa0633a);

  quad(a,d,down(d),down(a),0x60432e);
  quad(b,c,down(c),down(b),0x60432e);
  quad(down(a),down(b),down(c),down(d),0x53311e);
 }
 if(v.ride&&(v.cut||v.ride.level!=null)||v.surface?.shaft){
  box(q.x,q.y-.36,q.z,3.9,.36,3.9,0x795238,q.travel||0);
 }
 for(const [r,s] of v.lines||[]){
  const active=v.route===r;
  if(!active&&r.kind!=='Puente'&&(v.chart.outdoor||v.route))continue;
  if(s.shaft)continue;
  const projected=s.project(q.x,q.z,q.y);
  const progress=v.ride&&active&&v.ride.edge.route?(v.ride.reverse?min(r.L,v.ride.length-v.ride.s):max(0,r.L-v.ride.length+v.ride.s)):projected.s;
  for(let k=Math.floor((progress-140)/64);k<=Math.floor((progress+140)/64);k++)
  for(const part of r.chunks.get(k)||[]){
   const p=s.changes.get(part.id)||part;
   if(p.dead||r.kind==='Puente'&&p.role==='piso')continue;
   const [x,y,z]=p.freed?r.at(p.x,p.z,p.y):p.world;
   if(p.role==='canal'||p.mat==='agua'||hypot(x-q.x,z-q.z)>123||abs(y-q.y)>82)continue;
   if(!active&&r.kind!=='Puente'&&abs(y-q.y)>12)continue;
   const g=r.segments.find(t=>(p.x??part.s)<=t.end)||r.segments.at(-1);
   if(g.type==='ascensor'||p.role==='enlace')continue;
   const angle=atan2(-g.nx,g.nz);
   if(v.cut&&(p.role==='bóveda'||p.role==='planta alta'||p.y>5||p.y+p.h>1.4&&abs(p.z)>r.w*.36&&(x-q.x)*v.eye[0]+(z-q.z)*v.eye[1]>0))continue;
   box(x,y,z,p.w,p.h,p.d,p.color,angle,g.slope*p.w)
  }
  for(const b of s.physics?.engine.bits||[]){
   const [x,y,z]=r.at(b.x-4000+(s.physics.origin||0),b.z,b.y-1300);
   box(x,y,z,b.size,b.size,b.size,b.color,b.angle)
  }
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
 cmd=new C.DrawCommand({vertexArray:vao,shaderProgram:shade,uniformMap:apertureMap(scene),renderState:rs,pass:C.Pass.OPAQUE,cull:false});
 }
 buffer.copyFromArrayView(xyz.subarray(0,used));cmd.count=used/6;cmd.modelMatrix=matrix;list.push(cmd);
 }
 function makeVA(vertexBuffer,indexBuffer){return new C.VertexArray({context:ctx,indexBuffer,attributes:[0,1].map(index=>({index,vertexBuffer,componentsPerAttribute:3,componentDatatype:C.ComponentDatatype.FLOAT,strideInBytes:24,offsetInBytes:index*12}))})}
 const section=new C.Cartesian4(),rs=C.RenderState.fromCache({...foliageStencil(C),depthTest:{enabled:true},depthMask:true,cull:{enabled:false}});
 return {render,destroy(){citizens.destroy();gabinete.destroy();vao?.destroy();shade?.destroy();caveCmd?.vertexArray.destroy();caveShader?.destroy()}}
}
