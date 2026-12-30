import {weaponRenderer} from '../mage/weapons.js';
import {local} from './battle.js';
const {sin,cos,PI}=Math;
const post=`
uniform sampler2D colorTexture;
uniform vec2 focusUV;
uniform vec4 burst;
in vec2 v_textureCoordinates;
void main(){
 vec2 uv=v_textureCoordinates;
 vec2 delta=uv-focusUV;
 float r=length(delta*vec2(czm_viewport.z/czm_viewport.w,1.));
 float bend=sin(41.*r-14.*burst.x)*exp(-4.*abs(r-burst.y*.39))*burst.z;
 vec2 uv2=clamp(uv+delta*.092*bend,0.,1.);
 vec3 rgb=texture(colorTexture,uv2).rgb;
 rgb.rb+=vec2(.055,-.029)*bend;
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
 const uv=new C.Cartesian2(),burst=new C.Cartesian4();
 const calm=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 const V=C.Cartesian3;
 function clear(){renderer?.mesh.clear();if(stage)stage.enabled=false}
 function draw(a,p,frame){
   clear();
   if(!a)return;
   const {strength:cry,charge,time:t}=a;
   if(!calm&&(cry||a.shock)){
     const at=a.shock&&a.flashAt||a.mouth;
     const q=C.SceneTransforms.worldToWindowCoordinates(scene,V.fromDegrees(at.lon,at.lat,at.z));
     uv.x=q?q.x/scene.canvas.clientWidth:.5;uv.y=q?1-q.y/scene.canvas.clientHeight:.5;
     C.Cartesian4.fromElements(t,a.age,cry,a.shock/.082,burst);
     if(!stage)stage=scene.postProcessStages.add(new C.PostProcessStage({name:'LeviathanCry',fragmentShader:post,
       uniforms:{focusUV:()=>uv,burst:()=>burst}}));
     stage.enabled=true;
   }
   renderer??=weaponRenderer(C,scene,36000,52000);
   renderer.setFrame(frame);
   const {segment}=renderer.mesh;
   const bolt=(u,v,r,c)=>segment(u,v,r,r,c);
   const cube=([x,y,z],r,c)=>bolt([x,y,z-r*.5],[x,y,z+r*.5],r,c);
   const halo=([x,y,z],r,c,width)=>{
     let prev;
     for(let i=0;i<=38;i++){
       const b=i*PI/19,pt=[x+r*cos(b),y,z+r*sin(b)];
       if(prev)bolt(prev,pt,width,c);prev=pt;
     }
   };
   const glow=0x83fffa;
   const point=local(p,a.mouth);
   if(charge>.02){
     for(let i=0;i<46;i++){
       const theta=i*2.4+t*2,d=360+490*(1-charge)+70*sin(i*11+t*5);
       cube([point[0]+cos(theta)*d,point[1]+sin(theta)*d,point[2]+sin(i*3.27+t)*d],29*charge,glow);
     }
   }
   if(cry>.01){
     for(let k=0;k<3;k++)halo(point,7500*((k/3+t*.57)%1),glow,24*cry);
   }
 }
 return {draw,clear,destroy(){if(stage)scene.postProcessStages.remove(stage)}};
}
