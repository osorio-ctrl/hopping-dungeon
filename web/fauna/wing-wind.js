// The outermost vertex of each primary feather is driven by the final
// joint in its wing. Use the same posed palette as the instanced mesh.
export function wingTips(rig,palette,base=0){
 const pins=rig.windPins??=rig.joints.flatMap((j,i)=>j.name==='primaries'?
   [{side:j.side,point:j.ends[j.side>0?1:0],offset:i*12}]:[]).sort((a,b)=>a.side-b.side);
 return pins.map(({point:p,offset})=>[0,4,8].map(row=>{
   const i=base+offset+row;
   return p.x*palette[i]+p.y*palette[i+1]+p.z*palette[i+2]+palette[i+3];
 }));
}

export function airborne(a){
 return !a.dead&&!a.ragdoll&&!a.afloat&&!a.dry&&!a.walking&&a.flight!=='folded';
}

// Positions are doubles until the last subtraction. The left and right
// strokes share a clock but never interpolate across each other.
const lifetime=.32,capacity=64,stride=10;
export function windStream(){
 const paths=new WeakMap();
 let data=new Float32Array(4096),used=0,frame=0,time=0,origin;
 function begin(dt,eye=[0,0,0]){
   frame++;time+=dt;used=0;origin=eye;
 }
 function pair(key,tips,forward,span,power,flow=1.3){
   let path=paths.get(key);
   if(!path){
     if(power<=0)return;
     path={points:[],last:0};paths.set(key,path);
   }
   const points=path.points;
   if(path.last<frame-1)points.length=0;
   path.last=frame;
   while(points.length&&time-points.at(-1).time>=lifetime)points.pop();
   if(power>0){
     const prev=points[0];
     if(prev){
       const a=prev.tips[0],b=tips[0];
       const jump=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
       if(jump>span*2.5+220*(time-prev.time))points.length=0;
       else if(time===prev.time)points.shift();
     }
     const sample=points.length===capacity?points.pop():{};
     sample.time=time;sample.tips=tips;sample.power=power;
     sample.drift=forward.map(x=>-x*span*flow);
     points.unshift(sample);
   }
   if(points.length<2)return;
   const need=used+(4*points.length+4)*stride;
   if(need>data.length){
     const big=new Float32Array(Math.max(need,data.length*2));big.set(data);data=big;
   }
   for(let wing=0;wing<2;wing++){
     // Two degenerate vertices break the triangle strip between feathers
     // and between animals, keeping the whole flock in one draw call.
     const join=used>0;
     if(join){data.copyWithin(used,used-stride,used);used+=2*stride}
     const start=used;
     for(const q of points){
       const age=time-q.time,t=age/lifetime,p=q.tips[wing];
       const x=p[0]-origin[0]+age*q.drift[0],y=p[1]-origin[1]+age*q.drift[1],z=p[2]-origin[2]+age*q.drift[2];
       const width=span*.028*(.38+.62*Math.sin(Math.PI*Math.sqrt(t)))*(1-t*t);
       for(const side of [-1,1]){
         data[used++]=x;data[used++]=y;data[used++]=z;
         used+=3;
         data[used++]=side*width;data[used++]=t;data[used++]=q.power;data[used++]=wing?1:-1;
       }
     }
     for(let i=start;i<used;i+=2*stride){
       const a=Math.max(start,i-2*stride),b=Math.min(used-2*stride,i+2*stride);
       for(let j=0;j<3;j++)data[i+j+3]=data[i+j+3+stride]=data[b+j]-data[a+j];
     }
     if(join)data.copyWithin(start-stride,start,start+stride);
   }
 }
 return {begin,pair,array:()=>data.subarray(0,used),get time(){return time}};
}

// A tapered white brush stroke with a split, curling ice-blue edge.
export const windInk=`
in vec4 stroke;
uniform float windTime;
vec4 windColor(){
 float x=stroke.x*stroke.w,t=stroke.y;
 float phase=t*10.-windTime*5.;
 float center=.22*sin(phase)*t;
 float dist=abs(x-center);
 float core=1.-smoothstep(.15,.39,dist);
 float curl=abs(x-center-.57-.18*cos(phase));
 float thread=(1.-smoothstep(.035,.15,curl))*smoothstep(0.,.22,t);
 float soft=1.-smoothstep(.15,1.,abs(x));
 float opacity=(.28*soft+.62*core+.65*thread)*stroke.z*(1.-smoothstep(.14,1.,t));
 return vec4(mix(vec3(.42,.83,1.),vec3(.98,1.,1.),max(core,thread)),opacity);
}`;

export function wingWind(C,scene){
 const stream=windStream(),context=scene.context,V=C.Cartesian3,M=C.Matrix4;
 const local=new V(),world=new V(),eye=[0,0,0];
 let buffer,command,dead=false;
 const vertexShaderSource=`
 in vec3 position;
 in vec3 tangent;
 in vec4 gust;
 out vec4 stroke;
 void main(){
   vec4 eye=czm_modelView*vec4(position,1.);
   vec3 n=cross(mat3(czm_modelView)*tangent,eye.xyz);
   vec3 axis=dot(n,n)<1.e-12?vec3(1.,0.,0.):normalize(n);
   float width=max(abs(gust.x),1.5*max(0.,-eye.z)/czm_viewport.w);
   eye.xyz+=axis*sign(gust.x)*width;
   stroke=vec4(sign(gust.x),gust.y,gust.z*smoothstep(.15,1.1,-eye.z),gust.w);
   gl_Position=czm_projection*eye;
 }`;
 function allocate(bytes){
   const shaderProgram=command?.shaderProgram??C.ShaderProgram.fromCache({context,
     attributeLocations:{position:0,tangent:1,gust:2},vertexShaderSource,
     fragmentShaderSource:windInk+'void main(){out_FragColor=windColor();}'});
   command?.vertexArray.destroy();
   buffer=C.Buffer.createVertexBuffer({context,sizeInBytes:bytes,usage:C.BufferUsage.DYNAMIC_DRAW});
   const vertexArray=new C.VertexArray({context,attributes:[0,3,6].map((offset,index)=>({
     index,vertexBuffer:buffer,componentsPerAttribute:index===2?4:3,componentDatatype:C.ComponentDatatype.FLOAT,
     strideInBytes:stride*4,offsetInBytes:offset*4
   }))});
   command=new C.DrawCommand({vertexArray,shaderProgram,pass:C.Pass.TRANSLUCENT,
     primitiveType:C.PrimitiveType.TRIANGLE_STRIP,uniformMap:{windTime:()=>stream.time},
     renderState:C.RenderState.fromCache({depthTest:{enabled:true},depthMask:false,blending:C.BlendingState.ALPHA_BLEND}),
     boundingVolume:new C.BoundingSphere(),modelMatrix:new M()});
 }
 scene.primitives.add({isDestroyed:()=>dead,destroy(){
   dead=true;command?.vertexArray.destroy();command?.shaderProgram.destroy();
 },update(state){
   const vertices=stream.array();
   if(!state.passes.render||!vertices.length)return;
   if(!buffer||buffer.sizeInBytes<vertices.byteLength)allocate(vertices.buffer.byteLength);
   buffer.copyFromArrayView(vertices);command.count=vertices.length/stride;
   const center=V.fromArray(eye,0,command.boundingVolume.center);
   M.fromTranslation(center,command.modelMatrix);
   command.boundingVolume.radius=radius;
   state.commandList.push(command);
 }});
 let radius=0;
 function xyz(p){return [p.x,p.y,p.z]}
 return {begin(dt){
   const camera=scene.camera.positionWC;
   eye[0]=camera.x;eye[1]=camera.y;eye[2]=camera.z;
   radius=0;stream.begin(dt,eye);
 },emit(key,frame,tips,forward,span,power){
   const pair=tips.map(p=>xyz(M.multiplyByPoint(frame,V.fromArray(p,0,local),world)));
   const dir=xyz(M.multiplyByPointAsVector(frame,V.fromArray(forward,0,local),world));
   const d=Math.hypot(pair[0][0]-eye[0],pair[0][1]-eye[1],pair[0][2]-eye[2]);
   radius=Math.max(radius,60+d+3*span);
   stream.pair(key,pair,dir,span,power);
 }};
}
