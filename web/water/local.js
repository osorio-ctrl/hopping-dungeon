import {grid} from './mesh.js'
import {spectrum} from './coast.js'

// Metres, east/north/up. Concentrate vertices near swimmers. A single
// continuous index buffer spans both the fine and coarse displacement.
export function seaGrid(mobile=false){
 const mesh=grid(mobile?121:193)
 for(let i=0;i<mesh.points.length;i++){
   const x=mesh.points[i]/16
   mesh.points[i]=x*(15+51*x*x*x*x)
 }
 return mesh
}
const waves=spectrum.map(([a,deg,l])=>{
 const k=2*Math.PI/l,r=deg*Math.PI/180
 return 'band(vec2('+Math.sin(r).toFixed(7)+','+Math.cos(r).toFixed(7)+'),'+k.toFixed(7)+','+(a/8).toFixed(6)+');'
}).join('\n')

export const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec2 tile;
uniform mat4 clip;
uniform highp sampler2D parcels;
uniform vec2 shift;
uniform vec3 camera;
uniform float clock,energy,weight;
out vec3 site;
out vec3 slope;
out vec2 breaking;
vec3 delta=vec3(0.);
vec2 gradient=vec2(0.);
void band(vec2 dir,float k,float a){
 float p=dot(dir,tile+shift)*k-clock*sqrt(9.81*k);
 float co=cos(p);
 delta+=vec3(dir*(.1875/k)*co,a*sin(p));
 gradient+=dir*(k*a*co);
}
float level(vec4 v){return (dot(v.rg,vec2(256.,1.))*255.-32768.)/18000.;}
void main(){
 ${waves}
 float d=length(tile);
 float roll=energy*(1.-smoothstep(15.,58.,d));
 vec2 uv=.5+tile/32.25;
 vec4 a=textureLod(parcels,uv,0.);
 float mask=weight*a.a*(1.-smoothstep(13.,16.,max(abs(tile.x),abs(tile.y))));
 vec2 g=vec2(0.);
 if(mask>.001){
   vec2 h=vec2(1./129.,0.);
   g=2.*vec2(level(textureLod(parcels,uv+h,0.))-level(textureLod(parcels,uv-h,0.)),
             level(textureLod(parcels,uv+h.yx,0.))-level(textureLod(parcels,uv-h.yx,0.)));
 }
 site=vec3(tile+roll*delta.xy,delta.z*roll+level(a)*mask);
 slope=vec3(-gradient*roll-g*mask,1.);
 breaking=vec2(delta.z*roll,a.b*mask);
 gl_Position=clip*vec4(site,1.);
}`

export const fragment=`#version 300 es
precision highp float;
uniform highp sampler2D bed,depthMap,mask;
uniform bool lake;
uniform mat4 clip;
uniform vec2 shift;
uniform vec3 camera,solar,lunar;
uniform vec3 depthParams;
uniform float clock,radius;
in vec3 site;
in vec3 slope;
in vec2 breaking;
out vec4 color;
float distanceAt(vec2 uv){
 float d=textureLod(depthMap,uv,0.).r;
 if(d<=0.||d>=1.)return 1.e6;
 float n=depthParams.x,f=depthParams.y;
 return depthParams.z>0.?exp2(d*depthParams.z)-1.+n:n*f/(f-d*(f-n));
}
vec2 screen(vec3 p){
 vec4 q=clip*vec4(p,1.);
 return .5+.5*q.xy/max(q.w,.001);
}
vec2 ripples(vec2 p,float t){
 vec2 q=sin(mat2(2.1,3.7,-3.4,2.2)*p+vec2(t,-t*.7));
 return q+.52*sin(mat2(6.5,-4.7,5.8,8.1)*p+q.yx-1.41*t);
}
float lens(vec2 p,float t){
 vec2 b=3.7*p+.61*ripples(p*.48,t*.42);
 vec2 s=sin(b+cos(b.yx*1.46+.39*t)+vec2(.67,-.5)*t);
 float v=abs(s.x+s.y+.48*cos(dot(b,vec2(.98,-1.11))+t*.69));
 return 1.-smoothstep(.007,.17+min(.32,fwidth(v)),v);
}
// Trace in the rendered scene only. Stop on the nearest visible bank,
// animal or boat and fade to sky at the edges of the frame.
vec3 reflection(vec3 R,vec3 sky,float limit){
 float stepSize=.48;
 for(int i=0;i<7;i++){
   vec3 p=site+R*stepSize;
   vec4 q=clip*vec4(p,1.);
   if(q.w<=0.||stepSize>limit)break;
   vec2 uv=.5+.5*q.xy/q.w;
   vec2 border=min(uv,1.-uv);
   if(min(border.x,border.y)<.002)break;
   float hit=q.w-distanceAt(uv);
   if(hit>=0.&&hit<stepSize*.65)
     return mix(sky,textureLod(bed,uv,0.).rgb,.88*smoothstep(.0,.09,min(border.x,border.y)));
   stepSize*=1.91;
 }
 return sky;
}
void main(){
 float d=length(site.xy);
 if(d>radius+2.)discard;
 if(lake&&textureLod(mask,.5+site.xy/130.,0.).r<.48)discard;
 vec2 size=vec2(textureSize(bed,0)),uv=gl_FragCoord.xy/size;
 float z=1./gl_FragCoord.w;
 float front=distanceAt(uv)-z;
 if(front<=.006)discard;
 vec3 V=normalize(camera-site);
 float path=min(60.,front*length(camera-site)/z);
 vec2 p=site.xy+shift;
 float fine=1.-smoothstep(14.,47.,z);
 vec2 flow=ripples(p*.16,clock*.36);
 vec2 r=ripples(p*.84+flow*.46,clock)+.44*ripples(p*1.8,-clock*.79);
 vec3 N=normalize(slope+vec3(.10*r*fine,0.));
 float day=smoothstep(-.14,.32,solar.z);
 vec3 L=normalize(mix(lunar,solar,smoothstep(-.09,.03,solar.z))+vec3(.0001));
 vec3 lighting=mix(vec3(.17,.27,.48),vec3(1.),day);
 vec3 sky=mix(vec3(.79,.94,1.),vec3(.43,.73,.96),clamp(V.z,0.,1.))*lighting;
 float facing=clamp(dot(N,V),0.,1.);
 float fresnel=.026+.84*pow(1.-facing,4.);
 vec3 R=reflect(-V,N);
 vec3 mirror=(fresnel>.045&&d<32.)?reflection(R,sky,18.):sky;
 vec2 lateral=(N.xy*.58-.12*V.xy)*min(path,1.65);
 vec2 bent=clamp(screen(site+vec3(lateral,0.)),.001,.999);
 float refDepth=distanceAt(bent);
 if(refDepth<z+.01||abs(refDepth-z-front)>max(2.,front*.82))bent=uv;
 vec3 ground=textureLod(bed,bent,0.).rgb;
 vec2 lightUV=p+lateral+.28*L.xy*min(path,5.);
 float a=lens(lightUV,clock),b=lens(lightUV*1.87,-clock*.77);
 float caustic=(a+.56*b+1.42*a*b)*exp(-path*.26)*smoothstep(.015,.36,path)*fine;
 ground+=vec3(.39,.43,.44)*caustic*lighting;
 vec3 trans=exp(-path*vec3(.34,.39,.41));
 vec3 scatter=mix(vec3(.634,.916,.89),vec3(.10,.51,.59),smoothstep(3.7,14.,path))*lighting;
 vec3 col=mix(scatter,ground,trans);
 col=mix(col,mirror,clamp(fresnel+.075,0.,1.));
 float spec=max(0.,dot(N,normalize(V+L)));
 float edge=1.-smoothstep(0.,.79,path);
 float foam=edge*clamp(.17+breaking.x*1.6+.26*r.x+.38*a,0.,1.)+breaking.y+.21*smoothstep(.22,.45,breaking.x);
 col=mix(col,vec3(.98,1.,.99)*lighting,clamp(foam,0.,1.)*.91);
 float flash=pow(clamp(.16+.32*r.y+.28*a+.28*b+.31*breaking.x,0.,1.),5.);
 col+=vec3(1.,.955,.83)*lighting*(.66*pow(spec,440.)+.044*pow(spec,48.)+flash*(.16+.7*edge)*fine);
 // At grazing angles the ray can hit the far sea instead of sand.
 // Blend into its already-lit radiance before reaching the perimeter.
 float horizon=smoothstep(.45*radius,radius,d);
 if(horizon>0.){
   vec2 dir=normalize(site.xy-camera.xy);
   float base=dot(dir,camera.xy);
   float t=sqrt(max(0.,base*base+pow(radius+4.,2.)-dot(camera.xy,camera.xy)))-base;
   vec3 farPoint=vec3(camera.xy+dir*t,0.);
   vec2 farUV=clamp(screen(farPoint),.001,.999);
   float expected=(clip*vec4(farPoint,1.)).w;
   if(abs(distanceAt(farUV)-expected)<max(4.,expected*.27)){
     vec2 jitter=vec2(.006,.002)*r;
     col=mix(col,textureLod(bed,clamp(farUV+jitter,.001,.999),0.).rgb,.91*horizon);
   }
 }
 color=vec4(mix(col,textureLod(bed,uv,0.).rgb,smoothstep(radius,radius+2.,d)),1.);
}`
