import {software} from './software.js';
function body(model){
 const blocks=[],cube=[];
 for(const side of [-.5,.5])for(let i=0;i<3;i++)for(const j of [0,1,3,3,2,0]){
   const v=[side,(j&1)-.5,(j>>1)-.5];cube.push(...v.slice(i),...v.slice(0,i));
 }
 for(const b of model.batches){
   if(![0,1,6,10,12].includes(b.layer)||b.lod>0)continue;
   for(let i=0;i<b.values.length;i+=18){
     if(b.values[i+17]>1)continue;
     for(let j=0;j<15;j++)blocks.push(b.values[i+j]);
     blocks.push(20+b.values[i+15]);
   }
 }
 // Distant crowns use the original tree anchors, in the game's block style.
 for(const patch of model.landscape)if(patch.name==='trees'&&patch.from){
   const p=patch.roots;
   for(let j=0;j<p.length;j+=6){
     const r=Math.min(37,Math.max(8,p[j+3]*.41));
     blocks.push(p[j],p[j+1]+r*.65,p[j+2],r,0,0,0,1.6*r,0,0,0,r,.12,.36+(j%7)*.023,.28,20);
   }
 }
 return {blocks,cube};
}
// Orthographic orbit. The whale and the fluid share a depth test but use
// separate transforms and independent passes. No other water renderer runs.
const quad=`#version 300 es
out vec2 uv;
void main(){
 uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(2.*uv-1.,0.,1.);
}`;
const common=`
uniform mat3 basis;
uniform vec3 center;
uniform vec2 extent;
uniform vec2 turn;
uniform float ppm;
vec4 project(vec3 world){
 vec3 q=basis*(world-center);
 return vec4(q.xy/extent,-q.z/33000.,1.);
}
vec3 roll(vec3 p){
 return vec3(p.x,turn.x*p.y-turn.y*p.z,turn.y*p.y+turn.x*p.z);
}
`;
const landVS=`#version 300 es
precision highp float;
layout(location=0) in vec3 point;
layout(location=1) in vec3 color;
layout(location=2) in float kind;
layout(location=3) in vec3 ax;
layout(location=4) in vec3 ay;
layout(location=5) in vec3 az;
layout(location=6) in vec3 corner;
uniform int style;
out vec3 pos;out vec3 pigment;out vec3 local;flat out float type;
${common}
void main(){
 vec3 p=point;
 if(style==1)p+=ax*corner.x+ay*corner.y+az*corner.z;
 pos=roll(p);local=p;
 pigment=color;type=kind;
 gl_Position=project(pos);
}`;
const landFS=`#version 300 es
precision highp float;
in vec3 pos;in vec3 pigment;in vec3 local;flat in float type;
uniform mat3 basis;
out vec4 outColor;
void main(){
 vec3 view=vec3(basis[0].z,basis[1].z,basis[2].z);
 vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
 if(dot(n,view)<0.)n=-n;
 float sun=max(0.,dot(n,normalize(vec3(-.49,.8,.34))));
 vec3 col=pigment*(vec3(.57,.68,.8)+sun*vec3(.69,.57,.4));
 if(type>=20.){
   col+=max(type-20.,0.)*pigment*.55;
   if(local.y< -140.) col+=vec3(.01,.058,.075);
 }else if(type>10.5&&type<11.5&&abs(n.y)<.76){
   vec2 pane=fract(vec2((local.x+local.z)*.096,local.y*.118));
   if(pane.x<.62&&pane.y<.55)col=mix(col,vec3(.1,.25,.35),.45);
 }
 col+=vec3(.13,.23,.26)*pow(1.-abs(dot(n,view)),3.);
 col=mix(col,vec3(.36,.64,.74),.09*smoothstep(-3000.,5000.,-dot(pos-vec3(7200,0,0),view)));
 outColor=vec4(col,1.);
}`;
const dropVS=`#version 300 es
precision highp float;
layout(location=0) in vec4 state;
uniform float radius;
out float frost;
${common}
void main(){
 gl_Position=project(state.xyz);
 gl_PointSize=clamp(ppm*radius*2.*(state.w<0.?-.20*state.w:1.),1.8,144.);
 frost=state.w;
}`;
const dropFS=`#version 300 es
precision highp float;
uniform highp sampler2D solid;
uniform float radius;
in float frost;
out vec4 outColor;
void main(){
 vec2 p=gl_PointCoord*2.-1.;
 float h=1.-dot(p,p);if(h<0.)discard;
 float front=gl_FragCoord.z-(radius*sqrt(h)*(frost<0.?-.20*frost:1.))/66000.;
 gl_FragDepth=front;
 if(texelFetch(solid,ivec2(gl_FragCoord.xy),0).r<front-.000003)discard;
 float amount=h*h*.46;
 outColor=vec4(amount,amount*(frost<0.?4.:frost),amount*clamp(.6+p.y*.45-p.x*.34,0.,1.),h*.15);
}`;
// Fluid-Sim BilateralPass.hlsl, adapted to orthographic depth. Pack the
// intermediate depth for targets without floating-point colour attachments.
const unpackDepth=`
float unpackZ(vec4 t){return dot(t.rgb,vec3(1.,1./255.,1./65025.));}
`;
const blurFS=`#version 300 es
precision highp float;
uniform highp sampler2D src;
uniform vec2 axis;
uniform float ppm;
uniform bool first;
in vec2 uv;
out vec4 outColor;
${unpackDepth}
float readZ(vec2 v){vec4 t=texture(src,v);return first?t.r:unpackZ(t);}
void main(){
 float z=readZ(uv);
 if(z>=.999){outColor=vec4(1.,0.,0.,1.);return;}
 float sum=0.,weights=0.;
 float size=clamp(ppm*33.,1.6,17.);
 for(int i=-4;i<=4;i++){
   float off=float(i)*size*.35;
   float d=readZ(uv+axis*off);
   float delta=(d-z)*66000./68.;
   float w=exp(-float(i*i)*.135-delta*delta);
   sum+=(d-z)*w;weights+=w;
 }
 vec3 e=fract((z+sum/weights)*vec3(1.,255.,65025.));
 outColor=vec4(e-vec3(e.yz,0.)/255.,1.);
}`;
const finalFS=`#version 300 es
precision highp float;
uniform sampler2D land,water,frontMap;
uniform bool sph;
${unpackDepth}
float zDelta(vec2 coord,float z){
 float d=(unpackZ(texture(frontMap,coord))-z)*66000.;
 return abs(d)>95.?0.:d;
}
uniform vec2 viewport;
uniform float ppm,clock,clarity;
uniform bool grains;
in vec2 uv;
out vec4 outColor;
float hash(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
vec3 sky(){
 vec2 q=vec2(uv.x*viewport.x/viewport.y,uv.y);
 vec3 col=mix(vec3(.033,.104,.178),vec3(.22,.48,.57),smoothstep(.04,.52,uv.y));
 col=mix(col,vec3(.032,.113,.206),smoothstep(.47,1.,uv.y));
 float cloud=noise(q*vec2(3.,11.))*.6+noise(q*vec2(9.,28.))*.27+noise(q*vec2(19.,55.))*.13;
 col+=vec3(.21,.28,.3)*smoothstep(.44,.8,cloud)*(1.-smoothstep(.22,.83,uv.y));
 col+=vec3(.44,.38,.32)*exp(-abs(uv.y-.45)*10.)*(.4+.6*uv.x);
 vec2 pt=(uv-vec2(.791,.766))*vec2(viewport.x/viewport.y,1.);
 float r=length(pt);
 col+=vec3(1.,.81,.55)*(.19*exp(-r*7.)+.46*exp(-r*27.)+.67*(1.-smoothstep(.045,.046,r)));
 vec2 star=q*137.;
 col+=step(.987,hash(floor(star)))*max(0.,1.-length(fract(star)-.5)*4.6)*smoothstep(.45,.94,uv.y);
 return col;
}
void main(){
 vec4 scene=texture(land,uv);
 vec3 base=scene.a<.5?sky():scene.rgb;
 vec4 waterData=texture(water,uv);
 float d=waterData.r;
 if(d>.002){
   vec2 du=vec2(1.,0.)*clamp(ppm*8.,1.,4.)/viewport,dv=vec2(0.,du.x*viewport.x/viewport.y);
   vec2 slope=vec2(texture(water,uv-du).r-texture(water,uv+du).r,texture(water,uv-dv).r-texture(water,uv+dv).r);
   // Suppress the regular highlights from packed particles, keeping thin
   // droplets glossy. Two crossing ripples disturb the reflection.
   vec2 pixel=gl_FragCoord.xy;
   float u=sin(pixel.x*.066+pixel.y*.14+clock*1.42);
   float v=sin(pixel.x*.041-pixel.y*.27+clock*1.1+u*1.5);
   float crest=sin(pixel.y*.56+pixel.x*.13-clock*2.1+v*1.6);
   float calm=smoothstep(.21,.55,d);
   slope*=mix(.82,.16,calm);
   slope+=calm*vec2(.044*u+.028*v,.081*v+.054*crest+.046*u);
   vec3 normal=normalize(vec3(slope,.22));
   if(sph){
     float z=unpackZ(texture(frontMap,uv));
     vec2 grad=vec2(zDelta(uv+du,z)-zDelta(uv-du,z),zDelta(uv+dv,z)-zDelta(uv-dv,z));
     float stepSize=du.x*viewport.x/ppm;
     vec2 capillary=vec2(.15*u+.10*v,.20*v+.15*crest+.11*u);
     normal=normalize(vec3(grad/(2.*stepSize)+capillary,1.));
   }
   float light=dot(normal,normalize(vec3(sph?.36:.42,.64,.68)));
   float foam=clamp(waterData.g/d,0.,1.);
   if(grains){
     vec3 color=mix(vec3(.05,.51,.87),vec3(.72,1.,1.),waterData.b/d);
     base=mix(base,color,.95*smoothstep(.015,.1,d));
   }else{
     // Absorption increases with accumulated particle thickness.
     float depth=clamp((.6*d+1.55*waterData.a)*(sph?.77:1.),0.,1.55);
     float passThrough=pow(max(.0001,clarity),.28+1.32*depth);
     vec2 bent=uv+normal.xy*clamp(ppm*15.,1.,6.)/viewport;
     vec4 bed=texture(land,bent);
     vec3 behind=base;
     if(bed.a>.5 && scene.a>.5 && texture(water,bent).r>.015)
        behind=mix(base,bed.rgb,.62);
     float fresnel=pow(1.-normal.z,2.);
     vec3 tint=mix(vec3(.045,.86,.91),vec3(.005,.39,.69),smoothstep(.05,1.15,depth));
     vec3 liquid=mix(tint,behind,passThrough);
     liquid=mix(liquid,vec3(.54,.91,1.),.08+.32*fresnel);
     liquid+=vec3(.03,.10,.12)*max(light,0.)+.53*pow(max(light,0.),24.);
     liquid=mix(liquid,vec3(.83,.99,1.),smoothstep(.36,1.,foam)*.83);
     base=mix(base,liquid,smoothstep(.006,.11,d));
   }
 }
 outColor=vec4(base,1.);
}`;
export function makeRenderer(canvas,model){
 const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:true});
 if(!gl)return software(canvas,model,body(model).blocks);
 function program(v,f){
   const p=gl.createProgram();
   for(const [type,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
     const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
     if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
     gl.attachShader(p,s);
   }
   gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
   return p;
 }
 const blur=program(quad,blurFS),land=program(landVS,landFS),drops=program(dropVS,dropFS),final=program(quad,finalFS);
 function attr(data,spec,stride,divisor=0){
   const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
   for(const [id,size,offset] of spec){
     gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,size,gl.FLOAT,false,stride*4,offset*4);gl.vertexAttribDivisor(id,divisor);
   }
   return buffer;
 }
 function array(){const vao=gl.createVertexArray();gl.bindVertexArray(vao);return vao}
 const surfaces=[];
 for(const {mesh,name} of model.landscape){
   if(!mesh.indices||[4,5,7].includes(mesh.points[6]))continue;
   const vao=array();
   attr(mesh.points,[[0,3,0],[1,3,3],[2,1,6]],11);
   const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW);
   surfaces.push([vao,mesh.indices.length]);
 }
 const {blocks,cube}=body(model);
 const box=array();
 attr(new Float32Array(blocks),[[0,3,0],[3,3,3],[4,3,6],[5,3,9],[1,3,12],[2,1,15]],16,1);
 attr(new Float32Array(cube),[[6,3,0]],3);
 const ink=array(),positions=attr(20200*16,[[0,4,0]],4);
 const unit=(i,t)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t)};
 function tex(i){
   const t=gl.createTexture();unit(i,t);
   for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.NEAREST);
   for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
   return t;
 }
 const color=tex(0),depth=tex(1),water=tex(2),front=tex(3),tmp=tex(4),smooth=tex(5);
 const island=gl.createFramebuffer(),fluid=gl.createFramebuffer(),scratch=gl.createFramebuffer(),filtered=gl.createFramebuffer();
 let W=0,H=0,previous='';
 function resize(w,h){
   W=canvas.width=w;H=canvas.height=h;previous='';
   gl.viewport(0,0,W,H);
   for(const [i,frame,t] of [[0,island,color],[1,island,depth],[2,fluid,water],[3,fluid,front],[4,scratch,tmp],[5,filtered,smooth]]){
     unit(i,t);gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
     gl.texImage2D(gl.TEXTURE_2D,0,(i===1||i===3)?gl.DEPTH_COMPONENT24:gl.RGBA8,W,H,0,(i===1||i===3)?gl.DEPTH_COMPONENT:gl.RGBA,(i===1||i===3)?gl.UNSIGNED_INT:gl.UNSIGNED_BYTE,null);
     gl.framebufferTexture2D(gl.FRAMEBUFFER,(i===1||i===3)?gl.DEPTH_ATTACHMENT:gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);
   }
 }
 const loc=(p,s)=>gl.getUniformLocation(p,s);
 return function render(sim,cam){
   const ratio=Math.min(devicePixelRatio,1.7,Math.sqrt(1700000/(innerWidth*innerHeight)));
   const w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio);
   if(w!==W||h!==H)resize(w,h);
   const a=cam.yaw,b=cam.pitch,si=Math.sin(a),co=Math.cos(a),s=Math.sin(b),c=Math.cos(b);
   const basis=[co,-si*s,si*c,0,c,s,-si,-co*s,co*c];
   const C=Math.cos(sim.angle),S=Math.sin(sim.angle);
   const k=W/H,span=cam.span/2,ppm=H/(span*2);
   const center=[cam.x,cam.y*C-cam.z*S,cam.y*S+cam.z*C];
   const draw=(p)=>{
     gl.useProgram(p);gl.uniformMatrix3fv(loc(p,'basis'),false,basis);
     gl.uniform3fv(loc(p,'center'),center);gl.uniform2f(loc(p,'extent'),span*k,span);
     gl.uniform2f(loc(p,'turn'),C,S);gl.uniform1f(loc(p,'ppm'),ppm);
   };
   const sign=[...center,a,b,span,sim.angle].join(',');
   if(sign!==previous){
     previous=sign;
     gl.bindFramebuffer(gl.FRAMEBUFFER,island);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
     gl.enable(gl.DEPTH_TEST);draw(land);
     gl.uniform1i(loc(land,'style'),0);
     for(const [vao,n] of surfaces){
       gl.bindVertexArray(vao);gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_INT,0);
     }
     gl.uniform1i(loc(land,'style'),1);gl.bindVertexArray(box);gl.drawArraysInstanced(gl.TRIANGLES,0,36,blocks.length/16);
   }
   gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,fluid);
   gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
   draw(drops);gl.uniform1i(loc(drops,'solid'),1);gl.uniform1f(loc(drops,'radius'),cam.grains?10:34);
   gl.bindVertexArray(ink);gl.bindBuffer(gl.ARRAY_BUFFER,positions);
   gl.bufferSubData(gl.ARRAY_BUFFER,0,sim.pack());gl.drawArrays(gl.POINTS,0,sim.n+(sim.whiteN||0));
   if(sim.sph&&!cam.grains){
     gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);
     gl.clear(gl.DEPTH_BUFFER_BIT);gl.colorMask(false,false,false,false);
     gl.drawArrays(gl.POINTS,0,sim.n);
     gl.colorMask(true,true,true,true);gl.disable(gl.DEPTH_TEST);
     gl.bindVertexArray(null);gl.useProgram(blur);
     gl.uniform1f(loc(blur,'ppm'),ppm);
     for(const i of [0,1]){
       gl.bindFramebuffer(gl.FRAMEBUFFER,i?filtered:scratch);
       gl.uniform1i(loc(blur,'first'),i===0);
       gl.uniform1i(loc(blur,'src'),3+i);
       gl.uniform2f(loc(blur,'axis'),i?0:1/W,i?1/H:0);
       gl.drawArrays(gl.TRIANGLES,0,3);
     }
   }
   gl.disable(gl.BLEND);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindVertexArray(null);
   gl.useProgram(final);gl.uniform1i(loc(final,'land'),0);gl.uniform1i(loc(final,'water'),2);
   gl.uniform1f(loc(final,'ppm'),ppm);gl.uniform1f(loc(final,'clock'),sim.time);
   gl.uniform1i(loc(final,'frontMap'),5);gl.uniform1i(loc(final,'sph'),!!sim.sph);
   gl.uniform1f(loc(final,'clarity'),cam.clarity);
   gl.uniform1i(loc(final,'grains'),cam.grains);gl.uniform2f(loc(final,'viewport'),W,H);
   gl.drawArrays(gl.TRIANGLES,0,3);
 };
}
