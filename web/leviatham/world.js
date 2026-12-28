import {build} from './geometry.js';
import {migration} from './migration.js';
import {destination} from '../terrain/terrain-stream.js';

// One instanced draw in the globe's ordinary depth buffer. Units are metres,
// local x points from head to tail, y up, z towards the port flipper.
const vertex=`
in vec3 corner;
in vec3 faceNormal;
in vec3 centre;
in vec3 axisX;
in vec3 axisY;
in vec3 axisZ;
in vec4 pigment;
in vec3 joint;
uniform vec4 course;
uniform float stroke;
out vec3 paint;
out float shell;
void main(){
 mat3 basis=mat3(axisX,axisY,axisZ);
 vec3 p=centre+.5*basis*corner;
 float x=joint.x<0.?p.x:joint.x;
 float u=clamp(x/14400.,0.,1.);
 float beat=stroke-u*5.8;
 float sway=stroke*.5-u*4.;
 float slope=.021*sin(beat)+u*u*u*(.25*sin(beat)-.49*u*cos(beat));
 float lateral=.014*sin(sway)-.027*u*cos(sway);
 vec3 along=normalize(vec3(1.,slope,lateral));
 vec3 side=normalize(cross(along,vec3(0.,1.,0.)));
 mat3 spine=mat3(along,cross(side,along),side);
 if(abs(joint.y)==1.){
   float span=clamp((abs(p.z)-1180.)/3530.,0.,1.);
   p.y+=span*span*(540.*sin(stroke-1.5*span+joint.y*.17)+125.);
   p.x+=span*230.*cos(stroke-span);
 }
 if(joint.z==4.)p.y+=18.*sin(stroke*6.);
 vec3 centreline=vec3(x-7000.,u*u*u*u*1050.*sin(beat)+36.*sin(beat),91.*u*u*sin(sway));
 vec3 v=centreline+spine*vec3(p.x-x,p.yz);
 vec3 back=vec3(-course.xy,0.);
 vec3 X=back*course.w-vec3(0.,0.,course.z);
 vec3 Y=back*course.z+vec3(0.,0.,course.w);
 vec3 offset=mat3(X,Y,cross(X,Y))*v;
 vec3 N=normalize(spine*basis*faceNormal);
 float key=max(0.,dot(N,normalize(vec3(-.52,.72,-.52))));
 float rim=max(0.,dot(N,normalize(vec3(.2,.3,.95))));
 paint=pigment.rgb*(vec3(.47,.55,.69)+.63*key)+vec3(.04,.17,.19)*rim;
 paint+=pigment.a*pigment.rgb*.85;
 // Resolve the translucent skin up close, without distant pixel holes.
 shell=joint.z==1.?1.-smoothstep(900.,4700.,length((czm_modelView*vec4(offset,1.)).xyz)):0.;
 gl_Position=czm_modelViewProjection*vec4(offset,1.);
}`;
const fragment=`
in vec3 paint;
in float shell;
void main(){
 if(shell>0.&&fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))))>1.-.24*shell)discard;
 out_FragColor=vec4(paint,1.);
}`;
function buffers(C,scene,model,uniformMap){
 const cube=[],data=[];
 for(let n=0;n<3;n++)for(const s of [-1,1]){
   for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
     const p=[0,0,0],normal=[0,0,0];
     normal[n]=p[n]=s;p[(n+1)%3]=a*s;p[(n+2)%3]=b;
     cube.push(...p,...normal);
   }
 }
 // The atlas and all streets/landmarks share the bestiary's source.
 // Omit its microscopic props and particle sprays at globe distances.
 for(const {layer,lod,values:v} of model.batches){
   if(lod)continue;
   for(let i=0;i<v.length;i+=18){
     if(layer===0&&Math.max(Math.abs(v[i+3]),Math.abs(v[i+7]),Math.abs(v[i+11]))<13)continue;
     for(let k=0;k<18;k++)data.push(v[i+k]);
     data.push(layer);
   }
 }
 const {context}=scene;
 const buffer=a=>C.Buffer.createVertexBuffer({context,typedArray:new Float32Array(a),usage:C.BufferUsage.STATIC_DRAW});
 const corners=buffer(cube),instances=buffer(data);
 const attr=(index,offset,n=3)=>({index,vertexBuffer:index<2?corners:instances,componentDatatype:C.ComponentDatatype.FLOAT,
   componentsPerAttribute:n,offsetInBytes:offset*4,strideInBytes:index<2?24:76,instanceDivisor:index<2?0:1});
 const vertexArray=new C.VertexArray({context,attributes:[attr(0,0),attr(1,3),attr(2,0),attr(3,3),attr(4,6),attr(5,9),attr(6,12,4),attr(7,16)]});
 const shaderProgram=C.ShaderProgram.fromCache({context,vertexShaderSource:vertex,fragmentShaderSource:fragment,
  attributeLocations:{corner:0,faceNormal:1,centre:2,axisX:3,axisY:4,axisZ:5,pigment:6,joint:7}});
 return new C.DrawCommand({vertexArray,shaderProgram,uniformMap,count:36,instanceCount:data.length/19,pass:C.Pass.OPAQUE,
   boundingVolume:new C.BoundingSphere(),modelMatrix:new C.Matrix4(),
   renderState:C.RenderState.fromCache({depthMask:true,depthTest:{enabled:true},cull:{enabled:true}})});
}
export function followPose(p,aspect){
 const heading=p.heading-1.99;
 const r=Math.min(47000,Math.max(16900,16500/aspect,7800*aspect));
 const [lon,lat]=destination(p.lon,p.lat,heading+Math.PI,r);
 const altitude=p.z+Math.min(r*.24,960+Math.max(0,p.z+1950)*.63);
 return {lon,lat,heading,altitude,pitch:Math.atan2(p.z-altitude-110,r)};
}
export function worldBoss(C,scene){
 const centre=new C.Cartesian3(),course=new C.Cartesian4();
 let cmd,visible=false,stroke=0,disposed=false,utc=0;
 const boss={pose:null,tracking:false,get visible(){return visible},get utc(){return utc},
   locate(ms){utc=ms;boss.pose=migration(ms);},
   draw(){
     const p=boss.pose;
     C.Cartesian3.fromDegrees(p.lon,p.lat,p.z,C.Ellipsoid.WGS84,centre);
     const range=C.Cartesian3.distance(scene.camera.positionWC,centre);
     visible=range<370000;
     if(!visible)return;
     if(!cmd)cmd=buffers(C,scene,build(),{course:()=>course,stroke:()=>stroke});
     C.Cartesian4.fromElements(Math.sin(p.heading),Math.cos(p.heading),Math.sin(p.pitch),Math.cos(p.pitch),course);
     stroke=(utc%3600000)*.001*Math.PI/90;
     C.Transforms.eastNorthUpToFixedFrame(centre,C.Ellipsoid.WGS84,cmd.modelMatrix);
     C.Cartesian3.clone(centre,cmd.boundingVolume.center);cmd.boundingVolume.radius=9400;
   }};
 scene.primitives.add({update(frame){if(visible&&cmd&&frame.passes.render)frame.commandList.push(cmd);},
   isDestroyed:()=>disposed,destroy(){disposed=true;cmd?.vertexArray.destroy();cmd?.shaderProgram.destroy();}});
 return boss;
}
