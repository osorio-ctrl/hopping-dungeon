// Full-screen triangle. The first pass projects geographic textures onto a sphere.
// The second pass fetches integer texels from the scene and limits colour levels.
const vertex = `#version 300 es
void main(){
  vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2);
  gl_Position=vec4(p*2.-1.,0.,1.);
}`;

const world = `#version 300 es
precision highp float;
uniform sampler2D surface, terrain;
uniform vec2 size, center;
uniform float zoom;
uniform bool mapView, clouds;
out vec4 pixel;
const float pi=3.14159265;
float hash(vec2 p){
  vec3 p3=fract(p.xyx*vec3(.1031,.11369,.13787));
  p3+=dot(p3,p3.yzx+19.19);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
    mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
vec3 space(vec2 p, float d){
  vec3 color=vec3(.022,.037,.103)+vec3(.02,.036,.08)*max(0.,1.-length(p/size));
  vec2 star=floor(gl_FragCoord.xy/9.);
  float rnd=hash(star);
  vec2 dist=abs(mod(floor(gl_FragCoord.xy),9.)-floor(2.+5.*vec2(hash(star+126.),hash(star+56.))));
  if(rnd>.88 && (dist.x+dist.y<.5 || (rnd>.994 && dist.x+dist.y<1.5)))
    color+=mix(vec3(.23,.37,.55),vec3(.95,.86,.64),pow(rnd,30.));
  if(!mapView){
    float glow=exp(-13.*max(0.,d-1.));
    color+=vec3(.05,.32,.63)*glow;
    if(d<1.022) color+=vec3(.10,.33,.31);
    if(d<1.009) color+=vec3(.33,.32,.28);
  }
  return color;
}
float cloud(vec3 n){
  // Three-dimensional directions keep the patterns continuous at ±180°.
  vec2 uv=vec2(n.x+.42*n.z,n.y+.13*n.z)*vec2(5.,11.);
  uv.x+=.45*sin(uv.y*.75);
  float f=.55*noise(uv)+.27*noise(uv*2.5)+.13*noise(uv*6.)+.05*noise(uv*15.);
  return smoothstep(.62,.77,f);
}
void main(){
  vec2 p=gl_FragCoord.xy-size*.5;
  float radius=.418*min(size.x,size.y)*zoom;
  vec2 xy=p/radius;
  float d=length(xy);
  vec2 ll;
  float light=1.;
  if(mapView){
    ll=center+p*(2.*pi/(min(size.x,2.*size.y)*zoom));
    if(abs(ll.y)>pi*.5 || abs(ll.x-center.x)>pi){pixel=vec4(space(p,2.),1.);return;}
  }else{
    if(d>=1.){pixel=vec4(space(p,d),1.);return;}
    vec3 n=vec3(xy,sqrt(max(0.,1.-dot(xy,xy))));
    float c=cos(center.y),s=sin(center.y);
    ll=vec2(center.x+atan(n.x,n.z*c-n.y*s),asin(clamp(n.y*c+n.z*s,-1.,1.)));
    light=smoothstep(-.46,.86,dot(n,normalize(vec3(-.65,.52,.75))));
  }
  vec2 uv=vec2(ll.x/(2.*pi)+.5,.5-ll.y/pi);
  vec3 color=texture(surface,uv).rgb;
  vec3 geo=floor(texture(terrain,uv).rgb*255.+.5);
  float height=geo.r*256.+geo.g-32768.;
  vec2 tile=uv*vec2(3600.,1800.);
  // Small material details are locked to the atlas, never to the camera.
  float variation=hash(floor(tile));
  vec2 local=fract(tile);
  float closeUp=smoothstep(4.,25.,zoom);
  if(geo.b==0.){
    float wave=step(.83,variation)*step(.4,local.y)*step(local.y,.54)*step(local.x,.75);
    color+=vec3(.08,.18,.18)*wave*closeUp;
    if(height<0.)color*=1.+.06*clamp((height+3500.)/3500.,-1.,1.);
  }else{
    float grain=hash(floor(tile*4.));
    color+=vec3(.11,.095,.045)*(step(.72,grain)-.25)*closeUp;
  }
  if(clouds){
    vec3 n=vec3(cos(ll.x)*cos(ll.y),sin(ll.y),sin(ll.x)*cos(ll.y));
    float amount=cloud(n);
    color*=1.-.21*cloud(n+vec3(.018,.01,.012));
    color=mix(color,vec3(.98,1.,.97),floor(amount*4.+.5)*.22);
  }
  if(!mapView){
    color=mix(color*vec3(.34,.39,.58)+vec3(.022,.025,.109),color*vec3(1.13,1.08,1.),light);
    color=mix(color,vec3(.29,.76,.98),.56*pow(d,10.));
    if(d>.984)color=mix(color,vec3(.65,.98,1.),.58);
  }
  pixel=vec4(color,1.);
}`;

const post = `#version 300 es
precision highp float;
uniform sampler2D scene;
uniform vec2 screen;
out vec4 pixel;
const float bayer[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
void main(){
  ivec2 cell=ivec2(gl_FragCoord.xy*vec2(textureSize(scene,0))/screen);
  vec3 color=texelFetch(scene,cell,0).rgb;
  float threshold=(bayer[(cell.y%4)*4+cell.x%4]-7.5)/16.;
  vec3 steps=vec3(31.,31.,31.);
  pixel=vec4(floor(color*steps+.5+.64*threshold)/steps,1.);
}`;

export function renderer(canvas, images){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false});
  if(!gl) throw Error('Activa WebGL 2 para abrir la Tierra.');
  function program(source){
    const result=gl.createProgram();
    for(const [type,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,source]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,code);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(result,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(result);
    if(!gl.getProgramParameter(result,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(result));
    return result;
  }
  const globe=program(world), output=program(post);
  function texture(unit,source){
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    if(source)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
    return gl.getParameter(gl.TEXTURE_BINDING_2D);
  }
  texture(0,images[0]); texture(1,images[1]);
  const target=texture(2);
  const buffer=gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,buffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target,0);
  const loc=(p,n)=>gl.getUniformLocation(p,n);
  gl.useProgram(globe);
  gl.uniform1i(loc(globe,'surface'),0);
  gl.uniform1i(loc(globe,'terrain'),1);
  gl.useProgram(output);
  gl.uniform1i(loc(output,'scene'),2);
  let oldW,oldH;
  return ({lon,lat,zoom,flat,cloud,block})=>{
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width || !height)return;
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    const w=Math.ceil(width/block),h=Math.ceil(height/block);
    gl.bindFramebuffer(gl.FRAMEBUFFER,buffer);
    if(oldW!==w||oldH!==h){
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Memoria gráfica insuficiente');
      oldW=w;oldH=h;
    }
    gl.viewport(0,0,w,h);
    gl.useProgram(globe);
    gl.uniform2f(loc(globe,'size'),w,h);
    gl.uniform2f(loc(globe,'center'),lon*Math.PI/180,lat*Math.PI/180);
    gl.uniform1f(loc(globe,'zoom'),zoom);
    gl.uniform1i(loc(globe,'mapView'),flat);
    gl.uniform1i(loc(globe,'clouds'),cloud);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,width,height);
    gl.useProgram(output);
    gl.uniform2f(loc(output,'screen'),width,height);
    gl.drawArrays(gl.TRIANGLES,0,3);
  };
}
