import {drawAir} from '../water/bubbleBridge.js';
// Place the unmodified local ocean in the moving chart. Its built-in
// shoreline mask bounds the draw without changing the ocean's wave field.
import {createSea} from '../water/renderer.js';
import {simulateWater} from '../water/simulation.js';
import {size} from '../water/waves.js';
import {point,offset} from '../magic/coordinates.js';
import {streetFrame} from './footing.js';
import {ground} from './chart.js';
import {dot,mul,sub} from './geometry.js';

const origin={lon:0,lat:0};
const local=(axes,v)=>axes.map(a=>dot(a,v));
const wind={u:0,v:0};

export function deckSea(gl,layers,mobile=false){
 const surfaces=layers.filter(p=>p.mesh.points[6]===4);
 let chart,zone,baseSample,sea,simulation,texture,revision=-1,maskId=0,frame,anchor;
 const mask=new Uint8Array(65*65);
 const sample=(x,z)=>chart?chart.surface(x,z):baseSample(x,z);
 function init(){
   const grids=surfaces.map(p=>ground(p.mesh));
   baseSample=(x,z)=>{
     for(const height of grids){
       const y=height(x,z);
       if(y!==undefined)return y;
     }
   };
   const bed=(lon,lat)=>{
     const [x,n]=offset(origin,{lon,lat});
     return sample(x,-n)===undefined?1:-1;
   };
   sea=createSea(gl,mobile);
   simulation=simulateWater({ground:bed,lakes:{},shore:{},runoff:()=>({at:()=>null}),mobile,flags:{bubbles:false}});
 }
 function locate(spine,eye,near,time,altitude,air=wind,rider,body,depth=0,bubbles=false){
   if(chart!==rider?.v7?.chart||zone!==chart?.zone){anchor=null;chart=rider?.v7?.chart;zone=chart?.zone}
   frame=null;
   const aboard=Number.isFinite(rider?.lake)&&!!body;
   if(!near&&!aboard)return;
   if(!sea)init();
   // Project the eye onto the chart, including the bend between knots.
   let x,z;
   if(aboard){
     x=rider.x;z=rider.z;
   }else{
     x=near.x;z=near.z;
     for(let k=0;k<2;k++){
       const f=streetFrame(spine,x,near.y,z),v=sub(eye,f.pos);
       x+=dot(v,f.X);z+=dot(v,f.Z);
     }
   }
   // Velocity and wakes belong to the moving island. The motion of the
   // entire whale must not inject horizontal momentum into its lake.
   const q=point(origin,x,-z);
   simulation.flags.bubbles=aboard&&bubbles;
   // Global submersion can be kilometres deeper than the local lake.
   // Emit at the swimmer in the same vertical frame as the bubble pass.
   const swimmer=aboard?{depth:rider.dive??0,swimming:body.swimming}:null;
   simulation.tick({...q,range:0,air,windAt:()=>air,body:swimmer,
     walkZ:aboard?rider.y-rider.lake:undefined},0,time,depth);
   if(aboard)for(const a of rider.wildlife??[]){
     if(a.g.water&&a.g.h===rider.lake&&-a.alt<a.radius+1)
       simulation.contact.move(a,a,-a.alt,a.radius,'animal');
   }
   if(depth||!near)return;
   const state=simulation.output;
   const [a,b]=offset(origin,state.anchor);
   const h=sample(a,-b)??near.y;
   const {pos,X,Y,Z}=streetFrame(spine,a,h,-b);
   const level=chart?Infinity:altitude(pos);
   if(level < -92)return;
   const axes=[X,mul(Z,-1),Y],camera=local(axes,sub(eye,pos));
   if(camera[2]<-.2||camera[2]>=68)return;
   if(state.anchor!==anchor||level<92){
     anchor=state.anchor;
     for(let j=0;j<65;j++)for(let i=0;i<65;i++){
       const dx=2*(i-32),dz=2*(32-j);
       const y=sample(a+dx,-b+dz);
       const wet=y!==undefined&&(level>=92||altitude(pos.map((p,k)=>p+X[k]*dx+Z[k]*dz+Y[k]*(y-h)))>=0);
       mask[j*65+i]=wet?255:0;
     }
     if(level<92)anchor=null;
     maskId++;
   }
   frame={axes,camera,state};
 }
 function draw(bed,depth,{right,up,look,sx,sy,planes,sun,moon}){
   if(!frame)return;
   const {axes,camera,state}=frame;
   const v=local(axes,look),r=local(axes,right),u=local(axes,up);
   const clip=new Float32Array(16);
   for(let j=0;j<4;j++){
     clip[4*j]=sx*(j<3?r[j]:-dot(camera,r));
     clip[4*j+1]=sy*(j<3?u[j]:-dot(camera,u));
     clip[4*j+3]=j<3?v[j]:-dot(camera,v);
   }
   if(!texture){
     texture=gl.createTexture();
     gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,texture);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   }
   if(revision!==state.revision){
     gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,texture);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,state.pixels);
     revision=state.revision;
   }
   const view={deckLake:true,clip,depth:planes,eye:camera,sun:local(axes,sun),moon:local(axes,moon),radius:68};
   return sea.draw(view,{...state,mask,maskRevision:maskId},bed,depth,texture);
 }
 const deck={locate,draw,get air(){return simulation?.air},get active(){return !!frame},destroy(){
   sea?.destroy();if(texture)gl.deleteTexture(texture);
 }};
 return deck;
}

// The gallery normally renders into one framebuffer. Only while close
// enough for refraction, snapshot its lit colour and depth for createSea.
export function galleryBed(gl){
 let fb,color,depth,width,height;
 function attachment(format,slot){
   const t=gl.createTexture();
   gl.bindTexture(gl.TEXTURE_2D,t);
   gl.texStorage2D(gl.TEXTURE_2D,1,format,width,height);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
   gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER,slot,gl.TEXTURE_2D,t,0);
   return t;
 }
 return (sea,source,w,h,view)=>{
   if(!fb)fb=gl.createFramebuffer();
   gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fb);
   if(w!==width||h!==height){
     width=w;height=h;
     if(color){gl.deleteTexture(color);gl.deleteTexture(depth)}
     color=attachment(gl.RGBA8,gl.COLOR_ATTACHMENT0);
     depth=attachment(gl.DEPTH_COMPONENT24,gl.DEPTH_ATTACHMENT);
   }
   gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST);
   gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,source);
   sea.draw(color,depth,view);
 };
}

// Same post-process ordering as the planet: read scene colour/depth and
// draw the local sea into the copy, before the independent SPH overlay.
export function globeSea(C,scene,layers){
 const deck=deckSea(scene.context._gl,layers,matchMedia('(pointer: coarse)').matches);
 let stage,view,mist;
 const localFrame=new C.Matrix4(),translation=new C.Cartesian3();
 function init(){
   stage=new C.PostProcessStage({name:'LeviathamLocalSea',sampleMode:C.PostProcessStageSampleMode.LINEAR,
     fragmentShader:`uniform sampler2D colorTexture;
       uniform highp sampler2D depthTexture;
       in vec2 v_textureCoordinates;
       void main(){out_FragColor=texture(colorTexture,v_textureCoordinates);}`});
   const execute=stage.execute;
   stage.execute=function(ctx,color,depth,id){
     execute.call(this,ctx,color,depth,id);
     if(!view||!this.ready||!depth||!this._command?.framebuffer)return;
     const us=ctx.uniformState,f=us.currentFrustum;
     view.planes=[f.x,f.y,scene.logarithmicDepthBuffer?us.log2FarDepthFromNearPlusOne:0];
     deck.draw(color._texture,depth._texture,view);
   };
   scene.postProcessStages.add(stage);
 }
 return {
   hide(){view=null;if(stage)stage.enabled=false;mist?.hide()},
   get airCount(){return deck.air?.particles.length||0},
   get active(){return !!view&&!!stage?.ready},
   update(spine,eye,near,time,pose,air,vector,sun,moon,rider,body){
     const s=Math.sin(pose.pitch),c=Math.cos(pose.pitch);
     deck.locate(spine,eye,near,time,p=>pose.z+p[1]*c-p[0]*s,air,rider,body,
       scene.diveDepth||0,scene.waterEffects?.bubbles!==false);
     if(deck.air?.anchor&&rider?.frame&&Number.isFinite(rider.lake)){
       mist??=drawAir(C,scene,deck.air,matchMedia('(pointer: coarse)').matches);
       const [x,y]=offset(origin,deck.air.anchor);
       C.Cartesian3.fromElements(x-rider.x,y+rider.z,rider.lake-rider.y-.025-body.lift,translation);
       C.Matrix4.multiplyByTranslation(rider.frame,translation,localFrame);
       mist(true,localFrame);
     }
     if(!deck.active)return;
     if(!stage)init();
     const cam=scene.camera,m=cam.frustum.projectionMatrix;
     view={right:vector(cam.rightWC),up:vector(cam.upWC),look:vector(cam.directionWC),
       sx:m[0],sy:m[5],sun:vector(sun),moon:vector(moon)};
     stage.enabled=true;
   },
   destroy(){
     if(stage&&!scene.postProcessStages.isDestroyed())scene.postProcessStages.remove(stage);
     deck.destroy();
   }
 };
}
