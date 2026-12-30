import {apertureHeader,apertureMap} from '../mage/visibility.js';
import {arsenal,ramContact,start,steer,resolve,encounter,travel,stepArena,advance,clearArena,geo} from './battle.js';
import {phenomena} from './phenomena.js';
import {scarShader} from './scars.js';
import {foliageStencil} from '../mage/visibility.js';
import {streetGlass} from './streets.js';
import {glazing,surfaceLight} from './glazing.js';
import {streetView,streetBlocks} from './streetView.js';
import {landing,streetMap,streetFrame,passengerSpine,courseVector} from './footing.js';
import {collideHull,deflect} from './collision.js';
import {leviathamGrid} from '../combat/volume.js';
import {cutSheet,cutGLSL} from '../combat/skin.js';
import {bindBody,contact,damage,mend,mobility} from '../combat/injury.js';
import {offset} from '../magic/coordinates.js';
import {shadowPass} from './shadow.js';
import {inkSurface} from './inkSurface.js';
import {gardenGlobe} from './landRenderer.js';
import {gazeAt,moveIris,toWhaleFrame} from './gaze.js';
import {migratingSpine,count} from './motion.js';
import {organs,fins,lighting} from './appearance.js';
import {jawShader,jawPoint} from './jaw.js';
import {shadeHeader,shadeSource,shadeMap} from '../mage/shadows.js';
import {loadDorsal} from './dorsal.js';
import {islandEnabled} from './island.js';
import {build,bodyOnly} from './geometry.js';
import {migration} from './migration.js';
import {destination} from '../terrain/terrain-stream.js';

// Instanced voxels in the globe's ordinary depth buffer. Units are metres,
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
uniform vec4 course,gaze;
uniform sampler2D whaleCuts;
uniform float wounded;
${cutGLSL}
uniform vec3 centres[${count}];
uniform vec3 tangents[${count}],dorsals[${count}];
uniform float beat,clock;
uniform vec2 combatGlow;
uniform float mantle;
uniform vec3 visitor;
${glazing}
out vec4 paint;
out vec3 edges;
out float deckHeight;
out vec3 cityPoint,deckFromEye;
flat out int deckLayer;
flat out int hdTile;
out vec2 hdLocalUV;
void main(){
 int layer=int(joint.z);
 vec2 attach=joint.xy;
 vec3 center=centre;
 if(wounded>.5&&layer<14&&layer!=6&&abs(attach.y)<=1.5&&missingBlock(whaleCuts,(centre.xzy+vec3(0.,5760.,1920.))/120.,0,ivec2(128,96))){
   gl_Position=vec4(2.,2.,2.,1.);return;
 }
 mat3 basis=mat3(axisX,axisY,axisZ);
 if(layer==19||layer==20){
   vec3 slide=normalize(axisX)*sign(pigment.a);
   vec3 door=center-slide*abs(pigment.a);
   center+=slide*1.77*(1.-smoothstep(4.,7.,distance(door,visitor)));
 }
 vec3 p=center+.5*basis*corner;
 ${moveIris}
 ${organs}
 ${jawShader}
 float x=clamp(attach.x<0.?p.x:attach.x,0.,14400.);
 int n=min(${count-2},int(x*.005));
 float f=x*.005-float(n);
 vec3 tangent=normalize(mix(tangents[n],tangents[n+1],f));
 vec3 side=normalize(cross(tangent,mix(dorsals[n],dorsals[n+1],f)));
 mat3 spine=mat3(tangent,cross(side,tangent),side);
 ${fins}
 vec3 world=mix(centres[n],centres[n+1],f)+spine*vec3(p.x-x,p.yz);
 vec3 back=vec3(-course.xy,0.);
 vec3 X=back*course.w-vec3(0.,0.,course.z);
 vec3 Y=back*course.z+vec3(0.,0.,course.w);
 mat3 orient=mat3(X,Y,cross(X,Y));
 vec3 offset=orient*world;
 #ifdef WHALE_CAST
 gl_Position=projectCaster(offset);
 #else
 vec3 v=world-transpose(orient)*czm_inverseModelView[3].xyz;
 vec3 N=normalize(spine*basis*faceNormal);
 vec3 light;
 ${lighting}
 if(layer<14&&layer!=6){
   float pulse=pow(.5+.5*cos(.003*x-clock*7.),6.);
   light+=vec3(.09,.88,1.24)*combatGlow.y*(.08+.68*fres+.44*pulse+combatGlow.x*(1.-smoothstep(0.,1770.,x)));
 }
 if(mantle>0.){
   float ribbon=sin(.003*x+clock*9.+2.*sin(center.z*.009+clock*4.)+.01*center.y);
   light+=mantle*vec3(.07,.58,1.4)*(.12+1.45*fres+smoothstep(.58,.99,ribbon));
 }
 if(layer==4)light*=1.+contraction*.39;
 if(layer==1)light+=vec3(.015,.136,.159)*fres;
 edges=corner*(1.-abs(faceNormal));
 float alpha=layer==1?.46:1.;
 ${surfaceLight}
 if(layer==6||layer>=14){
   if(layer==6)light=pigment.rgb*(.72+.28*max(0.,dot(normalize(basis*faceNormal),normalize(vec3(-.32,.84,.39)))));
   float ripple=.5+.5*sin(.004*x+clock*5.+p.z*.003);
   light+=vec3(.025,.41,.96)*combatGlow.y*(.13+.5*ripple)*(layer==16||layer==18?1.6:.52);
 }
 // UVs are attached to the unbent instance, never world or camera coordinates.
 hdTile=layer==6?int(max(0.,-pigment.a)+.5):0;
 vec3 design=corner*vec3(length(axisX),length(axisY),length(axisZ))*.242085;
 hdLocalUV=abs(faceNormal.y)>.5?design.xz:vec2(abs(faceNormal.z)>.5?design.x:design.z,design.y);
 if(hdTile>=8)hdLocalUV=.5+.5*vec2(faceNormal.z*corner.x-faceNormal.x*corner.z,corner.y);
 if(hdTile==6)light=pigment.rgb*1.32;
 deckFromEye=mat3(czm_model)*orient*v;
 cityPoint=p;
 if(layer==22)light=pigment.rgb*1.38+vec3(.14);
 paint=vec4(light,alpha);
 deckHeight=p.y;deckLayer=layer;
 gl_Position=czm_modelViewProjection*vec4(offset,1.);
 #endif
}`;
const fragment=`
${islandEnabled?"#define HD_ISLAND":""}
${apertureHeader}
in vec4 paint;
in vec3 edges;
in float deckHeight;
${shadeHeader}
${shadeSource}
in vec3 cityPoint,deckFromEye;
#ifdef HD_ISLAND
${scarShader}
flat in int deckLayer;
flat in int hdTile;
in vec2 hdLocalUV;
uniform sampler2D hdLondon;
uniform float hdColumns;
vec3 londonTile(){
 vec2 t=hdLocalUV;
 if(hdTile==1)t/=vec2(1.84,1.04);
 if(hdTile==2)t/=2.16;
 if(hdTile==3)t/=vec2(2.6,1.25);
 if(hdTile==4)t/=3.;
 if(hdTile==5)t/=1.8;
 vec2 cell=vec2(mod(float(hdTile),hdColumns),floor(float(hdTile)/hdColumns));
 vec2 tc=hdTile>=8?clamp(t,0.,1.):fract(t);
 vec2 uv=(cell+.0390625+.921875*tc)/hdColumns;
 vec2 grad=t*.921875/hdColumns;
 float fade=smoothstep(.016,.065,max(length(dFdx(t)),length(dFdy(t))));
 return mix(textureGrad(hdLondon,uv,dFdx(grad),dFdy(grad)).rgb*(hdTile>=8?1.:1.11),vec3(1.),fade);
}
uniform bool furniture;
uniform vec3 visitor;
#endif
uniform float dissolve;
void main(){
 if(dissolve>0.){
   vec3 cell=floor(cityPoint/65.);
   float fleck=fract(sin(dot(cell,vec3(9.14,78.65,28.17)))*1148.17);
   float mask=.53*clamp(cityPoint.x/14400.,0.,1.)+.19*fleck+.14+.13*sin(dot(cell,vec3(.18,.22,.13)));
   if(mask<dissolve)discard;
   if(mask-dissolve<.048){out_FragColor=vec4(.14,.84,1.,1.);return;}
 }
 #ifdef HD_ISLAND
 bool cityLayer=deckLayer==6||(deckLayer>=14&&deckLayer<=20);
 if(cityLayer&&missingCity(cityPoint))discard;
 if((cityLayer||furniture)&&deckHeight>visitor.y+.08&&(cityLayer?hdForeground(mageWindow):hdBlocker(mageWindow,false)))discard;
 vec3 tint=hdTile>0&&hdTile!=6?londonTile():vec3(1.);
 #else
 vec3 tint=vec3(1.);
 #endif
 vec3 px=(1.-abs(edges))/max(fwidth(edges),vec3(.0001));
 float e=min(min(px.x,px.y),px.z);
 out_FragColor=vec4(tint*paint.rgb*groundShadow(deckFromEye)*(.84+.16*smoothstep(.0,1.1,e)),paint.a);
}`;
function buffers(C,scene,model,uniformMap){
 const cube=[],inside=[],skin=[],street=[],trim=[],panes=[];
 const visitor=new C.Cartesian3(-20000,0,0);
 Object.assign(uniformMap,apertureMap(scene),shadeMap(scene.globe.material.uniforms));
 uniformMap.visitor=()=>visitor;
 uniformMap.furniture=()=>false;
 for(let n=0;n<3;n++)for(const s of [-1,1]){
   for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
     const p=[0,0,0],normal=[0,0,0];
     normal[n]=p[n]=s;p[(n+1)%3]=a*s;p[(n+2)%3]=b;
     cube.push(...p,...normal);
   }
 }
 // The atlas and all streets/landmarks share the bestiary's source.
 // Keep street details separate so a close flyby sees the same pavement.
 for(const {layer,lod,values:v} of model.batches){
   if(lod&&layer!==6)continue;
   const data=layer===1?skin:lod===1?street:lod===2?trim:inside;
   for(let i=0;i<v.length;i+=18){
     if(layer===0&&Math.max(Math.abs(v[i+3]),Math.abs(v[i+7]),Math.abs(v[i+11]))<13)continue;
     if(layer===6&&(v[i+15]===-7||((Math.round(v[i+12]*255)<<16)|(Math.round(v[i+13]*255)<<8)|Math.round(v[i+14]*255))===streetGlass)){
       for(let k=0;k<18;k++)panes.push(v[i+k]);
       panes.push(18);continue;
     }
     for(let k=0;k<18;k++)data.push(v[i+k]);
     data.push(layer);
   }
 }
 const {context}=scene;
 let atlas;
 if(islandEnabled){
   const tiles=model.city.tiles,cols=2**Math.ceil(Math.log2(Math.sqrt(tiles.length)));
   const sheet=document.createElement('canvas');sheet.width=sheet.height=256*cols;
   const pen=sheet.getContext('2d');
   tiles.forEach((canvas,i)=>{
     if(!canvas)return;
     const x=(i%cols)*256,y=(cols-1-Math.floor(i/cols))*256;
     // Replicated gutters keep adjacent tile colours out of the mip chain.
     pen.drawImage(canvas,x,y,256,256);
     pen.drawImage(canvas,x+10,y+10,236,236);
   });
   atlas=new C.Texture({context,source:sheet,flipY:true,sampler:new C.Sampler({
     minificationFilter:C.TextureMinificationFilter.LINEAR_MIPMAP_LINEAR})});
   atlas.generateMipmap();
   uniformMap.hdLondon=()=>atlas;
   uniformMap.hdColumns=()=>cols;
   model.city.tiles.length=0;
 }
 const buffer=a=>C.Buffer.createVertexBuffer({context,typedArray:new Float32Array(a),usage:C.BufferUsage.STATIC_DRAW});
 const corners=buffer(cube);
 function mesh(data,instances=buffer(data)){
   const attr=(index,offset,n=3)=>({index,vertexBuffer:index<2?corners:instances,componentDatatype:C.ComponentDatatype.FLOAT,
     componentsPerAttribute:n,offsetInBytes:offset*4,strideInBytes:index<2?24:76,instanceDivisor:index<2?0:1});
   return new C.VertexArray({context,attributes:[attr(0,0),attr(1,3),attr(2,0),attr(3,3),attr(4,6),attr(5,9),attr(6,12,4),attr(7,16)]});
 }
 const attributes={corner:0,faceNormal:1,centre:2,axisX:3,axisY:4,axisZ:5,pigment:6,joint:7};
 const shaderProgram=C.ShaderProgram.fromCache({context,vertexShaderSource:vertex,fragmentShaderSource:fragment,
   attributeLocations:attributes});
 const boundingVolume=new C.BoundingSphere(),modelMatrix=new C.Matrix4();
 function pass(vertexArray,instanceCount,state={}){
   return new C.DrawCommand({vertexArray,shaderProgram,uniformMap,count:36,instanceCount,
     pass:C.Pass.OPAQUE,boundingVolume,modelMatrix,
     renderState:C.RenderState.fromCache({depthTest:{enabled:true},depthMask:true,cull:{enabled:true},...state})});
 }
 // As in the bestiary, write the nearest skin depth before blending it.
 // Keep these commands together so overlapping voxels never stack opacity.
 const solid=mesh(inside),shell=mesh(skin);
 const commands=[
   pass(solid,inside.length/19),
   pass(shell,skin.length/19,{colorMask:{red:false,green:false,blue:false,alpha:false}}),
   pass(shell,skin.length/19,{depthTest:{enabled:true,func:C.DepthFunction.EQUAL},
     depthMask:false,blending:C.BlendingState.ALPHA_BLEND})
 ];
 if(!islandEnabled){
   const shadow=shadowPass(C,context,{source:vertex,attributes,draws:commands.slice(0,2)});
   return {commands,shadow,boundingVolume,modelMatrix,destroy(){
     shadow.destroy();solid.destroy();shell.destroy();shaderProgram.destroy();
   }};
 }
 const props=[street,trim].map(data=>pass(mesh(data),data.length/19));
 if(panes.length)props.push(pass(mesh(panes),panes.length/19,{depthMask:false,blending:C.BlendingState.ALPHA_BLEND}));
 // Keep the exterior buffers intact for free flight. Only refresh nearby
 // street furniture after the player crosses a neighbourhood boundary.
 const nearby=[street,trim].map((data,i)=>{
   const select=streetBlocks(new Float32Array(data),i?225:495);
   const gpu=C.Buffer.createVertexBuffer({context,sizeInBytes:data.length*4,usage:C.BufferUsage.DYNAMIC_DRAW});
   const cmd=pass(mesh(null,gpu),0);
   return {cmd,submit(q,list){
     select(q,values=>{
       cmd.instanceCount=values.length/19;
       if(values.length)gpu.copyFromArrayView(values);
     });
     if(cmd.instanceCount)list.push(cmd);
   }};
 });
 // Keep structural cutaways, stencil-writing props and glass in draw order.
 const rooms=[0,1,2].map(i=>({data:new Float32Array(19*1024),size:0,capacity:0}));
 let last=[Infinity,Infinity,Infinity];
 function drawRooms(q,homes,list){
   C.Cartesian3.fromElements(q.x,q.y,q.z,visitor);
   if(!homes)return;
   if(Math.hypot(q.x-last[0],q.z-last[2])>3.8||Math.abs(q.y-last[1])>1.35){
     last=[q.x,q.y,q.z];
     for(const room of rooms)room.size=0;
     homes.stream(q,(x,y,z,w,h,d,rgb,m=0,angle=0,prop=false)=>{
       const target=rooms[m===4||m===6?2:prop?1:0],k=target.size;
       if(k+19>target.data.length){
         const larger=new Float32Array(target.data.length*2);
         larger.set(target.data);target.data=larger;
       }
       const u=Math.cos(angle),v=Math.sin(angle),t=target.data;
       t[k]=x;t[k+1]=y;t[k+2]=z;t[k+3]=w*u;t[k+5]=-w*v;t[k+7]=h;t[k+9]=d*v;t[k+11]=d*u;
       t[k+12]=(rgb>>16)/255;t[k+13]=(rgb>>8&255)/255;t[k+14]=(rgb&255)/255;
       t[k+15]=m>=5?((x*u-z*v)%5+5)%5-2.5:0;
       t[k+16]=-1;t[k+18]=14+m;target.size+=19;
     });
     for(const room of rooms){
       if(!room.size)continue;
       if(room.capacity<room.size){
         room.cmd?.vertexArray.destroy();
         room.capacity=room.data.length;
         room.gpu=C.Buffer.createVertexBuffer({context,sizeInBytes:4*room.capacity,usage:C.BufferUsage.DYNAMIC_DRAW});
         const prop=room===rooms[1];
         room.cmd=pass(mesh(null,room.gpu),1,prop?foliageStencil(C):
           room===rooms[2]?{depthMask:false,blending:C.BlendingState.ALPHA_BLEND}:{});
         if(prop)room.cmd.uniformMap={...uniformMap,furniture:()=>true};
       }
       room.gpu.copyFromArrayView(room.data.subarray(0,room.size));
       room.cmd.instanceCount=room.size/19;
     }
   }
   for(const room of rooms)if(room.size)list.push(room.cmd);
 }
 const particles=new Float32Array(2048*19);
 const stream=C.Buffer.createVertexBuffer({context,sizeInBytes:particles.byteLength,usage:C.BufferUsage.DYNAMIC_DRAW});
 const debris=pass(mesh(null,stream),0);
 function drawDebris(list){
   const a=model.damage.display;
   if(!a.length)return;
   const count=Math.min(a.length,particles.length/19);
   for(let i=0;i<count;i++){
     const [x,y,z,r,c,angle,glow]=a[i],u=Math.cos(angle)*r,v=Math.sin(angle)*r;
     particles.set([x,y,z,u,0,-v,0,r,0,v,0,u,(c>>16)/255,(c>>8&255)/255,(c&255)/255,0,-1,0,glow?22:21],i*19);
   }
   stream.copyFromArrayView(particles.subarray(0,count*19));
   debris.instanceCount=count;list.push(debris);
 }
 const gardens=gardenGlobe(C,context,model,uniformMap,modelMatrix,boundingVolume);
 const shadow=shadowPass(C,context,{source:vertex,attributes,draws:commands.slice(0,2)},gardens.island);
 return {commands,props,nearby,drawRooms,drawDebris,gardens,shadow,boundingVolume,modelMatrix,destroy(){atlas.destroy();model.damage.mask.destroy();debris.vertexArray.destroy();shadow.destroy();for(const r of rooms)r.cmd?.vertexArray.destroy();for(const p of nearby)p.cmd.vertexArray.destroy();for(const p of props)p.vertexArray.destroy();gardens.destroy();solid.destroy();shell.destroy();shaderProgram.destroy()}};
}
export function followPose(p,aspect){
 const heading=p.viewHeading??(p.heading-(p.yaw||0)*.72+2.13);
 const zoom=p.beamView||0;
 const r=Math.min(47000,Math.max(16900,16500/aspect,7800*aspect))*(1-.45*zoom);
 const look=p.focus||p;
 const [lon,lat]=destination(look.lon,look.lat,heading+Math.PI,r);
 const wide=p.z+Math.min(r*.24,960+Math.max(0,p.z+1950)*.63);
 const elevation=Math.min(980,Math.max(0,look.z)*.8)+Math.min(310,Math.max(0,-look.z)*.3);
 const altitude=wide+zoom*(look.z+elevation-wide);
 const aim=look.z-110;
 return {lon,lat,heading,altitude,pitch:Math.atan2(aim-altitude,r)};
}
export function worldBoss(C,scene,water,env){
 const effects=phenomena(C,scene),glow=new C.Cartesian2();
 let active,pending,cooldown=0,sequence=0,previewing=false;
 const arena=encounter();
 function reset(keepCourse=false){
   const run=keepCourse&&arena.run,offset=arena.offset,trail=arena.trail,time=arena.time,lean=arena.lean;
   clearArena(arena);active=pending=null;previewing=false;cooldown=0;
   if(run)Object.assign(arena,{run,offset,trail,time,lean});
   if(env.squall)env.squall.strength=0;
 }
 const centre=new C.Cartesian3(),course=new C.Cartesian4();
 const solve=migratingSpine(),gaze=new C.Cartesian4(),offsets=new Float32Array(4);
 const target=new C.Cartesian3(),inverse=new C.Matrix4();
 const vectors=()=>Array.from({length:count},()=>new C.Cartesian3());
 const centres=vectors(),tangents=vectors(),dorsals=vectors();
 const localSpine=new Float32Array(count*16);
 let drawFluid=false;
 let station,distance,cmd,loading,populate,visible=false,beat=0,clock=0,disposed=false,utc=0;
 const ink=islandEnabled?inkSurface(C,scene):null,sheet=cutSheet(C,scene.context,1,128,96);
 let grid,lastMs,lag=0,rider,shadowTime=-Infinity,shadowTexture;
 function attach(spine,p){
   bindBody(boss,grid,p,1,cell=>{
     if(cell.joint===-2&&glow.x>0){
       const [x,y]=jawPoint(cell.x,cell.z,glow.x);
       return courseVector(p,streetFrame(spine,x,y,cell.y).pos);
     }
     const index=Math.max(0,Math.min(72,Math.round(cell.x/200))),i=index*16;
     const column=k=>spine[i+12+k]+spine[i+k]*(cell.x-index*200)+spine[i+4+k]*cell.z+spine[i+8+k]*cell.y;
     const x=column(0),y=column(1),z=column(2),back=x*course.w+y*course.z;
     return [-course.x*back-course.y*z,-course.y*back+course.x*z,-course.z*x+course.w*y];
   },scene.fragment);
 }

 const boss={pose:null,tracking:false,arena,get previewing(){return previewing},get visible(){return visible&&!boss.pass?.inspect&&!(active?.dissolve>.97)},get utc(){return utc},
   get battle(){return active},get frozen(){return !!active?.stun},
   get slowdown(){return active?.shock>.05?.45:1},
   preview(id){if(arsenal.some(row=>row[0]===id)){reset();previewing=true;pending=id}},
   startPass(pass){
     reset();boss.pass=pass;pass.restore=env.field.earth.sandbox();
     pass.saved=boss.wound;pass.wasDead=boss.dead;boss.dead=false;
     delete boss.wound;boss.probeIn=0;
   },
   cancelPreview(){
     if(boss.pass){
       boss.pass.restore();boss.wound=boss.pass.saved;boss.dead=boss.pass.wasDead;
       boss.pass=null;boss.probeIn=0;reset();
     }
     if(previewing)reset();
   },
   castShadow(u,v,l,origin){
     C.Cartesian4.fromElements(centre.x*.001,centre.y*.001,centre.z*.001,0,origin);
     // Reuse the light-space depths between updates. Keep their world
     // origin moving with the spine, even during a high-speed dive.
     if(!shadowTexture||Math.abs(utc-shadowTime)>=(rider?125:65)){
       shadowTexture=cmd.shadow.draw(inverse,u,v,l);shadowTime=utc;
     }
     return shadowTexture;
   },
   hit(q,r,power,path,cache){
     if(!visible||!grid||boss.dead||Math.abs(q.z-boss.pose.z)>16500||Math.hypot(...offset(boss.pose,q))>16500)return false;
     const h=contact(boss,q,r,path,cache);
     if(!h)return false;
     if(damage(boss,h,power,[0,0,24])){
       boss.dead=true;boss.pose.stage='Corazón arrancado';visible=false;ink?.hide();boss.crest=0;
     }
     return true;
   },
   receive(q,m,u,v){
     if(!islandEnabled||!visible||!cmd||!boss.pose||!m)return false;
     C.Cartesian3.fromDegrees(q.lon,q.lat,0,C.Ellipsoid.WGS84,target);
     C.Matrix4.multiplyByPoint(inverse,target,target);
     const [x,,z]=toWhaleFrame(target,course);
     return cmd.gardens.flow.receive(x,z,m,-u*course.x-v*course.y,v*course.x-u*course.y);
   },
   locate(ms,player,dt=0,watch=false){
     effects.clear();
     if(boss.pass&&!watch)boss.cancelPreview();
     if(boss.dead){reset();return}
     if(boss.pass?.inspect){lastMs=ms;return}
     const elapsed=ms-lastMs;
     if(elapsed>0&&elapsed<2000)lag+=elapsed*(1-mobility(boss));
     lastMs=ms;utc=ms-lag;boss.pose=migration(utc);
     const p=boss.pose;
     boss.pass?.approach(p,dt,!!cmd);
     cooldown=Math.max(0,cooldown-dt);
     const live=player&&!watch&&!player.deck&&!player.dead&&Number.isFinite(player.walkZ);
     if(previewing?!watch:!live&&(active||arena.entities.length))reset(!previewing&&!watch);
     // A spectator time skip is a different sample of the global journey.
     if(arena.run&&(elapsed<0||elapsed>2000))reset();
     stepArena(arena,dt);
     const position=arena.run?{...p,...geo(p,arena.offset)}:p;
     if(cmd&&pending&&watch){
       active=start(pending,p,null,true,arena);pending=null;
       const bed=env.surface(active.target);
       active.target.z=bed.wet?Math.max(bed.z-bed.depth+2,Math.min(bed.z,p.z)):bed.z+2;
     }else if(cmd&&!active&&!cooldown&&live&&Math.hypot(...offset(position,player),position.z-player.walkZ)<13500){
       const id=arsenal[sequence++%arsenal.length][0];
       active=start(id,position,{lon:player.lon,lat:player.lat,z:player.walkZ},false,arena);
     }
     if(active&&!steer(active,p,player,dt)){active=null;cooldown=1.15}
     travel(arena,p,active,dt,env);
     if(previewing&&arena.run)p.viewHeading=arena.run.viewHeading;
     if(active?.preview){
       const a=active,k=['beam','legion','dragons','meteors'].includes(a.id)?.43:0;
       p.viewHeading=a.baseHeading+(a.id==='beam'?1.34:2.13);
       if(arena.run)arena.run.viewHeading=p.viewHeading;
       if(k)p.focus=geo(p,[...offset(p,a.target).map(x=>x*k),(a.target.z-p.z)*k]);
       if(a.id==='beam'&&a.mouth){
         // Frame the moving muzzle and the first stretch of the shot.
         // Blend back to the migration camera as the charge fades.
         const dir=a.direction||a.opening.direction;
         const focus=geo(a.mouth,dir.map(v=>v*1800));
         p.beamView=a.charge;
         const delta=[...offset(p.focus,focus),focus.z-p.focus.z];
         p.focus=geo(p.focus,delta.map(v=>v*a.charge));
       }
     }
     glow.x=active?.jaw||0;glow.y=active?.charge||0;
   },
   // Both spectator and rider need the final camera after combat shake.
   land(actor,altitude,heading,reach){
     if(!islandEnabled||!visible||!boss.spine||!boss.chart||!cmd||boss.dead||previewing||boss.pass)return;
     const V=C.Cartesian3,M=C.Matrix4;
     const point=V.fromDegrees(actor.lon,actor.lat,altitude);
     const inv=M.inverseTransformation(boss.chart,new M());
     const local=M.multiplyByPoint(inv,point,new V());
     const q=landing(boss.spine,toWhaleFrame(local,course),boss.streets,reach);
     if(!q)return;
     const forward=M.multiplyByPointAsVector(C.Transforms.eastNorthUpToFixedFrame(point),
       new V(Math.sin(heading),Math.cos(heading),0),new V());
     const view=toWhaleFrame(M.multiplyByPointAsVector(inv,forward,new V()),course);
     const proj=a=>a.reduce((v,c,i)=>v+c*view[i],0);
     return {x:q.x,y:q.y,z:q.z,lift:q.lift,travel:Math.atan2(proj(q.frame.X),-proj(q.frame.Z))};
   },
   drawWater(){if(drawFluid)ink.draw(cmd.gardens.flow,course,cmd.modelMatrix,!!rider)},
   draw(player,dt){
     rider=player?.deck;
     drawFluid=false;ink?.hide();boss.spine=null;
     boss.crest=0;
     if(boss.dead||boss.pass?.inspect)return;
     mend(boss,dt);
     const p=boss.pose;
     C.Cartesian3.fromDegrees(p.lon,p.lat,p.z,C.Ellipsoid.WGS84,centre);
     const range=C.Cartesian3.distance(scene.camera.positionWC,centre);
     const wasVisible=visible;
     visible=!!player?.deck||range<370000;
     if(!visible)return;
     if(islandEnabled&&!cmd&&!populate){
       if(!loading)loading=loadDorsal(undefined,true).then(make=>{populate=make}).catch(error=>{
         console.error('Leviatham · No se pudo cargar Londres',error);
         setTimeout(()=>{loading=null},10000);
       });
       return;
     }
     if(!cmd){
       const model=islandEnabled?build(populate):bodyOnly();
       grid=leviathamGrid(model);
       if(islandEnabled){
         boss.streets=streetMap(model);
         model.damage=boss.streets.damage;
         model.damage.setPosition((x,y,z)=>boss.spine&&streetFrame(boss.spine,x,y,z).pos);
         model.damage.setSea((x,z)=>{
           if(!boss.spine||boss.pose.z>2500)return -Infinity;
           const f=streetFrame(boss.spine,x,0,z);
           const up=courseVector(boss.pose,f.Y)[2];
           return up>.15?(-boss.pose.z-courseVector(boss.pose,f.pos)[2])/up:-Infinity;
         });
       }
       cmd=buffers(C,scene,model,{
         ...model.damage?.mask.uniforms,
         combatGlow:()=>glow,dissolve:()=>active?.dissolve||0,mantle:()=>active?.id==='ram'?active.charge:0,whaleCuts:()=>sheet.texture,wounded:()=>boss.wound?1:0,riverSlopes:water.riverSlopes,rippleStrength:water.rippleStrength,course:()=>course,gaze:()=>gaze,beat:()=>beat,clock:()=>clock,centres:()=>centres,tangents:()=>tangents,dorsals:()=>dorsals});
     }
     if(boss.wound)sheet.sync(boss.wound);
     C.Cartesian4.fromElements(Math.sin(p.heading),Math.cos(p.heading),Math.sin(p.pitch),Math.cos(p.pitch),course);
     beat=p.beat;
     clock=(utc%86400000)*.001;
     const wave=solve(beat,p.pitch,p);
     env.air=player?.air;env.spirits=env.field.spirits;
     if(active)resolve(active,p,wave,player,dt,env);
     const funnel=advance(arena,previewing?null:player,dt,env);
     const storm=env.squall;
     const source=funnel?.at||p;
     const power=funnel?.power??(active?.id==='veil'?0:active?.charge||0);
     Object.assign(storm,{lon:source.lon,lat:source.lat,strength:previewing?0:power,vortex:!!funnel,
       column:funnel?{x:0,y:0,spin:funnel.spin,lift:18,core:funnel.core}:null});
     if(islandEnabled)cmd.gardens.flow.force=funnel&&Math.hypot(...offset(p,funnel.at))<4200?
       {id:'vortex',f:power,beam:[],heading:p.heading,z:p.z,beat}:null;
     attach(wave,p);
     const ramming=active?.id==='ram'&&active.strength>.05&&!active.collided;
     if((!previewing||ramming)&&wasVisible&&dt>0&&(!boss.pass||boss.pass.age>2)){
       const hit=collideHull(boss,p,env,dt,ramming,previewing);
       if(hit&&ramming){
         const at={...hit.q,z:hit.z??hit.q.z};
         if(ramContact(active,at,hit.wet)&&!previewing)env.impact?.(at,'ram',!!hit.wet,1);
       }
       if(hit&&!hit.glance){
         if(hit.fatal){boss.dead=true;visible=false;ink?.hide();boss.crest=0;return}
         deflect(arena,p,hit);
         boss.pass?.report(hit,env.field.earth.delta(hit.q));
         sheet.sync(boss.wound);
       }
     }
     // Rebuild even when the passenger's city coordinates have not changed.
     // The next camera, traffic, residents and draw calls share this frame.
     const spine=boss.spine=rider?passengerSpine(wave,rider.x,localSpine):wave;
     if(islandEnabled&&(range<56000||player?.deck)){
       const air=player?.air;
       const [u,v]=air?[air.u,air.v]:water.info?.wind||[0,0];
       cmd.gardens.wind(-u*course.x-v*course.y,v*course.x-u*course.y,dt);
       cmd.gardens.flow.deck.rider=rider;
       cmd.gardens.flow.update(dt,spine,p,[-u*course.x-v*course.y,v*course.x-u*course.y]);
       cmd.gardens.cars?.update(dt,spine,p,rider&&streetFrame(spine,rider.x,rider.y,rider.z).pos);
       boss.gardenStats=cmd.gardens.stats;
       boss.traffic=cmd.gardens.cars?.stats;
       boss.cars=cmd.gardens.cars?.cars;
       boss.hydraulics=cmd.gardens.flow.stats;
       boss.hydraulics.street=cmd.gardens.flow.deck.visit(rider,boss.streets,dt);
     }
     for(let i=0;i<count;i++){
       C.Cartesian3.fromArray(spine,i*16,tangents[i]);
       C.Cartesian3.fromArray(spine,i*16+4,dorsals[i]);
       C.Cartesian3.fromArray(spine,i*16+12,centres[i]);
     }
     C.Transforms.eastNorthUpToFixedFrame(centre,C.Ellipsoid.WGS84,cmd.modelMatrix);
     boss.chart=cmd.modelMatrix;
     effects.draw(active,p,boss.chart,arena,wave,env.cinema);
     drawFluid=islandEnabled&&(!!rider||range<56000&&!(active?.dissolve>.56));
     C.Matrix4.inverseTransformation(cmd.modelMatrix,inverse);
     C.Matrix4.multiplyByPoint(inverse,scene.camera.positionWC,target);
     const [along,up,side]=toWhaleFrame(target,course);
     if(islandEnabled&&(range<56000||player?.deck)){
       const level=cmd.gardens.flow.seaAt(along,side)[0];
       if(Math.abs(level)>=.2)boss.crest=level;
       if(rider){
         const [a,b,d]=streetFrame(spine,rider.x,rider.y,rider.z).pos;
         // A simulated trough cannot remove the underlying globe ocean.
         rider.seaLevel=Math.max(0,cmd.gardens.flow.seaAt(a*course.w+b*course.z,d)[0]);
       }
     }
     station=along+7000;
     distance=Math.hypot(up-780,side);
     if(player?.deck){station=player.deck.x;distance=player.range}
     // In third person look at the mage, not at the orbiting camera.
     // The detached camera becomes the observer during a spectator visit.
     if(player)C.Cartesian3.fromDegrees(player.lon,player.lat,(player.walkZ??0)+1.4,C.Ellipsoid.WGS84,target);
     else C.Cartesian3.clone(scene.camera.positionWC,target);
     C.Matrix4.multiplyByPoint(inverse,target,target);
     gazeAt(wave,toWhaleFrame(target,course),offsets,wasVisible?dt:Infinity);
     C.Cartesian4.fromArray(offsets,0,gaze);
     C.Cartesian3.clone(centre,cmd.boundingVolume.center);cmd.boundingVolume.radius=15600;
   }};
 scene.primitives.add({update(frame){if(boss.visible&&cmd&&frame.passes.render){
     if(!islandEnabled){frame.commandList.push(...cmd.commands);return}
     boss.streets.damage.mask.sync(C,scene.context);
     const [inside,depth,skin]=cmd.commands;
     if(rider){
       const list=frame.commandList;
       for(const p of cmd.nearby)p.submit(rider,list);
       list.push(inside);
       cmd.gardens.draw(list,station,distance,rider,streetView(C,boss,frame));
       list.push(depth,skin);
       if(cmd.props[2])list.push(cmd.props[2]);
       cmd.drawRooms(rider,boss.streets.homes,list);
       cmd.drawDebris(list);
       return;
     }
     frame.commandList.push(inside);
     const cityRange=Math.hypot(distance,Math.max(0,Math.abs(station-4300)-1300));
     if(cityRange<5800)frame.commandList.push(cmd.props[0]);
     if(cityRange<2100)frame.commandList.push(cmd.props[1]);
     if(!(active?.dissolve>.56))cmd.gardens.draw(frame.commandList,station,distance);
     frame.commandList.push(depth,skin);
     if(cityRange<2100&&cmd.props[2])frame.commandList.push(cmd.props[2]);
   }},
   isDestroyed:()=>disposed,destroy(){disposed=true;effects.destroy();ink?.destroy();sheet.destroy();cmd?.destroy();}});
 return boss;
}
