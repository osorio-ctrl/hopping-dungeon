import {drop} from '../items/yields.js';
import {bodyFrame,worldCell} from '../combat/injury.js';
import {point,offset} from '../magic/coordinates.js';
import {species} from '../fauna/species.js';
import {strike} from '../fauna/physics.js';
import {hostile} from './assist.js';
import {home} from './line.js';
import {relative,absolute} from './tether.js';
import {size,bodyBase} from '../moth/range.js';
const {hypot,max,min,abs}=Math;
const flame={family:'fire',op:'ember'};

export function socket(a,cell){
 if(!a||a.dead||a.hp===0)return;
 if(a.pose&&Number.isFinite(a.pose.lon+a.pose.lat+a.pose.z))return a.pose;
 if(typeof a.rabbit==='boolean')return {lon:a.lon,lat:a.lat,z:bodyBase(a)+(a.rabbit?16*size(a):0)};
 const frame=bodyFrame(a);
 if(!frame)return;
 const p=worldCell(frame,cell||frame.grid.heart);
 if(!a.dorsal)return p;
 const [x,y]=offset({lon:0,lat:0},p);
 return {x,y,z:p.z};
}
export function guidance(a,dt,origin,actors,state){
 if(a.target?.dead||a.target?.hp===0)a.target=null;
 if(!a.target){
   let best=155;
   const tip=absolute(origin,a.p);
   for(const b of actors){
     if(!hostile(b,state)||b.dead||!b.hp)continue;
     const d=b.dorsal?hypot(b.x-tip.x,b.z+tip.y):hypot(...offset(tip,b));
     if(d>=best)continue;
     const q=socket(b);
     if(!q)continue;
     const r=hypot(...relative(tip,q));
     if(r<best){best=r;a.target=b}
   }
 }
 const q=socket(a.target);
 if(q)home(a,relative(origin,q),dt);
}
export function grappleTarget(q,deck,near,wounds,boss,scene,carrots,kind,ground,lake,flora,scree,velocity){
 const local=deck?{...point({lon:0,lat:0},q.x,q.y),z:q.z}:q;
 const trapped=wounds.weaponHit(local,.075,velocity,false,deck?near.local:near.actors,true);
 if(trapped){
   const {actor,cell}=trapped;
   return {actor,size:actor.contact?.height||species[actor.kind]?.size||1,point:()=>socket(actor,cell)};
 }
 if(!deck){
   const root=carrots.anchor(q);
   if(root)return kind==='rope'?root:false;
   for(const a of scene.giantPrey?.animals??[]){
     if(a.dead||abs(q.lat-a.lat)>.006)continue;
     const k=size(a),[x,y]=offset(a,q),h=(q.z-bodyBase(a))/k;
     if((x*x+y*y)/((a.rabbit?21:13)*k)**2+((h-(a.rabbit?25:0))/(a.rabbit?20:11))**2<1)
       return {actor:a,giant:true,size:6,point:()=>({...point(a,x,y),z:bodyBase(a)+k*h})};
   }
   const tree=near.plants?.length&&flora.strike(q,.057,false,near.plants);
   if(tree&&!tree.leaf||near.rocks?.length&&scree?.strike(q,.057,false,near.rocks))return kind==='rope'?{point:()=>q}:false;
 }
 const whale=boss.grapple?.(q,.075,deck);
 if(whale)return whale;
 let h;
 if(deck){
   const chart=boss.streets?.chart;
   if(!chart)return;
   if(deck.v7){
     const g=deck.v7.sample(q.x,-q.y,q.z);
     if(deck.v7.hit(q.x,q.z,-q.y,.06,true)||Number.isFinite(g.height)&&q.z<=g.height+.06)return kind==='rope'?{point:()=>q}:false;
     return;
   }
   if(chart.town.hit?.(q.x,q.z,-q.y,.06,false,true))return kind==='rope'?{point:()=>q}:false;
   const g=chart.groundAt(q.x,-q.y);
   if(!g.terrain||q.z<g.base)return;
   h=g.height;
 }else{
   h=ground.collision?.(q,.057)??ground(q.lon,q.lat);
   const wet=lake(q.lon,q.lat);
   if(h<=0||wet)h=(wet?h:0)-scene.waterDepth(q,wet);
 }
 if(q.z<=h+.06)return kind==='rope'?{point:()=>q}:false;
}

export function specialHit(type,p,origin,ctx){
 const {state,field,fauna,boss,scene,ground,lakeAt,flora,scree,fx}=ctx;
 const q=absolute(origin,p),deck=state.deck,blast=type==='blast';
 const chart=deck?boss.streets.chart:null;
 const h=deck?chart.groundAt(q.x,-q.y).height:ground(q.lon,q.lat);
 const wet=deck?q.z<deck.lake:q.z<(lakeAt(q.lon,q.lat)?h:0);
 if(!blast&&wet)return;
 if(blast){
   fx.blast(p);
   scene.foley?.('stone',1.45,0,{local:p});
 }else fx.fire(p,1.7);
 if(deck){
   if(blast){
     if(deck.v7){deck.v7.hit(q.x,q.z,-q.y,2.4);return}
     if(abs(h-q.z)<3.5)for(const [u,v] of [[0,0],[.75,0],[-.75,0],[0,.75],[0,-.75]])chart.cuts.dig(q.x+u,-q.y+v,1);
     chart.town.hit?.(q.x,q.z,-q.y,2.4,true);
     const plants=chart.cuts.candidates(q.x,q.z,-q.y,3);
     for(let i=0;i<min(96,plants.length);i++){
       const a=plants[i];
       if(hypot(a.x-q.x,a.z+q.y,a.y-q.z)>3.3)continue;
       chart.cuts.strike([a],a.x,a.y+.1,a.z,.2,'sword',origin,[3,0,4]);
     }
   }
 }else{
   if(!wet&&Number.isFinite(h)&&abs(q.z-h)<(blast?4:2)){
     if(blast){field.quarry({lon:q.lon,lat:q.lat},{angle:state.heading,radius:2.1,mesh:2,depth:1.65});drop(q,'stone',2,'soil')}
     else field.impact(q,flame,1,state.heading,false,false,.55);
   }
   if(blast){
     const mineral=field.caves?.mine(q,1.5);
     if(mineral)drop(q,mineral);
     scene.carrots?.damage(q,3.35,origin);
     for(const a of flora.candidates(q,4).slice(0,50)){
       const d=offset(q,a);
       if(hypot(...d)>4)continue;
       flora.strike({...a,z:max(a.z+.15,q.z)},.45,'sword',[a],[...d,3],q);
     }
     scree?.strike(q,2,'sword');
     field.grassStrike?.(q,3.7,'sword');
   }
 }
 for(const a of deck?.wildlife??fauna.actors){
   if(a.dead)continue;
   const d=deck?hypot(q.x-a.x,q.y+a.z):hypot(...offset(q,a));
   if(d>8)continue;
   const pos=socket(a);if(!pos)continue;
   const dv=relative(q,pos),r=hypot(...dv);
   if(r>(blast?5:1.7))continue;
   if(!blast){a.burning=2.8;continue}
   const f=(5-r)*2.9/max(r,.2);
   strike(a,dv[0]*f,dv[1]*f,4+abs(dv[2]*f),.85*(1-r/5),Date.now());
 }
}
