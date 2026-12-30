// Design metres are converted once, before skinning by the actual whale.
// No preview hull, landscape, foliage or water is submitted here.
import {worldScale} from '../fauna/species.js';
import {crown} from './survey.js';
import {city,stone} from './city.js';
import {civic} from './civic.js';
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
function neighbourhood(api){
 const {block:B,local,stats,road,ground}=api;
 const {lamp,square,strip,bridge}=civic(api);
 Object.assign(stats,{bridges:0,squares:0,fountains:0});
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
 bridge(west,0,south);
 bridge(east,1,south);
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
