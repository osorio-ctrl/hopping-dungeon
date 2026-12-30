// A pull-only, unbounded address space. Nothing loads until the host asks.
import {architecture,bone,brass} from './architecture.js';
import {buildings} from './buildings.js';
import {civic} from './civic.js';
import {furniture} from './furniture.js';
import {monuments} from './monuments.js';
import {materials} from './materials.js';

export const width=128,depth=144;
const junction=9,half=depth/2;
const squares=['TRINITY SQUARE','BOROUGH MARKET','POTTERS FIELDS','HAY’S GALLERIA'];
const mix=(a,b,t)=>a+(b-a)*t;
function random(key){
 let h=2166136261;
 for(const c of key)h=Math.imul(h^c.charCodeAt(0),16777619);
 return ()=>{
   h=(h+0x6D2B79F5)|0;
   let n=Math.imul(h^(h>>>15),h|1);
   n^=n+Math.imul(n^(n>>>7),n|61);
   return ((n^(n>>>14))>>>0)/4294967296;
 };
}
export function sectorAt(x,z){
 return [Math.floor(x/width),Math.floor((z+half)/depth)];
}

// Translate all three drawing primitives, including analytic collision planes.
// Coordinates in the returned batches stay close to the chunk origin.
function offset(api,dx,dz){
 const shift=([x,y,z])=>[x+dx,y,z+dz];
 return {...api,
   block(x,y,z,w,h,d,c,m,s,yaw,pitch,ramp){
     api.block(x+dx,y,z+dz,w,h,d,c,m,s,yaw,pitch,
       ramp&&{...ramp,x:ramp.x+dx,z:ramp.z+dz});
   },
   local:(x,y,z,s)=>api.local(x+dx,y,z+dz,s),
   beam:(a,b,...args)=>api.beam(shift(a),shift(b),...args),
   road:(x,z=0)=>api.road(x+dx,z+dz),
   ground:(x,z)=>api.ground(x+dx,z+dz)
 };
}

// Keep tile numbers deterministic even with a shared browser atlas. In Node
// the same slots hold sign descriptors so exporters need no canvas or DOM.
function palette(atlas,rnd){
 const tiles=atlas?atlas.tiles.slice(0,10):Array(10).fill(null),cache=new Map();
 function sign(...args){
   const key=JSON.stringify(args);
   if(!cache.has(key))cache.set(key,tiles.push(atlas?atlas.tiles[atlas.sign(...args)]:{sign:args})-1);
   return cache.get(key);
 }
 return {rnd,sign,tiles,clock:atlas?.clock??8,poster:atlas?.poster??9};
}

export function createLondon({seed=475,heightAt=()=>0,allow=()=>true,bridgeAt,
                              landmarks=true,paving=true}={}){
 let atlas;
 if(typeof seed!=='string'&&!Number.isSafeInteger(seed))throw TypeError('Expected a string or integer seed');
 const level=(x,z)=>{
   const y=heightAt(x,z);
   if(!Number.isFinite(y))throw RangeError('Invalid site elevation at '+[x,z]);
   return y;
 };
 function plan(i,j){
   if(!Number.isSafeInteger(i)||!Number.isSafeInteger(j)||
      Math.abs(i)>(Number.MAX_SAFE_INTEGER-width*2)/width||Math.abs(j)>(Number.MAX_SAFE_INTEGER-depth*2)/depth)
     throw RangeError('Expected integer sector coordinates');
   const key=[seed,i,j].join('/'),x=i*width,z=j*depth;
   const rnd=random(key),lots=[],plazas=[],links=[],icons=[];
   const centre=landmarks&&i===0&&j===0,church=landmarks&&i===1&&j===0;
   const fits=(kind,u,v,w,d)=>allow({kind,x:x+u,z:z+v,w,d});
   if(centre){
     if(fits('westminster',60,-15,91,23))icons.push(['westminster',-139]);
     if(fits('eye',70,48,115,35))icons.push(['eye',-137]);
   }
   if(church&&fits('cathedral',66,-25,31,42))icons.push(['cathedral',-230]);
   for(const s of [-1,1]){
     // Both ends ask the same question about one edge. Never query a neighbour.
     const edge=j+(s<0?-1:0),pick=random([seed,i,edge,'link'].join('/'));
     const crossing=bridgeAt?bridgeAt(x+junction,edge*depth+half):pick()<.19;
     links.push({s,bridge:!!crossing,style:pick()<.5?0:1});
     if(centre&&s<0)continue;
     const start=church&&s<0?-1:rnd()<.45?Math.floor(rnd()*8):-1;
     if(start>=0){
       const u=36+10*start;
       const names=squares.filter(name=>name!==plazas[0]?.name);
       const name=names[Math.floor(rnd()*names.length)];
       if(fits('square',u,22*s,26,32))plazas.push({x:u,s,name});
     }
     for(let k=0;k<10;k++){
       const u=26+10*k,id=Math.floor(rnd()*120),show=rnd()<.045;
       if(start>=0&&k>=start&&k<start+3)continue;
       if(church&&s<0&&Math.abs(u-66)<=20)continue;
       if(fits('house',u,s*10,10,12))lots.push({x:u,s,id,show,lane:0,key:key+'/'+s+'/'+k});
     }
   }
   return {key,x,z,lots,plazas,links,icons};
 }

 function chunk(i,j){
   const p=plan(i,j),{x,z}=p;
   if(!atlas&&typeof document!=='undefined')atlas=materials();
   const ground=(u,v)=>level(x+u,z+v);
   const h=ground(junction,0),next=ground(width+junction,0);
   const start=p.icons.length?108:18;
   // Each crossroad has one shared elevation. Roads and doorways read
   // the same grade, and a host can supply its own surveyed levels.
   const road=(u,v=0)=>v?ground(junction,v):mix(h,next,Math.max(0,(u-start)/(width-start)));
   const {api,...data}=architecture(palette(atlas,random(p.key+'/details')),{ground,road,live:true});
   Object.assign(data.stats,{bridges:0,squares:0,fountains:0});
   const {square,strip,lamp:pathLamp}=civic(api);
   const {lamp,phone,bin,bench,signal}=furniture(api);
   if(paving){
     for(let k=0;k<width;k++){
       const a=road(k),b=road(k+1);
       strip(k+.5,0,1,6.18,a,b,false,4,0x565961);
       for(const s of [-1,1]){
         strip(k+.5,s*4.57,1,2.96,a+.12,b+.12);
         if(k<5||k>13)api.block(k+.5,(a+b)/2+.005,s*2.87,1,.006,.073,brass,0,false,0,Math.atan(b-a));
       }
       if(k%6<3&&k>13)api.block(k+.5,(a+b)/2+.005,0,1,.006,.095,bone,0,false,0,Math.atan(b-a));
     }
     for(let k=-3;k<=3;k++)api.block(junction,h+.005,k*.8,3,.006,.364,bone,0,false);
     for(const {s,bridge,style} of p.links){
       if(bridge){
         const frame=s>0?api:offset(api,0,-depth);
         civic(frame).bridge(junction,style,depth,s);
       }else{
         const y=h+.12,mid=(h+ground(junction,s*depth))/2+.12;
         const n=22;
         for(let k=0;k<n;k++){
           const d=(half-6.05)/n,v=s*(6.05+(k+.5)*d);
           const a=mix(y,mid,k/n),b=mix(y,mid,(k+1)/n);
           strip(junction,v,d,9.26,s>0?a:b,s>0?b:a,true);
           if(k%5===2)pathLamp(api.local(junction,(a+b)/2,v),s*3.93,0);
         }
       }
     }
   }
   for(const s of [-1,1]){
     signal(junction+s*2.3,3.7*s);
     for(let u=21;u<width;u+=20){
       if(s<0&&p.icons.some(([kind])=>kind==='westminster'))continue;
       lamp(u,s*3.59);
       if(u%40===21)bin(u+1.3,3.65*s,u===21);
     }
   }
   phone(16,4.71,1);
   bench(16.4,-4.69);
   for(const q of p.plazas)square(q.x,0,q.name,q.s);
   for(const [part,dx] of p.icons)monuments(offset(api,dx,0),part);
   buildings({...api,lots:p.lots});
   data.addresses.forEach((a,k)=>{a.key=p.lots[k].key});
   return {...data,plan:p};
 }
 // Compute only the change in a moving window. The consumer owns geometry
 // and GPU resources and can budget the queued builds over several frames.
 function windowAround(x,z,radius=1,previous=[]){
   if(!Number.isSafeInteger(radius)||radius<0)throw RangeError('Expected a nonnegative radius');
   const [a,b]=sectorAt(x,z);
   if(!Number.isFinite(a+b))throw RangeError('Invalid world coordinates');
   const old=new Map(previous.map(p=>[p.key,p])),active=[],add=[];
   for(let di=-radius;di<=radius;di++)for(let dj=-radius;dj<=radius;dj++){
     const i=a+di,j=b+dj,key=[seed,i,j].join('/');
     const entry={i,j,key};
     active.push(entry);
     if(!old.delete(key))add.push(entry);
   }
   const distance=p=>(p.i-a)**2+(p.j-b)**2;
   add.sort((l,r)=>distance(l)-distance(r));
   return {active,add,remove:[...old.values()]};
 }
 return {plan,chunk,sectorAt,windowAround};
}
