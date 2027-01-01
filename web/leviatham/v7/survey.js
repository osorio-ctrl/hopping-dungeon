import {archipelago} from './islands.js';
import {terminals} from './metro.js';
import {district} from './district.js';
import {frontage,boundary,feather,pavement,sections,streetGrade} from './paving.js';
import {footpaths} from './streetPaths.js';
import {walkup} from './walkup.js';
import {connections} from './connections.js';
import {vaults} from './vaults.js';
import {atlasData} from './read.js';
import {relief} from './relief.js';
import {Network} from './net.js';
import {Trial} from './sim.js';
import {Fit6} from './fit.js';
import {specialise} from './special.js';
import {terraceHeight,terraceStep} from '../../terrain/terraces.js';
import {excavation} from '../excavation.js';
const {floor,round,abs,min,max,hypot}=Math,cell=(x,z)=>floor(x/16)*4096+floor(z/16);
const clamp=n=>min(1,max(0,n));
export function building(p){
 return district.architecture(specialise(Fit6.generate({seed:p.id,plot:p,spec:p.spec})));
}
// Survey offsets for lots that overlapped the rolling stock clearance.
// Translate the parcel, cabinet and collision footprint as a single unit.
const setbacks={"V0016":[-20,42],"V0017":[5,9],"V0051":[-27,12],"V0053":[23,-8],"V0091":[12,-2],"V0122":[43,-47],"V0131":[-4,-4],"V0132":[6,15],"V0134":[15,-6],"V0177":[-24,-27],"V0203":[8,-25],"V0245":[-16,27],"V0246":[6,15],"V0247":[0,2],"V0262":[-2,14],"V0263":[-2,-4],"V0270":[-6,0],"V0273":[-2,42],"V0274":[39,21],"V0275":[-11,-49],"V0339":[6,0],"V0340":[-8,-14],"V0352":[0,22],"V0374":[-91,-16],"V0416":[17,-10],"V0421":[0,-22],"V0429":[6,6],"V0430":[0,12],"V0465":[-11,-5],"V0518":[17,14],"V0519":[12,0],"V0521":[10,2],"V0522":[6,-19],"V0531":[-2,-8],"V0533":[19,6],"V0551":[-3,-10],"V0592":[-6,-17],"V0594":[4,0],"V0601":[-7,-12],"V0618":[-15,-5],"V0620":[6,52],"V0638":[-6,17],"V0679":[-7,7],"V0680":[19,-21],"V0697":[-19,6],"V0703":[7,12],"V0743":[-23,-16],"V0744":[50,20],"V0745":[-7,4],"V0747":[21,41],"V0751":[-25,23],"V0805":[-20,-2],"V0823":[5,-9],"V0855":[-2,0],"V0869":[-17,6],"V0891":[-9,16],"V0892":[3,-3],"V0952":[11,5],"V1026":[-37,-8],"V1034":[-2,0],"V1044":[-30,12],"V1045":[2,-6],"V1046":[3,12],"V1047":[-35,-68],"V1061":[-2,0],"V1098":[-5,3],"V1200":[-3,-14],"V1201":[40,0],"V1208":[17,-14],"V1209":[-3,16],"V1267":[4,-7],"V1336":[5,11],"V1352":[2,-20],"V1356":[-8,-27],"V1357":[30,0],"V1506":[4,0],"V1521":[-3,-3],"V1525":[-9,11],"C0003":[2,16],"C0005":[10,-12],"C0007":[0,4],"C0009":[7,-4],"C0011":[0,-2],"C0013":[-2,-6],"C0017":[0,-4],"C0018":[1,1],"C0019":[-13,6],"C0020":[-4,-7],"C0025":[-3,5],"C0028":[-16,-12],"C0033":[9,5],"C0035":[-2,0],"C0037":[-4,-4],"C0041":[-1,-1],"C0042":[8,-18],"C0046":[-1,-1],"C0047":[-15,-6],"C0051":[2,-4],"C0052":[-13,13],"C0053":[-9,5],"C0054":[2,-8],"C0055":[-5,11],"C0057":[-13,-15],"C0059":[0,-2],"C0061":[2,4],"C0064":[2,8],"C0072":[-11,11],"C0088":[3,5],"C0089":[2,4],"C0090":[13,-9],"C0099":[-2,-4],"C0100":[4,2],"C0105":[3,14],"C0108":[-4,-4],"C0119":[-6,13],"C0121":[-3,10],"C0123":[-3,-5],"C0124":[5,-9],"C0125":[-3,-3],"C0126":[-3,-5],"C0133":[-8,-6],"C0134":[-2,-4],"C0135":[2,4],"C0141":[7,3],"C0148":[9,-11],"C0149":[-2,-8],"C0156":[3,3],"C0157":[-3,-3],"C0159":[3,3],"C0160":[-14,-8],"C0172":[-9,11],"C0178":[10,-10],"C0181":[2,0],"C0182":[13,-6],"C0184":[-9,-5],"C0187":[1,1],"C0189":[5,15],"C0194":[-2,-4],"C0195":[1,1],"C0198":[3,12],"C0200":[-2,-8],"C0208":[-2,-4],"C0209":[3,3],"C0213":[12,-14],"C0219":[-14,-8],"C0223":[0,-2],"C0224":[3,3],"C0227":[12,7],"C0230":[16,0],"C0231":[-11,11],"C0236":[-2,0],"C0237":[-10,3],"C0238":[-14,8],"C0239":[-4,4],"C0251":[-16,-12],"C0252":[-2,-4],"C0253":[0,2],"C0259":[-2,10],"C0263":[0,12],"C0266":[9,13],"C0267":[-4,-7],"C0274":[4,-4],"C0275":[-3,3],"C0280":[2,-4],"C0291":[-4,-4],"C0292":[3,3],"C0297":[3,16],"C0300":[-5,-3],"C0301":[11,11],"C0309":[0,18],"C0310":[15,10],"C0311":[-3,-3],"C0312":[-6,-2],"C0315":[4,2],"C0316":[12,3],"C0321":[12,-3],"C0330":[-24,-11],"C0331":[3,-3],"C0332":[0,2],"C0342":[-13,9],"C0345":[-2,-4],"C0351":[2,8],"M0353":[-23,-16],"M0354":[-36,-43],"M0360":[4,0],"M0361":[57,20],"M0362":[0,2],"M0365":[-6,-2],"M0367":[-16,27],"M0371":[-4,-7],"M0374":[39,-15],"M0379":[0,-4],"M0387":[4,2],"M0394":[-14,3],"M0405":[-2,4],"M0417":[2,8],"M0424":[8,0],"M0436":[5,50],"M0442":[-33,-14],"M0443":[20,25],"M0484":[11,-19],"M0542":[3,-5],"M0693":[-24,5],"M0694":[-30,-5],"M0695":[-14,-8],"M0696":[21,15],"M0699":[-2,0],"M0703":[14,25],"M0704":[4,2],"M0705":[-2,0],"M0708":[39,15],"M0710":[13,5],"M0818":[23,8],"M0820":[-42,2],"M0823":[-2,0],"M0827":[-2,-4],"M0841":[2,6],"M0853":[-29,-8],"M0864":[19,11],"M0985":[-10,3],"M0986":[-4,-4],"M0991":[21,8]};
export async function survey(raw,withFootpaths=true){
 const [city,caps,water,atlas,infra,spec,A,bytes,...masks]=await atlasData(raw);
 const vault=vaults(A,bytes,masks,atlas);
 const extra=JSON.parse(raw.split('const extra6=')[1].split('\n')[0]);
 const plots=[...city.plots,...extra.towns.flatMap(t=>t.plots)].filter(p=>p.spec||spec[p.id]);
 const map=new Map(),wet=new Set(),lots=new Map(),skirts=new Map(),paths=new Map(),soil=excavation();
 const group=(index,k,o)=>{if(!index.has(k))index.set(k,[]);index.get(k).push(o)};
 for(let i=0;i<caps.length;i+=11)group(map,cell(caps[i],caps[i+1]),caps.subarray(i,i+11));
 for(let i=0;i<water.length;i+=2)wet.add(cell(water[i],water[i+1]));
 const routes=Network.index(infra,atlas,extra);
 const transit=connections({city,atlas,extra,infra,routes});
 const publicSpace=new Map(),all=new Set(plots);
 for(let p of [...city.plots,...extra.towns.flatMap(t=>t.plots)]){
   p.spec??=spec[p.id];
   if(setbacks[p.id]){
     const [u,w]=setbacks[p.id],move=([a,b])=>[a+u,b+w];
     p.center=move(p.center);p.foot=p.foot.map(move);p.parcel=p.parcel.map(move);
     p.spec={...p.spec,x:p.spec.x+u,z:p.spec.z+w};
   }
   const xs=p.parcel.map(a=>a[0]),zs=p.parcel.map(a=>a[1]);
   for(let x=floor((min(...xs)-10)/16);x<=floor((max(...xs)+10)/16);x++)
   for(let z=floor((min(...zs)-10)/16);z<=floor((max(...zs)+10)/16);z++)group(skirts,x*4096+z,p);
   for(let x=floor(min(...xs)/16);x<=floor(max(...xs)/16);x++)
   for(let z=floor(min(...zs)/16);z<=floor(max(...zs)/16);z++){group(lots,x*4096+z,p);if(!all.has(p))group(publicSpace,x*4096+z,p)};
 }
 const rail=terminals(infra,plots),platforms=new Map();
 for(const top of rail.stops.values()){
   const [x,y,z]=top.p;
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)group(platforms,cell(x+16*i,z+16*j),top.p);
 }
 const roads=[];
 const guides=transit.roads;
 const seenWalks=new Set();
 const original=[...city.roads,...guides,...routes.map(t=>({path:t.axis,width:t.w,kind:t.kind,id:t.id})),...extra.towns.flatMap(t=>t.paths.map(p=>({path:p.path||p,width:4}))) ];
 function indexRoads(list){
 for(const r of list){
   if(!Array.isArray(r.path))continue;
   const grade=r.from!=null?streetGrade(r.path):null;
   const cross=r.kind==='Puente'?sections(r.path,r.width):null;
   for(let i=1;i<r.path.length;i++){
     const [x,y,z]=r.path[i-1],[u,v,w]=r.path[i],dx=u-x,dz=w-z,len=hypot(dx,dz);
     if(!Number.isFinite(y+v)||len<=.02&&abs(y-v)<.02)continue;
     if(!r.kind){const k=[[x,y,z],[u,v,w]].map(a=>a.map(v=>v.toFixed(3)).join('/')).sort().join('|');if(seenWalks.has(k))continue;seenWalks.add(k)}
     const seg={street:r.from!=null,frontage:r.frontage,approach:r.frontage||r.id?.startsWith('PASEO-'),vertical:len<=.02,walk:r.walk,guide:r.guide,x,y,z,dx,dz,dy:v-y,len,width:r.width||4,kind:r.kind,id:r.id};
     roads.push(seg);
     if(grade){seg.tread=grade[i-1];seg.rise=grade[i]-grade[i-1]}
     if(cross){seg.start=cross[i-1];seg.end=cross[i]}
     // Index the full width and its shoulders, including diagonal joins.
     const margin=seg.width*.5+5;
     const keys=new Set(),n=max(1,Math.ceil(len/8));
     for(let j=0;j<n;j++){
       const a=x+dx*j/n,b=z+dz*j/n,c=a+dx/n,d=b+dz/n;
       for(let k=floor((min(a,c)-margin)/16);k<=floor((max(a,c)+margin)/16);k++)
       for(let l=floor((min(b,d)-margin)/16);l<=floor((max(b,d)+margin)/16);l++)keys.add(k*4096+l);
     }
     for(const k of keys)group(paths,k,seg);
   }
 }
 }
 indexRoads(original);
 function near(index,x,z,r){
   const out=new Set();
   for(let a=floor((x-r)/16);a<=floor((x+r)/16);a++)
   for(let b=floor((z-r)/16);b<=floor((z+r)/16);b++){
     const l=index.get(a*4096+b);if(l)for(let i of l)out.add(i);
   }return out;
 }
 function at(x,z,y){
   let found;
   for(const p of lots.get(cell(x,z))||[])
    if(abs(p.floor-y)<(found?abs(found.floor-y):45)&&Trial.inside(x,z,p.parcel))found=p;
   return found;
 }
 // The 16 m atlas is a guide, not a collision box. Extend foundations
 // across missing survey cells and blend from the kerb into the relief.
 function shoulder(x,z,y){
   let best=10,target;
   for(const p of skirts.get(cell(x,z))||[]){
     if(abs(p.floor-y)>4)continue;
     const d=boundary(p.parcel,x,z);
     if(d<best){best=d;target=p.floor}
   }
   if(target!=null)return {d:best,h:target};
 }
 function apron(x,z,h){
   let distance=10,grade=h;
   for(const p of skirts.get(cell(x,z))||[]){
     if(abs(p.floor-h)>40||abs(p.floor-datum)>4)continue;
     const d=boundary(p.parcel,x,z);
     if(d<distance){distance=d;grade=p.floor}
   }
   // A 16 m survey edge must not become a wall beside a house.
   // Ease the remaining difference beyond the walkable strip.
   const verge=feather(h,grade,distance-2.5,7.5);
   const limit=max(0,distance-2)*.85;
   return feather(min(grade+limit,max(grade-limit,verge)),verge,10-distance,4);
 }
 let datum=0,zone='',special=null;
 const arena=extra.arena;
 const detail=relief((x,z,layer)=>{
   let found=Infinity;
   for(const t of map.get(cell(x,z))||[])if(abs(t[2]-layer)<min(96,abs(found-layer)))found=t[2];
   return found
 },atlas.layers.water);
 function focus(x,y,z,id='',terrain=null){zone=id;special=terrain;
   const layer=round(y/8)*8;
   // Worker tiles are keyed by layer. Make the cached survey independent
   // of which pavement within the layer happened to load first.
   datum=cityLayer()?layer:y;
   if(layer!==plane){plane=layer;grid.clear()}}
 function surface(x,z){
   if(special&&special.contains(x,z))return special.water?.(x,z);
   if(wet.has(cell(x,z))&&datum<-480)return atlas.layers.water;
   if(datum>840&&abs(x-7336)<710&&abs(z+792)<540)return deckWater?.(x,z);
 }
 function surveyed(x,z,planning=false){
   if(special&&special.contains(x,z))return special.sample(x,z);
   const p=at(x,z,datum);
   // Overlapping neighbourhoods may be only one survey layer apart.
   // Keep the selected street while beside a vertically separate lot.
   if(p&&!planning&&abs(p.floor-datum)>4){
     const own=shoulder(x,z,datum);
     if(own&&own.d<=7)return {height:own.h,base:own.h-4,terrain:true,ceiling:Infinity};
   }
   if(p)return {height:p.floor,base:p.floor-4,ceiling:p.ceiling??Infinity,terrain:true,level:surface(x,z)};
   let h,base,best=Infinity,edge,terrace;
   for(let t of map.get(cell(x,z))||[]){
     const u=clamp((x-t[0]+8)/16),v=clamp((z-t[1]+8)/16);
     const y=terraceHeight((t[4]*(1-u)+t[5]*u)*(1-v)+(t[6]*(1-u)+t[7]*u)*v,terraceStep(18));
     if(abs(y-datum)<best){h=y;best=abs(y-datum);base=min(h-1,t[3]);terrace=t}
   }
   const span=vault.at(x,z,datum);
   if(span&&(!terrace||best>Math.abs(span.height-datum)+1||zone.startsWith('org-')||zone.startsWith('barrio-')&&Number(zone.slice(7))>=17)){
     h=span.height;base=h-4;best=0;terrace=null;
   }
   for(const t of extra.towns)if(abs(t.at[1]-datum)<65&&hypot(t.at[0]-x,t.at[2]-z)<t.R){h=t.at[1];base=h-6;best=0}
   if(terrace&&best>0&&h>atlas.layers.water+20)h=terraceHeight(h+detail(x,z,round(datum/128)*128),terraceStep(18));
   const d=hypot(x-arena.at[0],z-arena.at[2]);
   if(abs(arena.at[1]-datum)<34&&d<arena.r){h=arena.at[1];base=h-8;best=0}
   // A shaft across a void needs a landing, but never punch a lower
   // station's platform through a supported street directly above it.
   if(best>14)for(const [a,y,b] of platforms.get(cell(x,z))||[]){
     if(abs(y-datum)<7&&max(abs(x-a),abs(z-b))<=2.5)
       return {height:y,base:y-2,edge:true,ceiling:Infinity};
   }
   // Follow source elevations when tracing approaches. Grading comes
   // afterwards so a new verge never severs a route it is meant to serve.
   if(planning){
     for(const t of paths.get(cell(x,z))||[]){
       if(t.vertical||t.guide&&abs(t.dy)>t.len*.65||t.kind&&t.kind!=='Puente')continue;
       const u=clamp(((x-t.x)*t.dx+(z-t.z)*t.dz)/(t.len*t.len)),y=t.y+u*t.dy;
       if(abs(y-datum)<min(best+(edge?0:5),16)&&hypot(x-t.x-u*t.dx,z-t.z-u*t.dz)<t.width*.5){
         h=y;best=abs(y-datum);edge=true;
       }
     }
     return {height:best>135?Infinity:h};
   }
   // A surveyed street may straddle the last half metre of a source
   // tile. Carry its foundation to that edge without extruding a guide.
   // A valid sample from a different storey can be more than
   // 100 m away. Do not build that floor through an occupied verge.
   if(best>24||!Number.isFinite(h)||abs(h-datum)>24){
     const border=shoulder(x,z,datum);

     const road=pavement(paths.get(cell(x,z)),x,z,datum,1);
     if(road&&(road.street||road.frontage))return {height:road.h,base:road.h-4,edge:true,ceiling:Infinity};
     if(border&&border.d<=7)return {height:border.h,base:border.h-4,terrain:true,ceiling:Infinity};
   }
   if(best>135||!Number.isFinite(h))return {height:Infinity,ceiling:Infinity,base:0};
   h=apron(x,z,h);
   let street=pavement(paths.get(cell(x,z)),x,z,h,4);
   if(street&&abs(street.h-datum)>4){
     const own=shoulder(x,z,datum);
     if(own&&own.d<=7&&abs(own.h-street.h)>4)street=null;
   }
   if(street){
     edge=street.d<=0;
     h=feather(h,street.h,street.d,4);
   }
   h=terraceHeight(h,terraceStep(18));
   const level=surface(x,z);
   return {height:h-soil.depth(x,z),base,terrain:true,edge,level:level>h?level:undefined,ceiling:span&&span.ceiling>=h+4?span.ceiling:Infinity};
 }
 // A survey cell describes several stacked districts. Select a single
 // stratum for the block before interpolation, never a 16 m vertical box.
 let plane,grid=new Map();
 const cityLayer=()=>!special&&!zone.startsWith('org-')&&!zone.startsWith('cueva-')&&!zone.startsWith('column-')&&zone!=='corazon';
 function node(i,j){
   const key=i*4096+j;
   if(grid.has(key))return grid.get(key);
   const x=i*8,z=j*8,g=surveyed(x,z);
   let h=g.height;
   if(!Number.isFinite(h)||abs(h-plane)>23){
     let sum=0,w=0;
     for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
       for(const t of map.get(cell(x+u*16,z+v*16))||[]){
         if(abs(t[2]-plane)>24)continue;
         const k=1/(1+u*u+v*v);sum+=t[2]*k;w+=k;
       }
     }
     h=w?sum/w:plane+1.2*Math.sin(x*.034)*Math.cos(z*.026);
   }
   h=plane+max(-12,min(12,h-plane));
   grid.set(key,h);return h;
 }
 function landingAt(x,z,r){
   for(const [a,h,b] of platforms.get(cell(x,z))||[]){
     const y=h===-376&&b===-744?-383.7:h;
     if(abs(y-plane)<6&&max(abs(a-x),abs(b-z))<=r)return [a,y,b];
   }
 }
 function sample(x,z,planning=false){
   if(planning||!cityLayer())return surveyed(x,z,planning);
   // The near mesh samples one centre per 0.5 m column (hills.js).
   // Use the very same cell under both feet, including negative Z.
   x=floor(x*2)*.5+.25;z=floor(z*2)*.5+.25;
   const level=surface(x,z);
   const pad=rail.nearby(x,plane,z,8);
   if(pad?.d<=0)return {height:pad.h,base:pad.h-4,terrain:true,ceiling:Infinity,level:level>pad.h?level:undefined};
   const square=abs(x-4600)<53&&z> -767&&z< -690&&abs(plane+384)<8;
   if(square)return {height:-383.7,base:-388,terrain:true,ceiling:Infinity};
   const p=at(x,z,plane);
   if(p&&abs(p.floor-plane)<7)return {height:p.floor,base:p.floor-4,terrain:true,ceiling:Infinity,level};
   const i=floor(x/8),j=floor(z/8),u=x/8-i,v=z/8-j;
   let h=(node(i,j)*(1-u)+node(i+1,j)*u)*(1-v)+(node(i,j+1)*(1-u)+node(i+1,j+1)*u)*v;
   const gate=landingAt(x,z,12);
   const border=shoulder(x,z,plane);
   if(border)h=feather(h,border.h,border.d-1,9);
   const s=pavement(paths.get(cell(x,z)),x,z,h,4);
   if(s&&abs(s.h-plane)<7&&(!border||border.d>3||abs(border.h-s.h)<1))
     h=feather(h,s.h,s.d,4);
   if(abs(plane+384)<8)h=feather(h,-383.7,max(abs(x-4600)-53,abs(z+728.5)-38.5),10);
   if(gate&&!border)h=feather(h,gate[1],max(abs(x-gate[0]),abs(z-gate[2]))-5,7);
   const bed=rail.bed(x,plane,z);
   if(bed)h=feather(h,bed.h,bed.d-3.6,4.4);
   if(pad)h=feather(h,pad.h,pad.d,8);
   h=terraceHeight(h,.25)-soil.depth(x,z);
   return {height:h,base:h-4,terrain:true,edge:!!s&&s.d<=0,ceiling:Infinity,level:level>h?level:undefined};
 }
 function elevation(x,z){const h=sample(x,z).height;return Number.isFinite(h)?h||.001:0}
 function pigment(x,z){
   let g=sample(x,z);
   return g.level!==undefined||abs(g.height-atlas.layers.water)<2.5?[.94,.81,.55]:[.36,.65,.32]
 }
 function paving(x,z,y){
   if(abs(y+384)<2&&abs(x-4600)<53&&z> -767&&z< -690){
     const a=abs(x-4600),b=abs(z+724);
     if(a>27&&a<38&&b<8)return 0;
     return a%12<.6||b%12<.6||abs(b-15)<.5?2:1;
   }
   if(rail.nearby(x,y,z))return 1;
   const p=at(x,z,y);
   if(p&&(!all.has(p)&&!/Parque|Jardín|Campo|agua|inmersión|Fuente/.test(p.use)))return 1;
   const street=pavement(paths.get(cell(x,z)),x,z,y);
   if(street)return street.d>-.52?2:1;
   for(const lot of skirts.get(cell(x,z))||[]){
     if(!all.has(lot)||abs(lot.floor-y)>2)continue;
     const d=boundary(lot.foot,x,z);
     if(d<=.65)return d>.45?2:1;
   }
   return 0;
 }
 function reserved(x,z,r=.15){
   if(abs(plane+384)<8&&abs(x-4600)<53+r&&z> -767-r&&z< -690+r){
     const a=abs(x-4600),b=abs(z+724);
     if(a>27+r&&a<38-r&&b<8-r&&hypot(a-32,b)>r+1&&abs(a-34)>r+1.5)return false;
     return true;
   }
   if(rail.nearby(x,plane,z,r)||rail.bed(x,plane,z)?.d<4+r)return true;
   const g=sample(x,z);
   if(!Number.isFinite(g.height)||pavement(paths.get(cell(x,z)),x,z,g.height,r))return true;
   for(const p of skirts.get(cell(x,z))||[]){
     if(abs(p.floor-g.height)>4)continue;
     if(all.has(p)){
       if(Trial.inside(x,z,p.foot)||boundary(p.foot,x,z)<r+.65)return true;
     }else if(!/Parque|Jardín|Campo/.test(p.use)&&Trial.inside(x,z,p.parcel))return true;
   }
   return false;
 }
 let deckWater;
 const chart={get layer(){return plane},get outdoor(){return cityLayer()},vault,sample,groundAt:sample,elevation,pigment,surface,soil,town:{paving,reserved,occupied:reserved},get zone(){return zone},get datum(){return datum},connect(surface){deckWater=surface}};
 // Retain the V3 streets and approach each urban bridge on sampled ground.
 // Route to a local platform entrance or the adjacent cardiac landing.
 const before=transit.roads.length;
 const around=(x,z)=>[...near(lots,x,z,0)].filter(p=>all.has(p));
 for(const [i,b] of city.bridges.entries()){
   const station=infra.stations[b.districts[0]];
   const target=i===2?atlas.sites[7].at:station.entry;
   const ends=city.roads.filter(t=>t.from===-1-i).map(t=>t.path.at(-1));
   const range=p=>hypot(p[0]-target[0],p[1]-target[1],p[2]-target[2]);
   for(const a of ends.sort((a,b)=>range(a)-range(b))){
    const ground=(x,z,y)=>{focus(x,y,z);return sample(x,z,true).height};
    const path=walkup(a,target,ground,around);
    if(path){transit.walk('PASEO-'+i,path);break}
   }
 }
 indexRoads(transit.roads.slice(before));focus(0,0,0);
 const driveways=[];
 for(const p of plots){
  const [x,z]=p.center;
  const t=frontage(p,near(paths,x,z,65),(a,b,h)=>{
    for(const l of lots.get(cell(a,b))||[])if(all.has(l)&&abs(l.floor-h)<6&&Trial.inside(a,b,l.foot))return true;
    return false;
  });
  if(t&&t.len>.1)driveways.push({frontage:true,walk:true,width:t.width,
    path:[[t.x,t.y,t.z],[t.x+t.dx,t.y+t.dy,t.z+t.dz]]});
 }
 indexRoads(driveways);
 if(withFootpaths&&footpaths){
  const bytes=Uint8Array.from(atob(footpaths),v=>v.charCodeAt(0));
  const data=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  for(const [i,[a,b,steps,lift]] of data.entries())transit.join('PIE-'+i,[a,...steps,b],lift);
 }
 // Metro setbacks shifted a handful of marine lots over a 16 m
 // shoreline. Keep every submerged footprint inside the water mask.
 for(const p of plots)if(p.floor<atlas.layers.water)
   for(const [x,z] of [p.center,...p.foot])wet.add(cell(x,z));
 chart.islands=archipelago(map,wet,skirts,roads,rail,extra,atlas.layers.water);
 chart.land=(x,z)=>!cityLayer()||chart.islands.has(x,z,plane);
 return {plots,rail,transit,plazas:(x,z,r)=>near(publicSpace,x,z,r),atlas,extra,city,infra,chart,focus,routes,wet,roads,
   nearby:(x,z,r)=>[...near(lots,x,z,r)].filter(p=>all.has(p)),links:(x,z,r)=>near(paths,x,z,r)};
}
