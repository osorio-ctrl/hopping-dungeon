import {spillMesh} from '../water.js';
import {spillTexture,spillVertex,spillFragment} from '../spill.js';
import {optics} from '../../water/coast.js';
// The same discharge as the whale's aqueduct, scaled to the wall of the clock chamber.
function spill(C,context,frame,renderState,time){
 const source=spillMesh(0,0,0),tile=spillTexture(C,context);
 const vertexBuffer=C.Buffer.createVertexBuffer({context,typedArray:source.points,usage:C.BufferUsage.STATIC_DRAW});
 const indexBuffer=C.Buffer.createIndexBuffer({context,typedArray:new Uint16Array(source.indices),usage:C.BufferUsage.STATIC_DRAW,indexDatatype:C.IndexDatatype.UNSIGNED_SHORT});
 const vertexArray=new C.VertexArray({context,indexBuffer,attributes:[3,4,4].map((n,i)=>({
   index:i,vertexBuffer,componentsPerAttribute:n,componentDatatype:C.ComponentDatatype.FLOAT,
   strideInBytes:44,offsetInBytes:[0,12,28][i]}))});
 const shaderProgram=C.ShaderProgram.fromCache({context,attributeLocations:{site:0,tone:1,spray:2},
 vertexShaderSource:`in vec3 site;in vec4 tone;in vec4 spray;uniform float clock;out vec4 detail;out vec3 paint;
 void main(){vec3 p=site;detail=spray;paint=tone.rgb;
 ${spillVertex}
 p=vec3(10.7,19.,23.)+p*vec3(.145,.126,-.145);
 gl_Position=czm_modelViewProjection*vec4(p.xzy,1.);}`,
 fragmentShaderSource:`uniform float clock;uniform sampler2D waterTile;in vec4 detail;in vec3 paint;
 ${optics}
 void main(){vec3 col=paint;
 ${spillFragment}
 out_FragColor=vec4(col*vec3(.49,.87,1.1),1.);}`});
 const cmd=new C.DrawCommand({modelMatrix:frame,vertexArray,count:source.indices.length,primitiveType:C.PrimitiveType.TRIANGLES,
  shaderProgram,uniformMap:{clock:time,waterTile:()=>tile},renderState,pass:C.Pass.OPAQUE,
  boundingVolume:new C.BoundingSphere(C.Matrix4.getTranslation(frame,new C.Cartesian3()),52)});
 return {cmd,destroy(){shaderProgram.destroy();vertexArray.destroy();tile.destroy()}}
}
// Stage scenery only. Same frame, depth buffer and render passes as the player.
const vertex=`
in vec3 corner;
in vec3 side;
in vec3 anchor;
in vec3 bx;
in vec3 by;
in vec3 bz;
in vec4 dye;
in float anim;
uniform float elapsed;
out vec3 xyz;
out vec3 nrm;
out vec4 tint;
void main(){
 mat3 m=mat3(bx,by,bz);
 vec3 p=anchor+m*corner;
 nrm=normalize(m*side);
 tint=dye;
 if(anim==1.){
  float f=fract(elapsed*.69);
  float pulse=exp(-pow(abs(f-.18)*15.,2.))+.44*exp(-pow(abs(f-.37)*18.,2.));
  p=vec3(0.,12.,20.)+(p-vec3(0.,12.,20.))*(1.025-.079*pulse);
  tint.rgb*=.92+.43*pulse;
 }else if(anim==2.)p.y+=.16*sin(elapsed*1.45+anchor.x*.5);
 
 
 else if(anim==6.)p.y+=mod(elapsed*.33+anchor.z,8.);
 else if(anim==7.)tint.a*=.9+.28*sin(elapsed*4.+p.z*2.);
 xyz=p;
 gl_Position=czm_modelViewProjection*vec4(p.xzy,1.);
}`;
const fragment=`
in vec3 xyz;
in vec3 nrm;
in vec4 tint;
uniform vec3 haze;
uniform float hall;
uniform float elapsed;
uniform vec3 hero;
float hash3(vec3 a){
 a=fract(a*.1031);a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
float sat(float x){return clamp(x,0.,1.);}
float source(vec3 l,vec3 n,float decay){
 return (.17+max(dot(n,normalize(l)),0.))/(1.+dot(l,l)*decay);
}
void main(){
 vec3 eye=czm_inverseModelView[3].xzy;
 vec3 p=xyz,delta=eye-p,v=normalize(delta),n=nrm;
 float d=length(delta);
 float grain=hash3(floor(p*19.)), stain=hash3(floor(p*3.4));
 float edge=1.-abs(dot(n,v));
 float gloss=0.;
 vec3 fill=vec3(.21,.28,.35)*(.7+.51*max(n.y,0.)+.18*abs(n.x));
 vec3 rim=vec3(0.);
 vec3 sun=vec3(1.,.55,.19);
 float z=p.z;
 vec3 mist=haze;
 if(hall==11.){
   vec3 l=vec3(1.42,4.32,round((z+12.)/5.)*5.-12.)-p;
   vec3 nerve=vec3(-3.1,6.38,z)-p;
   vec3 jade=vec3(.21,1.,.69);
   float arc=source(nerve,n,.22);
   fill*=.83;
   fill+=jade*arc*1.35+sun*source(l,n,.22)*3.28;
   fill+=jade*source(vec3(-3.18,2.47,z)-p,n,.9)*.32;
   float k=pow(max(0.,dot(reflect(-normalize(l),n),v)),18.);
   gloss=(.17+.84*grain)*k;
   rim+=jade*pow(max(0.,1.-length(nerve)*.32),3.)*.33;
   rim+=sun*.39*pow(max(0.,1.-length(l)*.49),3.);
   if(p.y<.18){
     float q=abs(p.x-1.4+.12*grain);
     rim+=sun*.32*exp(-q*q*7.)*pow(grain,3.);
   }
   for(int i=0;i<2;i++){
     vec3 h=vec3(-6.35+2.4*float(i),.97,-11.5)-p;
     rim+=jade*1.45*exp(-length(h)*2.4);
     vec3 beamStart=vec3(-6.21+2.21*float(i),.91,-11.85);
     for(int j=0;j<8;j++){
       float depth=float(j)*.73+.27;
       float a=(eye.z-beamStart.z+depth)/min(-.001,v.z);
       vec2 gap=eye.xy-v.xy*a-beamStart.xy+vec2(.21,.095)*depth;
       if(a>0.&&a<d&&v.z<0.)rim+=jade*exp(-dot(gap,gap)/(depth*.182+.042))*.084;
     }
   }
 }else if(hall==13.){
   vec3 h=vec3(0.,12.,20.)-p;
   fill*=.55;
   fill+=vec3(1.,.069,.063)*source(h,n,.009)*3.6;
   rim+=vec3(.94,.019,.035)*exp(-length(h)*.145);
   gloss=pow(max(0.,dot(reflect(normalize(vec3(.3,-1.,.6)),n),v)),19.)*.26;
 }else if(hall==5.){
   fill*=vec3(1.2,.74,.72);
   fill+=vec3(1.,.63,.31)*source(vec3(-5.,7.,30.)-p,n,.003)*2.23;
   fill+=vec3(.56,.21,.18)*source(vec3(0.,6.,z)-p,n,.08);
   rim+=vec3(.86,.33,.08)*pow(max(0.,dot(-v,normalize(vec3(-5.,7.,30.)-eye))),36.)*.71;
 }else{
   fill+=vec3(.17,.46,1.)*source(vec3(10.,14.,21.)-p,n,.004)*2.66;
   fill+=vec3(1.,.61,.19)*source(vec3(-7.,10.85,5.)-p,n,.12)*1.38;
   rim+=vec3(.042,.19,.42)*pow(max(0.,dot(-v,normalize(vec3(10.,12.,22.)-eye))),28.);
 }
 if(hall!=11.){
   float a=round(z/8.5)*8.5;
   float width=hall==5.?7.23:hall==13.?3.03:1.98;
   float u=hall==5.?0.:sin((a+13.)*.162)*(hall==13.?2.:3.7);
   vec3 l=vec3(u+sign(p.x-u)*width,hall==3.?2.65:3.4,a)-p;
   fill+=sun*source(l,n,.38)*1.96;
   rim+=sun*.42*exp(-length(l)*1.42);
 }
 vec3 h=hero+vec3(-.48,.87,0.)-p;
 fill+=sun*source(h,n,.75)*1.39;
 float shade=.47+.53*smoothstep(.15,.99,length((p-hero)*vec3(1.,2.,1.)));
 vec3 col=tint.rgb*(fill*shade+tint.w+.067*edge*edge)*(.82+.21*grain+.12*stain)+rim+gloss*sun;
 col=col/(1.+max(0.,max(col.r,max(col.g,col.b))-.86)*.88);
 if(hall==13.&&tint.r>tint.g*2.)col+=tint.rgb*.38;
 col=mix(col,mist,(1.-exp(-max(0.,d-4.)/(hall==11.?26.:48.)))*clamp(1.-tint.w*.33,.31,1.));
 if(hall==11.){
   float u=p.x+.008*pow(max(0.,z+3.),2.);
   if(p.y>6.13&&p.y<6.83&&abs(u+2.6)<.36)col+=vec3(.17,.79,.59)*sat(tint.w);
   col+=vec3(.053,.33,.24)*exp(-abs(p.y-.28)*1.87)*exp(-abs(u+3.)*.43)*(.55+.34*sin(z+elapsed*.4));
   if(p.y<.17)col+=sun*exp(-pow(abs(u-1.43),2.)*2.3)*pow(grain,4.)*.43;
   if(tint.g>tint.r*1.21&&p.y<3.59&&p.y>1.62)col*=vec3(.73,.78,.81);
   if(tint.w>1.76)col+=tint.rgb*.64;
   col*=vec3(.98,1.04,.99);
   if(u>2.11&&p.y>1.4)col=mix(col,col*vec3(.83,.99,1.15),.74);
   if(u< -2.89&&p.y<.71)col+=vec3(.044,.27,.2)*(.6+.36*sin(p.z*1.5+elapsed))*exp(-abs(p.y-.03)*1.4);
   if(u< -2.89&&p.y>1.84&&p.y<3.7&&tint.r>.4&&tint.b<.25)col*=vec3(1.34,.94,.98);
 }else if(hall==5.){
   if(tint.r<.2&&p.y>1.7&&p.z>5.2&&abs(p.x)<7.1)col*=.25;
   if(p.y>4.4&&tint.b>tint.g)col*=vec3(.54,.36,.64);
   if(tint.w>1.89)col+=vec3(.85,.35,.05);
   col+=vec3(.84,.41,.074)*pow(max(0.,dot(-v,normalize(vec3(-4.,5.,27.)-eye))),108.)*sat((d-18.)*.098);
 }else if(hall==3.){
   if(tint.w>.34&&tint.b>tint.r)col+=vec3(.08,.39,.53);
   col+=vec3(.06,.21,.42)*exp(-.18*length(p-vec3(10.,6.,22.)));
   col+=vec3(.06,.18,.31)*pow(max(0.,dot(-v,normalize(vec3(10.,9.,21.)-eye))),56.);
 }else{
   if(tint.r>tint.g*2.&&tint.w>.3)col+=vec3(.45,.08,.01);
   if(p.y>5.&&abs(p.x)>5.)col*=.65;
 }
 float lens=clamp(dot(v,normalize(hero+vec3(0.,1.9,0.)-eye)*-1.),.0,1.);
 out_FragColor=vec4(pow(max(col*1.23,vec3(0.)),vec3(1.11))*mix(.72,1.,smoothstep(.64,.97,lens)),1.);
}`;
export function scenery(C,scene,frame){
 const {context}=scene,locations={corner:0,side:1,anchor:2,bx:3,by:4,bz:5,dye:6,anim:7};
 const shaderProgram=C.ShaderProgram.fromCache({context,vertexShaderSource:vertex,fragmentShaderSource:fragment,attributeLocations:locations});
 const verts=[];
 for(let i=0;i<3;i++)for(let s of [-1,1])for(let j of [0,1,2,2,3,0]){
   const p=[0,0,0],n=[0,0,0];p[i]=s*.5;n[i]=s;
   p[(i+1)%3]=j===0||j===3?-.5:.5;p[(i+2)%3]=j<2?-.5:.5;verts.push(...p,...n);
 }
 const buffer=a=>C.Buffer.createVertexBuffer({context,typedArray:new Float32Array(a),usage:C.BufferUsage.STATIC_DRAW});
 const renderState=C.RenderState.fromCache({depthTest:{enabled:true}});
 let waterfall,draw,age=0,zone,colour,hero=new C.Cartesian3();
 const uniformMap={haze:()=>colour,elapsed:()=>age,hall:()=>zone,hero:()=>hero};
 scene.primitives.add({
   update(fs){if(draw&&fs.passes.render){fs.commandList.push(draw);if(zone===3)fs.commandList.push(waterfall.cmd)}},
   isDestroyed:()=>false,destroy(){draw?.vertexArray.destroy();waterfall?.destroy();shaderProgram.destroy()}
 });
 return {
  tick(dt,x,y,z){age+=dt;C.Cartesian3.fromElements(x,y,z,hero)},
  set(id,room){
   draw?.vertexArray.destroy();zone=id;if(id===3)waterfall??=spill(C,context,frame,renderState,()=>age);colour=new C.Cartesian3(...room.fog);
   const base=buffer(verts),batch=buffer(room.data);
   const attributes=[3,3,3,3,3,3,4,1].map((n,i)=>({index:i,vertexBuffer:i<2?base:batch,
    componentsPerAttribute:n,componentDatatype:C.ComponentDatatype.FLOAT,
    offsetInBytes:[0,3,0,3,6,9,12,16][i]*4,strideInBytes:i<2?24:68,instanceDivisor:i<2?0:1}));
   const vertexArray=new C.VertexArray({context,attributes});
   draw=new C.DrawCommand({modelMatrix:frame,vertexArray,instanceCount:room.data.length/17,count:36,
     primitiveType:C.PrimitiveType.TRIANGLES,shaderProgram,uniformMap,renderState,pass:C.Pass.OPAQUE,
     boundingVolume:new C.BoundingSphere(C.Matrix4.getTranslation(frame,new C.Cartesian3()),115)});
  }
 }
}
