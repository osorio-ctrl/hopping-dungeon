import {landing} from './station.js';
import {walkMoth} from '../moth/deck.js';
import {zoomBlend} from '../world.js';
import {londonDeck} from './londonDeck.js';
import {townEnabled} from './townSwitch.js';
import {dorsal,meadowPitch} from './voxelHull.js';
import {pad,trim,climb} from './traversal.js';
import {swimDepth,chest} from '../mage/wading.js';
import {add,mul,cross,unit} from './geometry.js';
import {cityDamage} from './damage.js';
import {interiors} from './interiors.js';
import {front} from './homes.js';
import {advance} from '../mage/motion.js';

const {sin,cos,min,max,abs,hypot,floor}=Math;
const metre=6371000*Math.PI/180;
const key=(x,z)=>floor(x/24)*256+floor(z/24);

// Same normalised triad and 200 m knots as landMaterial. The street's
// east/north/up directions are X, -Z, Y in the whale's chart.
export function streetFrame(chain,x,y,z){
 const n=min(71,max(0,floor(x/200))),i=n*16,f=x/200-n;
 const mix=k=>[0,1,2].map(j=>chain[i+k+j]*(1-f)+chain[i+16+k+j]*f);
 const X=unit(mix(0)),Z=unit(cross(X,mix(4))),Y=cross(Z,X);
 return {pos:add(add(mix(12),Y,y),Z,z),X,Y,Z,x};
}
// The deck is over a kilometre from the spine. Interpolating the roll
// independently at each corner of a house sweeps it across a stationary
// camera. Extend the passenger's tangent over the neighbourhood, then
// blend back to the travelling wave. Never edit the simulation's knots.
export function passengerSpine(source,x,out){
 const {pos,X,Y,Z}=streetFrame(source,x,0,0);
 out.set(source);
 for(let i=0;i<source.length;i+=16){
   const dx=i/16*200-x;
   const t=min(1,max(0,(abs(dx)-320)/600));
   if(t===1)continue;
   const weight=1-t*t*(3-2*t);
   for(let k=0;k<3;k++){
     const j=i+k;
     out[j]+=(X[k]-source[j])*weight;
     out[j+4]+=(Y[k]-source[j+4])*weight;
     out[j+8]+=(Z[k]-source[j+8])*weight;
     out[j+12]+=(pos[k]+dx*X[k]-source[j+12])*weight;
   }
 }
 return out;
}

export function courseVector(p,[x,y,z]){
 const back=x*cos(p.pitch)+y*sin(p.pitch),u=sin(p.heading),v=cos(p.heading);
 return [-u*back-v*z,-v*back+u*z,y*cos(p.pitch)-x*sin(p.pitch)];
}

// The same bridge slabs, pavements and railings the renderer instances.
// Keep overhead spans separate so the player can pass through an arch.
export function streetMap(model,makeTown=londonDeck){
 const chart=dorsal(model);
 if(chart){
  chart.town=makeTown(chart);
  chart.atlasBatches=model.batches.filter(b=>[1,2,3,4,5,10,12].includes(b.layer));
 }
 const cells=new Map(),{city}=model;
 const damage=cityDamage(model);
 const homes=city.blocks&&interiors(city.blocks,damage);
 damage.bind(homes);
 for(const {layer,values:v} of model.batches){
   if(layer!==6)continue;
   for(let i=0;i<v.length;i+=18){
     damage.addBlock(v,i);
     const x=v[i],z=v[i+2],y=v[i+1],h=v[i+7]*.5;
     if(h<.25||y-h>1200||y+h<1110||x<2950||x>5650||v[i+4]||v[i+10])continue;
     const w=hypot(v[i+3],v[i+5]),d=hypot(v[i+9],v[i+11]);
     if(!w||!d)continue;
     const dx=(abs(v[i+3])+abs(v[i+9]))*.5+1,dz=(abs(v[i+5])+abs(v[i+11]))*.5+1;
     const block={x,z,top:y+h,base:y-h,w:w/2,d:d/2,c:v[i+3]/w,s:v[i+5]/w};
     for(let u=floor((x-dx)/24);u<=floor((x+dx)/24);u++)for(let b=floor((z-dz)/24);b<=floor((z+dz)/24);b++){
       const k=u*256+b;
       if(!cells.has(k))cells.set(k,[]);
       cells.get(k).push(block);
     }
   }
 }
 function sample(x,z,feet=1150,radius=.43,clearance=3.7){
   if(chart)return chart.town.sample(x,z,feet,(chart.groundAt??chart.sample)(x,z));
   if(x<3001||x>5599||abs(z)>1299)return {height:Infinity};
   const room=homes?.sample(x,z,feet,radius);
   if(room)return room;
   let height=city.pavement(x,z),ceiling=Infinity,broken=false;
   if(damage.missing(x,height,z)){
     height=damage.substrate(x,height,z);broken=true;
   }
   for(const b of cells.get(key(x,z))||[]){
     const dx=x-b.x,dz=z-b.z;
     if(abs(dx*b.c+dz*b.s)>b.w+radius||abs(dz*b.c-dx*b.s)>b.d+radius)continue;
     if(damage.version&&damage.clear(x,max(b.base,min(b.top-.05,feet+.12)),z,min(b.top,feet+clearance))){
       broken=true;continue;
     }
     if(b.base>feet+clearance)ceiling=min(ceiling,b.base);
     else height=max(height,b.top);
   }
   if(!Number.isFinite(height)||height<1110)return {height:Infinity};
   return {height,ceiling,broken};
 }
 // Measure the finished pavement, including raised kerbs and boardwalks.
 if(homes)for(const p of homes.plots.slice(1)){
   if(!homes.doors[p.entry])continue;
   const q=front(p,2.64),rise=sample(q.x,q.z,p.base).height-p.base;
   if(rise>.28&&rise<1.75)p.sill=rise;
   if(rise<-.24&&rise>-2.45)homes.addPorch(p,-rise);
 }
 // A bridge is an overhead obstacle, not a dam across the Thames.
 // Sample the river's two surveyed banks rather than the road above.
 const river=model.landscape?.find(p=>p.name.startsWith('WATER'))?.mesh.points;
 function riverBlocked(x,y,z){
   if(!river||x<3000||x>5600)return true;
   const t=(x-3000)/20,i=min(129,floor(t)),f=t-i;
   const bank=j=>river[11*(i+131*j)+2]*(1-f)+river[11*(i+1+131*j)+2]*f;
   return z<bank(0)||z>bank(42)||!!city.obstacle?.(x,y,z);
 }
 return {chart,damage,sample,homes,riverBlocked,lanes:city.lanes};
}

export function passenger(offset=0){
 // Start in the southbound footway between the bridge towers.
 return {x:5100,z:1.52,y:1150,offset};
}
// The passenger remains bound to the local street frame during a dive.
// Immersion changes gait, stroke and trim, never the longitude of support.
export function deckImmersion(q,body,level,altitude,dt){
 const column=q.v7&&(!q.v7.dorsal||q.v7.room)?Math.max(0,(q.lake??-Infinity)-q.y):q.inside&&Number.isFinite(q.lake)?q.lake-q.y:max(0,level-altitude,q.flood||0,(q.lake??-Infinity)-q.y);
 q.waterColumn=column;
 // Subtracting two kilometre-scale chart heights can round a surface
 // swimmer a fraction below the chest threshold.
 const wet=!q.wall&&!q.flank&&swimDepth(column+1e-7,q.submerged);
 q.submerged=wet;
 if(wet&&body.lift&&column>=body.lift+chest){
   body.lift=body.vy=0;body.ledge=null;body.autoJump=false;
 }
 const swimming=wet&&!body.lift&&!body.ragdoll&&!body.ledge;
 if(swimming){
   body.action='Swim';body.roll=0;body.phase=null;
 }else if(body.action==='Swim'){
   body.action=body.speed>.05?'Walk':'Idle';body.stroke=0;body.entry=null;
 }
 body.swimming=swimming;
 body.depth=swimming?max(0,column-chest):0;
 body.sink=swimming&&Number.isFinite(q.lake)?q.sink||0:0;
 const blend=body.immersionBlend||0;
 body.immersionBlend=blend+(Number(swimming)-blend)*(1-Math.exp(-dt*9));
}
export function strideOnDeck(map,q,body,input,dt){
 if(q.vehicle)return false;
 // Reuse the mage's jump, gravity, wall sliding and dodge solver on a
 // tangent chart. A changing altitude or roll can never create a fall.
 const place={lon:0,lat:0,travel:q.travel};
 const chart=map===q.v7?null:map.chart;
 if(map===q.v7&&!map.room&&!map.ride&&!map.cave&&!map.route&&q.mount?.riding){
   const moved=walkMoth({groundAt:(x,z)=>map.sample(x,z,q.y)},q,body,input,dt);
   if(moved!==undefined)return moved;
 }
 if(chart){
   if(chart.town&&q.townOn!==townEnabled){
     if(q.townOn!==undefined&&!q.inside&&!q.flank){
       const floor=(chart.groundAt??chart.sample)(q.x,q.z);
       const h=chart.town.sample(q.x,q.z,q.y,floor);
       if(h.blocked){
         const {x,y,z}=chart.town.nearest(q.x,q.z);Object.assign(q,{x,y,z,dive:0,lake:undefined});
         body.lift=body.vy=0;
       }else if(q.onTown&&!townEnabled){
         const base=pad(chart,q,q.x,q.z);
         if(Number.isFinite(base.height)){
           body.lift+=max(0,q.y-base.height);q.y=base.height;
         }
       }
       q.wall=null;body.ledge=null;
     }
     q.townOn=townEnabled;
   }
   const moved=walkMoth(chart,q,body,input,dt);
   if(moved!==undefined){
     if(!q.mount.stride)trim(chart,q,body,input,dt);
     return moved;
   }
   const held=climb(chart,q,body,input,dt);
   if(held!==undefined)return held;
 }
 const support=chart?pad(chart,q,q.x,q.z):map.sample(q.x,q.z,q.y+body.lift);
 if(support.broken&&support.height<q.y&&Number.isFinite(support.height)){
   body.lift+=q.y-support.height;q.y=support.height;
 }
 const probe=(u,v)=>{
   if(chart){
     const h=pad(chart,q,q.x+u*metre,q.z-v*metre);
     if(!Number.isFinite(h.height))return {height:Infinity};
     if(q.dive>.4&&h.height>q.y+.05)return {height:Infinity};
     return {...h,water:h.water||(!q.lake&&!!q.submerged),grippable:!h.water};
   }
   const h=map.sample(q.x+u*metre,q.z-v*metre,q.y+body.lift,body.ragdoll?.07:undefined);
   // A supported downhill step is not a wall. Let advance integrate the
   // drop. Keep a hard boundary only where the chart really ends.
   if(!Number.isFinite(h.height))return {height:Infinity};
   return {...h,water:!!q.submerged,grippable:!q.submerged,ceiling:body.ragdoll?h.ceiling:h.ceiling-1.4};
 };
 const sprint=q.inside&&input.run&&!body.entry&&!body.stroke&&!input.jump;
 const moved=advance(body,place,sprint?{...input,factor:(input.factor??1)*4}:input,dt,probe);
 // Deck probes are expressed relative to this frame's starting point.
 if(body.ledge){body.ledge.lon-=place.lon;body.ledge.lat-=place.lat}
 q.x+=place.lon*metre;q.z-=place.lat*metre;q.travel=place.travel;
 const next=chart?pad(chart,q,q.x,q.z):map.sample(q.x,q.z,q.y+body.lift);
 if(Number.isFinite(next.height))q.y=next.height;
 if(chart){
   q.onTown=!!next.town;
   trim(chart,q,body,input,dt);
   // Flood water is independent of the inland lake. Keep a swimmer's
   // local clearance, including on the frame of a travelling contact.
   if(q.submerged&&!q.inside&&Number.isFinite(next.height)){
     const axis=Number(!!input.rise)-Number(!!input.dive);
     const old=q.swimOffset||0;
     const lift=max(0,min(old+(q.waterColumn||0)-chest,old+axis*dt*(input.run?12:4)));
     q.swimOffset=lift;q.y+=lift;
   }else q.swimOffset=0;
 }
 return moved;
}
export function deckCamera(C,camera,boss,state,pitch,dt=1/60){
 const q=state.deck,vehicle=q.v7?.ride?.vehicle||q.vehicle;
 let h=state.follow?.heading??state.heading,range=state.follow?.range??state.range;
 pitch=state.follow?.pitch??pitch;
 if(q.v7?.chart?.outdoor&&!q.v7.room&&!q.v7.route&&!q.v7.ride&&!vehicle&&range<6){
   // A tight alley can collapse the boom into the avatar. The normal
   // foreground stencil protects the silhouette beyond this distance.
   range=Math.min(state.range,10);pitch=Math.max(pitch,.49);
 }
 if(q.v7?.place==='plaza'&&!q.v7.room&&!vehicle){
   h=state.heading;range=max(13,min(500,state.range*1.36));
   pitch=max(.08,min(1.42,state.tilt*Math.PI/180-.108));
 }
 if(q.v7?.inLift){
   h=state.heading;range=15;pitch=.48;
 }
 if(q.v7?.ride?.vehicle){
   h=state.heading;pitch=max(.08,min(1.45,state.tilt*Math.PI/180));
   range=max(34,min(160,state.range*3.45));
 }else if(vehicle){
   const yaw=q.travel+(q.vehicle ? .38 : .66);
   let delta=(yaw-(q.carYaw??yaw));
   q.carYaw=(q.carYaw??yaw)+Math.atan2(sin(delta),cos(delta))*(1-Math.exp(-dt*5));
   h=q.carYaw;range=q.vehicle?Math.max(22,q.vehicle.spec.l*1.85):Math.max(46,Math.min(84,state.range*1.6));
   pitch=q.vehicle ? .38 : .32;
 }else delete q.carYaw;
 const isolated=q.v7?.hub,base=isolated?null:streetFrame(boss.spine,q.x,q.y,q.z);
 const V=C.Cartesian3,M=C.Matrix4;
 const transform=v=>V.fromArray(courseVector(boss.pose,v));
 const local=isolated?null:M.fromRotationTranslation(MToRotation(),transform(base.pos));
 function MToRotation(){
   const m=new C.Matrix3();
   [base.X,mul(base.Z,-1),base.Y].forEach((axis,i)=>C.Matrix3.setColumn(m,i,transform(axis),m));
   return m;
 }
 const world=isolated?M.multiplyByTranslation(q.v7.anchor,new V(q.x-landing.x,landing.z-q.z,0),new M()):M.multiply(boss.chart,local,new M());
 const foot=M.getTranslation(world,new V()),g=C.Cartographic.fromCartesian(foot);
 state.lon=g.longitude*180/Math.PI;state.lat=g.latitude*180/Math.PI;state.walkZ=g.height;
 if(!q.escort){
   deckImmersion(q,state.body,q.seaLevel??0,g.height,dt);
   if(!q.submerged&&q.swimOffset){
     state.body.lift+=q.swimOffset;q.y-=q.swimOffset;q.swimOffset=0;
   }
 }
 const enu=M.inverseTransformation(C.Transforms.eastNorthUpToFixedFrame(foot),new M());
 q.axes=M.multiply(enu,world,new M());
 q.rotate=(x,y,z)=>{const v=M.multiplyByPointAsVector(q.axes,new V(x,y,z),new V());return [v.x,v.y,v.z]};
 const mount=q.mount;
 if(mount?.riding&&q.v7?.room)mount.riding=false;
 if(mount&&(!mount.riding||q.v7?.room||q.v7?.ride||q.v7?.cave||q.v7?.route||q.inside&&!q.v7))delete mount.stride;
 const saddle=mount?.riding?mount.seat:0;
 if(mount?.riding)Object.assign(mount,{below:!!(q.inside||q.v7&&!q.v7.dorsal),x:q.x,y:q.y+state.body.lift,z:q.z});
 q.treeLift=state.body.lift+.025;
 q.frame=M.multiplyByTranslation(world,new V(0,0,q.treeLift),new M());
 const vista=q.crown?.vista;
 if(vista&&!q.v7&&!q.wall&&!q.flank&&!q.escort&&!q.inside&&townEnabled){
   const {x,y,z,heading,tilt,radius}=vista;
   const focus=M.multiplyByTranslation(world,new V(x-q.x,q.z-z,y-q.y),new M());
   q.focus=M.getTranslation(focus,q.focus||new V());
   q.cameraHeight=y-q.y+radius*sin(tilt);q.arm=radius;
   camera.lookAtTransform(focus,new C.HeadingPitchRange(heading,-tilt,radius));
   state.aimView={heading,pitch:tilt};
   return;
 }
 // Respect the obstacle solver even when the room is narrower than the framing distance.
 q.mountBlend=(q.mountBlend??Number(!!saddle))+(Number(!!saddle)-(q.mountBlend??Number(!!saddle)))*(1-Math.exp(-dt*5));
 const pivot=2.06+state.body.lift+q.mountBlend*(mount?.seat||0);
 const arm=q.mountBlend>.001?range+q.mountBlend*(max(range,mount.range*state.range/14)-range):state.follow?range:max(range,2.48*camera.frustum.projectionMatrix[5]);
 if(arm<320&&!q.v7&&!q.escort&&!q.inside&&!q.flank&&!q.wall?.side&&!q.lake&&boss.streets?.chart){
   const safe=meadowPitch(boss.streets.chart,q.x,q.y+pivot,q.z,-h,pitch,arm);
   q.pitchCorrection=max(safe-pitch,(q.pitchCorrection||0)*Math.exp(-dt*7));
   pitch=min(1.55,pitch+q.pitchCorrection*(1-zoomBlend(arm,80,320)));
 }else q.pitchCorrection=0;
 const focus=M.multiplyByTranslation(world,new V(0,0,pivot),new M());
 q.focus=M.getTranslation(focus,q.focus||new V());
 q.cameraHeight=pivot+arm*sin(pitch);
 q.arm=arm;
 // Follow the passenger's position but gradually remove deck roll and
 // bank. Keep q.frame in the original frame for collisions and visibility.
 // A moth needs a long boom even at walking zoom. Its stick and feet
 // are in chart space, so keep the view in that same heading frame.
 const level=q.v7||mount?.riding&&!mount.a.rabbit?0:zoomBlend(arm,28,2200);
 let frame=focus;
 if(level>0){
   const flat=C.Transforms.eastNorthUpToFixedFrame(q.focus);
   frame=flat;
   if(level<1){
     const Q=C.Quaternion;
     const rotation=m=>Q.fromRotationMatrix(M.getMatrix3(m,new C.Matrix3()));
     const r=Q.slerp(rotation(focus),rotation(flat),level,new Q());
     frame=M.fromRotationTranslation(C.Matrix3.fromQuaternion(r),q.focus);
   }
 }
 camera.lookAtTransform(frame,new C.HeadingPitchRange(h,-pitch,arm));
 state.aimView={heading:h,pitch};
}

// Intersect the tap ray with the moving tangent plane. Save a city
// destination, independent of the whale's subsequent displacement.
export function streetTap(C,q,ray,lift){
 if(!ray||!q.frame)return null;
 const M=C.Matrix4,V=C.Cartesian3,local=M.inverseTransformation(q.frame,new M());
 const o=M.multiplyByPoint(local,ray.origin,new V());
 const v=M.multiplyByPointAsVector(local,ray.direction,new V());
 if(v.z>=-.001)return null;
 const t=-(o.z+lift+.025)/v.z;
 if(t<=0||t>220)return null;
 return {x:q.x+o.x+t*v.x,z:q.z-o.y-t*v.y};
}
