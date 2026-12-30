import {galleryAir} from '../water/galleryAir.js';
import {underwater} from '../water/underwater.js';
import {waterFlags,optics} from '../water/coast.js';
import {ghostLight} from './ghostLight.js';
import {bones} from './rig.js';
import {windInk} from './wing-wind.js';
// Orthographic inspection pass. Uses the same rest vertices, UVs and joint
// palette as the globe. The camera orbits the swimmer, not the surface.
const water=`#version 300 es
precision highp float;
${optics}
${underwater}
uniform float surfaceView,swimMotion;
out vec4 frag;
uniform vec2 size;
uniform float time,yaw,land,ground,habitat;
float hash(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
 vec2 q=fract(p),r=floor(p);q=q*q*(3.-2.*q);
 return mix(mix(hash(r),hash(r+vec2(1,0)),q.x),mix(hash(r+vec2(0,1)),hash(r+1.),q.x),q.y);
}
void main(){
 vec2 uv=gl_FragCoord.xy/size;
 vec2 p=(uv-.5)*vec2(size.x/size.y,1.);
 float t=time*.062;
 float metres=habitat==3.?86.:5.5;
 vec3 c=blueScatter(metres,uv.y-.32,1.);
 float light=exp(-2.2*distance(p,vec2(.34,.54)));
 if(uv.y>.73){
   vec2 ceiling=vec2(p.x,.7)/max(.08,uv.y-.66)+vec2(yaw,time*.15);
   float lens=coastLens(ceiling,time);
   c+=exp(-.055*metres)*smoothstep(.73,1.,uv.y)*(.43*lens+.23)*vec3(.61,.93,1.);
 }
 c=${waterFlags().immersion?'galleryBlue(c,uv,time,metres,0.)':'vec3(.15,.25,.33)'};
 if(land>.0){
   vec3 ice=mix(vec3(.23,.47,.62),vec3(.045,.149,.29),uv.y);
   ice+=vec3(.52,.68,.73)*light;
   float x=floor(118.*(p.x+yaw*.16))/118.;
   float ridge=.45+.18*noise(vec2(x*4.,2.3))+.037*noise(vec2(x*26.,4.));
   if(uv.y<ridge)ice=vec3(.34,.58,.69)+vec3(.27)*smoothstep(ridge-.045,ridge,uv.y);
   if(uv.y<ground+.076) {
     vec2 g=floor(vec2(p.x+t*.43,p.y)*vec2(53.,135.));
     ice=vec3(.63,.81,.88)*(.71+.27*noise(g*.19)+.08*hash(g));
     ice*=1.-.43*exp(-dot(p*vec2(3.6,27.)+vec2(0.,(.5-ground)*27.),p*vec2(3.6,27.)+vec2(0.,(.5-ground)*27.)));
   }
   if(habitat==1.)ice=uv.y<ground+.076?ice*vec3(1.18,.81,.49):mix(ice,vec3(.21,.57,.69),.42);
   if(habitat==4.){
     vec2 soilTile=floor(vec2(uv.x+yaw*.1,uv.y)*vec2(120.,144.));
     vec3 soil=mix(vec3(.14,.24,.19),vec3(.48,.51,.26),noise(soilTile*.11)+.08*hash(soilTile));
     ice=uv.y<ground+.09?soil:mix(vec3(.55,.76,.78),vec3(.11,.29,.46),uv.y);
     vec2 foot=vec2(p.x*4.,(uv.y-ground)*39.);
     ice*=1.-.42*exp(-dot(foot,foot));
   }
   if(habitat==2.){
     float h=surfaceView>.5?ground+.105:.32+.07*sin(yaw*.73);
     float roll=noise(vec2(p.x*11.+t*1.7,2.*t));
     ice=mix(vec3(.77,.87,.91),vec3(.18,.49,.72),smoothstep(h,1.1,uv.y));
     vec2 sky=vec2(p.x+yaw*.36+t*.22,uv.y)*vec2(4.,10.);
     ice+=.23*smoothstep(.48,.86,noise(sky)+.21*noise(2.4*sky));
     if(uv.y<h+.017*roll){
       float z=1./max(.04,h-uv.y+.05);
       vec2 tile=vec2(p.x*z+yaw*3.+t*6.,z+t*8.);
       vec2 r=coastBend(tile*.16,time);
       float radius=length(vec2(p.x,(h-uv.y)*1.6));
       float wake=swimMotion*exp(-3.*radius)*sin(55.*radius-6.*time);
       vec3 N=normalize(vec3(.2*r.x,1.,.2*r.y+.21*wake));
       ice=coastSurface(tile*.14,time,N,normalize(vec3(0.,.42,1.)),normalize(vec3(-.3,.8,-.54)),3.5+z*.17,vec3(.42,.61,.59),.16*abs(wake),1.);
     }
   }
   c=mix(c,ice,land);
 }
 c*=1.-.74*dot(uv-.5,uv-.5);
 c+=vec3(.012)*hash(gl_FragCoord.xy);
 frag=vec4(c,1.);
}`;
const screen=`#version 300 es
void main(){gl_Position=vec4(vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.,0.,1.);}`;
const vert=`#version 300 es
precision highp float;
layout(location=0)in vec3 point;
layout(location=1)in vec3 normal;
layout(location=2)in vec2 uv;
layout(location=3)in vec3 skin;
uniform vec4 bones[${bones*3}];
uniform vec3 shift;
uniform float zoom,aspect,scale,yaw,pitch,bank,localYaw,dive,time;
${underwater}
out vec2 tex;
out vec3 light,world;
uniform bool windPass;
out vec4 stroke;
vec3 transform(int i,vec4 p){
 int k=i*3;
 return vec3(dot(bones[k],p),dot(bones[k+1],p),dot(bones[k+2],p));
}
vec3 blend(vec4 p){return mix(transform(int(skin.x),p),transform(int(skin.y),p),skin.z);}
vec2 rotate(vec2 p,float a){return mat2(cos(a),sin(a),-sin(a),cos(a))*p;}
void main(){
 vec3 p=(windPass?point:blend(vec4(point,1.)))*scale;
 vec3 n=windPass?normal:blend(vec4(normal,0.));
 p.xy=rotate(p.xy,localYaw);n.xy=rotate(n.xy,localYaw);p+=shift;
 p.yz=rotate(p.yz,bank);n.yz=rotate(n.yz,bank);
 p.xy=rotate(p.xy,yaw);n.xy=rotate(n.xy,yaw);
 world=p;
 p.xz=rotate(p.xz,-pitch);n.xz=rotate(n.xz,-pitch);
 if(windPass){
   vec2 side=vec2(-n.z,n.y);
   p.yz+=side/max(length(side),.00001)*scale*uv.x;
   stroke=vec4(sign(uv.x),uv.y,skin.xy);
 }
 gl_Position=vec4(p.y*zoom/aspect,p.z*zoom+.044,-p.x*zoom*.052,1.);
 if(dive>0.)gl_Position.xy+=2.*(diveWarp(gl_Position.xy*.5+.5,time,dive)-(gl_Position.xy*.5+.5))*step(max(abs(gl_Position.x),abs(gl_Position.y)),.99);
 gl_PointSize=8.;
 light=n;tex=uv;
}`;
const frag=`#version 300 es
precision highp float;
uniform sampler2D coat;
uniform float time,opacity,scale;
${ghostLight}
uniform vec2 page;
uniform float waterline,dive;
${optics}
${underwater}
in vec2 tex;
in vec3 light,world;
out vec4 color;
uniform bool windPass;
${windInk}
void main(){
 if(windPass){color=windColor();return;}
 if(opacity<0.){
   if(opacity< -1.5&&distance(gl_PointCoord,vec2(.5))>.48)discard;
   color=opacity< -1.5?vec4(1.,.71,.32,1.):vec4(.72,1.,.94,1.);return;
 }
 vec3 n=normalize(light);
 float key=max(0.,dot(n,normalize(vec3(.63,.22,.93))));
 float rim=pow(1.-abs(n.x),3.);
 vec2 p=world.xy*34./scale+world.z*9./scale;
 float c=sin(p.x+time*.72+sin(p.y))+sin(p.y-time*.6+cos(p.x));
 if(opacity<.33){
   color=ghostSurface(vec4(.13,.94,1.,opacity+.09),rim,sin(time*1.7),1.);return;
 }
 if(tex.x<0.){
   int c=int(-tex.x+.0);
   vec3 pigment=vec3((c>>16)&255,(c>>8)&255,c&255)/255.;
   color=vec4(pigment*(.71+.38*key)+vec3(.08,.15,.18)*rim,1.);return;
 }
 vec4 sampleColor=texture(coat,vec2(tex.x,(abs(tex.y)+page.x)/page.y));
 if(textureSize(coat,0).x==16&&sampleColor.a<.5)discard;
 vec3 rgb=sampleColor.rgb;
 rgb*=vec3(.43,.54,.67)+vec3(.73,.71,.65)*key;
 rgb+=vec3(.04,.17,.21)*rim+vec3(.14,.25,.245)*smoothstep(1.4,2.,c)*max(0.,n.z)*step(1.1,scale);
 if(tex.y<0.)rgb+=vec3(.32,.48,.53)*(.73+.27*sin(time*3.+world.y*1.7));
 if(world.z<waterline+.004*sin(12.*world.y+time*2.))rgb=coastTint(rgb,1.6,0.,.03,.08,coastLens(p*.21,time));
 if(dive>.0)rgb=galleryBlue(rgb,clamp(vec2(.5)+world.yz/max(scale,.01),.01,.99),time,dive,0.);
 color=vec4(rgb,opacity);
}`;
export function aquarium(canvas){
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:false});
 if(!gl)throw Error('Este visor requiere WebGL 2.');
 function program(vs,fs){
   const p=gl.createProgram();
   for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
     const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
     if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
     gl.attachShader(p,sh);
   }
   gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
   return p;
 }
 const air=galleryAir(gl,program),flags=waterFlags();
 const bg=program(screen,water),body=program(vert,frag);
 const attr=(i,n,o)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,44,o*4)};
 const locate=(p,keys)=>Object.fromEntries(keys.split(' ').map(k=>[k,gl.getUniformLocation(p,k)]));
 const b=locate(bg,'time yaw size land ground habitat surfaceView swimMotion'),u=locate(body,'time scale shift zoom aspect bones yaw pitch opacity bank page localYaw waterline dive');
 function mesh({vertices,indices},image){
   const vao=gl.createVertexArray(),v=gl.createBuffer(),e=gl.createBuffer(),texture=gl.createTexture();
   gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
   attr(0,3,0);attr(1,3,3);attr(2,2,6);attr(3,3,8);
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
   gl.bindTexture(gl.TEXTURE_2D,texture);
   if(image)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
   else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
   gl.bindVertexArray(null);
   return {vao,v,e,texture,length:indices.length,type:indices.BYTES_PER_ELEMENT===4?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,
     destroy(){gl.deleteVertexArray(vao);gl.deleteBuffer(v);gl.deleteBuffer(e);gl.deleteTexture(texture)}};
 }
 const gust=gl.createVertexArray(),stream=gl.createBuffer();
 const windPass=gl.getUniformLocation(body,'windPass'),windTime=gl.getUniformLocation(body,'windTime');
 gl.bindVertexArray(gust);gl.bindBuffer(gl.ARRAY_BUFFER,stream);
 for(const [i,size,offset] of [[0,3,0],[1,3,12],[2,2,24],[3,2,32]]){
   gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,40,offset);
 }
 const lines=gl.createVertexArray(),skeleton=gl.createBuffer();
 gl.bindVertexArray(lines);gl.bindBuffer(gl.ARRAY_BUFFER,skeleton);attr(0,3,0);attr(3,3,8);gl.bindVertexArray(null);
 function draw(o){
   const {time,yaw,land,pitch,zoom,aspect,ground}=o;
   gl.viewport(0,0,canvas.width,canvas.height);
   gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST);
   gl.useProgram(bg);gl.uniform2f(b.size,canvas.width,canvas.height);
   gl.uniform1f(b.swimMotion,Math.min(1,o.speed||0));gl.uniform1f(b.surfaceView,Number(o.surface!=null));
   gl.uniform1f(b.habitat,o.habitat||0);gl.uniform1f(b.time,time);gl.uniform1f(b.yaw,yaw);gl.uniform1f(b.land,land);gl.uniform1f(b.ground,ground);
   gl.drawArrays(gl.TRIANGLES,0,3);
   gl.useProgram(body);gl.uniform1f(u.dive,flags.immersion&&land<.5?(o.habitat===3?86:5.5):0);gl.uniform1f(u.waterline,o.surface??-1e6);gl.enable(gl.DEPTH_TEST);
   for(const [k,v] of Object.entries({time,yaw,pitch,zoom,aspect}))gl.uniform1f(u[k],v);
   function paint(m,pose,scale,shift,bank=0,rig=null,variant=0,count=1,localYaw=0,spectral=false){
     gl.uniform1f(u.localYaw,localYaw);
     gl.uniform2f(u.page,variant,count);
     gl.uniform3fv(u.shift,shift);gl.uniform1f(u.scale,scale);gl.uniform4fv(u.bones,pose);gl.uniform1f(u.bank,bank);
     gl.uniform1f(u.opacity,spectral?.23:rig?.37:1);
     gl.bindTexture(gl.TEXTURE_2D,m.texture);gl.bindVertexArray(m.vao);
     if(rig||spectral){
       gl.colorMask(false,false,false,false);gl.drawElements(gl.TRIANGLES,m.length,m.type,0);gl.colorMask(true,true,true,true);
       gl.depthFunc(gl.EQUAL);gl.enable(gl.BLEND);gl.blendFunc(spectral?gl.ONE:gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
     }
     gl.drawElements(gl.TRIANGLES,m.length,m.type,0);
     if(rig||spectral){gl.disable(gl.BLEND);gl.depthFunc(gl.LESS)}
     if(rig){
       gl.disable(gl.DEPTH_TEST);
       const points=[];
       function point(i){
         const {x,y,z}=rig.joints[i];points.push(x,y,z,0,0,0,0,0,i,i,0);
       }
       rig.joints.forEach((j,i)=>{if(i){point(j.parent);point(i)}});
       gl.bindVertexArray(lines);gl.bindBuffer(gl.ARRAY_BUFFER,skeleton);
       gl.bufferData(gl.ARRAY_BUFFER,Float32Array.from(points),gl.DYNAMIC_DRAW);
       gl.uniform1f(u.opacity,-1);gl.drawArrays(gl.LINES,0,points.length/11);
       gl.uniform1f(u.opacity,-2);gl.drawArrays(gl.POINTS,0,points.length/11);
     }
     gl.bindVertexArray(null);
   }
   paint.wind=data=>{
     if(!data.length)return;
     gl.bindVertexArray(gust);gl.bindBuffer(gl.ARRAY_BUFFER,stream);
     gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);
     gl.uniform1i(windPass,1);gl.uniform1f(windTime,time);
     gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
     gl.drawArrays(gl.TRIANGLE_STRIP,0,data.length/10);
     gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1i(windPass,0);gl.bindVertexArray(null);
   };
   paint.finish=()=>air(time,land<.5||o.surface!=null,o.speed||0,canvas.height,-.13,-.05);
   return paint;
 }
 return {mesh,draw};
}
