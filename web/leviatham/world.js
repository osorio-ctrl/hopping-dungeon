import {ground as groundProbe} from './chart.js';
import {clearance,altitude} from './levels.js';
import {hullBatches} from './voxelHull.js';
import {localPoint,contact as hullContact} from './traversal.js';
import {obstacleHeader,apertureMap} from '../mage/visibility.js';
import {chooseAttack,sheltered} from './tactics.js';
import {changeArena,arsenal,ramContact,start,steer,resolve,encounter,travel,stepArena,advance,clearArena,geo} from './battle.js';
import {phenomena} from './phenomena.js';
import {scarShader} from './scars.js';
import {foliageStencil} from '../mage/visibility.js';
import {streetGlass} from './streets.js';
import {glazing,surfaceLight} from './glazing.js';
import {streetView,streetBlocks} from './streetView.js';
import {streetMap,streetFrame,passengerSpine,courseVector} from './footing.js';
import {collideHull,deflect} from './collision.js';
import {leviathamGrid} from '../combat/volume.js';
import {cutSheet,cutGLSL} from '../combat/skin.js';
import {crown} from './v7/crown.js';
import {hullIndex} from './impact.js';
import {bindBody,bodyFrame,contact,damage,mend,mobility} from '../combat/injury.js';
import {offset} from '../magic/coordinates.js';
import {shadowPass} from './shadow.js';
import {inkSurface} from './inkSurface.js';
import {gardenGlobe} from './landRenderer.js';
import {gazeAt,moveIris,toWhaleFrame} from './gaze.js';
import {size as preySize} from '../moth/range.js';
import {migratingSpine,count} from './motion.js';
import {organs,fins,lighting} from './appearance.js';
import {jawShader,jawPoint} from './jaw.js';
import {shadeHeader,shadeSource,shadeMap} from '../mage/shadows.js';
import {loadDorsal} from './wild.js';
import {build} from './geometry.js';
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
 if(layer==4){
   light*=1.+contraction*.39;
   if(visitor.x>0.&&visitor.y<860.)light+=vec3(.31,.038,.055)*(.58+contraction);
 }
 if(layer==1)light+=vec3(.015,.136,.159)*fres;
 edges=corner*(1.-abs(faceNormal));
 float alpha=layer==1?.46:1.;
 ${surfaceLight}
 if(layer==6||layer>=14){
   float ripple=.5+.5*sin(.004*x+clock*5.+p.z*.003);
   light+=vec3(.025,.41,.96)*combatGlow.y*(.13+.5*ripple)*(layer==16||layer==18?1.6:.52);
 }
 deckFromEye=mat3(czm_model)*orient*v;
 cityPoint=p;
 if(layer==22)light=pigment.rgb*1.38+vec3(.14);
 paint=vec4(light,alpha);
 deckHeight=p.y;deckLayer=layer;
 gl_Position=czm_modelViewProjection*vec4(offset,1.);
 #endif
}`;
const fragment=`
${obstacleHeader}
in vec4 paint;
in vec3 edges;
in float deckHeight;
${shadeHeader}
${shadeSource}
in vec3 cityPoint,deckFromEye;
${scarShader}
flat in int deckLayer;
uniform bool furniture;
uniform float cabinClearance;
uniform vec3 visitor;
uniform float dissolve;
void main(){
 if(dissolve>0.){
   vec3 cell=floor(cityPoint/65.);
   float fleck=fract(sin(dot(cell,vec3(9.14,78.65,28.17)))*1148.17);
   float mask=.53*clamp(cityPoint.x/14400.,0.,1.)+.19*fleck+.14+.13*sin(dot(cell,vec3(.18,.22,.13)));
   if(mask<dissolve)discard;
   if(mask-dissolve<.048){out_FragColor=vec4(.14,.84,1.,1.);return;}
 }
 if(cabinClearance>0.&&distance(cityPoint,visitor)<cabinClearance)discard;
 bool cityLayer=deckLayer==6||(deckLayer>=14&&deckLayer<=20);
 if(cityLayer&&missingCity(cityPoint))discard;
 if(cityLayer&&(visitor.x<=0.||deckHeight>visitor.y+.08)&&hdForeground(mageWindow))discard;
 vec3 px=(1.-abs(edges))/max(fwidth(edges),vec3(.0001));
 float e=min(min(px.x,px.y),px.z);
 out_FragColor=vec4(paint.rgb*groundShadow(deckFromEye)*(.84+.16*smoothstep(.0,1.1,e)),paint.a);
}`;
function buffers(C,scene,model,uniformMap){
 const cube=[],inside=[],skin=[],street=[],trim=[],panes=[];
 const visitor=new C.Cartesian3(-20000,0,0);
 Object.assign(uniformMap,apertureMap(scene),shadeMap(scene.globe.material.uniforms));
 uniformMap.visitor=()=>visitor;
 uniformMap.furniture=()=>false;
 uniformMap.cabinClearance=()=>0;
 for(let n=0;n<3;n++)for(const s of [-1,1]){
   for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
     const p=[0,0,0],normal=[0,0,0];
     normal[n]=p[n]=s;p[(n+1)%3]=a*s;p[(n+2)%3]=b;
     cube.push(...p,...normal);
   }
 }
 // The atlas and all streets/landmarks share the bestiary's source.
 // Street details are submitted only after boarding.
 for(const {layer,lod,values:v} of hullBatches(model)){
   if(lod&&layer!==6)continue;
   const data=layer===1?skin:lod===2?trim:layer===6?street:inside;
   for(let i=0;i<v.length;i+=18){
     if(layer===0&&Math.max(Math.abs(v[i+3]),Math.abs(v[i+7]),Math.abs(v[i+11]))<13)continue;
     if(layer===6&&((Math.round(v[i+12]*255)<<16)|(Math.round(v[i+13]*255)<<8)|Math.round(v[i+14]*255))===streetGlass){
       for(let k=0;k<18;k++)panes.push(v[i+k]);
       panes.push(18);continue;
     }
     for(let k=0;k<18;k++)data.push(v[i+k]);
     data.push(layer);
   }
 }
 const {context}=scene;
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
 const props=[street,trim].map(data=>data.length?pass(mesh(data),data.length/19):null);
 if(panes.length)props.push(pass(mesh(panes),panes.length/19,{depthMask:false,blending:C.BlendingState.ALPHA_BLEND}));
 // Keep the exterior buffers intact for free flight. Only refresh nearby
 // street furniture after the player crosses a neighbourhood boundary.
 const nearby=[street,trim].filter(data=>data.length).map((data,i)=>{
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
 const commands=[
   pass(solid,inside.length/19),
   pass(shell,skin.length/19,{colorMask:{red:false,green:false,blue:false,alpha:false}}),
   pass(shell,skin.length/19,{depthTest:{enabled:true,func:C.DepthFunction.EQUAL},
     depthMask:false,blending:C.BlendingState.ALPHA_BLEND}),
   // Viewed from the cavity, the actual hull must occlude the exterior.
   pass(shell,skin.length/19,{cull:{enabled:false}})
 ];
 // Reuse the existing interior and lining buffers with the frozen spine.
 // A local clearance avoids intersecting the camera inside solid organs.
 const eye=new C.Cartesian3();
 let radius=0;
 const anatomy=[commands[0],commands[3]].map(command=>{
   const copy=C.DrawCommand.shallowClone(command);
   copy.uniformMap={...uniformMap,visitor:()=>eye,cabinClearance:()=>radius,
     clock:()=>0,beat:()=>0,dissolve:()=>0,mantle:()=>0};
   return copy;
 });
 function drawAnatomy(list,q){
   C.Cartesian3.fromElements(q.x,q.y,q.z,eye);
   radius=Math.max(48,(q.arm||0)+18);
   list.push(...anatomy);
 }
 // Keep structural cutaways, stencil-writing props and glass in draw order.
 const rooms=[0,1,2].map(i=>({data:new Float32Array(19*1024),size:0,capacity:0}));
 let last=[Infinity,Infinity,Infinity];
 function drawRooms(q,homes,list){
   C.Cartesian3.fromElements(q?.x??-20000,q?.y??0,q?.z??0,visitor);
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
 const gardens=gardenGlobe(C,context,model,uniformMap,modelMatrix,boundingVolume,scene);
 const shadow=shadowPass(C,context,{source:vertex,attributes,draws:commands.slice(0,2)},gardens.island);
 return {commands,props,nearby,drawAnatomy,drawRooms,drawDebris,gardens,shadow,boundingVolume,modelMatrix,destroy(){model.damage.mask.destroy();debris.vertexArray.destroy();shadow.destroy();for(const r of rooms)r.cmd?.vertexArray.destroy();for(const p of nearby)p.cmd.vertexArray.destroy();for(const p of props)p?.vertexArray.destroy();gardens.destroy();solid.destroy();shell.destroy();shaderProgram.destroy()}};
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
 let active,pending,cooldown=0,previewing=false;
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
 let drawFluid=false,observer,boardingPoint,delta=0;
 let station,distance,exterior,descent,cmd,loading,populate,visible=false,beat=0,clock=0,disposed=false,utc=0,attention=0;
 const ink=inkSurface(C,scene),sheet=cutSheet(C,scene.context,1,128,96);
 let grid,hull,lastMs,lag=0,rider,shadowTime=-Infinity,shadowTexture;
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

 function injure(h,power){
   if(power>0&&!previewing)boss.provoked=true;
   if(damage(boss,h,power,[0,0,24])){
     boss.dead=true;boss.pose.stage='Corazón arrancado';visible=false;ink.hide();boss.crest=0;
   }
   return true;
 }
 function initialise(){
     if(!cmd){
       const model=typeof populate==='function'?build(populate):populate;
       boss.streets=streetMap(model,crown);grid=leviathamGrid({...model,batches:hullBatches(model)});
       model.damage=boss.streets.damage;
       hull=hullIndex(model,grid);
       const chart=boss.streets.chart;
       if(chart){
         chart.missing=(row,z)=>boss.wound?.holes.has(grid.key(row.x,z<0?-row.z:row.z,row.y));
         chart.town.mask=model.damage.mask;
         scene.dorsalCity=chart.town;
       }
       model.damage.setPosition((x,y,z)=>boss.spine&&streetFrame(boss.spine,x,y,z).pos);
       model.damage.setSea((x,z)=>{
         if(!boss.spine||boss.pose.z>2500)return -Infinity;
         const f=streetFrame(boss.spine,x,0,z);
         const up=courseVector(boss.pose,f.Y)[2];
         return up>.15?(-boss.pose.z-courseVector(boss.pose,f.pos)[2])/up:-Infinity;
       });
       cmd=buffers(C,scene,model,{
         ...model.damage.mask.uniforms,
         combatGlow:()=>glow,dissolve:()=>active?.dissolve||0,mantle:()=>active?.id==='ram'?active.charge:0,whaleCuts:()=>sheet.texture,wounded:()=>boss.wound?1:0,riverSlopes:water.riverSlopes,rippleStrength:water.rippleStrength,course:()=>course,gaze:()=>gaze,beat:()=>beat,clock:()=>clock,deckAltitude:()=>boss.pose.z,centres:()=>centres,tangents:()=>tangents,dorsals:()=>dorsals});
     }
 }
 let warm=false;
 async function prepareDorsal(){
   if(typeof Worker==='undefined'||globalThis.HD_FILES)return loadDorsal();
   let worker,timer;
   try{
     const model=await new Promise((resolve,reject)=>{
       worker=new Worker(new URL('../leviathan-worker.js?v=171',import.meta.url),{type:'module'});
       timer=setTimeout(()=>reject(Error('Tiempo de carga del lomo agotado')),18000);
       worker.onmessage=({data})=>data.model?resolve(data.model):reject(Error(data.error));
       worker.onerror=e=>reject(Error(e.message));
       worker.onmessageerror=()=>reject(Error('Datos del lomo no válidos'));
     });
     const valley=model.landscape.find(s=>s.name.startsWith('Valle'));
     model.floor=model.city.pavement=groundProbe(valley.mesh);
     return model;
   }catch(e){
     console.warn('Preparando el lomo en el hilo principal',e);
     return loadDorsal();
   }finally{clearTimeout(timer);worker?.terminate()}
 }
 async function prepare(){
   if(cmd||disposed)return;
   loading??=prepareDorsal().then(make=>{populate=make});
   try{
     await loading;
     if(disposed||!populate)return;
     initialise();
     warm=true;
   }catch(e){loading=null;throw e}
 }
 const boss={prepare,pose:null,tracking:false,arena,get previewing(){return previewing},get visible(){return visible&&!boss.pass?.inspect&&!(active?.dissolve>.97)},get utc(){return utc},
   get battle(){return active},get frozen(){return !!active?.stun&&(active.preview||active.age<.55)},
   get slowdown(){return active?.shock>.05?.45:1},
   preview(id){if(arsenal.some(row=>row[0]===id)){reset();previewing=true;pending=id}},
   startPass(pass){
     reset();boss.pass=pass;pass.restore=env.field.earth.sandbox();
     pass.saved=boss.wound;delete boss.wound;boss.probeIn=0;
   },
   cancelPreview(){
     if(boss.pass){
       boss.pass.restore();boss.wound=boss.pass.saved;boss.pass=null;boss.probeIn=0;reset();
     }
     if(previewing)reset();
   },
   castShadow(u,v,l,origin){
     C.Cartesian4.fromElements(centre.x*.001,centre.y*.001,centre.z*.001,0,origin);
     // Reuse the light-space depths between updates. Keep their world
     // origin moving with the spine, even during a high-speed dive.
     const town=!!rider?.placed&&!rider.wall&&!rider.flank&&!rider.escort&&!rider.v7;
     if(!rider||!shadowTexture||cmd.shadowTown!==town||Math.abs(utc-shadowTime)>=125){
       shadowTexture=cmd.shadow.draw(inverse,u,v,l,town);shadowTime=utc;cmd.shadowTown=town;
     }
     return shadowTexture;
   },
   grapple(q,r,deck){
     if(!hull||!boss.spine||!visible||boss.dead)return;
     let p;
     if(deck)p={x:q.x,y:q.z,z:-q.y};
     else{
       if(Math.abs(boss.pose.z-q.z)>16500||Math.hypot(...offset(boss.pose,q))>16500)return;
       C.Cartesian3.fromDegrees(q.lon,q.lat,q.z,C.Ellipsoid.WGS84,target);
       C.Matrix4.multiplyByPoint(inverse,target,target);
       p=localPoint(boss.spine,toWhaleFrame(target,course),streetFrame);
     }
     if(!p)return;
     const cell=hull(p.x,p.y,p.z,r,boss.wound?.holes);
     const chart=boss.streets.chart;
     const floor=chart?.groundAt(p.x,p.z);
     if(!cell&&(deck||!floor?.terrain||p.y>floor.height+r||p.y<floor.base-r))return;
     return {actor:boss,whale:true,size:6,speed:()=>105,point(){
       if(!boss.spine||boss.dead||cell&&boss.wound?.holes.has(cell.id))return;
       if(deck)return q;
       const v=courseVector(boss.pose,streetFrame(boss.spine,p.x,p.y,p.z).pos);
       C.Matrix4.multiplyByPoint(boss.chart,C.Cartesian3.fromArray(v),target);
       const c=C.Cartographic.fromCartesian(target);
       return {lon:c.longitude*180/Math.PI,lat:c.latitude*180/Math.PI,z:c.height};
     },board(){
       if(deck)return;
       const y=chart.groundAt(p.x,p.z).height;
       if(Number.isFinite(y)&&Math.abs(p.y-y)<4)return {...p,y};
       const flank=Math.sign(p.z)||1,z=chart.side(p.x,p.y,flank);
       if(z)return {...p,flank,z:flank*(z+.45)};
     }};
   },
   // Transform the tip into the current skin pose. The anatomical
   // damage lattice is much coarser than the visible shell.
   hitFlight(q,r,power){
     if(!hull||!boss.spine||!boss.visible||boss.dead||
        Math.abs(boss.pose.z-q.z)>16500||Math.hypot(...offset(boss.pose,q))>16500)return false;
     C.Cartesian3.fromDegrees(q.lon,q.lat,q.z,C.Ellipsoid.WGS84,target);
     C.Matrix4.multiplyByPoint(inverse,target,target);
     const p=localPoint(boss.spine,toWhaleFrame(target,course),streetFrame);
     return !!p&&boss.hitDeck(p.x,p.y,p.z,r,power);
   },
   hitDeck(x,y,z,r,power){
     if(!visible||!hull||boss.dead)return false;
     const cell=hull(x,y,z,r,boss.wound?.holes,clock);
     return cell?injure({cell,frame:bodyFrame(boss)},power):false;
   },
   hit(q,r,power,path,cache){
     if(!visible||!grid||boss.dead||Math.abs(q.z-boss.pose.z)>16500||Math.hypot(...offset(boss.pose,q))>16500)return false;
     const h=contact(boss,q,r,path,cache);
     if(!h)return false;
     return injure(h,power);
   },
   receive(q,m,u,v){
     if(!visible||!cmd||!boss.pose||!m)return false;
     C.Cartesian3.fromDegrees(q.lon,q.lat,0,C.Ellipsoid.WGS84,target);
     C.Matrix4.multiplyByPoint(inverse,target,target);
     const [x,,z]=toWhaleFrame(target,course);
     return cmd.gardens.flow.receive(x,z,m,-u*course.x-v*course.y,v*course.x-u*course.y);
   },
   followJourney(point){
     // The visual anchor of the underground atlas stays fixed. Its actual
     // position on Earth advances independently until the lift opens.
     boss.journey=point;lastMs=point.utc+lag;utc=point.utc;
   },
   get journeyLag(){return lag},
   locate(ms,player,dt=0,watch=false){
     boss.journey=null;
     effects.clear();
     if(boss.pass&&!watch)boss.cancelPreview();
     if(boss.dead){reset();return}
     if(boss.pass?.inspect){lastMs=ms;return}
     const elapsed=ms-lastMs;
     if(boss.stiffUntil>performance.now()&&elapsed>0&&elapsed<2000&&boss.pose){
       lag+=elapsed;lastMs=ms;return;
     }
     if(elapsed>0&&elapsed<2000)lag+=elapsed*(1-mobility(boss));
     lastMs=ms;utc=ms-lag;boss.pose=migration(utc);
     const p=boss.pose;
     boss.pass?.approach(p,dt,!!cmd);
     cooldown=Math.max(0,cooldown-dt);
     const live=player&&!watch&&!player.dead&&Number.isFinite(player.walkZ)&&boss.provoked;
     if(!live&&!previewing&&(!player||player.dead||watch))boss.provoked=false;
     if(previewing?!watch:!live&&(active||arena.entities.length))reset(!previewing&&!watch);
     // A spectator time skip is a different sample of the global journey.
     if(arena.run&&(elapsed<0||elapsed>2000))reset();
     stepArena(arena,dt);
     const safe=live&&sheltered(player,boss.approach);
     if(live&&changeArena(arena,active,player.deck?'aboard':safe?'hull':'world')){
       active=null;cooldown=2.6;
     }
     const position=arena.run?{...p,...geo(p,arena.offset)}:p;
     if(cmd&&pending&&watch){
       active=start(pending,p,null,true,arena);pending=null;
       const bed=env.surface(active.target);
       active.target.z=bed.wet?Math.max(bed.z-bed.depth+2,Math.min(bed.z,p.z)):bed.z+2;
     }else if(cmd&&!active&&!cooldown&&live&&(player.deck||Math.hypot(...offset(position,player),position.z-player.walkZ)<18000)){
       const id=chooseAttack(arena,position,player,safe);
       active=start(id,position,{lon:player.lon,lat:player.lat,z:player.walkZ},false,arena);
       active.sheltered=safe;
     }
     if(active&&!steer(active,p,player,dt)){cooldown=active.preview?1.15:active.sheltered?4.5:3.2;active=null}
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
   drawWater(sky,time,body){
     if(!drawFluid||!rider?.placed||rider.wall||rider.flank||rider.escort||rider.v7?.room)return;
     const {flow,fade,sea}=cmd.gardens;
     C.Matrix4.multiplyByPoint(inverse,scene.camera.positionWC,target);
     const eye=toWhaleFrame(target,course);
     const opacity=fade.update(boss.spine,eye,observer,!!boardingPoint,delta);
     const vector=v=>toWhaleFrame(C.Matrix4.multiplyByPointAsVector(inverse,v,target),course);
     const near=rider.v7?{x:rider.x,z:rider.z,y:rider.v7.chart.surface(rider.x,rider.z)}:fade.nearest;
     if(rider.v7&&!Number.isFinite(near.y)){
       for(const d of [2,5,9,18,32])for(const [a,b] of [[d,0],[-d,0],[0,d],[0,-d]]){
         const y=rider.v7.chart.surface(rider.x+a,rider.z+b);
         if(Number.isFinite(y)&&!Number.isFinite(near.y))Object.assign(near,{x:rider.x+a,z:rider.z+b,y});
       }
     }
       if(sky&&(near&&(!rider.v7||Number.isFinite(near.y))&&!scene.diveDepth||Number.isFinite(rider?.lake))){
       const [u,v]=water.info?.wind||[0,0];
       sea.update(boss.spine,eye,near,time,boss.pose,{u,v},vector,sky.solarDisk,sky.lunarDisk,rider,body);
     }
     flow.stats.deckOpacity=opacity;
     flow.stats.localSea=sea.active;
     flow.stats.lakeAir=sea.airCount;
     if(!rider.v7&&(opacity>0||flow.parts.length))ink.draw(flow,course,cmd.modelMatrix,!!rider,opacity);
   },
   draw(player,dt){
     if(boss.stiffUntil>performance.now())dt=0;
     rider=player?.deck;boss.touch=null;
     if(rider?.v7&&scene.level==='inside'&&cmd&&boss.spine){
       // The atlas uses the last stationary transform as a coordinate system.
       // Only its own local terrain and rooms advance between connections.
       station=rider.x;distance=player.range;delta=dt;
       visible=false;drawFluid=false;boss.crest=0;
       ink.hide();cmd?.gardens.sea.hide();
       return;
     }
     const previous=boss.approach;boss.approach=null;
     drawFluid=false;ink.hide();cmd?.gardens.sea.hide();boss.spine=null;
     if(cmd)cmd.gardens.flow.stats.surfaceParticles=0;
     boss.crest=0;
     if(boss.dead||boss.pass?.inspect)return;
     mend(boss,dt);
     const p=boss.pose;
     C.Cartesian3.fromDegrees(p.lon,p.lat,p.z,C.Ellipsoid.WGS84,centre);
     const range=C.Cartesian3.distance(scene.camera.positionWC,centre);
     const wasVisible=visible;
     visible=!!player?.deck||range<370000;
     if(!visible)return;
     if(!cmd&&range>56000&&!active&&!boss.tracking&&!rider){
       const {camera}=scene;
       const volume=camera.frustum.computeCullingVolume(camera.positionWC,camera.directionWC,camera.upWC);
       if(volume.computeVisibility(new C.BoundingSphere(centre,15600))===C.Intersect.OUTSIDE){
         visible=false;return;
       }
     }
     if(!cmd&&!populate){
       if(!loading)loading=prepareDorsal().then(make=>{populate=make}).catch(error=>{
         console.error('Leviatham · No se pudo cargar el valle',error);
         setTimeout(()=>{loading=null},10000);
       });
       return;
     }
     initialise();
     if(boss.wound)sheet.sync(boss.wound);
     C.Cartesian4.fromElements(Math.sin(p.heading),Math.cos(p.heading),Math.sin(p.pitch),Math.cos(p.pitch),course);
     beat=p.beat;
     clock=(utc%86400000)*.001;
     const wave=solve(beat,p.pitch,p);
     // Summons, traffic and the rider share this frame even during a roll.
     const spine=boss.spine=rider?passengerSpine(wave,rider.x,localSpine):wave;
     env.deckChart=boss.streets.chart;
     env.deckUp=rider&&courseVector(p,streetFrame(spine,rider.x,0,0).Y);
     env.onDeck=rider?([x,north,y])=>geo(p,courseVector(p,streetFrame(spine,x,y,-north).pos)):null;
     env.air=player?.air;env.spirits=env.field.spirits;
     if(active)resolve(active,p,wave,player,dt,env);
     const funnel=advance(arena,previewing?null:player,dt,env);
     const storm=env.squall;
     const source=funnel?.at||p;
     const power=funnel?.power??(active?.id==='veil'?0:active?.charge||0);
     Object.assign(storm,{lon:source.lon,lat:source.lat,strength:previewing||rider?0:power,vortex:!!funnel,
       column:funnel?{x:0,y:0,spin:funnel.spin,lift:18,core:funnel.core}:null});
     cmd.gardens.flow.force=funnel&&Math.hypot(...offset(p,funnel.at))<4200?
       {id:'vortex',f:power,beam:[],heading:p.heading,z:p.z,beat}:null;
     attach(wave,p);
     const ramming=active?.id==='ram'&&active.strength>.05&&!active.collided;
     if((scene.level!=='back'||ramming||active)&&(!previewing||ramming)&&wasVisible&&dt>0&&(!boss.pass||boss.pass.age>2)){
       const hit=collideHull(boss,p,env,dt,ramming,previewing);
       if(hit&&ramming){
         const at={...hit.q,z:hit.z??hit.q.z};
         if(ramContact(active,at,hit.wet)&&!previewing)env.impact?.(at,'ram',!!hit.wet,1);
       }
       if(hit&&!hit.glance){
         if(hit.fatal){boss.dead=true;visible=false;ink.hide();boss.crest=0;return}
         deflect(arena,p,hit);
         boss.pass?.report(hit,env.field.earth.delta(hit.q));
         sheet.sync(boss.wound);
       }
     }
     if(range<56000||player?.deck){
       const air=player?.air;
       const [u,v]=air?[air.u,air.v]:water.info?.wind||[0,0];
       if(scene.level!=='back'||active||Math.abs(p.z)<2600)cmd.gardens.flow.update(dt,spine,p,[-u*course.x-v*course.y,v*course.x-u*course.y]);
       cmd.gardens.cars?.update(dt,spine,p,rider&&streetFrame(spine,rider.x,rider.y,rider.z).pos);
       boss.traffic=cmd.gardens.cars?.stats;
       boss.cars=scene.roadCars=cmd.gardens.cars?.cars;
       scene.roadSurface=boss.streets;
       if(rider?.vehicle&&boss.cars?.includes(rider.vehicle)&&rider.vehicle.state==='road'){
         const c=rider.vehicle;
         Object.assign(rider,{x:c.x,y:c.y,z:c.z,travel:Math.atan2(c.fx,-c.fz)});
         player.travel=rider.travel;
       }
       boss.hydraulics=cmd.gardens.flow.stats;
       // The same river stays visible while travelling on the whale.
       // Keep bulk physics for impacts, but skip the passenger SPH refinement.
       boss.hydraulics.surfaceParticles=0;
     }
     for(let i=0;i<count;i++){
       C.Cartesian3.fromArray(spine,i*16,tangents[i]);
       C.Cartesian3.fromArray(spine,i*16+4,dorsals[i]);
       C.Cartesian3.fromArray(spine,i*16+12,centres[i]);
     }
     C.Transforms.eastNorthUpToFixedFrame(centre,C.Ellipsoid.WGS84,cmd.modelMatrix);
     boss.chart=cmd.modelMatrix;
     effects.draw(active,p,boss.chart,arena,wave,env.cinema);
     C.Matrix4.inverseTransformation(cmd.modelMatrix,inverse);
     C.Matrix4.multiplyByPoint(inverse,scene.camera.positionWC,target);
     const [along,up,side]=toWhaleFrame(target,course);
     if(range<56000||player?.deck){
       const level=scene.level==='back'?0:cmd.gardens.flow.seaAt(along,side)[0];
       if(Math.abs(level)>=.2)boss.crest=level;
       if(rider){
         const [a,b,d]=streetFrame(spine,rider.x,rider.y,rider.z).pos;
         // A simulated trough cannot remove the underlying globe ocean.
         rider.seaLevel=scene.level==='back'?0:Math.max(0,cmd.gardens.flow.seaAt(a*course.w+b*course.z,d)[0]);
       }
     }
     // A low fly-by should see the same hills as a passenger. Resolve
     // the camera against the bent spine, independently of player contact.
     exterior=descent=undefined;
     if(!rider&&range<18000){
       const eye=localPoint(spine,[along,up,side],streetFrame);
       if(eye&&Math.abs(eye.z)<2350){
         const bed=boss.streets.chart?.elevation(eye.x,eye.z);
         const clearance=eye.y-(bed||780);
         if(clearance>=0&&clearance<1600)exterior={...eye,clearance};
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
     observer=toWhaleFrame(target,course);
     if(player&&!rider&&!player.dead&&!player.free&&(!player.scout||player.scout.seated)&&!player.map&&range<20000&&boss.streets.chart){
       const mount=player.scout?.giant;
       let local=localPoint(spine,observer,streetFrame);
       if(mount){
         const a=player.scout;
         C.Cartesian3.fromDegrees(a.lon,a.lat,a.altitude,C.Ellipsoid.WGS84,target);
         C.Matrix4.multiplyByPoint(inverse,target,target);
         local=localPoint(spine,toWhaleFrame(target,course),streetFrame);
         if(local)local.y+=1.4-(mount.rabbit?0:13*preySize(mount));
       }
       if(local){
         local.y+=(player.body?.lift||0)-1.4;
         // Use the feet of the ridden animal, not the rider's head.
         if(!player.scout?.approach||player.scout.approach.ready)
           boss.touch=hullContact(boss.streets.chart,local,player.scout?.approach?null:previous);
         const height=altitude(p,spine,local);
         if(mount&&!mount.rabbit&&boss.touch){
           const dry=clearance(height,boss.lastFlightHeight,dt);
           if(dry<2||boss.touch.flank){
             boss.touch=null;
             if(dry<2&&player.scout)player.scout.landing=false;
           }
         }
         if(!mount&&player.body?.swimming&&height<0){
           const bed=boss.streets.chart.groundAt(local.x,local.z);
           const gap=local.y-bed.height;
           if(gap>=0&&gap<6&&bed.terrain&&!bed.opening)
             boss.touch={...local,swimOffset:gap,submerged:true};
         }
         boss.lastFlightHeight=mount?height:undefined;
         boss.approach=local;
         // Stream the landing meadow before the rider transfers to the deck.
         // The opaque anatomy would otherwise show through the entire descent.
         const site=player.scout?.approach?.site;
         if(mount&&!mount.rabbit&&site&&Math.hypot(local.x-site.x,local.z-site.z)<850&&local.y>site.y-2)
           descent={x:site.x,z:site.z,clearance:Math.max(0,local.y-site.y)};
       }
     }
     // Keep collision coordinates untouched while the eyes alternate
     // between the traveller and a neutral gaze during migration.
     const present=player&&!player.dead&&!player.map&&!player.free&&(!player.scout||player.scout.seated)&&
       Math.hypot(target.x,target.y,target.z)<15500;
     attention=present?(attention+dt)%11:0;
     if(!player||present&&(active||attention<4.7||attention>6.1&&attention<7.4))
       gazeAt(wave,observer,offsets,wasVisible?dt:Infinity);
     else for(let i=0;i<4;i++)offsets[i]*=Math.exp(-dt*3.3);
     // Boarding holds the fade even when zoomed out. Also check the actual
     // camera and player against the moving water when nobody is aboard.
     if(!boss.approach)boss.lastFlightHeight=undefined;
     if(rider)boardingPoint=rider;
     else if(boardingPoint){
       const {x,y,z}=boardingPoint;
       const [a,b,d]=streetFrame(spine,x,y,z).pos;
       if(!player||Math.hypot(observer[0]-a,observer[1]-b,observer[2]-d)>=128)boardingPoint=null;
     }
     if(!player)observer=null;
     delta=dt;
     drawFluid=!!rider||range<56000&&!(active?.dissolve>.56);
     C.Cartesian4.fromArray(offsets,0,gaze);
     C.Cartesian3.clone(centre,cmd.boundingVolume.center);cmd.boundingVolume.radius=15600;
   }};
 scene.primitives.add({update(frame){
   if(warm&&cmd&&frame.passes.render){
     warm=false;
     for(const draw of [cmd.commands[0],cmd.gardens.island.draws[0],...cmd.gardens.warmup()]){
       if(!draw)continue;
       const variant=C.DerivedCommand?.createLogDepthCommand?.(draw,scene.context)?.command;
       // Compile without submitting uniforms before the first texture exists.
       void (variant||draw).shaderProgram.vertexAttributes;
     }
   }
   if(rider?.v7&&!rider.v7.hub&&scene.level==='inside'&&cmd&&frame.passes.render){
     const v=rider.v7;
     if(!v.room&&!v.cut){
       boss.streets.damage.mask.sync(C,scene.context);
       cmd.drawAnatomy(frame.commandList,rider);
     }
     if(!v.between&&!v.room&&!v.cave&&(!v.route||v.route.kind==='Puente')&&(!v.ride||!v.cut))
       {
          const V=C.Cartesian3,sphere=new C.BoundingSphere();
          const visible=(x,y,z,r)=>{
            V.fromElements(x-rider.x,rider.z-z,y-rider.y-rider.treeLift,sphere.center);
            C.Matrix4.multiplyByPoint(rider.frame,sphere.center,sphere.center);sphere.radius=r;
            return frame.cullingVolume.computeVisibility(sphere)!==C.Intersect.OUTSIDE;
          };
          cmd.gardens.draw(frame.commandList,station,distance,rider,visible,null,delta);
        }
     return;
   }
   if(boss.visible&&cmd&&frame.passes.render){
     if(!rider&&frame.cullingVolume.computeVisibility(cmd.boundingVolume)===C.Intersect.OUTSIDE)return;
     boss.streets.damage.mask.sync(C,scene.context);
     const [inside,depth,skin,lining]=cmd.commands;
     if(rider?.placed&&(!rider.wall||rider.wall.deck)&&!rider.flank&&!rider.escort){
       const list=frame.commandList;
       if(rider.inside||rider.v7&&!rider.v7.dorsal)list.push(lining);
       if(rider.subcity&&!rider.v7){
         list.push(inside);
         cmd.gardens.draw(list,station,distance,{...rider,v7:rider.subcity},streetView(C,boss,frame),null,delta);
         return;
       }
       if(rider.v7){
         if(!rider.v7.room&&!rider.v7.cave&&(!rider.v7.route||rider.v7.route.kind==='Puente')&&(!rider.v7.ride||!rider.v7.cut)){
           list.push(inside);
           cmd.gardens.draw(list,station,distance,rider,streetView(C,boss,frame),null,delta);
         }
         return;
       }
       for(const p of cmd.nearby)p.submit(rider,list);
       const exteriorVisible=scene.level!=='back'||distance>450||!!active;
       if(exteriorVisible)list.push(inside);
       cmd.gardens.draw(list,station,distance,rider,streetView(C,boss,frame),null,delta);
       if(exteriorVisible)list.push(depth,skin);
       if(cmd.props[2])list.push(cmd.props[2]);
       cmd.drawRooms(rider,boss.streets.homes,list);
       cmd.drawDebris(list);
       return;
     }
     cmd.drawRooms(null,null,frame.commandList);
     frame.commandList.push(inside);
     if(descent){
       cmd.gardens.draw(frame.commandList,descent.x,descent.clearance,null,streetView(C,boss,frame),descent,delta);
     }
     frame.commandList.push(depth,skin);
   }},
   isDestroyed:()=>disposed,destroy(){disposed=true;effects.destroy();ink.destroy();sheet.destroy();cmd?.destroy();}});
 return boss;
}
