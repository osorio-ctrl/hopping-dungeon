import {createLondon} from '../london/infinite.js';
import {architecture,iron,stone} from '../london/architecture.js';
import {buildings} from '../london/buildings.js';
import {furniture} from '../london/furniture.js';
import {townEnabled} from './townSwitch.js';

const cache=new WeakMap(),{min,max,abs,hypot,floor}=Math;
const kit=createLondon({seed:'Leviatham',landmarks:false,paving:false});
const cube={points:new Float32Array(Array.from({length:8},(_,i)=>[
 (i&1)-.5,((i>>1)&1)-.5,((i>>2)&1)-.5,1,1,1,34,0,0,0,0]).flat()),
 indices:new Uint32Array([0,1,3,0,3,2,4,6,7,4,7,5,0,4,5,0,5,1,2,3,7,2,7,6,0,2,6,0,6,4,1,5,7,1,7,3])};

// Read only the dry voxel courses. A site is six columns by two, with
// the junction on its west end. Never feed a city height back to the hull.
function site(chart,i,s){
 let best,score=Infinity;
 for(let x=i===1?1440:i*1024-400;x<=i*1024+(i===1?688:336);x+=32)for(let z=96;z<=1824;z+=16){
   let lo=Infinity,hi=-Infinity;
   for(let a=-40;a<=40&&hi!==Infinity;a+=16)for(let b of [-8,8]){
     const h=chart.sample(x+a,s*z+b);
     if(!h.terrain||h.level!==undefined){hi=Infinity;break}
     lo=min(lo,h.height);hi=max(hi,h.height);
   }
   const grade=hi-lo+z*(i>=10?.105:.032)+abs(x-i*1024)*.02+hi*.018;
   if(!Number.isFinite(hi)||grade>=score)continue;
   let rise=0;
   for(const dir of [-1,1]){
     if(dir<0&&i===1||dir>0&&i===11)continue;
     for(let u=56;u<432;u+=16){
       const h=chart.sample(x+dir*u,s*z);
       rise=max(rise,(h.level===undefined?h.height:h.level+8)-hi-(u-48)*.35);
     }
   }
   if(i%2===0)for(let u=24;u<z;u+=16){
     const h=chart.sample(x-40,s*(z-u));
     rise=max(rise,(h.level===undefined?h.height:h.level+8)-hi-u*.35);
   }
   const cost=grade+rise*1.2;
   if(cost>=score)continue;
   // Water is continuous between voxel centres. Reject even a corner
   // on the waterline instead of filling a wet plot with foundations.
   let dry=true;
   for(let a=-44;a<=44&&dry;a+=2)for(let b=-16;b<=16;b+=2){
     if(chart.surface(x+a,s*z+b)!==undefined){dry=false;break}
   }
   if(!dry)continue;
   score=cost;best={x,z:s*z,y:hi+.15,lo,i,s};
 }
 return best;
}
function builder(y,seed){
 let n=seed;
 return architecture({tiles:[],sign:()=>8,poster:9,clock:8,rnd:()=>((n=Math.imul(n,1664525)+1013904223)>>>0)/4294967296},
   {live:true,road:()=>y});
}
function pack(batches,out){
 for(const {data:d} of batches.values())for(let i=0;i<d.length;i+=10){
   const [x,y,z,w,h,l,c,m,yaw,pitch]=d.slice(i,i+10);
   out.push(x,y,z,m===7?0x426176:m>=8?0xd7b579:c,yaw,-1,pitch,m===6?1:0,w,h,l,0,0,0);
 }
}
function layer(data,x,reach,extra={}){
 return {town:true,name:'Londres',x,reach,mesh:cube,roots:new Float32Array(data),instances:data.length/14,...extra};
}
export function drawTown(p,station,range,q){
 if(!townEnabled)return false;
 if(!p.district)return !p.until||abs((q?.x??station)-p.x)<p.until+p.reach;
 const {x,z}=p.district;
 const close=q?hypot(q.x-x,q.z-z)<285:hypot(station-x,range)<350;
 return p.near===close;
}

// Sample both edges and centre of a public right of way. A shared node at
// each junction carries the same grade into both streets and the bridge.
function routes(chart,towns){
 const nodes=[],edges=[];
 function connect(a,b){
   const distance=hypot(a.x-b.x,a.z-b.z);
   if(distance>120){
     // Follow the valley through intervening ridges, including the bend
     // around the lake. Keep the two ends on their own street axes.
     const mx=(a.x+b.x)/2,mz=(a.z+b.z)/2;
     let winner=Infinity,mid;
     for(let j=-480;j<=480;j+=16){
       if(abs(j)>distance*.34)continue;
       const lateral=abs(a.z-b.z)>abs(a.x-b.x);
       const x=mx+(lateral?j:0),z=mz+(lateral?0:j);
       if(a.z*b.z>0&&z*a.z<=0)continue;
       const h=chart.sample(x,z);
       if(!h.terrain&&h.level===undefined||x>9600&&abs(z)>(12500-x)*.19)continue;
       const y=max(h.level===undefined?-Infinity:h.level+8,h.height+.34);
       const cost=y+abs(j)*.22+max(0,y-max(a.y,b.y))*2;
       if(cost<winner){winner=cost;mid={x,z,y}}
     }
     if(mid&&hypot(mid.x-a.x,mid.z-a.z)<distance*.88&&hypot(mid.x-b.x,mid.z-b.z)<distance*.88){
       nodes.push(mid);connect(a,mid);connect(mid,b);return;
     }
   }
   const n=Math.ceil(distance/12);
   let prev=a;
   for(let j=1;j<=n;j++){
     const t=j/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
     const next=j===n?b:{x,z,y:-Infinity};
     if(next!==b)nodes.push(next);
     const dx=x-prev.x,dz=z-prev.z,len=hypot(dx,dz);
     let top=-Infinity,wet=false;
     for(let k=0;k<=6;k++)for(const v of [-3.8,0,3.8]){
       const h=chart.sample(prev.x+dx*k/6-v*dz/len,prev.z+dz*k/6+v*dx/len);
       if(h.level!==undefined){top=max(top,h.level+8);wet=true}
       if(Number.isFinite(h.height))top=max(top,h.height+.34);
     }
     prev.y=max(prev.y,top);next.y=max(next.y,top);
     edges.push({a:prev,b:next,len,wet,flat:a.x===b.x&&distance===26});prev=next;
   }
 }
 for(const t of towns){
   t.w={x:t.x-44,z:t.z,y:t.y};t.e={x:t.x+44,z:t.z,y:t.y};
   nodes.push(t.w,t.e);
   edges.push({a:t.w,b:t.e,len:0,street:true});
 }
 for(const s of [-1,1]){
   const bank=towns.filter(t=>t.s===s);
   for(let k=1;k<bank.length;k++){
     const a=bank[k-1].e,b=bank[k].w;
     // Short straight exits keep the pavements clear of the end houses.
     const u={...a,x:a.x+16},v={...b,x:b.x-16};
     nodes.push(u,v);connect(a,u);connect(u,v);connect(v,b);
   }
 }
 for(const t of towns)if(t.s===1&&t.i%2===0){
   const other=towns.find(b=>b.s<0&&b.i===t.i);
   if(!other)continue;
   const u={...t.w,z:t.z-26},v={...other.w,z:other.z+26};
   nodes.push(u,v);connect(t.w,u);connect(u,v);connect(v,other.w);
 }
 // Propagate high points in both directions, including across junctions.
 for(let pass=0;pass<nodes.length;pass++){
   let changed=false;
   for(const {a,b,len,flat} of edges){
     const dy=flat?0:len*.38;
     if(b.y<a.y-dy){b.y=a.y-dy;changed=true}
     if(a.y<b.y-dy){a.y=b.y-dy;changed=true}
   }
   if(!changed)break;
 }
 for(const t of towns)t.y=t.w.y;
 return edges.filter(e=>!e.street);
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
   const start=Math.max(lo,feet-.1),end=Math.min(hi,feet+2.35);
   if(hi<start)return deck.mask.missing(x,hi,z);
   for(let y=start;y<end;y+=.25)if(!deck.mask.missing(x,y,z))return false;
   return deck.mask.missing(x,end,z);
 }
 let lamps=0;
 for(const t of towns){
   const {x,y,z,i,s,lo}=t;
   const lots=t.lots=kit.plan(i,s).lots.filter(a=>a.x>=36&&a.x<=96).map(a=>({...a,x:x+a.x-66,lane:z}));
   const base=builder(y,i),{block}=base.api;
   block(x,y-(y-lo+.3)/2-.12,z,88,y-lo+.06,31.8,0x75695e);
   for(const side of [-1,1])block(x,y-.12,z+side*9.55,88,.24,12.7,0x75695e);
   block(x,y-.12,z,88,.24,6.4,0x44505a);
   const {lamp}=furniture(base.api);
   for(const side of [-1,1]){
     block(x+1,y+.06,z+side*4.63,78,.12,2.94,stone);
     for(let j=-30;j<=30;j+=20){lamp(x+j,z+side*3.65,z);lamps++}
   }
   pack(base.batches,network);base.batches.clear();
   for(const near of [false,true]){
     const b=builder(y,91*i+s),data=[];
     buildings({...b.api,lots,distant:!near});
     pack(b.batches,data);b.batches.clear();
     layers.push(layer(data,x,44,{district:t,near}));
     if(near)index(x,z,45,17,(u,v,feet)=>{
       const floor=base.sample(u,v,feet,.55,cleared),room=b.sample(u,v,feet,.55,cleared);
       return {height:max(floor.height,room.height),ceiling:min(floor.ceiling,room.ceiling)};
     });
   }
 }
 const roads=builder(0,1),{block}=roads.api;
 for(const [j,{a,b,len,wet}] of edges.entries()){
   const x=(a.x+b.x)/2,z=(a.z+b.z)/2,y=(a.y+b.y)/2,dx=b.x-a.x,dz=b.z-a.z,dy=b.y-a.y;
   const yaw=Math.atan2(dz,dx),pitch=Math.atan2(dy,len),size=hypot(len,dy);
   const low=chart.sample(a.x,a.z);
   block(x,y-.21,z,size+.16,.42*Math.cos(pitch),7.6,wet?0x6e655b:0x475460,0,false,yaw,pitch);
   for(const side of [-1,1]){
     const shift=side*3.57/len;
     block(x-dz*shift,y+.065,z+dx*shift,size+.15,.13,.46,stone,0,false,yaw,pitch);
     if(wet){
       block(x-dz*shift,y+1,z+dx*shift,size+.12,.13,.13,iron,0,false,yaw,pitch);
       block(a.x-dz*shift,a.y+.5,a.z+dx*shift,.25,1.1,.25,iron);
     }
   }
   const bottom=low.level!==undefined?low.level-2:low.height-.2;
   if(a.y>bottom+.45&&(!wet||j%3===0)){
     block(a.x,(a.y+bottom-.34)/2,a.z,1.4,a.y-bottom-.34,5.9,0x75695e,0,true,yaw);
   }
   if(j%(wet?3:8)===0){
     const side=j%2?3.55:-3.55;
     furniture({...roads.api,road:()=>y}).lamp(x-dz*side/len,z+dx*side/len);lamps++;
   }
   index(x,z,13,13,(u,v,feet)=>{
     const along=((u-a.x)*dx+(v-a.z)*dz)/len;
     if(along<-.6||along>len+.6||abs((u-x)*dz-(v-z)*dx)>3.8*len)return;
     const t=max(0,min(1,along/len)),h=a.y+dy*t;
     return feet>=h-.65?{height:h,ceiling:Infinity,lateral:hypot(u-a.x-dx*t,v-a.z-dz*t)}:{height:-Infinity,ceiling:h-.42};
   });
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
   if(ceiling<feet+2.35&&ceiling<Infinity)return {...ground,height:Infinity,blocked:true};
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
 for(const {x,z} of towns)mark(x,z,52,24,(u,v,r)=>abs(u-x)<44+r&&abs(v-z)<16+r);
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
 const deck={layers,towns,edges,lamps,sample,spawn,nearest,occupied,reserved};
 cache.set(chart,deck);
 return deck;
}
