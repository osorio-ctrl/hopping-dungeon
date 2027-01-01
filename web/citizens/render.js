import {W,H,plane} from '../mage/face.js';
import {surfaces} from './actor.js';

// One unclamped RGBA32F texel per column avoids mobile uniform limits.
// Both renderers consume the same 111 full joint matrices and 72x54 print.
const vertex=`
in vec3 positionHD;
in vec4 colorHD, jointHD, weightHD;
uniform highp sampler2D bonesHD;
uniform vec4 shapeHD;
out vec3 paintHD;
out vec3 printHD;
mat4 jointMatrixHD(float value){
 int i=int(value);
 return mat4(texelFetch(bonesHD,ivec2(0,i),0),texelFetch(bonesHD,ivec2(1,i),0),
             texelFetch(bonesHD,ivec2(2,i),0),texelFetch(bonesHD,ivec2(3,i),0));
}
vec3 skinHD(){
 mat4 skin=jointMatrixHD(jointHD.x)*weightHD.x;
 if(weightHD.y>0.)skin+=jointMatrixHD(jointHD.y)*weightHD.y;
 if(weightHD.z>0.)skin+=jointMatrixHD(jointHD.z)*weightHD.z;
 if(weightHD.w>0.)skin+=jointMatrixHD(jointHD.w)*weightHD.w;
 vec3 p=positionHD*40.;
 printHD=vec3((p.xy-vec2(-6.,43.))/vec2(12.,9.),abs(p.z-${plane})<.004?1.:0.);
 paintHD=mix(12.92*colorHD.rgb,1.055*pow(colorHD.rgb,vec3(1./2.4))-.055,greaterThan(colorHD.rgb,vec3(.0031308)));
 vec3 v=(skin*vec4(positionHD,1.)).xyz;
 float torso=1.-smoothstep(37.,43.,p.y);
 float shoulders=smoothstep(24.,35.,p.y)*torso;
 v.x*=mix(1.,shapeHD.x,torso)+shoulders*shapeHD.y;
 v.z*=mix(1.,shapeHD.x,torso);
 float a=shapeHD.w*1.55;
 v.yz=mat2(cos(a),-sin(a),sin(a),cos(a))*v.yz+vec2(.27*shapeHD.w,0.);
 return v*shapeHD.z;
}`;
const fragment=`
in vec3 paintHD;
in vec3 printHD;
uniform sampler2D faceHD;
vec4 displayHD(){
 vec3 c=printHD.z>.99?texture(faceHD,printHD.xy).rgb:paintHD;
 return vec4(c,1.);
}`;
const shape=c=>[c.width,(c.strength-5)*.028,c.height,0];
const layout=['positionHD','colorHD','jointHD','weightHD'];
export function studio(gl){
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex+`
    uniform vec4 viewHD;
    uniform vec2 zoomHD;
    uniform vec3 centerHD;
    void main(){
      vec3 v=skinHD()*40.-centerHD;
      v.xz=mat2(viewHD.x,-viewHD.y,viewHD.y,viewHD.x)*v.xz;
      v.yz=mat2(viewHD.z,viewHD.w,-viewHD.w,viewHD.z)*v.yz;
      gl_Position=vec4(v.xy*zoomHD,-v.z/140.,1.);
    }`],[gl.FRAGMENT_SHADER,fragment+'out vec4 frag; void main(){frag=displayHD();}']]){
    const sh=gl.createShader(type);
    gl.shaderSource(sh,'#version 300 es\nprecision highp float;\n'+src);
    gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program,sh);gl.deleteShader(sh);
  }
  layout.forEach((key,i)=>gl.bindAttribLocation(program,i,key));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
  const loc=k=>gl.getUniformLocation(program,k+'HD');
  const view=loc('view'),zoom=loc('zoom'),center=loc('center'),form=loc('shape');
  for(const [i,key] of ['bones','face'].entries()){
    gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
    gl.uniform1i(loc(key),i);
  }
  let meshes=[],buffers=[],size;
  return {
    load(bytes,m){
      for(const b of buffers)gl.deleteBuffer(b);
      for(const a of meshes)gl.deleteVertexArray(a.vao);
      buffers=[];size=shape(m.c);
      meshes=surfaces(bytes,m.rig).map(({indices,attrs})=>{
        const vao=gl.createVertexArray();gl.bindVertexArray(vao);
        function upload(target,data){
          const b=gl.createBuffer();buffers.push(b);gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);
        }
        attrs.forEach((data,i)=>{
          upload(gl.ARRAY_BUFFER,data);gl.enableVertexAttribArray(i);
          gl.vertexAttribPointer(i,i?4:3,[gl.FLOAT,gl.UNSIGNED_SHORT,gl.UNSIGNED_BYTE,gl.UNSIGNED_BYTE][i],i===1||i===3,0,0);
        });
        upload(gl.ELEMENT_ARRAY_BUFFER,indices);return {vao,count:indices.length};
      });
    },
    draw(p,angle,pitch,unit,origin){
      const w=gl.canvas.width,h=gl.canvas.height;
      gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE0);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,4,p.skin.length/16,0,gl.RGBA,gl.FLOAT,p.skin);
      gl.activeTexture(gl.TEXTURE1);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,p.pixels);
      gl.uniform4f(view,Math.cos(angle),Math.sin(angle),Math.cos(pitch),Math.sin(pitch));
      gl.uniform2f(zoom,2*unit/w,2*unit/h);gl.uniform3fv(center,origin);
      size[3]=p.sleep;gl.uniform4fv(form,size);
      for(const m of meshes){gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_INT,0)}
    }
  };
}
export function sceneMesh(C,scene,bytes,m){
  const context=scene.context,D=C.ComponentDatatype;
  const shader=C.ShaderProgram.fromCache({context,attributeLocations:Object.fromEntries(layout.map((k,i)=>[k,i])),
    vertexShaderSource:vertex+`
    uniform vec2 headingHD;
    void main(){
      vec3 p=skinHD()*2.15;
      vec2 ground=mat2(headingHD.x,headingHD.y,headingHD.y,-headingHD.x)*p.xz;
      gl_Position=czm_modelViewProjection*vec4(ground,p.y,1.);
    }`,
    fragmentShaderSource:fragment+'void main(){out_FragColor=displayHD();}'});
  const texture=(width,height,pixelDatatype)=>new C.Texture({context,width,height,pixelDatatype,
    pixelFormat:C.PixelFormat.RGBA,flipY:false,sampler:new C.Sampler({minificationFilter:C.TextureMinificationFilter.NEAREST,magnificationFilter:C.TextureMagnificationFilter.NEAREST})});
  const bones=texture(4,m.rig.bones.length,C.PixelDatatype.FLOAT),face=texture(W,H,C.PixelDatatype.UNSIGNED_BYTE);
  const scale=new C.Cartesian4(...shape(m.c)),heading=new C.Cartesian2();
  const uniformMap={shapeHD:()=>scale,headingHD:()=>heading,bonesHD:()=>bones,faceHD:()=>face};
  const commands=surfaces(bytes,m.rig).map(({indices,attrs})=>{
    const attributes=attrs.map((typedArray,index)=>({index,componentsPerAttribute:index?4:3,
      componentDatatype:[D.FLOAT,D.UNSIGNED_SHORT,D.UNSIGNED_BYTE,D.UNSIGNED_BYTE][index],
      normalize:index===1||index===3,vertexBuffer:C.Buffer.createVertexBuffer({context,typedArray,usage:C.BufferUsage.STATIC_DRAW})}));
    const indexBuffer=C.Buffer.createIndexBuffer({context,typedArray:indices,indexDatatype:C.IndexDatatype.UNSIGNED_INT,usage:C.BufferUsage.STATIC_DRAW});
    const vertexArray=new C.VertexArray({context,attributes,indexBuffer});
    return new C.DrawCommand({vertexArray,shaderProgram:shader,uniformMap,pass:C.Pass.OPAQUE,cull:false,
      renderState:C.RenderState.fromCache({depthTest:{enabled:true},depthMask:true,cull:{enabled:true}})});
  });
  let last;
  return {draw(p,matrix,list){
    if(last!==p.faceTime){face.copyFrom({source:{width:W,height:H,arrayBufferView:p.pixels}});last=p.faceTime}
    bones.copyFrom({source:{width:4,height:m.rig.bones.length,arrayBufferView:p.skin}});
    heading.x=Math.cos(p.yaw);heading.y=Math.sin(p.yaw);scale.w=p.sleep;
    for(const command of commands){command.modelMatrix=matrix;list.push(command)}
  },destroy(){commands.forEach(cmd=>cmd.vertexArray.destroy());bones.destroy();face.destroy();shader.destroy()}};
}
