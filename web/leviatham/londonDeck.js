import {spanRatio} from './span.js';
import {createLondon} from '../london/infinite.js';
import {architecture,iron,stone} from '../london/architecture.js';
import {buildings} from '../london/buildings.js';
import {furniture} from '../london/furniture.js';
import {townEnabled} from './townSwitch.js';

import {civic} from '../london/civic.js';
import {monuments} from '../london/monuments.js';
import {materials} from '../london/materials.js';
import {worldScale} from '../fauna/species.js';
// Rest-pose crown measured in errantGlb. Keep the viewer's relief out of the game.
const crown=1.633125;

export const scale=worldScale*crown/1.70;
const S=scale,extent=56*S;
const cache=new WeakMap(),{min,max,abs,hypot,floor}=Math;
const kit=createLondon({seed:'Leviatham',landmarks:false,paving:false});
// Separate face vertices preserve stable material coordinates at each corner.
function boxMesh(){
 const points=[],indices=[];
 for(const [a,b,c,d] of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]]){
   const n=points.length/11;
   for(const k of [a,b,c,d]){
     const x=(k&1)-.5,y=((k>>1)&1)-.5,z=((k>>2)&1)-.5;
     const axis=(a^c)===3?2:(a^c)===5?1:0;
     points.push(x,y,z,1,1,1,34,axis,0,0,0);
   }
   indices.push(n,n+1,n+2,n,n+2,n+3);
 }
 return {points:new Float32Array(points),indices:new Uint32Array(indices)};
}
const cube=boxMesh();

// Sample once per existing 16 m voxel. Score the entire neighbourhood, not
// just the road centre. Keep distinct stations in head-to-tail order.
function site(chart,i,s){
 let best,score=Infinity;
 const samples=new Map();
 function read(x,z){
   const k=x*4096+z;
   if(!samples.has(k))samples.set(k,chart.sample(x,z));
   return samples.get(k);
 }
 const center=i===1?1824:i===2?2432:i===11?11200:i===7&&s<0?7056:i*1024;
 for(let x=center-(i===11?128:i<3?96:256);x<=center+(i===11?128:i<3?96:256);x+=32)for(let z=160;z<=1808;z+=16){
   const cost=z*(i===11?.8:.083)+abs(x-center)*.1;
   if(cost>=score)continue;
   let lo=Infinity,hi=-Infinity;
   outer:for(let b=-88;b<=88;b+=16)for(let a=-120;a<=120;a+=16){
     const h=read(x+a,s*z+b);
     if(!h.terrain||h.level!==undefined){hi=Infinity;break outer}
     lo=min(lo,h.height);hi=max(hi,h.height);
     if(cost+hi-lo>=score)break outer;
   }
   if(!Number.isFinite(hi)||cost+hi-lo>=score)continue;
   let rise=0;
   for(const dir of [-1,1]){
     if(dir<0&&i===1||dir>0&&i===11)continue;
     for(let u=120;u<432;u+=16){
       const h=read(x+dir*u,s*z+8);
       if(Number.isFinite(h.height))rise=max(rise,(h.level===undefined?h.height:h.level+8)-hi-(u-116)*.34);
     }
   }
   const rank=cost+hi-lo+rise*1.1;
   if(rank>=score)continue;
   let dry=true;
   for(let a=-120;a<=120&&dry;a+=4)for(let b=-88;b<=88;b+=4)
     if(chart.surface(x+a,s*z+b)!==undefined){dry=false;break}
   if(!dry)continue;
   score=rank;best={x,z:s*z,y:hi+.48,lo,i,s};
 }
 return best;
}
function builder(y,seed,palette,ground){
 let n=seed;
 return architecture({...palette,rnd:()=>((n=Math.imul(n,1664525)+1013904223)>>>0)/4294967296},
   {live:true,road:()=>y,ground});
}
function pack(batches,out,t){
 const k=t?S:1;
 for(const {data:d} of batches.values())for(let i=0;i<d.length;i+=10){
   const [x,y,z,w,h,l,c,m,yaw,pitch]=d.slice(i,i+10);
   out.push((t?.x??0)+x*k,(t?.y??0)+y*k,(t?.z??0)+z*k,c,yaw,-1,pitch,m,w*k,h*k,l*k,0,0,0);
 }
 batches.clear();
}
function layer(data,x,reach,extra={}){
 return {town:true,name:'Londres',x,reach,mesh:cube,roots:new Float32Array(data),instances:data.length/14,...extra};
}
export function drawTown(p,station,range,q,across){
 if(!townEnabled)return false;
 if(!p.district)return !p.until||abs((q?.x??station)-p.x)<p.until+p.reach;
 const {x,z}=p.district;
 const close=q?hypot(q.x-x,q.z-z)<300:hypot(station-x,range,(across??z)-z)<380;
 return p.near===close;
}

// Sample both edges and centre of a public right of way. A shared node at
// each junction carries the same grade into both streets and the bridge.
function routes(chart,towns){
 const nodes=[],edges=[];
 function connect(a,b,across=false){
   const distance=hypot(a.x-b.x,a.z-b.z);
   if(distance>120){
     // Follow the valley through intervening ridges, including the bend
     // around the lake. Keep the two ends on their own street axes.
     const mx=(a.x+b.x)/2,mz=(a.z+b.z)/2;
     let winner=Infinity,mid;
     for(let j=-480;j<=480;j+=16){
       if(abs(j)>distance*.34)continue;
       const lateral=across;
       const x=mx+(lateral?j:0),z=mz+(lateral?0:j);
       if(!across&&z*a.z<=0)continue;
       if(abs(j)>min(186,distance*.26))continue;
       const h=chart.sample(x,z);
       if(!h.terrain&&h.level===undefined||x>9600&&abs(z)>(12500-x)*.19)continue;
       const y=max(h.level===undefined?-Infinity:h.level+8,h.height+.34);
       const cost=y+abs(j)*.22+max(0,y-max(a.y,b.y))*2;
       if(cost<winner){winner=cost;mid={x,z,y}}
     }
     if(mid&&hypot(mid.x-a.x,mid.z-a.z)<distance*.88&&hypot(mid.x-b.x,mid.z-b.z)<distance*.88){
       nodes.push(mid);connect(a,mid,across);connect(mid,b,across);return;
     }
   }
   const n=max(1,Math.round(distance/11));
   let prev=a;
   for(let j=1;j<=n;j++){
     const t=j/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
     const next=j===n?b:{x,z,y:-Infinity};
     if(next!==b)nodes.push(next);
     const dx=x-prev.x,dz=z-prev.z,len=hypot(dx,dz);
     edges.push({a:prev,b:next,len,dx:dx/len,dz:dz/len,left:0,right:0});
     prev=next;
   }
 }
 for(const t of towns){
   t.w={x:t.x-extent,z:t.z,y:t.y};t.e={x:t.x+extent,z:t.z,y:t.y};
   if(t.i%2===0)Object.assign(t.w,{junction:true,bank:t.s});
   nodes.push(t.w,t.e);
   edges.push({a:t.w,b:t.e,len:0,street:true});
 }
 for(const s of [-1,1]){
   const bank=towns.filter(t=>t.s===s);
   for(let k=1;k<bank.length;k++){
     const a=bank[k-1].e,b=bank[k].w;
     // Short straight exits keep the pavements clear of the end houses.
     const u={x:a.x+32,z:a.z,y:a.y},v={x:b.x-32,z:b.z,y:b.y};
     nodes.push(u,v);connect(a,u);connect(u,v);connect(v,b);
   }
 }
 for(const t of towns)if(t.s===1&&t.i%2===0){
   const other=towns.find(b=>b.s<0&&b.i===t.i);
   if(!other)continue;
   const u={x:t.w.x,z:t.z-104,y:t.y},v={x:other.w.x,z:other.z+104,y:other.y};
   nodes.push(u,v);connect(t.w,u,true);connect(u,v,true);connect(v,other.w,true);
 }
 // Share the actual cross section of each bend (miter). The top
 // and both kerbs use exactly these cuts, including on wet spans.
 const paths=edges.filter(e=>!e.street);
 for(let i=1;i<paths.length;i++){
   const a=paths[i-1],b=paths[i];
   if(a.b!==b.a)continue;
   const k=(a.dx*b.dz-a.dz*b.dx)/(1+a.dx*b.dx+a.dz*b.dz);
   a.right=-k;b.left=k;
 }
 for(const e of paths){
   const {a,b,dx,dz,len,left,right}=e;
   const x=(a.x+b.x)/2,z=(a.z+b.z)/2;
   const half=len/2+3.9*max(abs(left),abs(right));
   const radius=8*(abs(dx)+abs(dz));
   let top=-Infinity;
   // Include every coarse terrain cell touched, even a tiny corner.
   for(let i=floor((x-half-5)/16);i<=floor((x+half+5)/16);i++)
   for(let j=floor((z-half-5)/16);j<=floor((z+half+5)/16);j++){
     const u=i*16+8,v=j*16+8;
     if(abs((u-x)*dx+(v-z)*dz)>half+radius||abs((u-x)*dz-(v-z)*dx)>3.86+radius)continue;
     const h=chart.sample(u,v);
     if(Number.isFinite(h.height))top=max(top,h.height+.46);
     if(h.level!==undefined){top=max(top,h.level+8);e.wet=true}
   }
   for(let j=0;j<=6;j++)for(const lateral of [-3.8,0,3.8]){
     const level=chart.surface(a.x+dx*len*j/6-dz*lateral,a.z+dz*len*j/6+dx*lateral);
     if(level!==undefined){top=max(top,level+8);e.wet=true}
   }
   a.y=max(a.y,top);b.y=max(b.y,top);
 }
 // Choose a single straight lake crossing for Tower Bridge. The crest
 // between both portals is level and shares the approach grade solver.
 const spans=[];
 for(const e of paths){
   if(!e.wet||abs(e.dx)>.00001||chart.surface(e.a.x,e.a.z)===undefined)continue;
   if(spans.at(-1)?.at(-1)?.b!==e.a)spans.push([]);
   spans.at(-1).push(e);
 }
 const span=spans.sort((a,b)=>b.length-a.length)[0];
 if(span?.length>=14){
   const run=span.slice(floor(span.length*.33),floor(span.length*.66));
   for(const e of run)e.flat=true;
   run[1].a.portal=true;run.at(-2).b.portal=true;
 }
 // Propagate high points in both directions, including across junctions.
 for(let pass=0;pass<nodes.length;pass++){
   let changed=false;
   for(const {a,b,len,flat} of edges){
     const dy=flat||a.junction||b.junction?0:len*.38;
     if(b.y<a.y-dy){b.y=a.y-dy;changed=true}
     if(a.y<b.y-dy){a.y=b.y-dy;changed=true}
   }
   if(!changed)break;
 }
 for(const t of towns)t.y=t.w.y;
 return edges.filter(e=>!e.street);
}

// The original street kit works in Errante-normalised metres. Convert only
// at the instance and collision boundaries, including furniture and stairs.
function district(chart,t,palette,layers,network,index,cleared){
 const {x,y,z,i,s}=t;
 // The smoothed walking surface can be lower than the distant voxel.
 // Sink the footings through both without changing either surface.
 function ground(u,v){
   const a=x+u*S,b=z+v*S;
   return (min(chart.sample(a,b).height,chart.groundAt(a,b).height)-y)/S;
 }
 const base=builder(0,i,palette,ground),{block,local}=base.api;
 const {lamp,phone,signal,bin,bench}=furniture(base.api);
 const {square}=civic(base.api);
 const source=kit.plan(i,s).lots;
 const plots=[],footprints=t.footprints=[],squares=t.squares=[];
 const seed=i*7+(s<0?4:0);
 const wing=seed%2?1:-1;
 const gap=10*(seed%4)-15;
 const plaza=10*((seed+1)%6)-25;
 const names=['TRINITY SQUARE','BOROUGH MARKET','POTTERS FIELDS','HAY’S GALLERIA'];
 function reserve(u,v,w,d){
   footprints.push({x:x+u*S,z:z+v*S,w:w*S/2,d:d*S/2});
 }
 // Individual brick footings with inset piers under the lower side.
 // Never wall off the entire neighbourhood with a rectangular plinth.
 function support(u,v,w,d,top){
   reserve(u,v,w,d);
   for(const a of [-1,1])for(const b of [-1,1]){
     const U=u+a*(w*.5-1),V=v+b*(d*.5-1),bottom=ground(U,V)-.33;
     if(bottom>=top)continue;
     block(U,(top+bottom)/2,V,1.72,top-bottom,1.72,0x947663,1);
     if(top-bottom>2)block(U,top-.45,V,2.18,.92,2.18,stone,2);
   }
 }
 function house(u,side,lane){
   // Recess groups of neighbouring frontages by different amounts.
   // Pave only the gap from each threshold to its own footway.
   if(lane||side!==alley){
     const bay=floor((u+50)/20);
     const setback=lane?min(2.6,26.4-abs(lane))*(.5+.5*Math.sin(seed+bay*2.4)):
       (icon?1.6:5.6)*(.5+.5*Math.cos(seed*.7+bay*1.83));
     if(setback>.12){
       const v=lane+side*(6.05+setback/2);
       const bottom=min(-.48,ground(u-4,v)-.24,ground(u+4,v)-.24);
       block(u,(.12+bottom)/2,v,9.998,.12-bottom,setback,stone,2);
       reserve(u,v,10,setback);
       lane+=side*setback;
     }
   }
   const k=plots.length,p=source[k%source.length];
   plots.push({...p,x:u,s:side,lane,id:(p.id+13*floor(k/source.length))%120});
 }
 function court(u,side,lane){
   const name=names[(seed+squares.length)%names.length];
   const end=lane+side*37.2;
   const stairs=ground(u,end)>-6&&ground(u,end)<-.1;
   square(u,lane,name,side,stairs);
   reserve(u,lane+side*15,25.6,18);
   if(stairs)reserve(u,lane+side*30.8,3.6,13.7);
   squares.push({x:x+u*S,z:z+(lane+side*15)*S,name,side});
 }
 // Keep a pedestrian passage through the main terrace to a shorter mews.
 // The opposite frontage opens into a full square, with a second square
 // on alternating blocks. Vary both the lane length and its end setbacks.
 const count=6+seed%4,start=max(-50,min(50-count*10,gap-5-10*floor(count/2)));
 const lane=wing*(23+seed%3);
 const westminster=i===4&&s===1,cathedral=i===6&&s===1;
 const icon=westminster?'westminster':cathedral?'cathedral':null;
 const alley=icon?1:wing;
 const sideLane=alley*abs(lane);
 for(let u=-45;u<50;u+=10){
   if(u!==gap)house(u,alley,0);
   if(!icon&&abs(u-plaza)>10)house(u,-alley,0);
   if(cathedral&&abs(u)>16)house(u,-1,0);
 }

 if(!icon)court(plaza,-alley,0);
 else{
   const dx=westminster?-200:-296;
   const shift=([u,h,v])=>[u+dx,h,v];
   monuments({...base.api,ground:(u,v)=>ground(u+dx,v),local:(u,...args)=>local(u+dx,...args),
     block:(u,...args)=>block(u+dx,...args),
     beam:(a,b,...args)=>base.api.beam(shift(a),shift(b),...args)},icon);
   if(westminster){
     support(-35,-12.39,12.16,12.17,-3.85);
     for(let u=-24.5;u<42;u+=7)support(u,-13.89,7,15.52,-3.85);
   }else{
     for(const u of [-9.75,-3.25,3.25,9.75])support(u,-30.4,6.5,28,-1.83);
     reserve(0,-11.225,9.4,10.35);
   }
 }
 // A market forecourt at the head of the alley uses the same cast-iron
 // fountain, benches, gates and lamps without cutting through the mews.
 const second=icon||seed%2===0;
 if(second){
   const u=icon?gap:plaza;
   // Place it on the outer row, substituting three addresses.
   const center=max(start+15,min(start+count*10-15,u));
   for(let j=0;j<count;j++){
     const u=start+5+j*10;
     if(abs(u-center)>10)house(u,alley,sideLane);
   }
   square(center,sideLane,names[(seed+1)%4],alley,false);
   reserve(center,sideLane+alley*15,26,18);
   squares.push({x:x+center*S,z:z+(sideLane+alley*15)*S,name:names[(seed+1)%4],side:alley});
 }
 if(!second)for(let j=0;j<count;j++)house(start+5+j*10,alley,sideLane);
 if(i===3&&s===1){
   const dx=-207;
   monuments({...base.api,local:(u,...args)=>local(u+dx,...args),
     block:(u,...args)=>block(u+dx,...args),
     beam:(a,b,...args)=>base.api.beam([a[0]+dx,a[1],a[2]],[b[0]+dx,b[1],b[2]],...args),
     ground:(u,v)=>ground(u+dx,v)},'eye');
   reserve(0,47,114,9);
   for(const r of [-13,13])reserve(r,63,4,4);
   t.wheel=true;
 }
 for(const p of plots)support(p.x,p.lane+p.s*10.57,10,9.7,.125-8.12);
 const avenue=extent/S,roadHalf=3.09;
 reserve(0,0,2*avenue,12.1);
 // The junction at the west end belongs to the road graph.
 block(0,-.24,0,100,.48,roadHalf*2,0x4b5156,4);
 for(const a of [-1,1])block(a*53,-.24,0,6,.48,7.6/S,0x475460,4);
 for(const a of [-1,1]){
   const mid=(roadHalf+6.05)/2;
   block(0,-.19,a*mid,100,.62,6.05-roadHalf,0xcfc4ae,2);
   for(let u=-40;u<=40;u+=20){
     if(abs(u-gap)<5||icon&&a<0)continue;
     lamp(u,a*3.39);bin(u+1,a*3.43,u===0);
   }
   for(let j=-49;j<50;j+=2)block(j,.007,a*(roadHalf-.11),1.99,.01,.06,0xdfb855,0,false);
 }
 for(let u=-51;u<52;u+=6)if(abs(u-gap)>3)block(u,.007,0,2,.01,.079,0xf5ebd7,0,false);
 for(let j=-3;j<=3;j++)block(gap,.015,j*.78,2.77,.012,.34,0xfff8df,0,false);
 // Transverse beams carry both pavements on the same piers as the road.
 for(let j=-50;j<=50;j+=10){
   support(j,0,8,3.6,-.44);
   for(const a of [-1,1]){
     const u=j+a*3;
     if(abs(u)>50)continue;
     block(u,-.76,0,1.66,.58,11.84,stone,2);
   }
 }
 const len=abs(sideLane)-12.1;
 block(gap,-.19,sideLane/2,6,.62,len,stone,2);
 support(gap,sideLane/2,6,len,-.50);
 block(start+count*5,-.19,sideLane,count*10,.62,12.1,0xbeb7a6,2);
 reserve(start+count*5,sideLane,count*10,12.1);
 for(let j=0;j<count;j++){
   const u=start+j*10+5;
   support(u,sideLane,9.9,11.9,-.50);
   if(j%2===0&&u!==gap)lamp(u,sideLane-alley*3.9);
 }
 phone(start+2,sideLane-alley*3.93,alley);
 bench(start+count*10-3,sideLane-alley*4.08);
 signal(gap+2.4,alley*3.69);
 pack(base.batches,network,t);
 t.lots=plots.map(p=>({...p,x:x+p.x*S,lane:z+p.lane*S}));
 t.icon=icon;
 for(const near of [false,true]){
   const b=builder(0,91*i+s,palette,ground),data=[];
   buildings({...b.api,lots:plots,distant:!near});
   pack(b.batches,data,t);
   layers.push(layer(data,x,extent,{district:t,near}));
   if(!near)continue;
   const cut=(u,v,lo,hi,feet)=>cleared(x+u*S,z+v*S,y+lo*S,y+hi*S,y+feet*S);
   index(x,z,extent+3,t.wheel?138:115,(U,V,h)=>{
     const args=[(U-x)/S,(V-z)/S,(h-y)/S,.265,cut];
     const floor=base.sample(...args),room=b.sample(...args);
     return {height:y+max(floor.height,room.height)*S,ceiling:y+min(floor.ceiling,room.ceiling)*S};
   });
 }
 return 10+floor(count/2);
}
export function londonDeck(chart){
 if(cache.has(chart))return cache.get(chart);
 const towns=[],layers=[],network=[],grid=new Map();
 for(let i=1;i<=11;i++)for(const s of [-1,1]){
   const t=site(chart,i,s);
   if(t)towns.push(t);
 }

 const edges=routes(chart,towns);
 const key=(x,z)=>floor(x/32)*1000+floor(z/32);
 function index(x,z,rx,rz,part){
   for(let i=floor((x-rx)/32);i<=floor((x+rx)/32);i++)for(let j=floor((z-rz)/32);j<=floor((z+rz)/32);j++){
     const k=i*1000+j;
     if(!grid.has(k))grid.set(k,[]);
     grid.get(k).push(part);
   }
 }
 function cleared(x,z,lo,hi,feet){
   if(!deck.mask?.version)return false;
   const start=Math.max(lo,feet-.1),end=Math.min(hi,feet+1.70*S);
   if(hi<start)return deck.mask.missing(x,hi,z);
   for(let y=start;y<end;y+=.25)if(!deck.mask.missing(x,y,z))return false;
   return deck.mask.missing(x,end,z);
 }
 const palette=typeof document==='undefined'?{tiles:[],sign:()=>10,poster:9,clock:8}:materials();
 let lamps=0;
 for(const t of towns)lamps+=district(chart,t,palette,layers,network,index,cleared);
 const roads=builder(0,1,palette),{block}=roads.api;
 for(const [j,e] of edges.entries()){
   const {a,b,len,wet,dx,dz,left,right}=e;
   const x=(a.x+b.x)/2,z=(a.z+b.z)/2,y=(a.y+b.y)/2,dy=b.y-a.y;
   const yaw=Math.atan2(dz,dx);
   // A pair of instanced trapezoids for the running surface. The vertex
   // shader slides its corners along the local X axis at both miters.
   const begin=a.junction&&abs(dz)>.99?3.8:0;
   const end=b.junction&&abs(dz)>.99?len-3.8:len;
   function span(off,width,bottom,thick,color,from=begin,to=end,mat=0){
     const center=(from+to-len)/2;
     network.push(x+dx*center,y+bottom+thick/2,z+dz*center,color,yaw,-1,dy,-1-mat,
       to-from,thick,width,left,right,off);
   }
   for(const side of [-1,1])span(side*1.9,3.8,-.46,.46,wet?0xb18969:0x475460,begin,end,wet?3:4);
   for(const side of [-1,1]){
     // Open the curb on the adjoining approach at each T junction.
     const cut=b.junction&&dx>.99&&side===-b.bank?3.8:0;
     span(side*3.57,.46,0,.13,stone,begin,end-cut);
     if(wet){
       span(side*3.57,.13,1.41,.15,iron);
       span(side*3.57,.084,.68,.11,0xb49155);
       for(let k=0;k<4;k++){
         const t=k/4,along=len*t+side*3.57*(left*(1-t)+right*t);
         block(a.x+along*dx-side*3.57*dz,a.y+dy*t+.78,a.z+along*dz+side*3.57*dx,.14,1.32,.14,iron,0,false,yaw);
       }
     }
   }
   const low=chart.sample(a.x,a.z);
   const bottom=low.level!==undefined?low.level-2:min(low.height,chart.groundAt(a.x,a.z).height)-.2;
   if(a.y>bottom+.55&&abs(left)<.05&&Number.isFinite(bottom)&&(!wet||j%3===0)&&!a.junction){
     block(a.x,(a.y+bottom-.44)/2,a.z,1.4,a.y-bottom-.44,5.9,0x75695e,1,true,yaw);
   }
   if(j%(wet?3:8)===0&&!a.junction&&!b.junction){
     const side=j%2?3.55:-3.55;
     const shift=(left+right)*side/2;
     furniture({...roads.api,road:()=>y}).lamp(x+dx*shift-dz*side,z+dz*shift+dx*side);lamps++;
   }
   index(x,z,16,16,(u,v,feet)=>{
     const lateral=(v-a.z)*dx-(u-a.x)*dz;
     if(abs(lateral)>3.8)return;
     const along=(u-a.x)*dx+(v-a.z)*dz;
     const lo=lateral<0?-3.8:0;
     const t=spanRatio(along,lateral,begin,end,left,right,lo,lo+3.8);
     if(t===undefined)return;
     const h=a.y+dy*t;
     if(wet&&abs(lateral)>3.39&&feet>=h-.5&&feet<h+1.4&&!cleared(u,v,h,h+1.55,feet))
       return {height:-Infinity,ceiling:h+.6};
     return feet>=h-.65?{height:h,ceiling:Infinity,lateral:abs(lateral)}:{height:-Infinity,ceiling:h-.46};
   });
 }
 const portals=edges.filter(e=>e.a.portal).map(e=>e.a);
 for(const at of portals){
   const model=builder(0,14,palette);
   civic(model.api).portal(model.api.local(0,0,0),1);
   for(const side of [-1,1]){
     const h=(chart.surface(at.x,at.z)-at.y)/S-2;
     if(h< -12.9)model.api.block(side*5.545,(h-12.9)/2,0,5.2,-12.9-h,5.2,stone,2);
   }
   model.api.block(0,-.73,0,14,1,3.46,stone,2);
   pack(model.batches,network,at);
   index(at.x,at.z,20,10,(u,v,h)=>{
     const q=model.sample((u-at.x)/S,(v-at.z)/S,(h-at.y)/S,.265,
       (U,V,lo,hi)=>cleared(u,v,at.y+lo*S,at.y+hi*S,h));
     return {height:at.y+q.height*S,ceiling:at.y+q.ceiling*S};
   });
 }
 if(portals.length===2){
   const [a,b]=portals;
   for(const side of [-1,1]){
     const cable=t=>[a.x+side*3.6,a.y+3+20*(2*t-1)**2,a.z+(b.z-a.z)*t];
     for(let j=0;j<32;j++){
       roads.api.beam(cable(j/32),cable((j+1)/32),.48,0x2a516b);
       const v=cable(j/32);
       roads.api.beam([v[0],a.y+1.5,v[2]],v,.13,iron);
     }
   }
 }
 pack(roads.batches,network);
 // Cull small street furniture by station before submitting the draw.
 const broad=[],trim=new Map();
 for(let i=0;i<network.length;i+=14){
   const k=floor(network[i]/768);
   if(!trim.has(k))trim.set(k,[]);
   const group=max(network[i+8],network[i+9],network[i+10])>=4?broad:trim.get(k);
   group.push(...network.slice(i,i+14));
 }
 layers.unshift(layer(broad,6400,6400));
 for(const [k,data] of trim)if(data.length)layers.push(layer(data,k*768+384,384,{until:1250}));
 function sample(x,z,feet,ground){
   if(!townEnabled)return ground;
   const parts=grid.get(key(x,z));
   if(!parts)return ground;
   let {height,ceiling=Infinity}=roads.sample(x,z,feet,.55,cleared);
   // Inside bends overlap. Follow the closest carriageway instead of
   // treating the end of a neighbouring span as a low ceiling.
   let lane;
   for(const part of parts){
     const hit=part(x,z,feet);
     if(hit?.lateral!=null&&deck.mask?.missing(x,hit.height,z))continue;
     if(hit?.lateral<1.7&&(!lane||hit.lateral<lane.lateral))lane=hit;
     if(hit){height=max(height,hit.height);ceiling=min(ceiling,hit.ceiling)}
   }
   if(lane&&(lane.height>=ground.height||ground.skin&&!Number.isFinite(ground.height)))return {height:lane.height,ceiling:Infinity,town:true,terrain:true};
   if(ceiling<feet+1.70*S&&ceiling<Infinity)return {...ground,height:Infinity,blocked:true};
   if(height>=ground.height&&height>-Infinity)return {height,ceiling,town:true,terrain:true};
   return ceiling<Infinity?{...ground,ceiling}:ground;
 }
 const spawn=towns.find(t=>t.i===6&&t.s===1)??towns[0];
 function nearest(x,z){
   let best=spawn,d=Infinity;
   for(const t of towns){
     const r=hypot(x-t.x,z-t.z);
     if(r<d){d=r;best=t}
   }
   return best;
 }
 // A separate occupancy query keeps plants out of the street, including
 // beneath the deck of a bridge. It never queries the building interiors.
 const reserve=new Map();
 function mark(x,z,rx,rz,test){
   for(let i=floor((x-rx)/32);i<=floor((x+rx)/32);i++)for(let j=floor((z-rz)/32);j<=floor((z+rz)/32);j++){
     const k=i*1000+j;
     if(!reserve.has(k))reserve.set(k,[]);
     reserve.get(k).push(test);
   }
 }
 for(const t of towns)for(const {x,z,w,d} of t.footprints)mark(x,z,w+8,d+8,(u,v,r)=>abs(u-x)<w+r&&abs(v-z)<d+r);
 for(const p of portals)mark(p.x,p.z,24,14,(u,v,r)=>abs(u-p.x)<17+r&&abs(v-p.z)<6+r);
 for(const {a,b,len} of edges){
   const dx=b.x-a.x,dz=b.z-a.z;
   mark(a.x,a.z,26,26,(u,v,r)=>{
     const t=min(1,max(0,((u-a.x)*dx+(v-a.z)*dz)/(len*len)));
     return (u-a.x-t*dx)**2+(v-a.z-t*dz)**2<(3.9+r)**2;
   });
 }
 function reserved(x,z,r=.1){
   return !!reserve.get(key(x,z))?.some(test=>test(x,z,r));
 }
 const occupied=(x,z,r)=>townEnabled&&reserved(x,z,r);
 const deck={portals,tiles:palette.tiles,layers,towns,edges,lamps,sample,spawn,nearest,occupied,reserved};
 cache.set(chart,deck);
 return deck;
}
