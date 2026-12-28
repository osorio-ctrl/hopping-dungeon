import {sub,unit,cross} from './geometry.js';
import {count} from './motion.js';

const camera=`
precision highp float;
uniform vec3 eye,right,up,look;
uniform vec2 size;
uniform float zoom,clock,alt,range,beat;
`;
const full=`#version 300 es
out vec2 uv;
void main(){
 uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
const sky=`#version 300 es
${camera}
in vec2 uv;
out vec4 frag;
float hash(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
 vec2 i=floor(p),t=fract(p);t=t*t*(3.-2.*t);
 return mix(mix(hash(i),hash(i+vec2(1,0)),t.x),mix(hash(i+vec2(0,1)),hash(i+1.),t.x),t.y);
}
float mass(vec2 p){
 mat2 m=mat2(1.73,1.13,-1.13,1.73);
 return noise(p)*.51+noise(m*p)*.26+noise(m*m*p)*.15+noise(m*m*m*p)*.08;
}
void main(){
 vec2 t=(uv-.5)*2.*size/size.y;
 vec3 d=normalize(look+(t.x*right+t.y*up)*zoom);
 float orbit=smoothstep(15000.,81000.,alt);
 float horiz=d.y+.203+orbit*.34;
 vec2 az=d.xz/max(.001,length(d.xz));
 vec2 p=vec2(atan(az.x,az.y),d.y);
 float vapour=mass(p*vec2(5,8)+clock*.005);
 float glow=exp(-abs(horiz)*4.);
 vec3 c=mix(vec3(.036,.055,.136),vec3(.015,.016,.07),orbit);
 c+=vec3(.085,.305,.317)*glow*(.67+.55*vapour);
 c+=vec3(.08,.1,.21)*vapour*vapour;
 float star=hash(floor(p*410.));
 if(star>.997)c+=vec3(.54,.84,1.)*(star-.997)*280.*(.55+.4*sin(4.*clock+43534.*star));
 vec3 moon=normalize(vec3(1.19,.105,-1.));
 float a=distance(d,moon),b=distance(d,normalize(moon+vec3(.027,.023,0.)));
 c+=vec3(.08,.25,.27)*exp(-a*8.);
 if(a<.067)c=b>.063?vec3(.83,1.,.91):c*.65;
 // Parallax layers of jagged peaks and silver-edged cloud banks.
 for(int i=0;i<3;i++){
   float f=float(i);
   vec2 q=az*vec2(7.,7.)+eye.xz/(8400.-f*1150.)+f*50.;
   float n=mass(q),ridge=(.2-abs(n-.52))*.84+noise(q*8.)*.04;
   float h=ridge-.34-.092*f-clamp((alt-5600.)/44000.,-.1,.4);
   if(d.y<h){
     float ice=1.-smoothstep(.013,.037,h-d.y+noise(p*160.)*.034);
     c=mix(vec3(.054,.12,.185),vec3(.034,.067,.148),f*.37)+ice*vec3(.17,.26,.30);
     c+=vec3(.05,.12,.16)*noise(p*vec2(110,7));
   }
 }
 if(d.y<-.055){
   vec2 q=d.xz/(-d.y)*1.8+eye.xz/9000.+vec2(clock*.007,0);
   float field=mass(q),cloud=smoothstep(.24,.81,field);
   float cover=smoothstep(.08,.62,-d.y+(field-.4)*.51-orbit*.29);
   vec3 mist=mix(vec3(.07,.12,.228),vec3(.29,.58,.64),floor(cloud*12.)/12.);
   c=mix(c,mist,cover*(.66+.31*cloud));
 }
 frag=vec4(c,1.);
}`;
const solid=`#version 300 es
${camera}
layout(location=0)in vec3 corner;
layout(location=1)in vec3 normal;
layout(location=2)in vec3 center;
layout(location=3)in vec3 i;
layout(location=4)in vec3 j;
layout(location=5)in vec3 k;
layout(location=6)in vec4 pigment;
layout(location=7)in vec2 attach;
layout(std140) uniform Spine{mat4 chain[${count}];};
out vec3 light;
out vec3 edges;
out float dist,energy;
out vec3 position;
void main(){
 mat3 basis=mat3(i,j,k);
 vec3 p=center+basis*(corner*.5);
 // Warp every corner on skin/ground, but keep one tangent for each house.
 float u=clamp(attach.x<0.?p.x:attach.x,0.,14400.);
 int n=min(${count-2},int(u*.005));
 float f=u*.005-float(n);
 mat4 bone=chain[n]*(1.-f)+chain[n+1]*f;
 vec3 tangent=normalize(bone[0].xyz),binormal=normalize(cross(tangent,bone[1].xyz));
 bone[0].xyz=tangent;bone[1].xyz=cross(binormal,tangent);bone[2].xyz=binormal;
 if(abs(attach.y)>1.5){
   float k=abs(attach.y);
   p.y+=130.*sin(clock*.73+k)+50.*cos(clock*1.72-center.x*.006);
   p.x+=250.*sin(k+clock*.42);
   p.z+=255.*cos(clock*.52+k);
 }else if(attach.y!=0.){
   float span=clamp((abs(p.z)-1180.)/2540.,0.,1.);
   p.y+=span*span*(670.*sin(beat*.71-1.5*span+attach.y*.17)+165.);
   p.x+=span*270.*cos(beat*.71-span);
 }
 vec3 world=(bone*vec4(p.x-u,p.yz,1.)).xyz;
 position=world;
 vec3 N=normalize(mat3(bone)*basis*normal);
 vec3 v=world-eye;
 float depth=dot(v,look);
 float nearZ=max(.65,range*.0004);
 gl_Position=vec4(dot(v,right)*size.y/size.x/zoom,dot(v,up)/zoom,depth*(1.+nearZ/66000.)-2.*nearZ,depth);
 vec3 key=normalize(vec3(-.43,.83,.32)),rim=normalize(vec3(.24,.42,-.9));
 float fres=pow(1.-abs(dot(normalize(v),N)),3.);
 vec3 lit=vec3(.4,.465,.625)+vec3(.69,.72,.68)*max(0.,dot(N,key))+vec3(.05,.35,.39)*max(0.,dot(N,rim));
 light=pigment.rgb*lit+vec3(.034,.125,.16)*fres;
 if(pigment.a>0.)light=mix(light,pigment.rgb*(.79+.28*pigment.a),min(pigment.a*1.65,1.));
 if(attach.x>=0.&&pigment.a==0.)light*=.76+.19*max(0.,N.y);
 if(attach.x<0.&&pigment.a==0.&&center.y>0.)light*=.93;
 edges=corner*(1.-abs(normal));
 energy=pigment.a*pigment.a*.49;
 dist=length(v);
}`;
const surface=`#version 300 es
${camera}
in vec3 light,edges;
in float dist,energy;
in vec3 position;
out vec4 frag;
void main(){
 vec3 px=(1.-abs(edges))/max(fwidth(edges),vec3(.0001));
 float e=min(min(px.x,px.y),px.z);
 vec3 c=light*(.84+.16*smoothstep(.0,1.1,e));
 c*=.97+.03*fract(52.982*fract(dot(floor(gl_FragCoord.xy/2.),vec2(.06711,.00583))));
 float fog=clamp((dist-range*.8)/max(480.,range*.78),0.,1.);
 c=mix(c,vec3(.084,.274,.319),fog*.59);
 // The lower hull disappears behind the moving cloud deck during a dive.
 float w=sin(position.x*.002+clock*.37)+.56*sin(position.z*.004-position.x*.001);
 float cloud=(1.-smoothstep(3500.,5300.,position.y+w*250.))*smoothstep(650.,4500.,dist);
 c=mix(c,vec3(.24,.46,.55),cloud*.69);
 frag=vec4(c,clamp(1.-energy+cloud*.56,0.,1.));
}`;
const finish=`#version 300 es
precision highp float;
uniform sampler2D scene;
uniform vec2 size;
in vec2 uv;
out vec4 frag;
void main(){
 vec3 rgb=texture(scene,uv).rgb;
 vec3 glow=vec3(0.);
 for(int i=0;i<24;i++){
   float a=float(i)*2.4;
   vec4 p=texture(scene,uv+vec2(cos(a),sin(a))*(1.2+float(i)*.59)/size);
   glow+=p.rgb*(1.-p.a)*(.051-.00172*float(i));
 }
 vec3 c=rgb+glow*(1.-rgb*.82);
 float vign=dot(uv-.5,uv-.5);
 c*=1.05-vign*.69;
 frag=vec4(c,1.);
}`;
function shader(gl,type,src){
 const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
 return s;
}
function program(gl,vs,fs){
 const p=gl.createProgram();
 gl.attachShader(p,shader(gl,gl.VERTEX_SHADER,vs));
 gl.attachShader(p,shader(gl,gl.FRAGMENT_SHADER,fs));
 gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 return p;
}
export function renderer(canvas,model){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false});
 if(!gl)throw Error('Activa WebGL 2 para abrir el modelo.');
 const skybox=program(gl,full,sky),voxel=program(gl,solid,surface),post=program(gl,full,finish);
 const cube=[];
 for(let n=0;n<3;n++)for(const s of [-1,1]){
   for(let [a,b] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
     const v=[0,0,0],norm=[0,0,0];
     norm[n]=v[n]=s;v[(n+1)%3]=a*s;v[(n+2)%3]=b;cube.push(...v,...norm);
   }
 }
 const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(cube),gl.STATIC_DRAW);
 function attrib(n,len,stride,off,div){
   gl.enableVertexAttribArray(n);gl.vertexAttribPointer(n,len,gl.FLOAT,false,stride*4,off*4);gl.vertexAttribDivisor(n,div);
 }
 const batches=model.batches.map(({slice,lod,values})=>{
   const vao=gl.createVertexArray();gl.bindVertexArray(vao);
   gl.bindBuffer(gl.ARRAY_BUFFER,buf);attrib(0,3,6,0,0);attrib(1,3,6,3,0);
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,values,gl.STATIC_DRAW);
   for(let j=0;j<4;j++)attrib(j+2,3,18,j*3,1);
   attrib(6,4,18,12,1);attrib(7,2,18,16,1);
   return {slice,lod,vao,n:values.length/18};
 });
 gl.bindVertexArray(null);
 const bones=gl.createBuffer();
 gl.uniformBlockBinding(voxel,gl.getUniformBlockIndex(voxel,'Spine'),0);
 gl.bindBufferBase(gl.UNIFORM_BUFFER,0,bones);
 const fb=gl.createFramebuffer(),target=gl.createTexture(),depth=gl.createRenderbuffer();
 gl.bindTexture(gl.TEXTURE_2D,target);
 for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.NEAREST);
 for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
 function resize(){
   const w=canvas.clientWidth,h=canvas.clientHeight;
   const scale=Math.min(1.5,1460/Math.max(w,h),Math.sqrt(1050000/(w*h)));
   canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
   gl.viewport(0,0,canvas.width,canvas.height);
   gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,canvas.width,canvas.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target,0);
   gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
   gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,canvas.width,canvas.height);
   gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
 }
 resize();new ResizeObserver(resize).observe(canvas);
 const uniforms=new Map();
 return (actor,{eye,aim,vertical,zoom,station})=>{
   const look=unit(sub(aim,eye)),right=unit(cross(look,vertical)),up=unit(cross(right,look)),range=Math.hypot(...sub(aim,eye));
   function use(p){
     gl.useProgram(p);
     if(!uniforms.has(p))uniforms.set(p,Object.fromEntries(['eye','right','up','look','zoom','size','clock','alt','beat','range'].map(k=>[k,gl.getUniformLocation(p,k)])));
     const u=uniforms.get(p);
     for(const [k,val] of Object.entries({eye,look,right,up}))gl.uniform3fv(u[k],val);
     gl.uniform2f(u.size,canvas.width,canvas.height);
     gl.uniform1f(u.zoom,zoom);gl.uniform1f(u.clock,actor.time);gl.uniform1f(u.alt,actor.height);
     gl.uniform1f(u.beat,actor.beat);gl.uniform1f(u.range,range);
   }
   gl.bindBuffer(gl.UNIFORM_BUFFER,bones);gl.bufferData(gl.UNIFORM_BUFFER,actor.spine,gl.DYNAMIC_DRAW);
   gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.clear(gl.DEPTH_BUFFER_BIT);
   use(skybox);gl.drawArrays(gl.TRIANGLES,0,3);
   use(voxel);gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
   for(const b of batches){
     const dx=Math.abs((b.slice+.5)*520-station);
     if(range<2800&&dx>range*2.6+2450)continue;
     if(b.lod===1&&(range>5800||dx>range+1700))continue;
     if(b.lod===2&&(range>2100||dx>range+900))continue;
     gl.bindVertexArray(b.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,36,b.n);
   }
   gl.bindVertexArray(null);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);use(post);gl.drawArrays(gl.TRIANGLES,0,3);
 };
}
