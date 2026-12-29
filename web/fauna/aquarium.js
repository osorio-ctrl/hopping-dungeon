import {ghostLight} from './ghostLight.js';
import {bones} from './rig.js';
// Orthographic inspection pass. Uses the same rest vertices, UVs and joint
// palette as the globe. The camera orbits the swimmer, not the surface.
const water=`#version 300 es
precision highp float;
uniform float surfaceView;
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
 float ray=p.x+.4-p.y*.44+yaw*.14;
 float curtain=noise(vec2(ray*13.,t))*.63+noise(vec2(ray*43.,t*.55))*.25+noise(vec2(ray*118.,t))*.12;
 float light=exp(-2.2*distance(p,vec2(.34,.54)));
 vec3 c=mix(vec3(.009,.041,.119),vec3(.019,.387,.475),pow(uv.y,1.62));
 c+=vec3(.26,.63,.68)*light*(.15+1.34*curtain*curtain);
 float sea=1./max(.13,uv.y-.66);
 vec2 surf=vec2((p.x+.14)*sea*5.,sea*9.);
 float w=noise(surf+vec2(t,2.*t))*.6+noise(2.2*surf-t)*.4;
 c+=vec3(.4,.82,.85)*pow(smoothstep(.28,.88,w),3.)*smoothstep(.78,1.,uv.y)*(.42+light);
 for(int i=0;i<3;i++){
   float f=float(i);
   vec2 point=p+vec2(yaw*.045+t*(.27+.18*f),t*.08);
   vec2 cell=point*(34.+f*7.);
   float id=hash(floor(cell));
   vec2 st=fract(cell)-.5;
   if(id>.87)c+=vec3(.46,.91,1.)*(.1+.25*light)*(1.-smoothstep(.0,.028+.039*id,length(st)))*(.6+.4*sin(id*345.+time));
   float x=floor((p.x+yaw*.17)*140.)/140.;
   float h=.047+.18*noise(vec2(x*4.,17.*f))+.028*noise(vec2(x*43.,f))-.06*f+.10*abs(p.x);
   h=floor(h*92.)/92.;
   if(uv.y<h)c=mix(c,vec3(.008,.067,.122),.47+.21*f);
 }
 if(habitat==3.){
   // Midwater: dim blue scattering and slowly drifting marine snow.
   float stars=hash(floor((p+vec2(.011*t,.037*t))*vec2(121.,92.)));
   c=c*.16+vec3(.004,.026,.063)*uv.y+vec3(.29,.62,.72)*smoothstep(.997,1.,stars);
 }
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
       float swell=noise(tile*vec2(1.4,4.))+.23*noise(tile*vec2(8.,9.));
       ice=mix(vec3(.024,.116,.188),vec3(.19,.52,.64),swell)+.45*smoothstep(.97,1.12,swell);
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
uniform float zoom,aspect,scale,yaw,pitch,bank,localYaw;
out vec2 tex;
out vec3 light,world;
vec3 transform(int i,vec4 p){
 int k=i*3;
 return vec3(dot(bones[k],p),dot(bones[k+1],p),dot(bones[k+2],p));
}
vec3 blend(vec4 p){return mix(transform(int(skin.x),p),transform(int(skin.y),p),skin.z);}
vec2 rotate(vec2 p,float a){return mat2(cos(a),sin(a),-sin(a),cos(a))*p;}
void main(){
 vec3 p=blend(vec4(point,1.))*scale;
 vec3 n=blend(vec4(normal,0.));
 p.xy=rotate(p.xy,localYaw);n.xy=rotate(n.xy,localYaw);p+=shift;
 p.yz=rotate(p.yz,bank);n.yz=rotate(n.yz,bank);
 p.xy=rotate(p.xy,yaw);n.xy=rotate(n.xy,yaw);
 world=p;
 p.xz=rotate(p.xz,-pitch);n.xz=rotate(n.xz,-pitch);
 gl_Position=vec4(p.y*zoom/aspect,p.z*zoom+.044,-p.x*zoom*.052,1.);
 gl_PointSize=8.;
 light=n;tex=uv;
}`;
const frag=`#version 300 es
precision highp float;
uniform sampler2D coat;
uniform float time,opacity,scale;
${ghostLight}
uniform vec2 page;
uniform float waterline;
in vec2 tex;
in vec3 light,world;
out vec4 color;
void main(){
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
 if(world.z<waterline+.003*sin(12.*world.y+time*2.))rgb=mix(rgb,vec3(.08,.29,.37),.8);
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
 const bg=program(screen,water),body=program(vert,frag);
 const attr=(i,n,o)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,44,o*4)};
 const locate=(p,keys)=>Object.fromEntries(keys.split(' ').map(k=>[k,gl.getUniformLocation(p,k)]));
 const b=locate(bg,'time yaw size land ground habitat surfaceView'),u=locate(body,'time scale shift zoom aspect bones yaw pitch opacity bank page localYaw waterline');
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
 const lines=gl.createVertexArray(),skeleton=gl.createBuffer();
 gl.bindVertexArray(lines);gl.bindBuffer(gl.ARRAY_BUFFER,skeleton);attr(0,3,0);attr(3,3,8);gl.bindVertexArray(null);
 function draw(o){
   const {time,yaw,land,pitch,zoom,aspect,ground}=o;
   gl.viewport(0,0,canvas.width,canvas.height);
   gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST);
   gl.useProgram(bg);gl.uniform2f(b.size,canvas.width,canvas.height);
   gl.uniform1f(b.surfaceView,Number(o.surface!=null));
   gl.uniform1f(b.habitat,o.habitat||0);gl.uniform1f(b.time,time);gl.uniform1f(b.yaw,yaw);gl.uniform1f(b.land,land);gl.uniform1f(b.ground,ground);
   gl.drawArrays(gl.TRIANGLES,0,3);
   gl.useProgram(body);gl.uniform1f(u.waterline,o.surface??-1e6);gl.enable(gl.DEPTH_TEST);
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
   return paint;
 }
 return {mesh,draw};
}
