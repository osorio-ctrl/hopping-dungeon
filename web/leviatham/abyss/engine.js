// One instanced cube batch per chamber, animated in the whale's local frame.
export function engine(canvas){
 const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});
 if(!gl)return null;
 function program(v,f){
   let p=gl.createProgram();
   for(const [type,s] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
     const h=gl.createShader(type);gl.shaderSource(h,'#version 300 es\nprecision highp float;\n'+s);gl.compileShader(h);
     if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));
     gl.attachShader(p,h);
   }
   gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
   return p;
 }
 const shared=`uniform vec3 eye,front,rightV,upV,fog,key,light,hero;
 uniform float t,aspect,mirror,level,reach,lit;
 vec4 project(vec3 p){
 vec3 a=p-eye;float d=dot(a,front);
 return vec4(dot(a,rightV)*1.62/aspect,dot(a,upV)*1.62,d*1.0012-.152,d);
 }`;
 const p=program(shared+`
 layout(location=0) in vec3 unitP;
 layout(location=1) in vec3 axis;
 layout(location=2) in vec3 origin;
 layout(location=3) in vec3 U;
 layout(location=4) in vec3 V;
 layout(location=5) in vec3 W;
 layout(location=6) in vec4 paint;
 layout(location=7) in float action;
 out vec3 pos,n,c;out float glow;
 void main(){
 mat3 M=mat3(U,V,W);pos=origin+M*unitP;n=normalize(M*axis);
 c=paint.rgb;glow=paint.a;
 if(action==1.){
 float f=fract(t*.69);float pulse=exp(-pow(abs(f-.18)*15.,2.))+.44*exp(-pow(abs(f-.37)*18.,2.));
 pos=key+(pos-key)*(1.025-.079*pulse);c*=.93+.34*pulse;
 }else if(action==2.){pos.y+=.28*sin(t*1.7+origin.x*.5);glow*=.86+.12*sin(t*2.+origin.x);}
 else if(action==3.){pos.y=mod(pos.y-t*6.,26.);}
 else if(action==4.){pos.x*=1.+.065*sin(t*1.7);}
 else if(action==5.){pos.y+=.085*sin(t*1.3+origin.z*.39);}
 else if(action==6.){pos.y+=mod(t*.55+origin.z,8.);}
 vec3 view=pos;
 if(mirror<0.){view.y=level*2.-pos.y;view.x+=.04*sin(pos.z*1.3+t*3.);}
 gl_Position=project(view);
 }`,shared+`
 in vec3 pos,n,c;in float glow;out vec4 outC;
 void main(){
 vec3 q=pos;float d=distance(eye,q);
 if(mirror<0.){
 if(pos.y<level+.01)discard;
 q.y=2.*level-q.y;
 }
 vec3 v=normalize(eye-q);
 float diffuse=.22+.45*max(0.,dot(n,normalize(vec3(-.39,.76,-.46))))+.09*abs(n.x);
 vec3 l=key-pos;
 vec3 k=light*(.25+max(0.,dot(n,normalize(l))))*1.92/(1.+dot(l,l)*.009);
 vec3 torch=hero+vec3(.48,.72,0.)-pos;
 vec3 warm=vec3(1.,.58,.245)*(.20+max(0.,dot(n,normalize(torch))))*1.75*lit/(1.+dot(torch,torch)*.6);
 float edge=pow(max(0.,1.-abs(dot(n,v))),3.);
 vec3 a=floor(pos*6.+.002);
 float grit=fract(sin(dot(a,vec3(17.2,83.9,57.4)))*2842.);
 vec3 col=c*(vec3(.68,.86,1.)*diffuse+k+warm+glow+.105*edge)*(.90+.16*grit);
 col+=light*.09*pow(max(0.,dot(-v,normalize(key-eye))),18.);
 if(glow<.1&&abs(pos.y-hero.y)<.12)col*=.5+.5*smoothstep(.18,.9,length(pos.xz-hero.xz));
 if(glow < -.5){
 float wave=sin(q.x*1.4+sin(q.z+t))*sin(q.z*14.+1.7*t)+.4*sin(q.z*42.+2.*t+q.x);
 col=c*(.64+.095*wave)+light*pow(max(0.,1.-abs(key.x-q.x+wave*1.2)/6.),4.)*.34;
 }
 float haze=1.-exp(-max(0.,d-3.)/reach);
 col=mix(col,fog,haze*clamp(1.-max(0.,glow)*.11,.4,1.));
 if(mirror<0.)col*=vec3(.54,.77,.86)*(.85+.14*sin(gl_FragCoord.y*.96+t*2.));
 col=col/(1.+max(0.,max(col.r,max(col.g,col.b))-.87)*.79);
 outC=vec4(col,glow<-.5?.48:1.);
 }`);
 const flares=program(shared+`
 layout(location=0) in vec3 loc;layout(location=1) in vec4 shine;out vec3 colour;
 uniform float resolution;
 void main(){gl_Position=project(loc);gl_PointSize=clamp(shine.a*resolution/max(.1,gl_Position.w),1.,420.);colour=shine.rgb;}`,
 `in vec3 colour;out vec4 outC;
 void main(){vec2 q=gl_PointCoord*2.-1.;float f=max(0.,1.-length(q));outC=vec4(colour,f*f*f*.53);}`);
 const buffer=()=>gl.createBuffer(),cube=buffer(),air=buffer(),people=buffer(),water=buffer(),room=buffer();
 const sides=[];
 for(let a=0;a<3;a++)for(let sign of [-1,1])for(let j of [0,1,2,2,3,0]){
  const pt=[0,0,0],n=[0,0,0];n[a]=sign;pt[a]=sign*.5;pt[(a+1)%3]=(j===0||j===3)?-.5:.5;pt[(a+2)%3]=j<2?-.5:.5;sides.push(...pt,...n)
 }
 function upload(b,d,dynamic=false){
  gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);b.count=d.length/17;
 }
 function attr(i,n,stride,off,div){
  gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,stride*4,off*4);gl.vertexAttribDivisor(i,div);
 }
 upload(cube,sides);
 const mesh=gl.createVertexArray(),points=gl.createVertexArray();
 gl.bindVertexArray(mesh);attr(0,3,6,0,0);attr(1,3,6,3,0);
 function draw(b){
  gl.bindBuffer(gl.ARRAY_BUFFER,b);
  for(let i=0;i<4;i++)attr(i+2,3,17,i*3,1);
  attr(6,4,17,12,1);attr(7,1,17,16,1);
  gl.drawArraysInstanced(gl.TRIANGLES,0,36,b.count);
 }
 let info;
 const handles=new Map();
 function set(pr,k,v){
  if(!handles.has(pr))handles.set(pr,{});
  const map=handles.get(pr),loc=map[k]??(map[k]=gl.getUniformLocation(pr,k));if(loc===null)return;
  if(typeof v==='number')gl.uniform1f(loc,v);else gl.uniform3fv(loc,v)
 }
 function load(r){
  info=r;upload(room,r.data);upload(air,r.lights);upload(water,r.water);
 }
 function frame(cam,actor,t,person,lit){
  const {fog,key,light,level,reach}=info;
  const vec={eye:cam.eye,front:cam.f,rightV:cam.r,upV:cam.u,fog,key,light,hero:actor,t,lit:+lit,aspect:canvas.width/canvas.height,mirror:1,level,reach};
  gl.viewport(0,0,canvas.width,canvas.height);
  gl.clearColor(...fog,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.useProgram(p);gl.bindVertexArray(mesh);
  for(let k in vec)set(p,k,vec[k]);
  upload(people,person,true);
  if(water.count&&cam.eye[1]>level){
   set(p,'mirror',-1);draw(room);set(p,'mirror',1);
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);draw(water);gl.disable(gl.BLEND);
  }
  draw(room);draw(people);
  gl.bindVertexArray(points);gl.useProgram(flares);
  for(let k of ['eye','front','rightV','upV','aspect'])set(flares,k,vec[k]);
  set(flares,'resolution',canvas.height);
  gl.bindBuffer(gl.ARRAY_BUFFER,air);attr(0,3,7,0,0);attr(1,4,7,3,0);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.depthMask(false);
  gl.drawArrays(gl.POINTS,0,info.lights.length/7);gl.depthMask(true);gl.disable(gl.BLEND);
 }
 return {load,frame};
}
