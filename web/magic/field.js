import {excavations} from '../combat/earth.js';
import {burrows} from '../fauna/burrows.js';
import {profile} from './relief.js';
import {traits} from './materials.js';
import {offset,point} from './coordinates.js';
export {offset,point};
import {clamp} from '../world.js';
export const N=256,half=N/2;
const large=op=>['ridge','doom','asteroid','volcano','fort','icefield','quake','eruption'].includes(op);
export function impactRadius({family,op},level,jet=false,area=1){
 const r=jet?1.45:family==='lava'?15:large(op)?12:family==='void'||family==='stone'?8:6;
 return r*(.6+.2*level)*area;
}
const key='hd:terrain:3';
// Never read old spell saves, even in storage that disallows removal.
// Old tools, craters, scorches and tunnels shared one untagged journal.
export function retireSpells(storage){
 for(const id of ['hd:elemental:2','hopping.water.1']){
   try{storage?.removeItem(id)}catch{}
 }
}
const smooth=x=>x*x*(3-2*x);
// Georeferenced edits stay separate from streamed DEMs. Only rebuild the nearby
// one-metre field on simulation steps, never on a camera turn.
export function landscape(storage,fields){
 retireSpells(storage);
 const dens=burrows(),earth=excavations(storage);
 let edits=[],sources=[],anchor,dirty=true,elapsed=0,saveIn=0,time=0,revision=0,saved=true;
 try{edits=JSON.parse(storage?.getItem(key)||'[]').filter(e=>!e.wall&&Number.isFinite(e.lon+e.lat+e.r+e.h)).slice(-256)}catch{}
 const pixels=new Uint8Array(N*N*4);
 const fires=[],flying=[];
 const shapes=new WeakMap();
 function samples(e,cx,cy){
   const old=shapes.get(e);
   if(old&&old.cx===cx&&old.cy===cy)return old.values;
   const values=[];
   const a=Math.sin(e.dir),b=Math.cos(e.dir),r=e.r;
   for(let y=Math.max(-half,Math.floor(cy-r));y<=Math.min(half-1,cy+r);y++)
   for(let x=Math.max(-half,Math.floor(cx-r));x<=Math.min(half-1,cx+r);x++){
     const dx=(x-cx)/r,dy=(y-cy)/r,d=Math.hypot(dx,dy);
     if(d>=1)continue;
     const s=dx*b-dy*a,l=dx*a+dy*b;
     const shape=e.h?profile(e,s,l,fields):0;
     let lava=1;
     if(e.shape==='cone'){
       const vent=clamp((.35-d)*7,0,1);
       const channels=.08+.52*Math.pow(Math.max(0,Math.cos(Math.atan2(l,s)*9+3*d+e.kind)),12);
       lava=Math.max(vent,channels);
     }
     values.push(((y+half)*N+x+half)*4,Math.min(1,smooth(1-d)*3),shape,lava);
   }
   shapes.set(e,{cx,cy,values});return values;
 }
 // The same rock index, scale and strike angle survive travel and reload.
 function stomp(q,r,dir){
   // Four feet may touch in one frame. Batch their stamps into the next tick.
   dens.disturb(q,r);
   write({lon:q.lon,lat:q.lat,dir,r,h:-clamp(.012*r,.25,.55),shape:'paw',kind:0,rise:1,age:0});
 }
 function crushed(q){
   for(const e of edits)if(e.shape==='paw'&&Math.abs(q.lat-e.lat)*111195<e.r&&Math.hypot(...offset(e,q))<e.r*.89)return true;
   return false;
 }
 function quarry(q,rock){
   dens.disturb(q,rock.radius*2.1);
   const cut={...q,dir:rock.angle,r:rock.radius*2.1,h:-(rock.depth??rock.radius*.81),
     shape:'cut',kind:rock.mesh%5,rise:1,age:0};
   const evicted=edits.length===256?edits[0]:null;
   write(cut);if(anchor)rebuild();
   return ()=>{
     const i=edits.indexOf(cut);
     if(i<0)return;
     edits.splice(i,1);if(evicted)edits.unshift(evicted);
     dirty=true;if(anchor)rebuild();save();
   };
 }
 function settle(q,rock){
   write({...q,dir:rock.angle,r:rock.radius*2.6,h:rock.radius*.28,
     shape:'bed',kind:rock.mesh%5,rise:1,age:0,rock:{...rock}});
   if(anchor)rebuild();
 }
 // Short-lived droplets never evict persistent terrain edits. Accumulate at
 // most one film per metre, and keep the deposits fixed when recentering.
 let films=new Map();
 function soak(q,r=1.55,amount=1){
   if(!anchor)return;
   const [cx,cy]=offset(anchor,q);
   for(let y=Math.floor(cy-r);y<=cy+r;y++)for(let x=Math.floor(cx-r);x<=cx+r;x++){
     if(Math.abs(x)>=half||Math.abs(y)>=half)continue;
     const strength=amount*clamp((r-Math.hypot(x-cx,y-cy))*1.35,0,1);
     const i=(y+half)*N+x+half;
     if(strength>(films.get(i)||0)){films.set(i,strength);dirty=true}
   }
 }
 function recenter(focus){
   const next={lon:focus.lon,lat:focus.lat};
   if(films.size){
     const old=films;films=new Map();
     for(const [i,v] of old){
       const [x,y]=offset(next,point(anchor,i%N-half,Math.floor(i/N)-half));
       if(Math.abs(x)<half-1&&Math.abs(y)<half-1)films.set((Math.round(y)+half)*N+Math.round(x)+half,v);
     }
   }
   anchor=next;dirty=true;
 }
 function wake(from,to,p,dir,level,previous,area=1){
   const {heat,swirl}=traits(p);
   let s=previous;
   if(!s||!sources.includes(s)){
     s={...from,dir,area,op:p.op,duration:2.2,power:.64+.17*level,heat,humidity:0,
       gust:swirl?20:17,swirl,trail:true};
     sources.push(s);if(sources.length>32)sources.shift();
   }
   s.age=0;
   [s.dx,s.dy]=offset(s,to);return s;
 }
 function save(){
   saveIn=0;
   try{storage?.setItem(key,JSON.stringify(edits));saved=!!storage}catch{saved=false}
 }
 function delta(q){
   return earth.delta(q)+relief(q)+(dens.active.size?dens.delta(q):0);
 }
 function relief(q){
   if(!anchor||(!edits.length&&!earth.holes.length))return 0;
   const [x,y]=offset(anchor,q),u=x+half,v=y+half;
   if(u<0||v<0||u>=N-1||v>=N-1)return 0;
   const i=(Math.floor(v)*N+Math.floor(u))*4,f=u%1,g=v%1;
   return ((pixels[i]*(1-f)+pixels[i+4]*f)*(1-g)+(pixels[i+4*N]*(1-f)+pixels[i+4*N+4]*f)*g-96)*.125;
 }
 function cell(q){
   if(!anchor||(!edits.length&&!earth.holes.length&&!films.size))return {};
   const [x,y]=offset(anchor,q);
   if(Math.max(Math.abs(x),Math.abs(y))>half-1)return {};
   const i=((Math.round(y)+half)*N+Math.round(x)+half)*4;
   return {char:pixels[i+1]/255,wet:pixels[i+2]/255,heat:(pixels[i+3]-128)/127};
 }
 // Old 28 cm columns remain readable without rewriting the save. Blend
 // neighbours by maximum depth so a row of cuts cannot sum into a chasm.
 let legacyAnchor,legacyCount,legacyPixels;
 function oldGround(){
   if(!earth.holes.length)return;
   if(legacyAnchor!==anchor||legacyCount!==earth.holes.length){
     legacyAnchor=anchor;legacyCount=earth.holes.length;
     legacyPixels=new Uint8Array(N*N);
     for(const d of earth.holes){
       const [x,y]=offset(anchor,d);
       if(Math.max(Math.abs(x),Math.abs(y))>half+4)continue;
       const radius=Math.min(4,1.35+d.depth*.6);
       for(let j=Math.max(-half,Math.ceil(y-radius));j<=Math.min(half-1,y+radius);j++)
       for(let i=Math.max(-half,Math.ceil(x-radius));i<=Math.min(half-1,x+radius);i++){
         const t=1-((i-x)**2+(j-y)**2)/(radius*radius);
         if(t<=0)continue;
         const k=(j+half)*N+i+half;
         legacyPixels[k]=Math.max(legacyPixels[k],Math.round(8*Math.min(6,d.depth)*smooth(t)));
       }
     }
   }
   for(let i=0;i<legacyPixels.length;i++)pixels[i*4]-=legacyPixels[i];
 }
 function rebuild(){
   fires.length=0;
   new Uint32Array(pixels.buffer).fill(0x80000060);
   oldGround();
   for(const e of edits){
     const [cx,cy]=offset(anchor,e),r=e.r;
     if(Math.abs(cx)>half+r||Math.abs(cy)>half+r)continue;
     const cells=samples(e,cx,cy);
     for(let i=0;i<cells.length;i+=4){
       const k=cells[i],w=cells[i+1],shape=cells[i+2],lava=cells[i+3];
       if(e.restore){
         pixels[k]=Math.round(96+(pixels[k]-96)*(1-w));
         pixels[k+1]*=1-w;pixels[k+2]*=1-w;pixels[k+3]=128;continue;
       }
       const change=e.h*8*shape*(e.rise??1);
       pixels[k]=clamp(pixels[k]+Math.sign(change)*Math.round(Math.abs(change)),1,255);
       if(e.wet){
         pixels[k+2]=Math.max(pixels[k+2],Math.round(255*w*e.wet));
         if(w>.12)pixels[k+3]=128;
       }
       if(e.charred||e.burn){
         const fuel=1-pixels[k+2]/255;
         pixels[k+1]=Math.max(pixels[k+1],Math.round(w*fuel*255));
         pixels[k+2]*=1-w*.7;
         // Lava concentrates in the vent and in narrow downhill channels.
         pixels[k+3]=128+Math.round(127*e.burn*w*fuel*lava);
       }else if(e.cold)pixels[k+3]=128-Math.round(127*e.cold*w);
       if(Math.abs(e.h)>.5)pixels[k+1]=Math.max(pixels[k+1],Math.round(w*172));
     }
   }
   for(const [i,amount] of films){
     const k=i*4;
     pixels[k+2]=Math.max(pixels[k+2],Math.round(amount*255));
     if(pixels[k+3]>128)pixels[k+3]=128+(pixels[k+3]-128)*Math.max(0,1-2*amount);
   }
   for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]>137)fires.push([i/4%N-half,Math.floor(i/4/N)-half,(pixels[i+3]-128)/127]);
   revision++;dirty=false;
 }
 function write(edit){
   edits.push(edit);if(edits.length>256)edits.shift();
   dirty=true;if(!saveIn)saveIn=1;
 }
 function impact(q,p,level,dir,water=false,jet=false,area=1){
   if(dens.active.size)dens.disturb(q,impactRadius(p,level,jet,area));
   if(q.wall)return 0;
   const {family:f,op}=p, scale=.6+.2*level;
   const hot=['fire','light','lava'].includes(f)||['meteor','asteroid','doom','star','comet','shower','inferno','ash','thunder'].includes(op);
   const wet=['water','mud','mist','ice'].includes(f)||['waterspout','cyclone'].includes(op);
   const rocky=f==='stone',pit=f==='void',cold=f==='ice';
   const huge=large(op);
   let h=(rocky?(huge?12:5):pit?(huge?-7:-3.6):f==='lava'?9:f==='mud'?-1.65:op==='blast'?-2.2:0)*scale;
   const r=impactRadius(p,level,jet,area);
   const shape=op==='ridge'?'ridge':f==='lava'?'cone':op==='fort'||op==='moat'?'ring':pit?'pit':rocky?'bench':'dome';
   const {wind,swirl,heat}=traits(p);
   const frozen=water&&cell(q).heat<-.1;
   if(f==='life'&&anchor){
     const [x,y]=offset(anchor,q);
     for(const i of films.keys())if(Math.hypot(i%N-half-x,Math.floor(i/N)-half-y)<r)films.delete(i);
   }
   if(f==='life')for(const edit of edits)if(edit.rock&&Math.hypot(...offset(q,edit))<r)delete edit.rock;
   if((hot||wet||h||f==='life')&&(!water||h>0||cold||frozen)){
     const melt=frozen&&hot;
     write({...q,dir,r,h,shape,kind:Math.abs(Math.floor(q.lon*10000+q.lat*151))%5,rise:h>0?.04:1,charred:hot&&!water,burn:hot&&!water?1:0,cold:cold?1:0,wet:wet||melt?1:0,restore:f==='life',age:0});
     if(wet||f==='life'){
       for(const e of edits)if(e.burn&&Math.hypot(...offset(e,q))<r+.35*e.r)e.burn=0;
     }
   }
   if(wet||f==='life')for(const s of sources){
     if(Math.hypot(...offset(s,q))<r+3&&s.heat>0){
       s.heat*=.16;s.humidity=Math.max(0,s.humidity);
     }
   }
   const windy=wind;
   const steam=water&&hot||wet&&cell(q).heat>.1;
   const rain=['rain','storm','cyclone','snow','boil'].includes(op);
   sources.push({...q,dir,op,area,age:0,duration:rain?30:windy?16:24,power:scale,
     heat:steam?3:cold?-16:hot?13:heat,humidity:steam?58:wet?45:hot?-32:0,
     gust:windy?(swirl?26:op==='breeze'?10:21):hot?2:0,swirl,rain,steam});
   if(sources.length>32)sources.shift();
   if(anchor&&dirty)rebuild();
   return r;
 }
 function tick(dt,focus,air,canBurn){
   earth.select(focus);
   if(legacyCount!==earth.holes.length){dirty=true;legacyAnchor=null;legacyCount=earth.holes.length}
   time+=dt;elapsed+=dt;
   if(saveIn&&(saveIn-=dt)<=0)save();
   if(!anchor||Math.hypot(...offset(anchor,focus))>32)recenter(focus);
   if(sources.length)sources=sources.filter(s=>(s.age+=dt)<s.duration);
   for(const e of edits)if(e.rise<1){e.rise=Math.min(1,e.rise+dt*1.75);dirty=true}
   if(elapsed>=.33){
     const t=elapsed;elapsed=0;
     for(const [i,v] of films){
       const left=v-t*(.025+.0006*Math.max(0,air?.temp||0));
       if(left>0)films.set(i,left);else films.delete(i);
       dirty=true;
     }

     for(const e of edits.slice()){
       if(!e.burn&&!e.wet&&!e.cold)continue;
       e.age+=t;
       const wind=air||{u:0,v:0,rh:50},d=Math.hypot(wind.u,wind.v);
       if(e.burn){
         if(cell(e).wet>.58){e.burn=0;dirty=true;continue}
         const rain=sources.some(s=>s.rain&&Math.hypot(...offset(s,e))<18*s.area);
         if(!e.spread&&e.age>2.4&&e.r>2.3&&wind.rh<92&&!rain&&Math.hypot(...offset(anchor,e))<80){
           e.spread=true;
           const v=d>.3?Math.atan2(wind.u,wind.v):time;
           const child=point(e,Math.sin(v)*e.r,Math.cos(v)*e.r),c=cell(child);
           if(c.wet<.25&&c.char<.4&&canBurn(child))
             write({...child,r:Math.min(4,e.r*.68),h:0,dir:v,age:0,charred:true,burn:1,wet:0,cold:0});
         }
         e.burn=Math.max(0,e.burn-t*(rain?.7:.053+wind.rh*.00025));
       }
       e.cold=Math.max(0,e.cold-t*(.012+.001*Math.max(0,wind.temp||0)));
       e.wet=Math.max(0,e.wet-t*.011);
       dirty=true;
       if(!saveIn)saveIn=2;
     }
   }
   if(dirty)rebuild();
 }
 const squall={strength:0};
 function affect(a,lon,lat){
   if(squall.strength){
     const [dx,dy]=offset(squall,{lon,lat}),d=Math.hypot(dx,dy);
     const k=squall.strength*Math.exp(-(d*d)/(squall.vortex?1.6e7:6.4e7));
     const column=squall.column;
     if(column){
       const x=dx-column.x,y=dy-column.y,r=Math.hypot(x,y);
       const flow=k/Math.max(column.core,r);
       a.u-=flow*(y*column.spin+x*7);a.v+=flow*(x*column.spin-y*7);
       a.w+=k*column.lift;
     }else{
       a.u-=dy/(d+1)*38*k;a.v+=dx/(d+1)*38*k;a.w+=k*8;
     }
     a.pressure-=k*35;a.rh+=(100-a.rh)*k;
     a.cloud+=(100-a.cloud)*k;a.turb+=(100-a.turb)*k;
   }
   for(const s of sources){
     let [x,y]=offset(s,{lon,lat});
     if(s.trail){
       const along=clamp((x*s.dx+y*s.dy)/Math.max(.001,s.dx*s.dx+s.dy*s.dy),0,1);
       x-=along*s.dx;y-=along*s.dy;
     }
     const d=Math.hypot(x,y);
     if(d>100)continue;
     const t=s.power*(1-s.age/s.duration)**2*Math.exp(-d*d/(s.area*s.area*(s.trail?37:s.gust?285:520)));
     a.u+=s.gust*t*(s.swirl?-y/(d+1):Math.sin(s.dir));
     a.v+=s.gust*t*(s.swirl?x/(d+1):Math.cos(s.dir));
     a.w+=t*(s.heat*.07+(s.swirl?3:0));a.pressure-=t*(s.gust*.3+s.heat*.1);
     a.temp=clamp(a.temp+s.heat*t,-90,95);a.rh=clamp(a.rh+s.humidity*t,0,100);
     a.cloud=clamp(a.cloud+(s.rain?98:s.humidity*.66)*t,0,100);
     a.turb=clamp(a.turb+t*s.gust*3,0,100);
   }
   const k=Math.min(1,42/(Math.hypot(a.u,a.v)||1));
   a.u*=k;a.v*=k;a.w=clamp(a.w,-9,12);a.pressure=clamp(a.pressure,250,1100);
   a.speed=Math.hypot(a.u,a.v);return a;
 }
 return {dens,earth,squall,soak,wake,get damp(){return films.size>0},impact,quarry,stomp,crushed,settle,flying,tick,delta,cell,affect,save,pixels,fires,get anchor(){return anchor},get revision(){return revision+earth.version},
  get edits(){return edits},get sources(){return sources},get saved(){return saved},
  clear(){earth.clear();legacyAnchor=legacyPixels=null;dens.clear();films.clear();flying.length=0;edits=[];sources=[];dirty=true;save()}};
}
