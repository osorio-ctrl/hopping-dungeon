import {meshStream} from './isosurface.js';
import {optics} from './coast.js';
// Perspective version of ink/render.js. Two sphere passes accumulate
// optical thickness and the nearest fluid depth independently. RGBA8
// works on WebGL 2 without EXT_color_buffer_float.
export const vertex=`
in vec4 particle;
in float frost;
uniform mat4 localEye,projection;
uniform float pixels,deckCount;
flat out float spray;
out vec3 info;
void main(){
  vec4 e=localEye*vec4(particle.xyz,1.);
  gl_Position=projection*e;
  gl_PointSize=clamp(pixels*particle.w/max(.1,-e.z),1.8,144.);
  spray=step(deckCount,float(gl_VertexID));
  info=vec3(-e.z,particle.w,frost);
}`;
const codec=`
float unpackZ(vec4 t){return dot(t.rgb,vec3(1.,1./255.,1./65025.))*100000.;}
vec4 packZ(float z){
  vec3 e=fract(clamp(z*.00001,.0000001,.99999)*vec3(1.,255.,65025.));
  return vec4(e-vec3(e.yz,0.)/255.,1.);
}`;
export const splat=front=>codec+`
in vec3 info;
flat in float spray;
void main(){
 vec2 p=gl_PointCoord*2.-1.;
 float h=1.-dot(p,p);
 if(h<=0.)discard;
 float z=max(.01,info.x-info.y*sqrt(h));
 float amount=h*h*.46;
 ${front?'gl_FragDepth=z*.00001;out_FragColor=packZ(z);':
 'out_FragColor=vec4(amount,amount*(info.z<0.?4.:info.z),amount*spray,h*.15);'}
}`;
export const bilateral=codec+`
uniform sampler2D sourceMap;
uniform float streetScale;
uniform vec2 axis;
uniform float pixels;
in vec2 v_textureCoordinates;
void main(){
 vec2 uv=v_textureCoordinates;
 float z=unpackZ(texture(sourceMap,uv));
 if(z>99000.){out_FragColor=vec4(1.,0.,0.,1.);return;}
 float sum=0.,weights=0.;
 float size=clamp(pixels*mix(16.5,.26,streetScale)/max(1.,z),1.2,mix(17.,4.,streetScale));
 float sigma=mix(68.,.46,streetScale);
 for(int i=-4;i<=4;i++){
   float d=unpackZ(texture(sourceMap,uv+axis*float(i)*size*.35))-z;
   float w=exp(-float(i*i)*.135-d*d/(sigma*sigma));
   sum+=d*w;weights+=w;
 }
 out_FragColor=packZ(z+sum/max(.001,weights));
}`;
export const compose=depthSource=>codec+optics+depthSource+`
uniform sampler2D colorTexture,depthTexture,frontMap,thicknessMap;
uniform vec2 texelSize;
uniform float seconds,pixels,streetScale,deckOpacity;
in vec2 v_textureCoordinates;
float zDelta(vec2 coord,float z){
 float d=unpackZ(texture(frontMap,coord))-z;
 return abs(d)>mix(95.,.85,streetScale)?0.:d;
}
void main(){
 vec2 uv=v_textureCoordinates;
 vec4 sceneColor=texture(colorTexture,uv);
 vec4 fluid=texture(thicknessMap,uv);
 float d=fluid.r;
 if(d<.002){out_FragColor=sceneColor;return;}
 float z=unpackZ(texture(frontMap,uv));
 float depth=readSceneDepth(depthTexture,uv);
 vec4 eye=sceneEye(uv,depth);
 if(z>99000.||(depth>0.&&depth<1.&&-eye.z/eye.w+mix(1.5,.015,streetScale)<z)){out_FragColor=sceneColor;return;}
 float ppm=pixels*.5/max(1.,z);
 vec2 du=vec2(texelSize.x,0.)*clamp(ppm*mix(8.,.15,streetScale),1.,4.);
 vec2 dv=vec2(0.,du.x*texelSize.y/texelSize.x);
 vec2 grad=vec2(zDelta(uv+du,z)-zDelta(uv-du,z),zDelta(uv+dv,z)-zDelta(uv-dv,z));
 vec2 p=gl_FragCoord.xy;
 float u=sin(p.x*.066+p.y*.14+seconds*1.42);
 float v=sin(p.x*.041-p.y*.27+seconds*1.1+u*1.5);
 float crest=sin(p.y*.56+p.x*.13-seconds*2.1+v*1.6);
 vec2 capillary=vec2(.15*u+.10*v,.20*v+.15*crest+.11*u);
 vec3 normal=normalize(vec3(grad*ppm*texelSize.x/(2.*du.x)+capillary,1.));
 float light=max(0.,dot(normal,normalize(vec3(.36,.64,.68))));
 float thick=clamp((.6*d+1.55*fluid.a)*.77,0.,1.55);
 vec2 bent=clamp(uv+normal.xy*clamp(ppm*41.,1.,14.)*texelSize,.001,.999);
 vec3 behind=sceneColor.rgb;
 float bd=readSceneDepth(depthTexture,bent);
 vec4 hit=sceneEye(bent,bd);
 if(texture(thicknessMap,bent).r>.015&&(bd<=0.||bd>=1.||-hit.z/hit.w+mix(2.,.02,streetScale)>z))behind=texture(colorTexture,bent).rgb;
 float fresnel=.026+.84*pow(1.-normal.z,4.);
 // A distant parcel must not shine like a nearby breaking wave.
 float farView=smoothstep(900.,9500.,z);
 float sparkle=mix(1.,.13,farView);
 vec3 liquid=coastTint(behind,thick*2.4,.66*smoothstep(.36,1.,fluid.g/d)*sparkle,.65*pow(light,58.)*sparkle,fresnel,coastLens(p*.015,seconds));
 liquid=mix(liquid,mix(behind,vec3(.36,.56,.62),.26),.67*farView);
 // The blue channel holds independent sea spray and attack jets.
 float alpha=mix(deckOpacity,1.,clamp(fluid.b/d,0.,1.));
 out_FragColor=vec4(mix(sceneColor.rgb,liquid,alpha*smoothstep(.006,.11,d)),sceneColor.a);
}`;

export const meshVertex='in vec3 node;uniform mat4 localEye,projection;out float linearZ;void main(){vec4 v=localEye*vec4(node,1.);linearZ=-v.z;gl_Position=projection*v;}'
export const meshFragment=front=>codec+'in float linearZ;void main(){'+(front?'gl_FragDepth=linearZ*.00001;out_FragColor=packZ(linearZ);':'out_FragColor=vec4(.31,.043,0.,.13);')+'}'
// Compact only the disposable render buffer, leaving SPH particles intact.
// Skip both thickness passes and both filters if the water is offscreen.
export function visibleDrops(data,m,p,onDeck=false){
 let n=0;
 for(let i=0;i<data.length;i+=5){
   const x=data[i],y=data[i+1],z=data[i+2],r=data[i+3];
   const depth=-(m[2]*x+m[6]*y+m[10]*z+m[14]);
   if(depth+r<=0)continue;
   const u=m[0]*x+m[4]*y+m[8]*z+m[12],v=m[1]*x+m[5]*y+m[9]*z+m[13];
   if((Math.abs(u)-r)*p[0]>depth+r||(Math.abs(v)-r)*p[5]>depth+r)continue;
   for(let j=0;j<5;j++)data[n++]=data[i+j];
   // Bound free spray and tidal jets near a street-level eye, including
   // off-axis parcels whose physical radius would swallow the camera.
   if(onDeck&&r>2.53)data[n-2]=Math.min(r,.28+Math.max(0,depth-45)*.14);
 }
 return data.subarray(0,n);
}

// Renderer-neutral draw list. A delayed mesh is replaced by the current
// particle field to avoid leaving a trail behind a moving or diving whale.
export function cascade(stream=meshStream()){
 let last=-Infinity,count=0
 return {stop:stream.stop,prepare(data,deck,eye,projection,onDeck=false){
   const time=deck.water.time
   const result=stream.update(data,deck,time)
   if(result){last=result.t;count=result.m?.indices.length||0}
   const current=count&&deck.end&&time>=last&&time-last<(onDeck?.085:.23)
   if(current){
     let n=0
     for(let j=0;j<data.length;j+=5)if(j>=deck.end||data[j+4]<0){
       for(let k=0;k<5;k++)data[n++]=data[j+k]
     }
     data=data.subarray(0,n)
   }
   if(onDeck)data=visibleDrops(data,eye,projection)
   return {upload:result?.m,count:current?count:0,spray:data}
 }}
}
