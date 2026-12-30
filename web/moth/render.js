// One instanced box stream for the coat and wings, one for legs and terrain.
const inputs=`#version 300 es
precision highp float;
layout(location=0) in vec3 corner;
layout(location=1) in vec3 face;
layout(location=2) in vec3 origin;
layout(location=3) in vec3 a;
layout(location=4) in vec3 b;
layout(location=5) in vec3 c;
layout(location=6) in vec4 pigment;
uniform vec3 right,up,eye,focus;
`;
// Also used in the globe pass, before its world-space projection.
export const deformation=`
uniform float floorY,wallZ,perched;
uniform vec3 habit,frames[28];
uniform bool wingPass;
flat out int leg;
uniform float sleep,isRabbit;
uniform float radius,aspect,clock,flight,fold,pitch,breath,openPose;
out vec3 color;
out vec3 headPoint;
out vec3 pos;
flat out float terrain;
mat2 rot(float t){float x=cos(t),y=sin(t);return mat2(x,y,-y,x);}
mat3 basis(int i){return mat3(frames[4*i],frames[4*i+1],frames[4*i+2]);}
vec3 bend(vec3 p,int i){
 return frames[4*i+3]+basis(i)*(p-vec3(0.,0.,float(2-i)*8.));
}
void main(){
 int id=int(pigment.w+.5);
 leg=id==8&&isRabbit<.5?1:0;
 vec3 p=origin+mat3(a,b,c)*corner;
 vec3 n=normalize(mat3(normalize(a),normalize(b),normalize(c))*face);
 headPoint=id==4?p:vec3(0.);
 float ao=1.,t=clock,s=sign(origin.x);
 terrain=id==9||id==10?float(id-8):id==11?-1.:0.;
 if(id==1||id==2){
   float rear=id==2?1.:0., x=(abs(p.x)-3.)*(69.5/69.);
   // Keep one bending frame wherever the two wing sheets overlap.
   // Only the free trailing margin behind the last forewing row can lag.
   float delay=rear*mix(1.,smoothstep(12.,35.,-p.z),flight);
   float beat=sin(t*4.4-.46*delay-x*.012);
   float phase=(.11+.055*sin(t*1.8+delay))*(1.-openPose)+flight*(.59*beat+.19);
   float angle=phase*(1.-fold);
   vec2 q=rot(angle)*vec2(x,p.y);
   float span=max(0.,.34*x+.34*(p.z-5.)+rear*2.);
   vec3 folded=vec3(s*(2.5+span),8.6+p.y-.47*span-.041*x,6.-.81*x+.58*(p.z-5.));
   // Settle into a low roof over the abdomen, with the distal edges
   // resting clear of the ground even when the supporting legs fold.
   vec3 asleep=vec3(s*(2.5+.82*span),max(-6.,8.6-.29*span-.104*x)+p.y,5.-.77*x+.55*(p.z-5.));
   folded=mix(folded,asleep,sleep);
   p=mix(vec3(s*(2.5+q.x),8.3+q.y,p.z),folded,fold);
   n.xy=rot(s*mix(angle,-.44,fold))*n.xy;
   if(perched>0.){
     float z=origin.z+1.012*c.z*corner.z-5.;
     // Project each wing into its own raised plane at rest.
     float rise=.46*x+(.64-.19*rear)*z;
     float open=.42+.045*sin(t*1.65-.28*rear)+rear*.17;
     vec2 sail=rot(-open)*vec2(-(origin.y+b.y*corner.y),rise);
     p=mix(p,vec3(s*(3.35+sail.x),7.2+sail.y,4.-.81*x+.55*z),perched);
     vec3 across=vec3(s*sin(open),cos(open),0.);
     vec3 dx=.46*across+vec3(0.,0.,-.81);
     vec3 dz=(.64-.19*rear)*across+vec3(0.,0.,.55);
     vec3 dy=vec3(-s*cos(open),sin(open),0.);
     n=normalize(mix(n,normalize(s*face.x*cross(dy,dz)+face.y*dy+s*face.z*cross(dx,dy)),perched));
   }
   ao=(.77+.23*smoothstep(3.,18.,x))*(1.-.13*rear);
   if(id==2)ao*=.82+.18*smoothstep(6.,16.,-p.z);
 }else if(id==3||id==7){
   float k=corner.x+.5;
   // The facial tuft follows the head rigidly, including during flight.
   if(isRabbit<.5&&(id==3||origin.z<14.8)){
     p.z+=k*(.37*sin(t*3.+p.x*.31+p.z*.26)-flight*.65);
     p.y+=k*(.28*cos(t*2.+origin.z)+flight*.64*sin(t*4.4+p.x*.14));
   }
   ao=.84+.16*k;
 }
 if(id>=4&&id<=7){
   if(id==5){
     float sweep=s<0.?habit.y:habit.z;
     vec2 pivot=vec2(3.1*s,8.1);
     p.xy=rot(-s*sweep*1.03)*(p.xy-pivot)+pivot;
     p.z+=sweep*max(0.,abs(p.x)-3.)*.28;
     p.xy=rot(s*(.075*sin(t*2.1+s*.5)+flight*.06*sin(4.4*t)))*(p.xy-vec2(0,6))+vec2(0,6);
     ao=.93;
   }
   p.yz=rot(.046*sin(1.75*t)-.07-habit.x)*(p.yz-vec2(2,7))+vec2(2,7);
 }
 if(id<8){
   if(isRabbit<.5&&id!=1&&id!=2){
     float link=id>=4?0.:clamp(2.-p.z/8.,1.,6.);
     int i=int(link),j=min(6,i+1);
     p=mix(bend(p,i),bend(p,j),fract(link));
     n=normalize(mix(basis(i)*n,basis(j)*n,fract(link)));
   }
   p.y+=breath;
   // Folded tips lag the thorax until they clear the floor. Rotate the
   // entire sheet at its hinge so its rows stay joined through the turn.
   float tilt=pitch;
   if(id==1||id==2){
     float gain=clamp((-floorY-9.)/60.,0.,1.);
     tilt=min(pitch,1.570796*gain);
   }else if((id==0||id==3)&&p.z<0.){
     float gain=clamp((-floorY-8.)/32.,0.,1.);
     tilt=mix(pitch,min(pitch,1.570796*gain),smoothstep(0.,18.,-p.z));
   }
   p.yz=rot(-tilt)*p.yz;
   n.yz=rot(-tilt)*n.yz;
   if(id==5)p.z=min(p.z,wallZ);
 }
`;
const vertex=inputs+deformation+`
 // Look up from beneath the animal to capture the nearest wing surface.
 // This pass never changes the flight pose or any leg target.
 if(wingPass){
   vec2 local=rot(pitch)*p.yz;
   gl_Position=vec4(p.x,local.y,local.x,40.);
   pos=p;return;
 }
 vec3 v=p-focus;
 float d=dot(v,eye);
 float w=1.-d/(radius*3.);
 gl_Position=vec4(dot(v,right)/(radius*aspect),dot(v,up)/radius,-d/(radius*3.),w);
 vec3 key=normalize(vec3(-.48,.88,.52));
 vec3 light=vec3(.64,.63,.73)+vec3(.424,.39,.31)*max(0.,dot(n,key));
 light+=vec3(.19,.17,.26)*max(0.,dot(n,normalize(vec3(.55,.3,-.75))));
 float rim=pow(1.-abs(dot(n,eye)),4.);
 if(id==4&&all(equal(pigment.rgb,vec3(0.))))rim=0.;
 color=id==6?vec3(1.):pigment.rgb*light*ao+vec3(.075,.063,.1)*rim;
 pos=p;
}`;
const fragment=`#version 300 es
precision highp float;
in vec3 color;
in vec3 headPoint;
in vec3 pos;
flat in int leg;
uniform bool wingPass;
uniform highp sampler2D wingDepth;
flat in float terrain;
uniform vec3 toes[6],holes[8];
uniform float cutRadius,inside;
uniform int impacts;
uniform float pitch;
uniform vec3 eye;
out vec4 outColor;
void main(){
 if(wingPass){outColor=vec4(0.);return;}
 if(leg==1){
   float y=pos.y*cos(pitch)-pos.z*sin(pitch);
   float z=pos.z*cos(pitch)+pos.y*sin(pitch);
   vec2 uv=vec2(pos.x,z)/80.+.5;
   float underside=texture(wingDepth,uv).r*80.-40.;
   if(y>=underside-.025)discard;
 }
 vec3 rgb=color;
 if(terrain==0.){
   if(inside>.5)discard;
   vec3 voxel=floor(pos*1.6+.5)/1.6;
   for(int i=0;i<8;i++){
     if(i>=impacts)break;
     float dist=distance(voxel,holes[i]);
     if(dist<cutRadius)discard;
     if(dist<cutRadius+.86)rgb=mix(rgb,vec3(.51,.15,.23),.8);
   }
 }
 // Paint only the overlapping cheek pixels inside the compound eye.
 if(abs(headPoint.x)>3.&&headPoint.z>12.){
   vec3 q=vec3(abs(headPoint.x),headPoint.yz)-vec3(6.36,3.55,15.65);
   vec2 stepSize=vec2(.68,.72);
   vec2 cell=round(vec2(dot(q.xz,vec2(.6,-.8)),q.y)/stepSize)*stepSize;
   vec2 uv=cell/vec2(3.58,3.9);
   if(dot(uv,uv)<=1.&&dot(q.xz,vec2(.8,.6))>=-1.45)rgb=vec3(0.);
 }
 if(terrain>.5){
   if(terrain>1.5?eye.z>.0:eye.y<.0)discard;
   vec2 q=vec2(pos.x,pos.z*cos(pitch)+pos.y*sin(pitch));
   float occlusion=.53*exp(-dot(q/vec2(16.,29.),q/vec2(16.,29.)));
   for(int j=0;j<6;j++){
     vec3 d=pos-toes[j];occlusion+=.56*exp(-dot(d,d)*.18);
   }
   rgb*=max(.18,1.-occlusion);
   rgb=mix(rgb,vec3(.06,.053,.13),smoothstep(38.,114.,length(pos)));
 }
 outColor=vec4(rgb,1.);
}`;

export function renderer(canvas){
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true});
 if(!gl)throw Error('Activa WebGL 2 para ver la polilla.');
 const program=gl.createProgram();
 for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
   const shader=gl.createShader(type);
   gl.shaderSource(shader,src);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
   gl.attachShader(program,shader);
 }
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
 const cube=[];
 for(let i=0;i<3;i++)for(const s of [-1,1])for(const k of [0,1,2,2,1,3]){
   const v=[0,0,0],n=[0,0,0];n[i]=s;v[i]=s*.5;
   v[(i+1)%3]=s*((k&1)-.5);v[(i+2)%3]=(k>>1)-.5;
   cube.push(...v,...n);
 }
 const base=gl.createBuffer();
 gl.bindBuffer(gl.ARRAY_BUFFER,base);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(cube),gl.STATIC_DRAW);
 function attrib(i,count,stride,offset,divisor){
   gl.enableVertexAttribArray(i);
   gl.vertexAttribPointer(i,count,gl.FLOAT,false,stride*4,offset*4);
   gl.vertexAttribDivisor(i,divisor);
 }
 function stream(dynamic){
   const vao=gl.createVertexArray(),buf=gl.createBuffer();
   gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,base);
   attrib(0,3,6,0,0);attrib(1,3,6,3,0);
   gl.bindBuffer(gl.ARRAY_BUFFER,buf);
   for(let i=0;i<5;i++)attrib(i+2,i===4?4:3,16,i*3,1);
   let count=0;
   return (data,limit)=>{
     gl.bindVertexArray(vao);
     if(data){
       gl.bindBuffer(gl.ARRAY_BUFFER,buf);
       gl.bufferData(gl.ARRAY_BUFFER,data,dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);count=data.length/16;
     }
     gl.drawArraysInstanced(gl.TRIANGLES,0,36,limit??count);
   };
 }
 const still=stream(false),motion=stream(true);
 const locations=new Map();
 const pass=gl.getUniformLocation(program,'wingPass');
 const size=768,mask=gl.createFramebuffer(),depth=gl.createTexture();
 gl.bindTexture(gl.TEXTURE_2D,depth);
 gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,size,size);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
 gl.bindFramebuffer(gl.FRAMEBUFFER,mask);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0);
 gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('No se pudo preparar la máscara de alas.');
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 let wings=0;
 return (model,extra,uniforms)=>{
   gl.useProgram(program);
   const scale=Math.min(2,devicePixelRatio,2100/canvas.clientWidth);
   const w=Math.round(canvas.clientWidth*scale),h=Math.round(canvas.clientHeight*scale);
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
   gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   for(const [name,value] of Object.entries({...uniforms,aspect:w/h})){
     if(!locations.has(name))locations.set(name,gl.getUniformLocation(program,name));
     const u=locations.get(name);
     if(name==='impacts')gl.uniform1i(u,value);
     else if(typeof value==='number')gl.uniform1f(u,value);else gl.uniform3fv(u,value);
   }
   if(model){
     // buildMoth packs both wing pairs before the coat, once per variant.
     wings=0;
     while(model[wings*16+15]===1||model[wings*16+15]===2)wings++;
   }
   gl.activeTexture(gl.TEXTURE0);
   if(!uniforms.isRabbit&&wings){
     gl.bindTexture(gl.TEXTURE_2D,null);
     gl.bindFramebuffer(gl.FRAMEBUFFER,mask);
     gl.viewport(0,0,size,size);gl.clear(gl.DEPTH_BUFFER_BIT);
     gl.disable(gl.CULL_FACE);gl.uniform1i(pass,1);
     still(model,wings);
     gl.bindFramebuffer(gl.FRAMEBUFFER,null);
     gl.viewport(0,0,w,h);gl.enable(gl.CULL_FACE);gl.uniform1i(pass,0);
     model=null;
   }
   gl.bindTexture(gl.TEXTURE_2D,depth);
   still(model);motion(new Float32Array(extra));
 };
}
