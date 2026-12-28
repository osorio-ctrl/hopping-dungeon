// The specimen viewer uses the game shaders and packed geometry directly.
// Supply the Cesium automatic uniforms explicitly in a small WebGL2 context.
import {vertexShaderSource,fragmentShaderSource} from './material.js';
import {leafPixels} from './leaves.js';
import {foliage} from './particles.js';

export function specimen(canvas){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true});
  if(!gl)throw Error('Activa WebGL 2 para ver las plantas en 3D.');
  const program=gl.createProgram();
  function compile(type,source){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,'#version 300 es\nprecision highp float;\n'+source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  compile(gl.VERTEX_SHADER,`
    const mat4 czm_model=mat4(1.);
    uniform mat4 czm_modelView,czm_projection;
    uniform mat3 czm_viewRotation;
    `+vertexShaderSource);
  compile(gl.FRAGMENT_SHADER,'out vec4 out_FragColor;\n'+fragmentShaderSource);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const slots=new Map();
  function loc(name){
    if(!slots.has(name))slots.set(name,gl.getUniformLocation(program,name));
    return slots.get(name);
  }
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(const [name,size,offset] of [['point',3,0],['pigment',4,3],['spray',4,7]]){
    const i=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,44,offset*4);
  }
  gl.uniform1f(loc('detached'),1);gl.uniform1f(loc('visibility'),1);
  function texture(unit,name,size,pixels){
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.uniform1i(loc(name),unit);
  }
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
  texture(0,'leafSheet',1024,leafPixels());
  texture(1,'localMap',1,new Uint8Array([128,128,0,255]));
  let count=0,height=1,span=1,last,far=false;
  const wind=new Uint8Array([128,128,0,255]);
  function load(source,species,id,reduced){
    const data=foliage(source,species,id,reduced);
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    count=data.length/11;height=species.height;far=reduced;span=0;
    for(let i=0;i<data.length;i+=11){
      if(data[i+6]>2)continue;
      span=Math.max(span,Math.hypot(data[i],data[i+1])+Math.abs(data[i+7]),
        Math.abs(data[i+2]-.5)+Math.abs(data[i+8]));
    }
    span=Math.max(.55,span)*height;
    gl.vertexAttrib4f(gl.getAttribLocation(program,'root'),0,0,0,height);
    gl.vertexAttrib4f(gl.getAttribLocation(program,'traits'),0,1,0,0);
    canvas.dataset.model=id;canvas.dataset.vertices=count;
  }
  function draw({yaw,pitch,zoom,center,speed,light},time){
    if(!count)return;
    const ratio=Math.min(devicePixelRatio,2),w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio);
    if(!w||!h)return;
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);}
    if(last!==speed){
      wind[0]=128+speed*3;wind[1]=128+speed;
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,wind);
      last=speed;
    }
    const x=Math.cos(yaw),y=Math.sin(yaw),c=Math.cos(pitch),s=Math.sin(pitch);
    const focus=center*height,scale=3.2/Math.min(1,w/h);
    const D=span*Math.sqrt(1+scale*scale)*1.06/zoom;
    const near=.002*height,farPlane=D+height*6;
    gl.uniformMatrix3fv(loc('czm_viewRotation'),false,[x,-y*s,y*c,y,x*s,-x*c,0,c,s]);
    gl.uniformMatrix4fv(loc('czm_modelView'),false,[x,-y*s,y*c,0,y,x*s,-x*c,0,0,c,s,0,0,-focus*c,-D-focus*s,1]);
    gl.uniformMatrix4fv(loc('czm_projection'),false,[scale*h/w,0,0,0,0,scale,0,0,0,0,-(farPlane+near)/(farPlane-near),-1,0,0,-2*near*farPlane/(farPlane-near),0]);
    gl.uniform3f(loc('eyeLocal'),D*y*c,-D*x*c,D*s+focus);
    gl.uniform3f(loc('sunWorld'),Math.sin(light)*.82,-Math.cos(light)*.82,.572);
    gl.uniform1f(loc('seconds'),time);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES,0,count);
    canvas.dataset.detail=far?'far':'near';
  }
  return {load,draw};
}
