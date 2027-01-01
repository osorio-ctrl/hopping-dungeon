const $=id=>document.getElementById(id), canvas=$('view'),gl=canvas.getContext('webgl2',{antialias:true,alpha:true,preserveDrawingBuffer:true});
if(!gl)throw Error('Activa la aceleración gráfica WebGL 2 para abrir el taller.');
const VS=`#version 300 es
precision highp float;
layout(location=0)in vec3 vert;
layout(location=1)in vec3 nn;
layout(location=2)in vec3 pos;
layout(location=3)in vec3 dim;
layout(location=4)in vec3 rgb;
layout(location=5)in vec4 props;
layout(location=6)in vec3 bias;
uniform vec3 eye,rt,up,at,lit,lx,ly,center;
uniform vec2 span;
uniform float radius,tick,clipMode,wind;
uniform int depthOnly;
out vec3 normal,p,c,local,side,shad,uvw;
flat out int mat;
void main(){
 float ca=props.x,sa=props.y;
 mat=int(props.z+.5);
 vec3 tangent=vec3(ca,0,sa),norm=vec3(-sa,0,ca);
 vec3 pt=vert*dim;
 vec3 w=pos+tangent*pt.x+norm*pt.z+vec3(0.,pt.y,0.);
 local=bias+pt;side=nn;uvw=vert;
 float cut=props.w;
 if(clipMode>0.5&&cut!=0.){
   float before=dot(norm,eye);
   if(clipMode>1.5||cut<1.5&&before>.015)w.y=min(.18,w.y*.024);
   else if(cut>1.5)w.y*=.32;
 }
 if(mat==4&&wind>.0&&w.y>.22&&cut>0.)w+=norm*(.037*sin(tick*1.7+local.x*2.+local.y*.71)*wind);
 c=rgb;
 normal=tangent*nn.x+norm*nn.z+vec3(0,nn.y,0);
 p=w;
 vec3 l=w-center;
 shad=vec3(dot(l,lx),dot(l,ly),-dot(l,lit)*.57)/radius;
 vec3 a=w-at;
 gl_Position=vec4(depthOnly==1?shad:vec3(dot(a,rt)/span.x,dot(a,up)/span.y,-dot(a,eye)/max(20.,radius*3.5)),1.);
}`;
const FS=`#version 300 es
precision highp float;
in vec3 normal,p,c,local,side,shad,uvw;
flat in int mat;
uniform highp sampler2DShadow sm;
uniform vec3 lit,eye;
uniform float night,unit,grid,edge;
out vec4 color;
float hash(vec2 v){vec3 a=fract(vec3(v.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float shade(float k){
 vec3 q=shad*.5+.5;
 if(max(abs(shad.x),abs(shad.y))>.995)return 1.;
 float dv=(.00026+.0007*(1.-k));
 float s=0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)
 s+=texture(sm,vec3(q.xy+vec2(i,j)/2048.,q.z-dv));
 return s/9.;
}
void main(){
 vec3 n=normalize(normal);
 vec2 f=abs(side.y)>.5?local.xz:abs(side.x)>.5?local.zy:local.xy;
 vec2 q=floor(f/.043),uv=f/.043;
 float rough=hash(q)-.5;
 float detail=clamp(1.8-unit*.76,.0,1.);
 vec3 a=c;
 float dotN=dot(n,lit),k=max(dotN,0.);
 float s=shade(k);
 if(mat==12){
   float dots=step(.965,fract(p.x/2.))*step(.965,fract(p.z/2.));
   float v=length(shad.xy);
   vec3 bg=mix(vec3(.81,.815,.755),vec3(.925,.91,.85),smoothstep(0.,1.6,v));
   bg=mix(bg,vec3(.093,.15,.17),night);
   color=vec4(bg*(1.-.12*grid*dots*min(1.,5./unit))*(.74+.26*s),1.);return;
 }
 if(mat==1||mat==9||mat==8){
  vec2 d=mat==1?vec2(12.,5.):mat==9?vec2(19.,9.):vec2(8.,6.);
  vec2 br=uv/d; br.x+=.5*mod(floor(br.y),2.);
  vec2 v=fract(br)*d;
  float t=hash(floor(br));
  a*=.82+.3*t;
  a*=1.-.16*(1.-smoothstep(.5,1.65,v.y));
  if(v.x<.62||v.y<.64)a=mix(a,mat==8?vec3(.1,.13,.15):vec3(.87,.72,.56),mat==8?.44:.29);
  if(mat==8&&v.y>5.25)a*=1.36;
 }else if(mat==2){
  vec2 v=uv/vec2(46.,5.);
  v.x+=hash(vec2(floor(v.y)))*3.;
  a*=.9+.18*hash(floor(v))+.1*hash(vec2(floor(q.x/9.),q.y));
  if(fract(v.x)<.018||fract(v.y)<.09)a*=.64;
  if(mod(q.y,5.)==1.)a*=1.08;
 }else if(mat==3){
  if(min(mod(q.x,6.),mod(q.y,6.))<.5)a*=.72;
  if(mod(floor(q.x/6.)+floor(q.y/6.),2.)>.5)a*=.86;
 }else if(mat==4||mat==11){
  vec2 v=abs(side.y)>.5?uvw.xz:abs(side.x)>.5?uvw.zy:uvw.xy;
  float stripe=mod(q.x+q.y,2.);
  a*=.95+.11*stripe;
  if(mat==11){
   float d=max(abs(v.x),abs(v.y));
   float motif=abs(mod(q.x,10.)-5.)+abs(mod(q.y,10.)-5.);
   if(d>.44||d>.362&&d<.389||motif==4.||motif==0.)a=mix(a,vec3(1.,.73,.35),.78);
   if(d>.474||motif==2.)a*=.57;
  }else if(mod(q.x+q.y*2.,17.)==0.)a*=1.15;
 }else if(mat==5){
  float st=mod(q.x-q.y*.72,31.);
  a=mix(a,vec3(.72,.89,.88),.18+.38*step(26.,st)+.24*step(13.,st)*step(st,14.));
  a=mix(a,vec3(1.,.66,.26),night*.83);
 }
 a*=1.+rough*(mat==10?.32:.126)*detail;
 if(edge>.5 && min(fract(uv.x),fract(uv.y))<.057)a*=.72;
 vec3 skylight=vec3(.68,.715,.78)+n.y*.17+n.x*.045;
 vec3 sun=vec3(1.,.89,.73)*(.51*k+.08);
 vec3 base=a*(skylight*(.86+.14*s)+sun*s);
 base*=mix(vec3(1.),vec3(.39,.49,.67),night);
 if(mat==7||mat==5)base+=.33*pow(max(0.,dot(reflect(-lit,n),eye)),18.)*s;
 if(mat==6)base=mix(a,vec3(1.,.76,.37),night*.5)*(1.08+.15*night);
 if(mat==5)base+=a*night*.52;
 if(mat==10)base*=.97+.1*hash(floor(p.xz*5.));
 color=vec4(base,1.);
}`
function program(fs){
 const p=gl.createProgram()
 for(let [type,src] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,fs]]){
 const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s)
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
 gl.attachShader(p,s)}
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p
}
const mainProgram=program(FS),depthProgram=program('#version 300 es\nprecision highp float;void main(){}')
const cube=[]
for(let i=0;i<3;i++)for(let s of [-1,1])for(let [a,b] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
 const p=[0,0,0],n=[0,0,0];n[i]=s;p[i]=s/2;p[(i+1)%3]=a/2;p[(i+2)%3]=b*s/2;cube.push(...p,...n)
}
const bind=(array,layout,start,div)=>{
 const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b)
 if(array)gl.bufferData(gl.ARRAY_BUFFER,array,gl.STATIC_DRAW);
 const size=layout.reduce((a,b)=>a+b);let n=0;
 for(let [i,l] of layout.entries()){
 gl.enableVertexAttribArray(i+start);gl.vertexAttribPointer(i+start,l,gl.FLOAT,false,size*4,n*4);
 gl.vertexAttribDivisor(i+start,div);n+=l}return b
}
bind(new Float32Array(cube),[3,3],0,0)
const instances=bind(null,[3,3,3,4,3],2,1),fb=gl.createFramebuffer(),depth=gl.createTexture()
gl.bindTexture(gl.TEXTURE_2D,depth);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,2048,2048,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null)
for(let [k,v] of [[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)
gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0)
gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);gl.bindFramebuffer(gl.FRAMEBUFFER,null)
gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE)
const rad=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const add=(a,b,f=1)=>a.map((v,i)=>v+b[i]*f)
function axes(a,e){let c=Math.cos(a),s=Math.sin(a),u=Math.cos(e),v=Math.sin(e);return [[c,0,-s],[-s*v,u,-c*v],[s*u,v,c*u]]}
let yaw=.48,pitch=.4,size=16,orbit=[0,0,0],center=[0,0,0],radius=20,mode=0,cut=1,night=0,grid=1,wind=0,edge=0,batch=[],count=0,rotating=false,dirty=true,shadowDirty=true
const light=axes(-.82,.97)
function draw(){
 let w=canvas.width,h=canvas.height,scale=w/h,orientation=axes(yaw,pitch)
 for(let d of (shadowDirty?[1,0]:[0])){
 let pr=d?depthProgram:mainProgram;gl.useProgram(pr);
 gl.bindFramebuffer(gl.FRAMEBUFFER,d?fb:null);gl.bindTexture(gl.TEXTURE_2D,d?null:depth);
 gl.viewport(0,0,d?2048:w,d?2048:h)
 gl.clearColor(.915,.909,.857,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
 const u=k=>gl.getUniformLocation(pr,k)
 gl.uniform1i(u('depthOnly'),d)
 for(let [key,val] of Object.entries({eye:orientation[2],rt:orientation[0],up:orientation[1],at:orbit,lit:light[2],lx:light[0],ly:light[1],center}))gl.uniform3fv(u(key),val)
 for(let [key,val] of Object.entries({clipMode:mode===1?cut:0,radius,tick:performance.now()/1000,wind,grid,night,edge,unit:size*2/h/.043}))gl.uniform1f(u(key),val)
 gl.uniform2f(u('span'),size*scale,size);gl.drawArraysInstanced(gl.TRIANGLES,0,36,count-d)
 }
 shadowDirty=false;dirty=false
}
function update(shadow=false){dirty=true;shadowDirty||=shadow}
let ts=performance.now()
function tick(t){const dt=Math.min(.1,(t-ts)/1000);ts=t;if(rotating){yaw+=.28*dt;update(mode===1)}if(wind)update()
 if(count&&dirty)draw();requestAnimationFrame(tick)}
function resize(){
 const k=Math.min(2,devicePixelRatio);canvas.width=Math.max(1,canvas.clientWidth*k);canvas.height=Math.max(1,canvas.clientHeight*k);update()
}
new ResizeObserver(resize).observe(canvas);requestAnimationFrame(tick)
const pointers=new Map()
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);rotating=false;$('rotate').classList.remove('on')}
canvas.onpointermove=e=>{
 if(!pointers.has(e.pointerId))return;
 const [x,y]=pointers.get(e.pointerId),dx=e.clientX-x,dy=e.clientY-y
 if(pointers.size===2){let f=[...pointers.values()].find(a=>a!==pointers.get(e.pointerId));size=clamp(size*Math.hypot(x-f[0],y-f[1])/Math.max(3,Math.hypot(e.clientX-f[0],e.clientY-f[1])),.3,210)}
 else if(e.buttons===2||e.shiftKey||e.buttons===4){let a=axes(yaw,pitch),s=size*2/canvas.clientHeight;orbit=add(add(orbit,a[0],-dx*s),a[1],dy*s)}
 else{yaw-=dx*.008;pitch=clamp(pitch+dy*.007,.025,1.569)}
 pointers.set(e.pointerId,[e.clientX,e.clientY]);update(mode===1)
}
canvas.onpointerup=canvas.onlostpointercapture=e=>pointers.delete(e.pointerId)
canvas.onwheel=e=>{
 e.preventDefault();let rect=canvas.getBoundingClientRect(),a=axes(yaw,pitch),prev=size;size=clamp(size*Math.exp(clamp(e.deltaY*.0013,-.55,.55)),.23,210)
 let s=(prev-size)*2/rect.height
 orbit=add(add(orbit,a[0],(e.clientX-rect.left-rect.width/2)*s),a[1],(rect.top+rect.height/2-e.clientY)*s);update()
}
