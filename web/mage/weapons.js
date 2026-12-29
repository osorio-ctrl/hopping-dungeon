// All equipment, including the swept edge and the projectile, is specified
// in the same right-handed east, north, up frame measured in metres.
const {sin,cos,hypot,min,max}=Math;
export const add=(a,b,s=1)=>[a[0]+s*b[0],a[1]+s*b[1],a[2]+s*b[2]];
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
export const unit=a=>a.map(v=>v/(hypot(...a)||1));
export const forward=(yaw,pitch=0)=>[sin(yaw)*cos(pitch),cos(yaw)*cos(pitch),sin(pitch)];
const up=[0,0,1];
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
 const n=min(40,max(1,Math.ceil(hypot(...add(current.tip,previous.tip,-1))/.155)));
 for(let k=1;k<=n;k++){
   const hand=add(previous.hand,add(current.hand,previous.hand,-1),k/n);
   const tip=add(previous.tip,add(current.tip,previous.tip,-1),k/n);
   const line=add(tip,hand,-1);
   for(let j=2;j<=13;j++)if(hit(add(hand,line,j/13),.115))return true;
 }
 return false;
}
export function shot(origin,axis,draw){
 const v=unit(axis).map(x=>x*(28+20*draw));
 return {p:origin.slice(),v,age:0,axis:unit(axis),stuck:false};
}
export function fly(a,dt,wind,hit){
 a.age+=dt;
 if(a.stuck)return;
 const steps=max(1,Math.ceil(dt*hypot(...a.v)/.14)),h=dt/steps;
 for(let i=0;i<steps;i++){
   const dv=add(wind,a.v,-1),drag=.0017*hypot(...dv);
   const acc=add([0,0,-9.81],dv,drag);
   const p=add(add(a.p,a.v,h),acc,.5*h*h);
   a.v=add(a.v,acc,h);a.axis=unit(a.v);
   if(hit(p,a.p,a.v)){
     a.stuck=true;a.age=0;return;
   }
   a.p=p;
 }
}
// A single stream of faceted prisms, shared by the globe and the inspector.
export function weaponMesh(){
 const vertices=new Float32Array(9800*6);
 let used=0;
 function segment(a,b,w,d,color,flat=up,end=1){
   const z=unit(add(b,a,-1)),u=cross(z,flat);
   const x=unit(hypot(...u)<.01?cross(z,[0,1,0]):u),y=cross(x,z);
   const p=[];
   for(const t of [0,1])for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
     const r=(t?end:1)*.5;
     p.push(add(add(t?b:a,x,r*w*i),y,r*d*j));
   }
   const rgb=[16,8,0].map(k=>((color>>k)&255)/255);
   for(const [i,j,k,l,shade] of [[0,1,2,3,.7],[4,5,6,7,1],[0,1,5,4,.72],[1,2,6,5,.88],[2,3,7,6,1],[3,0,4,7,.83]]){
     for(const a of [i,j,k,i,k,l]){
       if(used+6>vertices.length)return;
       vertices.set(p[a],used);used+=3;
       for(let h=0;h<3;h++)vertices[used++]=rgb[h]*shade;
     }
   }
 }
 function sword({hand,axis}){
   const side=unit(cross(axis,up)),n=unit(cross(side,axis));
   const at=(f,w=0)=>add(add(hand,axis,f),side,w);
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
 function shield(hand,yaw,raised){
   const front=forward(yaw+(raised?0:1.32)),side=forward(yaw+(raised?0:1.32)+Math.PI/2);
   const hub=add(hand,front,raised?.23:.16);
   for(let i=-6;i<=6;i++){
     const h=.084*i,half=.54*Math.sqrt(1-(i/6.7)**2);
     const p=add(hub,up,h),at=d=>add(p,side,d);
     segment(at(-half),at(half),.105,.089,Math.abs(i)===6?0xe9b85e:i%2?0x355858:0x2d4c4c,up);
     for(const sign of [-1,1])segment(at(sign*(half-.065)),at(sign*(half+.018)),.145,.108,0xedbe72,up);
   }
   segment(add(hub,front,.04),add(hub,front,.13),.32,.32,0xd7a35b,up,.63);
   segment(add(hub,front,.13),add(hub,front,.16),.16,.16,0x70dfd3);
 }
 function arrow(tip,axis){
   const at=t=>add(tip,axis,t);
   segment(at(-1.25),at(-.11),.037,.037,0xe9c28a);
   segment(at(-.185),tip,.135,.098,0xc8d8da,up,.06);
   segment(at(-1.21),at(-1.025),.14,.035,0x53caba,up,.42);
   segment(at(-1.21),at(-1.025),.036,.134,0xf3cb79,up,.42);
 }
 function bow(grip,draw,axis,loaded=true){
   const side=unit(cross(axis,up)),vertical=unit(add(cross(side,axis),side,-.14));
   for(const s of [-1,1]){
     let last=grip;
     for(const [h,f,w,tint] of [[.17,0,.119,0x493927],[.23,.015,.142,0xeac17c],[.56,.055,.093,0xab6939],[.88,-.061,.079,0x895437],[1.04,-.19,.063,0x966342],[1.14,-.16,.056,0xe4be7a]]){
       const p=add(add(grip,vertical,s*h),axis,f);
       segment(last,p,w,w,tint,side,.88);last=p;
     }
     segment(last,draw,.014,.014,0xffedca);
   }
   if(loaded)arrow(add(draw,axis,1.25),axis);
 }
 return {clear(){used=0},array:()=>vertices.subarray(0,used),sword,bow,arrow,shield};
}
export function weaponRenderer(C,scene){
 const mesh=weaponMesh(),context=scene.context;
 const buffer=C.Buffer.createVertexBuffer({context,sizeInBytes:9800*24,usage:C.BufferUsage.DYNAMIC_DRAW});
 const vertexArray=new C.VertexArray({context,attributes:[0,1].map(index=>({index,vertexBuffer:buffer,
   componentsPerAttribute:3,componentDatatype:C.ComponentDatatype.FLOAT,strideInBytes:24,offsetInBytes:index*12}))});
 const shaderProgram=C.ShaderProgram.fromCache({context,attributeLocations:{position:0,tint:1},
   vertexShaderSource:'in vec3 position;in vec3 tint;out vec3 rgb;void main(){rgb=tint;gl_Position=czm_modelViewProjection*vec4(position,1.);}',
   fragmentShaderSource:'in vec3 rgb;void main(){out_FragColor=vec4(rgb,1.);}'});
 const command=new C.DrawCommand({vertexArray,shaderProgram,pass:C.Pass.OPAQUE,
   renderState:C.RenderState.fromCache({depthTest:{enabled:true},depthMask:true}),boundingVolume:new C.BoundingSphere()});
 let destroyed=false;
 scene.primitives.add({isDestroyed:()=>destroyed,destroy(){destroyed=true;vertexArray.destroy();shaderProgram.destroy()},
   update(frame){
     const data=mesh.array();
     if(!frame.passes.render||!data.length||!command.modelMatrix)return;
     buffer.copyFromArrayView(data);command.count=data.length/6;
     frame.commandList.push(command);
   }});
 return {mesh,setFrame(m){
   command.modelMatrix=m;
   C.Matrix4.getTranslation(m,command.boundingVolume.center);command.boundingVolume.radius=420;
 }};
}
