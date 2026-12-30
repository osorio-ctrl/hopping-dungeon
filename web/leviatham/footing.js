import {trunkRadius,enteringTrunk} from '../flora/contact.js';
import {swimDepth,chest} from '../mage/wading.js';
import {add,mul,cross,unit,dot,sub} from './geometry.js';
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

export const inLondon=(x,z)=>x>=3000&&x<5600&&z>=-1300&&z<1300;

// Invert the rendered spine, not just the heading of the migration.
// Each iteration projects the residual on the local tangent.
export function landing(chain,point,map,reach=12){
 let best=Infinity,x=0;
 for(let i=0;i<chain.length;i+=16){
   const d=(point[0]-chain[i+12])**2+(point[1]-chain[i+13])**2+(point[2]-chain[i+14])**2;
   if(d<best){best=d;x=i/16*200}
 }
 if(best>2500**2)return;
 for(let j=0;j<8;j++){
   const f=streetFrame(chain,x,0,0),r=sub(point,f.pos),dx=dot(r,f.X);
   if(abs(dx)<.035){
     const z=dot(r,f.Z),feet=dot(r,f.Y);
     if(feet<140||abs(z)>1940)return;
     const roof=map.sample(x,z,3000).height;
     if(!Number.isFinite(roof)||feet<roof-1.05||feet>roof+reach)return;
     if(map.blocked?.(x,z,roof,{x:x+10,z}))return;
     return {x,y:roof,z,lift:max(0,feet-roof),frame:f};
   }
   const b=streetFrame(chain,min(14399,x+1),0,0);
   const slope=dx-dot(sub(point,b.pos),b.X);
   x+=dx/max(.42,min(2,slope));
   if(x<240||x>=12360)return;
 }
}

// The same bridge slabs, pavements and railings the renderer instances.
// Keep overhead spans separate so the player can pass through an arch.
export function streetMap(model){
 const cells=new Map(),{city}=model;
 const trunks=new Map();
 for(const p of model.landscape||[])if(p.name==='trees'&&!p.from){
   const v=p.roots;
   for(let i=0;i<v.length;i+=6){
     const x=v[i],z=v[i+2],height=v[i+3],r=trunkRadius(height);
     const a={x,z,y:v[i+1],height,r};
     for(let j=floor((x-r-.23)/24);j<=floor((x+r+.23)/24);j++)
       for(let k=floor((z-r-.23)/24);k<=floor((z+r+.23)/24);k++){
         const id=j*256+k;
         if(!trunks.has(id))trunks.set(id,[]);
         trunks.get(id).push(a);
       }
   }
 }
 function blocked(x,z,y,q){
   for(const t of trunks.get(key(x,z))||[]){
     if(y+2.32<t.y||y>t.y+t.height)continue;
     if(enteringTrunk(hypot(t.x-x,t.z-z),hypot(t.x-q.x,t.z-q.z),t.r)&&
       !(damage.version&&damage.clear(t.x,y+.1,t.z,y+2.32)))return true;
   }
   return false;
 }
 const damage=cityDamage(model);
 const homes=city.blocks&&interiors(city.blocks,damage);
 damage.bind(homes);
 for(const {layer,values:v} of model.batches){
   if(layer!==6)continue;
   for(let i=0;i<v.length;i+=18){
     damage.addBlock(v,i);
     if(city.walkable)continue;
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
   if(!inLondon(x,z)){
     const bed=model.floor?.(x,z);
     if(!Number.isFinite(bed))return {height:Infinity,ceiling:Infinity};
     const level=model.waterAt?.(x,z)||0;
     const height=max(bed,level-chest);
     return {height,column:max(0,level-height),ceiling:Infinity,broken:false};
   }
   if(city.walkable)return city.sample(x,z,feet,damage,radius);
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
   if(!Number.isFinite(height)||height<1110)height=model.floor?.(x,z)??Infinity;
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
 return {damage,sample,blocked,homes,directory:city.directory,riverBlocked,lanes:city.lanes};
}

export function passenger(offset=0){
 // Legacy specimen chart. The globe supplies its own surveyed address.
 return {x:5100,z:1.52,y:1150,offset};
}
// The passenger remains bound to the local street frame during a dive.
// Immersion changes gait, stroke and trim, never the longitude of support.
export function deckImmersion(q,body,level,altitude,dt){
 const column=max(0,level-altitude,q.flood||0);
 q.waterColumn=column;
 const wet=swimDepth(column,q.submerged);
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
 body.sink=0;
 const blend=body.immersionBlend||0;
 body.immersionBlend=blend+(Number(swimming)-blend)*(1-Math.exp(-dt*9));
}
export function strideOnDeck(map,q,body,input,dt){
 // Reuse the mage's jump, gravity, wall sliding and dodge solver on a
 // tangent chart. A changing altitude or roll can never create a fall.
 const place={lon:0,lat:0,travel:q.travel};
 const support=map.sample(q.x,q.z,q.y+body.lift);
 if(support.broken&&support.height<q.y&&Number.isFinite(support.height)){
   body.lift+=q.y-support.height;q.y=support.height;
 }
 const probe=(u,v)=>{
   const x=q.x+u*metre,z=q.z-v*metre;
   if(map.blocked?.(x,z,q.y+body.lift,q))return {height:q.y+100};
   const h=map.sample(x,z,q.y+body.lift,body.ragdoll?.07:undefined);
   if(!Number.isFinite(h.height))return {height:q.y+100};
   return {...h,terrain:!q.submerged,water:!!q.submerged,grippable:!q.submerged,ceiling:(h.ceiling??Infinity)-(body.ragdoll?0:1.2)};
 };
 const moved=advance(body,place,{...input,gravity:12.5},dt,probe);
 // Deck probes are expressed relative to this frame's starting point.
 if(body.ledge){body.ledge.lon-=place.lon;body.ledge.lat-=place.lat}
 q.x+=place.lon*metre;q.z-=place.lat*metre;q.travel=place.travel;
 const next=map.sample(q.x,q.z,q.y+body.lift);
 if(Number.isFinite(next.height))q.y=next.height;
 return moved;
}
export function deckCamera(C,camera,boss,state,pitch,dt=1/60){
 const q=state.deck,h=state.follow?.heading??state.heading,range=state.follow?.range??state.range;
 pitch=state.follow?.pitch??pitch;
 const base=streetFrame(boss.spine,q.x,q.y,q.z);
 const V=C.Cartesian3,M=C.Matrix4;
 const transform=v=>V.fromArray(courseVector(boss.pose,v));
 const local=M.fromRotationTranslation(MToRotation(),transform(base.pos));
 function MToRotation(){
   const m=new C.Matrix3();
   [base.X,mul(base.Z,-1),base.Y].forEach((axis,i)=>C.Matrix3.setColumn(m,i,transform(axis),m));
   return m;
 }
 const world=M.multiply(boss.chart,local,new M());
 const foot=M.getTranslation(world,new V()),g=C.Cartographic.fromCartesian(foot);
 state.lon=g.longitude*180/Math.PI;state.lat=g.latitude*180/Math.PI;state.walkZ=g.height;
 // The surrounding sea is outside the passenger's gravity volume.
 q.dryCity=inLondon(q.x,q.z);
 q.flood=q.dryCity?0:(boss.streets?.sample(q.x,q.z,q.y).column||0);
 deckImmersion(q,state.body,0,0,dt);
 const enu=M.inverseTransformation(C.Transforms.eastNorthUpToFixedFrame(foot),new M());
 q.axes=M.multiply(enu,world,new M());
 q.rotate=(x,y,z)=>{const v=M.multiplyByPointAsVector(q.axes,new V(x,y,z),new V());return [v.x,v.y,v.z]};
 q.frame=M.multiplyByTranslation(world,new V(0,0,state.body.lift+.025),new M());
 // Respect the obstacle solver even when the room is narrower than the framing distance.
 const pivot=2.06+state.body.lift;
 const fit=2.48*camera.frustum.projectionMatrix[5];
 // In the terraced houses the foreground cutaway handles a near wall.
 // Never let the short indoor camera trace put the lens inside the head.
 const arm=boss.streets?.directory?max(range,min(state.range,fit)):state.follow?range:max(range,fit);
 const focus=M.multiplyByTranslation(world,new V(0,0,pivot),new M());
 q.focus=M.getTranslation(focus,q.focus||new V());
 q.cameraHeight=pivot+arm*sin(pitch);
 q.arm=arm;
 camera.lookAtTransform(focus,new C.HeadingPitchRange(h,-pitch,arm));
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
