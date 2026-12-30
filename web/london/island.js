// Design metres are converted once, before skinning by the actual whale.
// No preview hull, landscape, foliage or water is submitted here.
import {worldScale} from '../fauna/species.js';
import {crown} from './survey.js';
import {city,stone,bone,iron,oak,brass,ink} from './city.js';
import {materials} from './materials.js';
const S=worldScale*crown/1.70,X=3860,Z=-660,Y=1120;
const {sin,cos,PI,abs,max,min,ceil,floor,hypot}=Math;
const west = (3800-X)/S,east=(4670-X)/S,south=(280-Z)/S;
const wx=u=>X+u*S,wz=v=>Z+v*S,wy=h=>Y+h*S;
const localX=x=>(x-X)/S,localZ=z=>(z-Z)/S;
export const passenger=(offset=0)=>({...cityStart,offset});
const cityStart={x:wx(44),z:wz(-4.37),y:1133.443};
const lerp=(a,b,t)=>a+(b-a)*t;

// Measure the highest real terrace under adjoining plots. A continuous
// grade between samples carries the road and the paint on the same plane.
function profiles(bed){
 const line=(v,depth,start,end)=>{
   const keys=[];
   for(let a=start;a<end;a+=20){
     let top=1117;
     for(let x=a;x<a+20;x+=.95)for(let z=v-depth;z<=v+depth;z+=.95)
       top=max(top,bed(wx(x),wz(z))||0);
     keys.push((top-Y)/S+.41);
   }
   const nodes=Array.from({length:keys.length+1},(_,i)=>max(keys[i-1]??-10,keys[i]??-10));
   // Bound the change of grade near thresholds and under the great hall.
   if(!v)for(let i=7;i<=12;i++)nodes[i]=max(...nodes.slice(7,13));
   for(let pass=0;pass<2;pass++){
     for(let i=1;i<nodes.length;i++)nodes[i]=max(nodes[i],nodes[i-1]-2.21);
     nodes.reverse();
   }
   return u=>{
     const t=max(0,min(nodes.length-1,(u-start)/20)),i=floor(t);
     return lerp(nodes[i],nodes[i+1]??nodes[i],t-i);
   };
 };
 const a=line(0,46,0,360),b=line(south,16,-40,400);
 return (x,z=0)=>z===south?b(x):a(x);
}
function plan(){
 const extra=[];
 for(const u of [15,25,35,45,55,105,115,125,135,145,155,265,275,325,335,345,355,365]){
   for(const s of [-1,1])extra.push([u,s,100+extra.length,south]);
 }
 return extra;
}
function neighbourhood({block:B,local,beam,sign,road,stats,ground}){
 Object.assign(stats,{bridges:0,squares:0,fountains:0});
 const green=0x24615c,cream=0xf3e3c7,blue=0x2a516b;
 function lamp(b,x,z){
   for(const [y,w,h,c] of [[.16,.38,.32,iron],[.57,.212,.51,iron],[1.94,.092,2.35,iron],[3.13,.44,.112,brass],[3.44,.337,.519,0xffe392],[3.74,.48,.104,iron],[3.86,.254,.14,iron],[3.99,.076,.17,brass]])
     b(x,y,z,w,h,w,c,c===0xffe392?6:0,y<2);
 }
 function rail(b,x,z,along,w){
   const put=(u,y,d,h,c,solid=true)=>b(x+(along?u:0),y,z+(along?0:u),along?d:.071,h,along?.071:d,c,0,solid);
   put(0,.112,w,.18,iron);put(0,1.03,w,.081,brass);
   const count=ceil(w/.286);
   for(let i=0;i<count;i++)put(w*((i+.5)/count-.5),.567,.046,.889,iron,false);
   put(0,.561,w,.052,iron);
 }
 function fountain(b,x,z){
   // Carved, dry bowls. Water belongs exclusively to the existing simulation.
   for(let i=0;i<16;i++){
     const a=i*PI/8;
     b(x+2.24*cos(a),.248,z+2.24*sin(a),.254,.496,.91,stone,2,true,a);
     b(x+2.24*cos(a),.529,z+2.24*sin(a),.358,.081,.94,bone,0,true,a);
   }
   for(const [y,r,h,c] of [[.145,1.61,.29,stone],[.452,.78,.34,iron],[.845,.381,.49,green],[1.144,.69,.126,brass],[1.27,1.17,.132,green],[1.4,1.32,.128,brass],[1.73,.192,.546,green],[2.08,.549,.16,green],[2.189,.693,.069,brass],[2.434,.142,.422,green],[2.712,.191,.224,brass]]){
     for(let j=0;j<8;j++)b(x,y,z,r*2,h,r*.394,c,0,true,PI*j/8);
   }
   stats.fountains++;
 }
 function square(x,v,name,dir){
   const h=road(x,v)+.12,z=v+dir*15;
   const b=local(x,h,z,dir);
   b(0,-.526,0,25.6,1.05,17.92,0xbeb3a4,2);
   for(const s of [-1,1]){
     for(const a of [-1,1]){
       lamp(b,10.8*s,a*6.83);
       const drop=max(1.4,h-ground(x+s*11,z+dir*a*7.4)+.24);
       b(s*11,-drop/2-.373,a*7.4,1.34,drop-.746,1.47,stone,1);
       rail(b,12.55*s,5.35*a,false,6.9);
       rail(b,7.5*s,8.73*a,true,9.71);
     }
     for(const k of [-1,1]){
       const u=s*7.7,d=k*4.692;
       for(let i=0;i<5;i++)b(u,.455,d-.216+i*.108,2.34,.068,.098,oak,3);
       for(let i=0;i<4;i++)b(u,.631+.101*i,d+.261*k,2.34,.098,.072,oak,3);
       for(const t of [-1,1])b(u+t*.944,.237,d,.098,.474,.578,iron);
     }
     b(4.4*s,.018,0,.241,.027,17.72,0x897665,0,false);
   }
   // Survey the landing beyond the back gate. Leave the original
   // trees and the ground under the stairs untouched.
   const landing=ground(x,v+dir*37.2);
   const start=24.02,run=13.18,n=ceil(run/.295);
   for(let i=0;i<n;i++){
     const t=(i+.5)/n,d=start+run*t,top=lerp(h,landing,(i+1)/n);
     const base=min(top-.35,ground(x,v+dir*d)-.24);
     B(x,(top+base)/2,v+dir*d,3.48,top-base,run/n,stone,2);
     if(i%4===0)for(const s of [-1,1])
       B(x+1.65*s,top+.473,v+dir*d,.067,.95,.067,iron);
   }
   for(const s of [-1,1]){
     const u=x+s*1.65;
     beam([u,h+.931,v+dir*start],[u,landing+.931,v+dir*(start+run)],.087,brass);
   }
   fountain(b,0,0);
   b(-3.56,1.41,-7.54,.098,2.82,.098,iron);
   b(-3.56,2.48,-7.54,3.49,.56,.151,green);
   b(-3.56,2.48,-7.54-dir*.093,3.31,.433,.037,0xffffff,sign(name,'#1d4845'),false);
   stats.squares++;
 }
 // Supporting arches follow the street levels down to the actual bed.
 for(const [v,a,end] of [[0,west,east],[-23,1,109],[23,1,109],[south,west,east]]){
   for(let x=a+2;x<end;x+=5){
     const top=road(x,v)-.18,low=ground(x,v);
     if(top-low<.31)continue;
     const drop=top-low+.21;
     const width=v===0||v===south?11.91:11.72;
     B(x,top-drop/2,v,1.126,drop,width,stone,1);
     for(let j=0;j<3;j++)B(x,top-.106-j*.19,v,4.984-j*1.326,.193,width+.017*j,stone,2);
   }
 }
 // Inclined slabs run in either direction. The collision sample uses
 // their analytic top plane even on the ramps above the river.
 function strip(x,z,span,width,h0,h1,across=false,mat=2,colour=0xc5bcae){
   const grade=(h1-h0)/span,p=Math.atan(grade),d=.584,t=(h0+h1)/2;
   B(x+(across?0:1)*d*sin(p)/2,t-d*cos(p)/2,z+(across?1:0)*d*sin(p)/2,
     span/cos(p),d,width,colour,mat,true,across?PI/2:0,p,{x,z,across,top:t,grade,span:span/2});
 }
 for(const [a,b,v] of [[west-4.63,0,0],[360,east+4.63,0],[west-4.63,east+4.63,south]]){
   for(let u=a;u<b;){
     const end=min(b,Math.floor(u+.0001)+1),x=(u+end)/2;
     strip(x,v,end-u,12.1,road(u,v)+.12,road(end,v)+.12);
     if(v===south&&floor(u)%10===0){
       const b=local(x,road(x,v)+.12,v);
       for(const k of [-1,1])lamp(b,0,k*4.15);
     }
     u=end;
   }
 }
 for(const [x,s] of [[81,1],[183,-1],[241,1],[302,-1]])square(x,south,['TRINITY SQUARE','BOROUGH MARKET','POTTERS FIELDS','HAY’S GALLERIA'][stats.squares],s);
 for(const [x,style] of [[west,0],[east,1]]){
   const h0=road(x)+.12,h1=road(x,south)+.12;
   const peak=max(h0,h1,style?4.3:9.4);
   const height=z=>lerp(peak,z<south/2?h0:h1,max(0,1-(min(z,south-z)-6.05)/115));
   for(let i=0;i<ceil((south-12.1)/3);i++){
     const a=6.05+3*i,b=min(a+3,south-6.05),z=(a+b)/2,h=height(z);
     strip(x,z,b-a,9.26,height(a),height(b),true,style?3:2,style?0xb18969:0xd4c8ab);
     const f=local(x,h,z);
     for(const s of [-1,1]){
       const u=x+s*4.481;
       for(const y of [.14,.61,1.122])beam([u,height(a)+y,a],[u,height(b)+y,b],.084,style?blue:green);
       f(s*4.473,.575,0,.13,1.15,.138,iron);
       if(i%6===1)lamp(f,s*3.925,0);
       for(let j=0;j<8;j++)f(s*4.481,.572,(b-a)*((j+.5)/8-.5),.065,1.128,.038,iron);
       if(i%13===2){
         f(s*3.19,-11,0,1.95,21.3,2.64,stone,1);
         f(s*3.19,-1.005,0,2.79,.869,3.15,iron);
       }
     }
   }
   // Clear central openings, separate masonry piers and elevated catwalks.
   for(const v of [south*.41,south*.547]){
     const b=local(x,height(v),v);
     for(const s of [-1,1]){
       for(const [y,w,h,c] of [[-6,5.2,13,stone],[6.24,4.56,12.5,cream],[12.71,5.22,.48,brass],[15.24,4.32,4.67,stone],[17.73,4.72,.52,cream]])
         b(s*5.545,y,0,w,h,w,c,2);
       for(let j=0;j<13;j++)b(s*5.545,18+j*.393,0,4.74-.35*j,.394,4.74-.35*j,style?blue:green);
       for(let k=0;k<3;k++)for(const a of [-1,1]){
         b(s*5.545,2.2+k*3.61,a*2.316,1.32,2.39,.13,ink);
         b(s*5.545,2.2+k*3.61,a*2.411,.103,2.39,.08,brass);
       }
       const l=x+s*4.431;
       for(const dir of [-1,1])for(let j=0;j<16;j++){
         const p=k=>[l,height(v)+1+15*(1-k/16)**2,v+dir*k*(dir<0&&v<south/2||dir>0&&v>south/2?4.74:south*.137/32)];
         beam(p(j),p(j+1),.361,style?blue:green);
         const [u,y,z]=p(j);
         beam([u,height(z)+1,z],[u,y,z],.087,iron);
       }
     }
     b(0,12.55,0,7.61,1.97,3.426,stone,2);
     for(let k=-3;k<=3;k++)for(const s of [-1,1])b(k*.869,12.52,s*1.763,.511,1.14,.14,blue);
   }
   stats.bridges++;
 }
}

function avenues(road){
 return [-1,1].map(dir=>{
   const length=352*S;
   const sample=d=>{
     const x=dir>0?4+d/S:356-d/S;
     return {x:wx(x),z:wz(dir*1.51),y:wy(road(x))+.09,yaw:dir*PI/2,slope:dir*(road(x+.5)-road(x-.5))};
   };
   const nodes=Array.from({length:177},(_,i)=>({d:i*2*S,u:dir,v:0,...sample(i*2*S)}));
   const nearest=(x,z)=>nodes.reduce((a,b)=>abs(a.x-x)<abs(b.x-x)?a:b);
   return {line:11,direction:dir>0,length,nodes,sample,nearest};
 });
}
export function district(g,land,valley){
 const bed=(x,z)=>land.ground(x,z)||valley.floor(x,z);
 const road=profiles(bed);
 const palette=typeof document==='undefined'?{tiles:[],sign:()=>9,rnd:()=>.47,clock:8,poster:10}:materials();
 const layout=city(palette,{live:true,road,extra:plan(),expand:neighbourhood,
   ground:(x,z)=>((bed(wx(x),wz(z))||1110)-Y)/S});
 g.group('Londres · Westminster y South Bank');
 g.layer=6;
 for(const {data:v} of layout.batches.values())for(let i=0;i<v.length;i+=10){
   const [x,y,z,w,h,d,c,mat,yaw,pitch]=v.slice(i,i+10);
   const a=cos(yaw),b=sin(yaw),l=cos(pitch),r=sin(pitch);
   g.detail=max(w,h,d)>1.63||mat>=8?1:2;
   g.oriented([wx(x),wy(y),wz(z)],[w*S*a*l,w*S*r,w*S*b*l],[-h*S*a*r,h*S*l,-h*S*b*r],[-d*S*b,0,d*S*a],c,-mat);
 }
 layout.batches.clear();
 g.layer=g.detail=0;
 const plots=[null,...layout.addresses.map(({x,y,lane,s,label,L},i)=>({
   id:i+1,x:wx(x),z:wz(lane+s*6.07),base:wy(y),s,L,name:label+' · '+(i+1)
 }))];
 Object.assign(cityStart,{y:wy(road(44)+.12)});
 function room(x,z,y){
   const p=plots.find(p=>p&&abs(p.x-x)<5*S&&(z-p.z)*p.s>=0&&(z-p.z)*p.s<9*S&&y>=p.base-.22&&y<p.base+p.L*3.42*S);
   if(p)return {p,j:floor((y-p.base+.22)/(3.42*S))};
 }
 function visit(p,j){
   return {x:p.x+(j?2.14*S:0),y:p.base+j*3.42*S,z:p.z+p.s*S*(j?3.42:1.2),travel:j?-PI/2:p.s>0?PI:0};
 }
 function sample(x,z,feet,damage,radius=.208*S){
   const u=localX(x),v=localZ(z),h=(feet-Y)/S;
   const cut=damage?.version?(a,b,lo,hi,y)=>{
     const base=max(lo,min(y+.07,hi-.01));
     return damage.clear(x,wy(base),z,wy(min(hi,y+1.7)));
   }:null;
   const result=layout.sample(u,v,h,.265,cut,min(.23,radius/S));
   const terrain=bed(x,z);
   return {height:max(terrain??-Infinity,wy(result.height)),ceiling:wy(result.ceiling),broken:!!cut&&damage.missing(x,feet-.05,z)};
 }
 const pavement=(x,z)=>bed(x,z)??1110;
 const stops=[['Westminster',76,-4.46,1.47],['St Paul’s',296,-4,0],
   ['Puente de Westminster',west,75,PI],['Tower Bridge',east,195,PI],
   ['Trinity Square',81,south+8,PI],['Borough Market',183,south-8,0],
   ['Potters Fields',241,south+8,PI],['Hay’s Galleria',302,south-8,0]]
   .map(([name,u,v,travel])=>({name,x:wx(u),z:wz(v),travel,y:sample(wx(u),wz(v),3000).height}));
 return {walkable:true,sample,pavement,lanes:avenues(road),stats:layout.stats,tiles:palette.tiles,
    directory:{plots,room,stops,visit,scale:S},trees:land.trees,meadow:land.meadow};
}
