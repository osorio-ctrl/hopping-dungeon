import {weaponRenderer} from '../mage/weapons.js';
import {plasma} from './plasma.js';
import {paint} from './manifestations.js';
import {geo} from './battle.js';

const post=`
uniform sampler2D colorTexture;
uniform vec2 focusUV;
uniform vec4 burst;
uniform vec2 omen;
in vec2 v_textureCoordinates;
vec3 highlights(vec2 uv){
 vec3 c=texture(colorTexture,clamp(uv,0.,1.)).rgb;
 return c*smoothstep(.59,.99,min(c.b,c.g*1.35))*smoothstep(.04,.27,c.b-c.r);
}
void main(){
 vec2 uv=v_textureCoordinates,delta=uv-focusUV;
 float r=length(delta*vec2(czm_viewport.z/czm_viewport.w,1.));
 float wave=sin(41.*r-14.*burst.x)*exp(-4.*abs(r-burst.y*.39))*burst.z;
 float shock=exp(-32.*abs(r-.68*(1.-burst.w)))*burst.w;
 vec2 bent=clamp(uv+delta*(.092*wave+.083*shock+.009*omen.y*sin(90.*r-burst.x*6.)*exp(-8.*r)),0.,1.);
 vec3 rgb=texture(colorTexture,bent).rgb;
 rgb.rb+=vec2(.055,-.029)*wave;
 vec3 bloom=vec3(0.);
 for(int i=0;i<8;i++){
   float phi=2.4*float(i);
   vec2 d=vec2(cos(phi),sin(phi))*(2.+float(i)*2.4)/czm_viewport.zw;
   bloom+=highlights(bent+d);
 }
 float vignette=dot(uv-.5,uv-.5);
 rgb*=mix(vec3(1.),vec3(.57,.72,.93)-.43*vignette,omen.x);
 rgb+=bloom*.085*omen.x+vec3(.01,.14,.36)*exp(-5.*r)*omen.x;
 if(burst.w>.01){
   float l=dot(rgb,vec3(.21,.72,.07));
   float rays=pow(.5+.5*cos(atan(delta.y,delta.x)*81.+sin(r*6.)*.8),12.);
   float ink=smoothstep(.38,.51,l+.19*exp(-8.*r)+rays*r*.6);
   if(burst.w>.62)ink=1.-ink;
   rgb=mix(rgb,mix(vec3(.007,.016,.07),vec3(.81,1.,1.),ink),.83*smoothstep(.06,.67,burst.w));
 }
 out_FragColor=vec4(rgb,1.);
}`;
export function phenomena(C,scene){
 let renderer,fx,stage;
 const uv=new C.Cartesian2(),burst=new C.Cartesian4(),omen=new C.Cartesian2();
 function clear(){renderer?.mesh.clear();fx?.clear();if(stage)stage.enabled=false}
 function draw(a,p,frame,e,wave,cinema){
   clear();
   if(!a&&!e.entities.length&&!e.flash)return;
   const at=e.flash&&e.flashAt||a?.mouth||e.entities[0]?.at||p;
   const q=C.SceneTransforms.worldToWindowCoordinates(scene,C.Cartesian3.fromDegrees(at.lon,at.lat,at.z));
   uv.x=q?q.x/scene.canvas.clientWidth:.5;uv.y=q?1-q.y/scene.canvas.clientHeight:.5;
   C.Cartesian4.fromElements(e.time,a?.age||0,cinema&&a?.id==='cry'?a.strength:0,cinema?e.flash:0,burst);
   C.Cartesian2.fromElements(Math.max(a?.charge||0,e.entities.length?.45:0),cinema?a?.dissolve||0:0,omen);
   if(!stage)stage=scene.postProcessStages.add(new C.PostProcessStage({name:'LeviathanOmen',fragmentShader:post,
     uniforms:{focusUV:()=>uv,burst:()=>burst,omen:()=>omen}}));
   stage.enabled=true;
   renderer??=weaponRenderer(C,scene,68000,65000);fx??=plasma(C,scene);
   renderer.setFrame(frame);fx.frame(frame,e.time);
   paint(a,e,p,wave,fx.tube,renderer.mesh.segment);
 }
 return {draw,clear,destroy(){if(stage)scene.postProcessStages.remove(stage)}};
}
export function illuminate(scene,boss){
 const a=boss.battle,e=boss.arena;
 const light=(q,r,k,col=[.055,.61,1])=>scene.localLights.emit(q,q.z,r,col,k);
 if(a?.mouth){
   light(a.mouth,4200,a.charge*1.9);
   if(a.beam){
     const b=a.beam;
     for(const f of [1,.66,.33])light(geo(boss.pose,b.from.map((x,i)=>x+(b.to[i]-x)*f)),3700,a.strength*2);
   }
 }
 for(const b of e.entities){
   if(b.age<0||scene.localLights.full)continue;
   if(b.kind==='rock')light(b.at,1600,1.7,[1,.32,.06]);
   if(b.kind==='spire'||b.kind==='wyrm'||b.kind==='blast')light(b.at,2400,b.power||.65);
 }
}
