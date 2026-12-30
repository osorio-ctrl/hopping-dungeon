// Geometry, lettering and masonry use the same rest-space metres.
export function renderer(canvas,city){
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:false});
 if(!gl)throw Error('Activa WebGL 2 para entrar en Londres.');
 function program(v,f){
   const p=gl.createProgram();
   for(const [kind,source] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
     const s=gl.createShader(kind);
     gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+source);
     gl.compileShader(s);
     if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
     gl.attachShader(p,s);
   }
   gl.linkProgram(p);
   if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
   return p;
 }
 const axes=`
 uniform vec3 eye,right,up,forward;
 uniform vec2 lens;
 const vec3 sun=vec3(-.448,.816,.365);
 vec3 lightSpace(vec3 p){
   p-=vec3(175.,7.,0.);
   vec3 a=normalize(vec3(sun.z,0.,-sun.x)), b=cross(sun,a);
   return vec3(dot(a,p)/167.,dot(b,p)/172.,-dot(sun,p)/260.);
 }`;
 const vs=axes+`
 layout(location=0) in vec3 vert;
 layout(location=1) in vec3 normal;
 layout(location=2) in vec2 st;
 layout(location=3) in vec3 center;
 layout(location=4) in vec3 size;
 layout(location=5) in vec4 info;
 out vec3 P,N,paint,shade;
 out vec2 uv;
 flat out int mat;
 uniform bool casting;
 uniform bool farMap;
 void main(){
   float c=cos(info.z),s=sin(info.z),a=cos(info.w),b=sin(info.w);
   mat3 R=mat3(c*a,b,s*a,-c*b,a,-s*b,-s,0,c);
   P=R*(vert*size)+center;
   N=R*normal;
   mat=int(info.y);
   paint=mod(floor(info.x/vec3(65536.,256.,1.)),256.)/255.;
   vec3 local=vert*size;
   uv=mat>=8?st:(abs(normal.y)>.5?local.xz:vec2(abs(normal.z)>.5?local.x:local.z,local.y));
   shade=lightSpace(P);
   if(casting){gl_Position=vec4(shade,1);return;}
   vec3 v=P-eye;
   float d=dot(v,forward);
   gl_Position=vec4(vec2(dot(v,right),dot(v,up))*lens,farMap?d*1.0008-16.0064:d*1.00014-.0900063,d);
 }`;
 const fs=axes+`
 precision highp sampler2DArray;
 precision highp sampler2DShadow;
 uniform sampler2DArray atlas;
 uniform sampler2DShadow shadows;
 uniform float evening;
 uniform bool farMap;
 in vec3 P,N,paint,shade;
 in vec2 uv;
 flat in int mat;
 out vec4 color;
 void main(){
   float dist=length(eye-P);
   vec3 base=paint;
   if(mat!=0&&mat!=6&&mat!=7){
     vec2 t=uv;
     if(mat==1)t/=vec2(1.84,1.04);
     if(mat==2)t/=vec2(2.16,2.16);
     if(mat==3)t/=vec2(2.6,1.25);
     if(mat==4)t/=3.;
     if(mat==5)t/=1.8;
     vec3 tex=texture(atlas,vec3(t,float(mat))).rgb;
     base*=mat>=8?tex:tex*1.11;
   }
   float vis=1.;
   vec3 pos=shade*.5+.5;
   if(!farMap&&all(lessThan(abs(shade.xy),vec2(.998)))){
     vis=0.;
     float b=.00032+.00028*(1.-max(0.,dot(N,sun)));
     for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)
       vis+=texture(shadows,pos+vec3(float(x)/4096.,float(y)/4096.,-b))/9.;
   }
   float direct=max(0.,dot(N,sun))*vis;
   vec3 ambient=vec3(.71,.759,.847)+N.y*.085+N.z*.033;
   vec3 light=ambient+vec3(.45,.372,.253)*direct;
   if(!farMap&&P.y<27.){
     float floorBand=fract((P.y-.14)/3.42);
     light*=.96+.04*vis;
     if(abs(N.y)<.2&&mat==1)light*=.87+.13*smoothstep(0.,.12,floorBand);
   }
   light=mix(light,light*vec3(.39,.46,.66),evening);
   if(mat==6||mat>=8)light=mix(vec3(1.08),vec3(1.3,1.18,1.),evening);
   if(mat==7)light+=vec3(.12,.18,.24)*pow(1.-abs(dot(normalize(eye-P),N)),2.);
   vec3 fog=mix(vec3(.88,.903,.91),vec3(.264,.32,.49),evening);
   color=vec4(mix(base*light,fog,1.-exp(-(farMap?.000000001:.000009)*dist*dist)),mat==7?.34+.48*pow(1.-abs(dot(normalize(eye-P),N)),2.):1.);
 }`;
 const scene=program(vs,fs);
 const depth=program(vs,'void main(){}');
 const sky=program('out vec2 xy; void main(){xy=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(xy,1.,1.);}',axes+`
 in vec2 xy;out vec4 color; uniform float evening;
 void main(){
   vec3 ray=normalize(forward+right*xy.x/lens.x+up*xy.y/lens.y);
   float h=pow(clamp(ray.y,0.,1.),.55);
   vec3 day=mix(vec3(.9,.92,.935),vec3(.224,.558,.818),h);
   vec3 night=mix(vec3(.45,.415,.54),vec3(.068,.104,.24),h);
   color=vec4(mix(day,night,evening)+vec3(.45,.34,.18)*pow(max(0.,dot(ray,sun)),16.),1.);
 }`);
 const loc=(p,k)=>gl.getUniformLocation(p,k);
 const {tiles,batches}=city;
 const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,tex);
 gl.texStorage3D(gl.TEXTURE_2D_ARRAY,9,gl.RGBA8,256,256,tiles.length);
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
 tiles.forEach((tile,i)=>{if(tile)gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,256,256,1,gl.RGBA,gl.UNSIGNED_BYTE,tile)});
 gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
 gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 const ext=gl.getExtension('EXT_texture_filter_anisotropic');
 if(ext)gl.texParameterf(gl.TEXTURE_2D_ARRAY,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
 gl.activeTexture(gl.TEXTURE1);
 const shadow=gl.createTexture(),target=gl.createFramebuffer(),S=Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE));
 gl.bindTexture(gl.TEXTURE_2D,shadow);
 gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,S,S);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.bindFramebuffer(gl.FRAMEBUFFER,target);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shadow,0);
 gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
 const cube=[];
 for(let i=0;i<3;i++)for(const s of [-1,1])for(const n of [0,1,2,0,2,3]){
   const u=Number(n===1||n===2),v=Number(n>1),p=[0,0,0],normal=p.slice();
   p[i]=s*.5;normal[i]=s;
   if(i===1){p[0]=u-.5;p[2]=(.5-v)*s}
   if(i===2){p[0]=(u-.5)*s;p[1]=v-.5}
   if(i===0){p[2]=(.5-u)*s;p[1]=v-.5}
   cube.push(...p,...normal,u,v);
 }
 function buffer(arr){
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.STATIC_DRAW);
 }
 const vao=gl.createVertexArray();gl.bindVertexArray(vao);buffer(cube);
 function attr(i,n,stride,off){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,stride*4,off*4);gl.vertexAttribDivisor(i,i>2?1:0)}
 attr(0,3,8,0);attr(1,3,8,3);attr(2,2,8,6);
 const entries=[...batches.values()].map(b=>{
   const v=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,v);
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(b.data),gl.STATIC_DRAW);
   const count=b.data.length/10;b.data=null;return {...b,v,count};
 });
 function draw(b){
   gl.bindBuffer(gl.ARRAY_BUFFER,b.v);attr(3,3,10,0);attr(4,3,10,3);attr(5,4,10,6);
   gl.drawArraysInstanced(gl.TRIANGLES,0,36,b.count);
 }
 gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
 gl.viewport(0,0,S,S);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(depth);gl.uniform1i(loc(depth,'casting'),1);
 for(const b of entries)if(!b.glass&&!b.hull)draw(b);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 gl.useProgram(scene);gl.uniform1i(loc(scene,'shadows'),1);gl.uniform1i(loc(scene,'atlas'),0);
 const {sin,cos}=Math;
 return function frame(eye,yaw,pitch,evening,fov,overview){
   const scale=Math.min(devicePixelRatio,1.75,2050/innerWidth);
   const w=Math.round(innerWidth*scale),h=Math.round(innerHeight*scale);
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
   gl.viewport(0,0,w,h);
   const k=1/Math.tan(fov*Math.PI/360),x=cos(yaw),z=sin(yaw),s=sin(pitch),c=cos(pitch);
   const forward=[x*c,s,z*c],right=[-z,0,x],up=[-x*s,c,-z*s];
   function set(p){
     gl.useProgram(p);
     for(const [name,v] of Object.entries({eye,forward,right,up}))gl.uniform3fv(loc(p,name),v);
     gl.uniform2f(loc(p,'lens'),k*h/w,k);
     gl.uniform1f(loc(p,'evening'),evening);
   }
   gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(null);
   set(sky);gl.drawArrays(gl.TRIANGLES,0,3);
   gl.enable(gl.DEPTH_TEST);gl.bindVertexArray(vao);set(scene);gl.uniform1i(loc(scene,'farMap'),overview?1:0);
   const cone=Math.sqrt(1+(w/h/k)**2+1/k**2);
   gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
   for(const pane of [false,true]){
   if(pane){gl.enable(gl.BLEND);gl.depthMask(false)}
   for(const b of entries){
     if(b.glass!==pane||b.hull&&!overview||overview&&!b.hull&&b.size<410)continue;
     const a=b.x-eye[0],d=b.z-eye[2],y=b.y-eye[1],r=b.r;
     const dist=Math.hypot(a,d,y);
     if(!overview&&dist>r+b.size||dist>(a*forward[0]+y*s+d*forward[2])*cone+r*cone)continue;
     draw(b);
   }
   }
   gl.depthMask(true);gl.disable(gl.BLEND);
 };
}
