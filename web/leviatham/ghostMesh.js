import {apertureHeader} from '../mage/visibility.js';
import {bones} from '../fauna/rig.js';
import {spectralOut} from './spectral.js';

// Deform indexed rest geometry on the GPU. The pose remains procedural and
// identical to the palette used for damage queries on the CPU.
const ghostPose=`
in vec3 restPoint,faceNormal,weights;
in float pigment;
uniform vec4 joints[${bones*3}];
uniform vec3 axisR,axisF,axisU,anchor;
uniform vec4 surface;
out vec4 tint;
out float dotSize;
out vec3 eyeVector;
vec3 jointPoint(int i,vec4 p){
 int k=i*3;
 return vec3(dot(joints[k],p),dot(joints[k+1],p),dot(joints[k+2],p));
}
void main(){
 vec4 v=vec4(restPoint,1.);
 vec3 q=jointPoint(int(weights.x),v);
 if(weights.z>0.)q=mix(q,jointPoint(int(weights.y),v),weights.z);
 eyeVector=anchor+mat3(axisR,axisF,axisU)*q;
`;
export const ghostVertex=ghostPose+`
 gl_Position=czm_modelViewProjection*vec4(eyeVector,1.);
 float key=.84+.16*faceNormal.z+.08*faceNormal.x;
 bool skin=surface.x>0.;
 int c=int(-pigment);
 vec3 inside=vec3((c>>16)&255,(c>>8)&255,c&255)/255.;
 vec3 col=skin?vec3(surface.y,.96,1.):inside;
 tint=vec4(mix(col*key,vec3(1.),surface.w),(skin?.33:.99)*surface.z);
 dotSize=skin?0.:1.;
}`;

// Sparse coverage for the translucent mantle leaves gaps for the denser
// internal anatomy. Both share the same map as ordinary wildlife.
export const spiritDepth=`
in vec4 tint;
void main(){
 float threshold=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.005837))));
 if(threshold>=tint.a)discard;
 writeDepth();
}`;
const ghostCaster={
  attributes:{restPoint:0,faceNormal:1,pigment:2,weights:3},
  vertex:ghostPose+`gl_Position=projectLocal(eyeVector);
    tint=vec4(0.,0.,0.,(surface.x>0.?.26:1.)*surface.z);}`,
  fragment:spiritDepth
};

export function ghostMeshes(C,context,frame,light){
 const V=C.Cartesian3,D=C.Cartesian4,eye=new V(),cache=new Map(),solids=[],depth=[],skin=[];
 let shader;
 const attributes=ghostCaster.attributes;
 function prepare(m){
   shader??=C.ShaderProgram.fromCache({context,attributeLocations:attributes,vertexShaderSource:ghostVertex,
     fragmentShaderSource:apertureHeader+spectralOut+'void main(){if(hdForeground(mageWindow))discard;out_FragColor=spiritColor();}'});
   const axes=[new V(),new V(),new V(),new V()],rows=Array.from({length:bones*3},()=>new D());
   const bounds=new C.BoundingSphere();
   function mesh(geometry,coat){
     const {vertices,indices}=geometry;
     const buffer=C.Buffer.createVertexBuffer({context,typedArray:vertices,usage:C.BufferUsage.STATIC_DRAW});
     const indexBuffer=C.Buffer.createIndexBuffer({context,typedArray:indices,usage:C.BufferUsage.STATIC_DRAW,
       indexDatatype:indices.BYTES_PER_ELEMENT===2?C.IndexDatatype.UNSIGNED_SHORT:C.IndexDatatype.UNSIGNED_INT});
     const vertexArray=new C.VertexArray({context,indexBuffer,attributes:[0,3,6,8].map((k,index)=>({
       index,vertexBuffer:buffer,componentsPerAttribute:index===2?1:3,componentDatatype:C.ComponentDatatype.FLOAT,
       strideInBytes:44,offsetInBytes:k*4}))});
     const style=new D(coat?1:0,.14,1,0);
     const uniformMap={...light,joints:()=>rows,axisR:()=>axes[0],axisF:()=>axes[1],axisU:()=>axes[2],anchor:()=>axes[3],surface:()=>style};
     const pass=options=>new C.DrawCommand({vertexArray,modelMatrix:frame,boundingVolume:bounds,shaderProgram:shader,
       count:indices.length,uniformMap,pass:C.Pass.OPAQUE,renderState:C.RenderState.fromCache({depthTest:{enabled:true},...options})});
     return {style,vertexArray,draw:pass(coat?{colorMask:{red:false,green:false,blue:false,alpha:false}}:{blending:C.BlendingState.ALPHA_BLEND}),
       blend:coat&&pass({depthTest:{enabled:true,func:C.DepthFunction.EQUAL},depthMask:false,blending:C.BlendingState.PRE_MULTIPLIED_ALPHA_BLEND})};
   }
   const shell=mesh(m.skin,true),organs=mesh(m.inside,false);
   return {shell,organs,axes,rows,bounds,destroy(){shell.vertexArray.destroy();organs.vertexArray.destroy()}};
 }
 let now=0;
 function clear(t){
   now=t;solids.length=depth.length=skin.length=0;
   for(const [m,e] of cache)if(t-e.last>5){e.destroy();cache.delete(m)}
 }
 function put(m,a,p,R,F,U,d,fade,palette){
   let e=cache.get(m);
   if(!e){e=prepare(m);cache.set(m,e)}
   e.last=now;
   const {shell,organs,axes,rows,bounds}=e,L=a.size;
   for(let i=0;i<palette.length;i+=4)D.fromArray(palette,i,rows[i/4]);
   for(const [i,v] of [R,F,U].entries())V.multiplyByScalar(V.fromArray(v,0,axes[i]),L,axes[i]);
   V.fromArray(p,0,axes[3]);
   C.Matrix4.multiplyByPoint(frame,axes[3],bounds.center);bounds.radius=L*1.5;
   if(!a.resident)V.add(axes[3],V.multiplyByScalar(axes[2],-m.height*.5,new V()),axes[3]);
   for(const layer of [shell,organs]){
     layer.style.y=a.mode==='chase'?.44:.14;layer.style.z=fade;layer.style.w=a.flash>0?1:0;
   }
   if(d<=32*L)solids.push(organs.draw);
   depth.push(shell.draw);skin.push(shell.blend);
 }
 return {clear,put,submit(list,shadows){
   list.push(...solids,...depth,...skin);
   if(!shadows)return;
   C.Matrix4.getTranslation(frame,eye);
   for(const group of [solids,depth])for(const draw of group){
     const {center,radius}=draw.boundingVolume;
     if(V.distance(center,eye)<radius+190)shadows.cast(draw,ghostCaster);
   }
 },
   destroy(){for(const e of cache.values())e.destroy();cache.clear();shader?.destroy()}};
}
