import {frameBudget} from '../water/budget.js';
import {weaponRenderer} from '../mage/weapons.js';
import {plasma} from './plasma.js';
import {paint} from './manifestations.js';
import {geo} from './battle.js';
import {speedLines} from '../speed-lines.js';

// Speed lines follow motion. Ink is reserved for the muzzle and actual contact.
export function impactCue(a,e,enabled){
 if(!enabled)return [0,0,0];
 const hit=e.flash||0,elapsed=e.time-e.flashTime;
 const major=hit>0&&['beam','ram-contact'].includes(e.flashKind);
 const ink=major?Math.max(0,Math.min(1,(.105-elapsed)/.073)):0;
 const invert=major&&e.flashKind==='ram-contact';
 const rush=a?.id==='ram'||a?.id==='beam';
 const charge=rush&&a.age<0?.58*Math.max(0,1+a.age/.62)**2:0;
 const drive=rush&&a.age>=0?a.strength*(a.id==='ram'?.68:.32*Math.exp(-a.age*2)):0;
 const lines=Math.max(charge,drive,major?hit:0);
 return [lines,ink,invert?1:0];
}

export const post=`
uniform sampler2D colorTexture;
uniform vec2 focusUV;
uniform vec4 burst;
uniform vec2 omen;
uniform vec3 cue;
uniform float detail;
in vec2 v_textureCoordinates;
${speedLines}
float levelAt(vec2 uv){
 return dot(texture(colorTexture,clamp(uv,0.,1.)).rgb,vec3(.21,.72,.07));
}
float silhouette(vec2 uv,float r,float marks){
 vec2 px=1.65/czm_viewport.zw;
 float l=levelAt(uv);
 float dx=levelAt(uv+vec2(px.x,0.))-levelAt(uv-vec2(px.x,0.));
 float dy=levelAt(uv+vec2(0.,px.y))-levelAt(uv-vec2(0.,px.y));
 float contour=step(.135,length(vec2(dx,dy)));
 float light=step(.57,l+.13*exp(-7.*r));
 // Break up bright flats and pick out dark silhouettes even at night.
 float plate=abs(light-max(contour,step(.17,marks)));
 return mix(plate,1.-plate,cue.z);
}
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
 float marks=cue.x>.001?speedMask(uv,focusUV,mod(burst.x*2.15,100.),cue.x,.115):0.;
 if(cue.y>=1.){
   out_FragColor=vec4(vec3(silhouette(bent,r,marks)),1.);
   return;
 }
 rgb.rb+=vec2(.055,-.029)*wave;
 vec3 bloom=vec3(0.);
 float taps=detail>1.5?3.:detail>.5?5.:8.;
 if(omen.x>.001)for(int i=0;i<8;i++){
   if(float(i)>=taps)break;
   float phi=2.4*float(i);
   vec2 d=vec2(cos(phi),sin(phi))*(2.+float(i)*19.2/taps)/czm_viewport.zw;
   bloom+=highlights(bent+d);
 }
 bloom*=8./taps;
 float vignette=dot(uv-.5,uv-.5);
 rgb*=mix(vec3(1.),vec3(.57,.72,.93)-.43*vignette,omen.x);
 rgb+=bloom*.085*omen.x+vec3(.01,.14,.36)*exp(-5.*r)*omen.x;
 rgb=airInk(rgb,uv,marks);
 if(cue.y>0.)rgb=mix(rgb,vec3(silhouette(bent,r,marks)),smoothstep(0.,1.,cue.y));
 out_FragColor=vec4(rgb,1.);
}`;
export function phenomena(C,scene){
 let renderer,fx,stage,detail=0;
 const budget=frameBudget();
 scene.attackStats=budget.stats;
 const uv=new C.Cartesian2(),burst=new C.Cartesian4(),omen=new C.Cartesian2(),cue=new C.Cartesian3();
 function clear(){renderer?.mesh.clear();fx?.clear();if(stage)stage.enabled=false}
 function draw(a,p,frame,e,wave,cinema){
   clear();
   if(!a&&!e.entities.length&&!e.flash)return;
   // The median can hide repeated long frames. Keep a lighter shell mesh
   // while the 95th percentile is over the 120 Hz presentation budget.
   const level=budget.update(performance.now(),true);
   detail=Math.max(level,budget.stats.p95>1000/budget.stats.target?1:0);
   const at=e.flash&&e.flashAt||a?.mouth||e.entities[0]?.at||p;
   const q=C.SceneTransforms.worldToWindowCoordinates(scene,C.Cartesian3.fromDegrees(at.lon,at.lat,at.z));
   uv.x=q?q.x/scene.canvas.clientWidth:.5;uv.y=q?1-q.y/scene.canvas.clientHeight:.5;
   const onScreen=q&&uv.x>=0&&uv.y>=0&&uv.x<=1&&uv.y<=1;
   const collision=e.flash&&e.flashKind==='ram-contact';
   if(!onScreen&&collision)uv.x=uv.y=.5;
   C.Cartesian3.fromArray(impactCue(a,e,cinema&&(onScreen||collision)),0,cue);
   C.Cartesian4.fromElements(e.time,a?.age||0,cinema&&a?.id==='cry'?a.strength:0,cinema?e.flash:0,burst);
   C.Cartesian2.fromElements(Math.max(a?.charge||0,e.entities.length?.45:0),cinema?a?.dissolve||0:0,omen);
   if(!stage)stage=scene.postProcessStages.add(new C.PostProcessStage({name:'LeviathanOmen',fragmentShader:post,
     uniforms:{focusUV:()=>uv,burst:()=>burst,omen:()=>omen,cue:()=>cue,detail:()=>detail}}));
   stage.enabled=true;
   renderer??=weaponRenderer(C,scene,68000,65000,false);fx??=plasma(C,scene);
   renderer.setFrame(frame);fx.frame(frame,e.time);
   paint(a,e,p,wave,fx.tube,renderer.mesh.segment,detail);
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
   if(b.kind==='funnel')light(b.at,3600,b.power*1.45,[.04,.82,1]);
   if(b.kind==='wyrm'&&!scene.localLights.full)light(b.nodes[12],1100,.74);
   if(b.kind==='rock')light(b.at,1600,1.7,[1,.32,.06]);
   if(b.kind==='spire'||b.kind==='wyrm'||b.kind==='blast')light(b.at,2400,b.power||.65);
 }
}
