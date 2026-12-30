import {cutGLSL} from '../combat/skin.js';

// One light direction, shared depth across all nearby actors. The other
// half of the texture belongs to the forest and must survive every clear.
export const span=28;
const project=`
uniform mat4 castLocal;
uniform vec2 castSlope;
vec4 projectLocal(vec3 vertex){
  vec3 p=(castLocal*vec4(vertex,1.)).xyz;
  vec2 xy=p.xy-(p.z-1.5)*castSlope;
  return vec4(xy*(2./${span}.),1.-2.*((p.z+48.)/128.),1.);
}`;
const encode=`
void writeDepth(){
  float h=1.-gl_FragCoord.z;
  float lo=fract(h*255.);
  out_FragColor=vec4(h-lo/255.,lo,0.,1.);
}`;
const solid='void main(){writeDepth();}';
const tools={attributes:{position:0},vertex:'in vec3 position;void main(){gl_Position=projectLocal(position);}',fragment:solid};
const skin={
  attributes:{position:0,joint:1,weight:2},
  vertex:`
in vec3 position;
in vec4 joint,weight;
uniform sampler2D poseMap;
out vec3 bindPoint;
vec3 transformJoint(int j){
  mat4 m=mat4(texelFetch(poseMap,ivec2(0,j),0),texelFetch(poseMap,ivec2(1,j),0),
              texelFetch(poseMap,ivec2(2,j),0),texelFetch(poseMap,ivec2(3,j),0));
  return (m*vec4(position,1.)).xyz;
}
void main(){
  bindPoint=position;
  vec3 p=weight.x*transformJoint(int(joint.x));
  if(weight.y>0.)p+=weight.y*transformJoint(int(joint.y));
  if(weight.z>0.)p+=weight.z*transformJoint(int(joint.z));
  if(weight.w>0.)p+=weight.w*transformJoint(int(joint.w));
  gl_Position=projectLocal(p.zxy*2.15);
}`,
  fragment:cutGLSL+`
in vec3 bindPoint;
uniform sampler2D u_wounds;
uniform float u_injured;
void main(){
  if(u_injured>.5&&missingBlock(u_wounds,(bindPoint+vec3(.9,0.,.9))/.05625,0,ivec2(32)))discard;
  writeDepth();
}`
};

// Read the exporter's tightly packed GLB once. Keep every triangle, drop
// colour and normals, and weld only vertices with identical skin weights.
export function errantGeometry(rig,bytes){
  const {data,offset}=rig;
  function read(i,n){
    const a=data.accessors[i],view=data.bufferViews[a.bufferView];
    const Type={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
    return new Type(bytes.buffer,bytes.byteOffset+offset+(view.byteOffset||0)+(a.byteOffset||0),a.count*n);
  }
  const parts=data.meshes.slice().sort((a,b)=>Number(a.name==='Asiento')-Number(b.name==='Asiento'));
  const meshes=parts.flatMap(m=>m.primitives);
  const capacity=meshes.reduce((n,p)=>n+data.accessors[p.attributes.POSITION].count,0);
  const vertices=new Uint32Array(capacity*5),indices=new Uint32Array(meshes.reduce((n,p)=>n+data.accessors[p.indices].count,0));
  const slots=new Uint32Array(2**Math.ceil(Math.log2(capacity*2))),mask=slots.length-1;
  let used=0,k=0,standing=0;
  for(const part of parts)for(const {attributes:a,indices:i} of part.primitives){
    const words=v=>new Uint32Array(v.buffer,v.byteOffset,v.byteLength/4);
    const xyz=words(read(a.POSITION,3)),joints=words(read(a.JOINTS_0,4)),weights=words(read(a.WEIGHTS_0,4));
    const remap=new Uint32Array(joints.length);
    for(let j=0;j<remap.length;j++){
      const x=xyz[j*3],y=xyz[j*3+1],z=xyz[j*3+2],bone=joints[j],w=weights[j];
      const hash=Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791)^bone^w;
      let slot=(hash^(hash>>>16))&mask;
      while(slots[slot]){
        const p=(slots[slot]-1)*5;
        if(vertices[p]===x&&vertices[p+1]===y&&vertices[p+2]===z&&vertices[p+3]===bone&&vertices[p+4]===w)break;
        slot=(slot+1)&mask;
      }
      if(!slots[slot]){
        const p=used*5;
        vertices[p]=x;vertices[p+1]=y;vertices[p+2]=z;vertices[p+3]=bone;vertices[p+4]=w;
        slots[slot]=++used;
      }
      remap[j]=slots[slot]-1;
    }
    for(const index of read(i,1))indices[k++]=remap[index];
    if(part.name!=='Asiento')standing=k;
  }
  return {vertices:vertices.subarray(0,used*5),indices,standing};
}

function mageBuffer(C,context,actor){
  const {vertices,indices,standing}=actor.geometry;
  const usage=C.BufferUsage.STATIC_DRAW;
  const vertexBuffer=C.Buffer.createVertexBuffer({context,usage,typedArray:vertices});
  const indexBuffer=C.Buffer.createIndexBuffer({context,usage,typedArray:indices,indexDatatype:C.IndexDatatype.UNSIGNED_INT});
  const vertexArray=new C.VertexArray({context,indexBuffer,attributes:[0,12,16].map((offsetInBytes,index)=>({
    vertexBuffer,index,offsetInBytes,strideInBytes:20,componentsPerAttribute:index?4:3,normalize:index===2,
    componentDatatype:index?C.ComponentDatatype.UNSIGNED_BYTE:C.ComponentDatatype.FLOAT}))});
  const source={width:4,height:actor.matrices.length/16,arrayBufferView:actor.matrices};
  const palette=new C.Texture({context,width:4,height:source.height,flipY:false,sampler:C.Sampler.NEAREST,
    pixelFormat:C.PixelFormat.RGBA,pixelDatatype:C.PixelDatatype.FLOAT});
  const {u_wounds,u_injured}=actor.uniforms;
  return {vertexArray,uniformMap:{poseMap:()=>palette,u_wounds,u_injured},
    update(){palette.copyFrom({source});this.count=actor.sitting?indices.length:standing;this.modelMatrix=actor.modelMatrix},
    destroy(){palette.destroy();vertexArray.destroy()}};
}

export function shadowPass(C,scene,sheet){
  const {context}=scene,M=C.Matrix4,n=sheet.width;
  const depth=new C.Renderbuffer({context,width:n,height:sheet.height,format:C.RenderbufferFormat.DEPTH_COMPONENT16});
  const framebuffer=new C.Framebuffer({context,colorTextures:[sheet],depthRenderbuffer:depth,destroyAttachments:false});
  const viewport=new C.BoundingRectangle(0,n,n,n);
  const renderState=C.RenderState.fromCache({viewport,scissorTest:{enabled:true,rectangle:viewport},
    depthTest:{enabled:true},depthMask:true,cull:{enabled:false}});
  const clear=new C.ClearCommand({framebuffer,renderState,color:C.Color.TRANSPARENT,depth:1});
  const programs=new Map(),draws=new WeakMap(),slope=new C.Cartesian2(),matrix=new M();
  let mage,local,destroyed=false;
  const target={cast,framebuffer};
  function cast(cmd,source=tools,packed,stride){
    M.multiplyTransformation(local,cmd.modelMatrix,matrix);
    // Reject whole species/LOD batches outside the footprint. All entries
    // share a nearby ENU basis; include a margin for tilt and wing tips.
    if(packed){
      let intersects=false;
      for(let i=0;i<cmd.instanceCount*stride;i+=stride){
        const z=packed[i+2]+matrix[14]-1.5;
        const r=span/2+1+packed[i+3]*(2+Math.hypot(slope.x,slope.y)*2);
        if(Math.abs(packed[i]+matrix[12]-z*slope.x)<r&&Math.abs(packed[i+1]+matrix[13]-z*slope.y)<r){
          intersects=true;break;
        }
      }
      if(!intersects)return;
    }
    let draw=draws.get(cmd);
    if(!draw){
      if(!programs.has(source))programs.set(source,C.ShaderProgram.fromCache({context,
        vertexShaderSource:project+source.vertex,fragmentShaderSource:encode+source.fragment,attributeLocations:source.attributes}));
      draw=new C.DrawCommand({vertexArray:cmd.vertexArray,renderState,framebuffer,shaderProgram:programs.get(source),
        uniformMap:{...cmd.uniformMap,castLocal:()=>matrix,castSlope:()=>slope}});
      draws.set(cmd,draw);
    }
    draw.count=cmd.count;draw.instanceCount=cmd.instanceCount||0;
    draw.execute(context);
  }
  scene.primitives.add({update(){},isDestroyed:()=>destroyed,destroy(){
    destroyed=true;scene.localShadows=null;mage?.destroy();
    framebuffer.destroy();depth.destroy();for(const shader of programs.values())shader.destroy();
  }});
  return {framebuffer,begin(inverse,light,actor){
    local=inverse;slope.x=light.x;slope.y=light.y;
    clear.execute(context);
    if(actor){mage??=mageBuffer(C,context,actor);mage.update();cast(mage,skin)}
    scene.localShadows=target;
  }};
}
