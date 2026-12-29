import {weaponRenderer} from '../mage/weapons.js';
import {local} from './battle.js';
const {sin,cos,max,min,PI}=Math;
// A finite world-space density volume. Trace only the portion in front
// of scene depth. The scream and the two-tone accent use the same pass.
const post=`
uniform sampler2D colorTexture;
uniform sampler2D depthTexture;
uniform vec3 originEC;
uniform vec3 axisEC;
uniform vec2 focusUV;
uniform vec4 burst;
uniform vec3 tempest;
uniform vec4 circulation;
in vec2 v_textureCoordinates;
void main(){
 vec2 uv=v_textureCoordinates;
 vec2 delta=uv-focusUV;
 float r=length(delta*vec2(czm_viewport.z/czm_viewport.w,1.));
 float bend=sin(41.*r-14.*burst.x)*exp(-4.*abs(r-burst.y*.39))*burst.z;
 vec2 uv2=clamp(uv+delta*.092*bend,0.,1.);
 vec3 rgb=texture(colorTexture,uv2).rgb;
 rgb.rb+=vec2(.055,-.029)*bend;
 if(tempest.y>.001){
   vec3 ray=normalize((czm_inverseProjection*vec4(uv*2.-1.,.5,1.)).xyz);
   float mid=dot(originEC,ray);
   float radius=4900.*max(1.,tempest.x);
   float chord=radius*radius-dot(originEC,originEC)+mid*mid;
   if(chord>0.&&mid> -radius){
     float depth=czm_unpackDepth(texture(depthTexture,uv));
     vec4 pos=czm_windowToEyeCoordinates(gl_FragCoord.xy,depth);
     float farT=depth<=0.?1.e7:length(pos.xyz)/max(abs(pos.w),.000001);
     float beginT=max(0.,mid-sqrt(chord)),endT=min(farT,mid+sqrt(chord));
     float stride=max(0.,endT-beginT)/38.;
     vec3 side=normalize(cross(axisEC,abs(axisEC.y)<.96?vec3(0,1,0):vec3(1,0,0)));
     float fog=0.,lit=0.;
     for(int i=0;i<38;i++){
       vec3 p=(ray*(beginT+stride*(float(i)+.5))-originEC)*.001;
       float y=dot(p,axisEC)/max(1.,tempest.x);
       vec2 plane=vec2(dot(p,side),dot(p,cross(axisEC,side)));
       float h=clamp(y*.14+.5,0.,1.);
       plane+=vec2(.37*sin(y+burst.x),.19*cos(1.3*y-burst.x));
       float phi=atan(plane.y,plane.x)+circulation.x-2.6*y+circulation.z*.15*h;
       float band=circulation.y+1.93*h*h+.13*sin(4.*phi);
       float eddy=.58+.21*sin(phi*3.+sin(phi*6.+y))+.19*sin(11.*phi+7.*y);
       float cloud=exp(-3.*abs(length(plane)-band))*eddy*(1.-smoothstep(3.15,4.0,abs(y)));
       float tau=(1.-fog)*(1.-exp(-cloud*stride*(.002+.0018*circulation.w)));
       lit+=tau*(.62+.28*sin(phi)+.1*h);fog+=tau;
     }
     rgb=mix(rgb,vec3(.6,.89,1.)*lit/max(.001,fog),fog*tempest.y);
   }
 }
 if(tempest.z>.001)rgb=mix(rgb,vec3(.06,.015,.14),.36*tempest.z);
 if(burst.w>.001){
   float l=dot(rgb,vec3(.21,.72,.07));
   float ink=smoothstep(.39,.51,l+.19*exp(-8.*r));
   if(burst.w>.59)ink=1.-ink;
   vec3 flash=mix(vec3(.012,.034,.09),vec3(.92,1.,1.),ink);
   rgb=mix(rgb,flash,.78*min(1.,burst.w*3.));
 }
 out_FragColor=vec4(rgb,1.);
}`;
export function phenomena(C,scene){
 let renderer,stage;
 const eye=new C.Cartesian3(),up=new C.Cartesian3(),uv=new C.Cartesian2();
 const circulation=new C.Cartesian4(),burst=new C.Cartesian4(),storm=new C.Cartesian3();
 const calm=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 const V=C.Cartesian3,M=C.Matrix4;
 function clear(){renderer?.mesh.clear();if(stage)stage.enabled=false}
 function draw(a,p,frame,flow){
   clear();
   if(!a)return;
   const {id,strength:f,charge,time:t}=a;
   const cry=id==='cry'?f:0,wind=id==='vortex'&&!a.water?f:0;
   if(wind||cry||a.shock||a.inside){
     const m=M.multiply(scene.camera.viewMatrix,frame,new M());
     const drop=wind?Math.min(15500,Math.max(0,p.z-(a.preview?0:a.target.z))):0;
     const col=a.column;
     C.Cartesian4.fromElements(col?.phase||0,(col?.core||360)/1000,col?.lift||0,col?.wet||0,circulation);
     M.multiplyByPoint(m,new V(col?.x||0,col?.y||0,-drop*.42),eye);M.multiplyByPointAsVector(m,new V(0,0,1),up);
     const at=a.shock&&a.flashAt||a.mouth;
     const q=C.SceneTransforms.worldToWindowCoordinates(scene,V.fromDegrees(at.lon,at.lat,at.z));
     uv.x=q?q.x/scene.canvas.clientWidth:.5;uv.y=q?1-q.y/scene.canvas.clientHeight:.5;
     C.Cartesian4.fromElements(t,a.age,calm?0:cry,calm?0:a.shock/.082,burst);
     V.fromElements(max(1,drop/5550),wind,+!!a.inside,storm);
     if(!stage)stage=scene.postProcessStages.add(new C.PostProcessStage({name:'LeviathanTempest',fragmentShader:post,
       uniforms:{circulation:()=>circulation,originEC:()=>eye,axisEC:()=>up,focusUV:()=>uv,burst:()=>burst,tempest:()=>storm}}));
     stage.enabled=true;
   }
   renderer??=weaponRenderer(C,scene,36000,52000);
   renderer.setFrame(frame);
   const {segment}=renderer.mesh;
   const bolt=(u,v,r,c)=>segment(u,v,r,r,c);
   const cube=([x,y,z],r,c)=>bolt([x,y,z-r*.5],[x,y,z+r*.5],r,c);
   const halo=([x,y,z],r,c,width,vertical=false)=>{
     let prev;
     for(let i=0;i<=38;i++){
       const b=i*PI/19,pt=[x+r*cos(b),y+(vertical?0:r*sin(b)),z+(vertical?r*sin(b):0)];
       if(prev)bolt(prev,pt,width,c);prev=pt;
     }
   };
   const glow=id==='rocks'?0xffaa51:0x83fffa;
   const point=local(p,id==='whip'?a.tail:a.mouth);
   if(!a.hidden&&charge>.02){
     for(let i=0;i<46;i++){
       const theta=i*2.4+t*2,d=360+490*(1-charge)+70*sin(i*11+t*5);
       cube([point[0]+cos(theta)*d,point[1]+sin(theta)*d,point[2]+sin(i*3.27+t)*d],29*charge,glow);
     }
   }
   if(cry>.01||id==='vortex'&&a.water&&f>.02){
     for(let k=0;k<3;k++)halo(cry?point:[0,0,60-p.z],(cry?7500:2750)*((k/3+t*.57)%1),glow,24*f,!!cry);
   }
   // Specular flecks travel on material parcels. Both the continuous
   // fluid surface and its highlights disappear when the source runs dry.
   if(a.beams.length||id==='surge'){
     const sn=sin(p.heading),cs=cos(p.heading);
     let budget=360;
     for(let i=flow.parts.length-1;i>=0&&budget;i--){
       const v=flow.parts[i];
       if((v.stream!=='pressure'&&v.stream!=='tidal')||v.y<0)continue;
       const s=min(62,Math.cbrt(v.m3)*.86);
       const at=[-sn*v.x-cs*v.z,-cs*v.x+sn*v.z,v.y-p.z];
       const h=min(.018,s*2.8/(Math.hypot(v.u,v.v,v.w)||1));
       const end=[at[0]-h*(sn*v.u+cs*v.w),at[1]+h*(sn*v.w-cs*v.u),at[2]+h*v.v];
       bolt(at,end,s*.57,i%4?0x91faff:0xeaffff);budget--;
     }
   }
   for(const b of a.stones){
     const [x,y,z]=local(p,b.at),u=b.left;
     if(u<-.22)continue;
     if(u>0)halo([x,y,z+(a.preview?4:.15)],a.preview?190+400*u:(id==='rocks'?8:4)+2*u,glow,a.preview?12:.16);
     if(id==='storm'){
       if(u>.11)continue;
       const scale=a.preview?1:.026;
       let last=[x,y,z];
       for(let k=1;k<=24;k++){
         const v=[x+scale*280*sin(k*19.7+b.seed),y+scale*200*cos(k*7.8),z+scale*355*k];
         bolt(last,v,scale*46,0xe4fbff);
         if(k%5===1)bolt(v,[v[0]+scale*750*sin(k),v[1]-510*scale,v[2]-780*scale],18*scale,0x64d4ff);
         last=v;
       }
     }else if(u>0){
       const scale=a.preview?1:.018;
       const end=[x+2800*u*scale,y-1450*u*scale,z+scale*(8500*u-1500*u*u)];
       bolt(end,[end[0]+830*scale,end[1]-420*scale,end[2]+2100*scale],92*scale,0xff722e);
       cube(end,266*scale,0x442031);cube([end[0],end[1],end[2]-76*scale],187*scale,0xffce70);
     }
   }
   for(const b of a.blasts){
     const pt=local(p,b),age=.8-b.life;
     for(let k=0;k<28;k++){
       const angle=k*2.4,r=b.r*age*(1+.7*sin(k*8));
       cube([pt[0]+r*sin(angle),pt[1]+r*cos(angle),pt[2]+r*sin(k*5.2)-age*age*5],b.r*.17*b.life,k%3?glow:0xfffae7);
     }
   }
 }
 return {draw,clear,destroy(){if(stage)scene.postProcessStages.remove(stage)}};
}
