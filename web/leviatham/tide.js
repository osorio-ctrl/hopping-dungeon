// One moving sea surface at the actual geodetic datum. It is independent
// of the dorsal lake and the planetary wave solver.
import {corners,faces} from '../blocks.js';
const waterVS=`
in vec3 point;
uniform float seconds;
out vec3 surface;
void main(){
 vec2 p=point.xy;
 // Progressively coarser grid towards the horizon, with Earth curvature.
 float z=.085*sin(.37*p.x+seconds*1.65)+.05*cos(.4*p.y-seconds*2.)-dot(p,p)/12742000.;
 surface=vec3(p,z);
 gl_Position=czm_modelViewProjection*vec4(surface,1.);
}`;
const waterFS=`
in vec3 surface;
uniform float seconds,depth;
void main(){
 vec2 p=surface.xy;float d=length(p);
 float wave=sin(.58*p.x+.73*p.y+seconds)+.38*cos(1.2*p.y-seconds*1.36);
 float detail=1.-smoothstep(12.,220.,d);
 vec3 tint=mix(vec3(.04,.42,.51),vec3(.09,.255,.37),smoothstep(0.,680.,d));
 tint+=vec3(.42,.57,.54)*smoothstep(1.12,1.39,wave)*detail;
 if(depth>.1)tint=mix(vec3(.1,.52,.64),vec3(.04,.21,.32),smoothstep(1.,45.,depth));
 out_FragColor=vec4(tint,.92-.31*detail);
}`;
const lifeVS=`
in vec3 point,paint;
in float seed;
uniform vec3 reference;
uniform float seconds;
out vec3 shade;
float noise(float x){return fract(sin(x*13.82)*4543.13);}
void main(){
 vec3 p=point,center;
 float t=seconds+seed;
 if(seed<20.){
   float x=mod(seed,4.);
   float signX=seed<4.?1.:-1.;
   p.x*=signX;
   p.z+=sin(t*5.)*max(0.,-.14-point.x)*.5;
   center=vec3(signX*(mod(1.26*seconds+x*1.1,37.)-18.5),2.8+noise(seed)*2.+.21*sin(t*1.66),-11.+noise(seed+21.)*8.);
 }else{
   center=vec3(26.*noise(seed)-13.,mod(seconds*(.35+.74*noise(seed+7.))+seed,13.)-1.,26.*noise(seed+33.)-13.);
 }
 // Repeat within a small local volume without following every footstep.
 vec2 relative=mod(center.xz-reference.xz+18.5,37.)-18.5+p.xz;
 shade=paint*(.8+.18*sin(t+point.y*6.));
 gl_Position=czm_modelViewProjection*vec4(relative.x,-relative.y,p.y+center.y,1.);
}`;
const lifeFS=`
in vec3 shade;
void main(){out_FragColor=vec4(shade,1.);}`;

function seaGrid(){
 const vertices=[];
 const at=i=>Math.sinh(i*.18)*2.2;
 for(let j=-50;j<50;j++)for(let i=-50;i<50;i++){
   const a=at(i),b=at(i+1),c=at(j),d=at(j+1);
   vertices.push(a,c,0,b,c,0,b,d,0,a,c,0,b,d,0,a,d,0);
 }
 return vertices;
}
function shoal(){
 const vertices=[];
 function box(id,x,y,z,w,h,d,color){
   const points=corners(x,y,z,w,h,d);
   for(const [a,b,c,e] of faces)for(const j of [a,b,c,a,c,e])
     vertices.push(...points[j],...color,id);
 }
 for(let i=0;i<8;i++){
   const scale=i%3?[.34,.83,.91]:[1.,.68,.22];
   box(i,0,0,0,.54,.22,.16,scale);
   box(i,0,.13,0,.25,.08,.1,[.13,.57,.72]);
   box(i,-.34,0,0,.15,.12,.09,scale);
   box(i,-.47,0,0,.11,.24,.055,scale);
   box(i,.18,.025,0,.05,.06,.19,[.021,.065,.09]);
   box(i,.03,-.025,0,.095,.17,.18,[.94,1.,.84]);
 }
 for(let i=21;i<138;i++){
   const k=.015+.009*(i%4);
   box(i,0,0,0,k,k,k,[.54,.92,.95]);
 }
 return vertices;
}
export function tideView(C,scene,state){
 const context=scene.context,reference=new C.Cartesian3();
 let grid,life,time=0;
 function make(sea){
   const vertices=new Float32Array(sea?seaGrid():shoal()),stride=sea?3:7;
   const vertexBuffer=C.Buffer.createVertexBuffer({context,typedArray:vertices,usage:C.BufferUsage.STATIC_DRAW});
   const vertexArray=new C.VertexArray({context,attributes:(sea?[3]:[3,3,1]).map((n,index)=>({
     index,vertexBuffer,componentsPerAttribute:n,componentDatatype:C.ComponentDatatype.FLOAT,offsetInBytes:index*12,strideInBytes:stride*4}))});
   const shaderProgram=C.ShaderProgram.fromCache({context,vertexShaderSource:sea?waterVS:lifeVS,
     fragmentShaderSource:sea?waterFS:lifeFS,attributeLocations:sea?{point:0}:{point:0,paint:1,seed:2}});
   return new C.DrawCommand({vertexArray,shaderProgram,pass:sea?C.Pass.TRANSLUCENT:C.Pass.OPAQUE,
     renderState:C.RenderState.fromCache({depthTest:{enabled:true},depthMask:!sea,...(sea?{blending:C.BlendingState.ALPHA_BLEND}:{})}),
     uniformMap:{seconds:()=>time,reference:()=>reference,depth:()=>scene.diveDepth||0},
     count:vertices.length/stride,cull:false});
 }
 scene.primitives.add({update(frame){
    const q=state.deck;
    if(!frame.passes.render||scene.level!=='back'||!q?.frame||!q.placed||q.v7?.room)return;
    time+=Math.min(.08,scene.v7dt||0);
    if(state.walkZ>-95&&state.walkZ<2350){
      grid??=make(true);
      grid.modelMatrix=C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(state.lon,state.lat,0));
      frame.commandList.push(grid);
    }
    if(q.waterColumn>7&&scene.diveDepth>1&&state.range<80){
      life??=make(false);
      C.Cartesian3.fromElements(q.x,q.y,q.z,reference);
      life.modelMatrix=q.frame;frame.commandList.push(life);
    }
 },isDestroyed:()=>false,destroy(){
   for(const cmd of [grid,life])if(cmd){cmd.vertexArray.destroy();cmd.shaderProgram.destroy()}
 }});
}
