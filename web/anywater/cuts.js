import {gameStore} from '../saves.js';
import {drop} from '../items/yields.js';
import {offset,point} from '../magic/coordinates.js';
import {carve,closest,notch} from '../combat/carve.js';

// Marine geometry lives in a separate tangent frame. Keep marks in
// geographical metres and remesh only intersected boxes on the next rebuild.
export function marineCuts(){
 const key='hd.carve.1.reef';
 let marks=[],origin,level,dirty=false,step;
 const bins=new Map(),sand=new Map(),cuts=new Map();
 const bin=(x,y)=>Math.floor(x)+512*Math.floor(y);
 // Sample depressions on shared mesh corners. Collision interpolates the
 // same two triangles as sandBed, even where a mark crosses a terrace.
 const corner=(i,j)=>sand.get(i+512*j)||0;
 function interpolate(x,y,read){
   const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
   return (1-Math.max(u,v))*read(i,j)+Math.min(u,v)*read(i+1,j+1)
     +(u>v?(u-v)*read(i+1,j):(v-u)*read(i,j+1));
 }
 function dent(x,y,amount){
   const weight=(i,j)=>{
     const t=Math.max(0,1-((i-x)**2+(j-y)**2)/3.24);
     return t*t*(3-2*t);
   };
   const scale=amount/interpolate(x,y,weight);
   for(let j=Math.ceil(y-1.8);j<=y+1.8;j++)for(let i=Math.ceil(x-1.8);i<=x+1.8;i++){
     const w=weight(i,j);
     if(w>0)sand.set(i+512*j,corner(i,j)+scale*w);
   }
 }
 function index(map,b){
   for(let i=Math.floor(b[0]-b[3]/2);i<=b[0]+b[3]/2;i++)
    for(let j=Math.floor(b[1]-b[4]/2);j<=b[1]+b[4]/2;j++){
      const k=bin(i,j);
      if(!map.has(k))map.set(k,[]);
      map.get(k).push(b);
    }
 }
 try{marks=JSON.parse(gameStore().getItem(key)||'[]').slice(-256)}catch{}
 function reset(anchor,h,s){
   origin=anchor;level=h;step=s;dirty=false;
   bins.clear();sand.clear();cuts.clear();
   for(const mark of marks){
     const [x,y]=offset(origin,mark);
     if(Math.max(Math.abs(x),Math.abs(y))>105)continue;
     if(mark.sand){
       dent(x/step,y/step,mark.sand);
     }else index(cuts,[x,y,mark.z-level,...mark.span]);
   }
 }
 function split(box){
   const [x,y,z,w,d]=box;
   if(Math.abs(x)>84||Math.abs(y)>84)return;
   let result;
   for(let i=Math.floor(x-w/2);i<=x+w/2;i++)
    for(let j=Math.floor(y-d/2);j<=y+d/2;j++)
     for(const b of cuts.get(bin(i,j))||[]){
       if(Math.abs(z-b[2])>=(box[5]+b[5])/2)continue;
       result=carve(result||[box],[b[0]-b[3]/2,b[1]-b[4]/2,b[2]-b[5]/2,b[0]+b[3]/2,b[1]+b[4]/2,b[2]+b[5]/2]);
     }
   if(result){for(const b of result)index(bins,b)}
   else index(bins,box);
   return result;
 }
 function record(mark){
   dirty=true;marks.push(mark);if(marks.length>256)marks.shift();
   try{gameStore().setItem(key,JSON.stringify(marks))}catch{}
 }
 function strike(q,r,weapon,bed){
   if(!origin||q.z>level+r)return;
   const [x,y]=offset(origin,q),z=q.z-level;
   if(Math.max(Math.abs(x),Math.abs(y))>80)return;
   for(let i=Math.floor(x-r);i<=x+r;i++)for(let j=Math.floor(y-r);j<=y+r;j++){
     const hit=closest(bins.get(bin(i,j))||[],[x,y,z],r);
     if(!hit)continue;
     const cut=notch(hit.at,1,weapon,!!hit.box[6]);
     record({...point(origin,(cut[0]+cut[3])/2,(cut[1]+cut[4])/2),z:level+(cut[5]+cut[2])/2,
       span:cut.slice(3).map((a,k)=>a-cut[k])});
     const material=hit.box[7]||1;
     drop(q,'coin',1,'reef');
     drop(q,!hit.box[6]?'stone':material>=10?'coral:'+(material-10):'kelp:'+(material-1),1,'reef');
     return hit.box[6]?'leaf':'stone';
   }
   if(z<=bed(x,y)+r){
     drop(q,'stone',1,'sand');
     record({lon:q.lon,lat:q.lat,sand:weapon==='arrow'?.25:.5});
     return 'stone';
   }
   // An explicit miss inside the loaded mesh outranks the coarse depth
   // chart. Undefined means the caller still needs a distant bed sample.
   return false;
 }
 const depth=(x,y)=>sand.size?interpolate(x/step,y/step,corner):0;
 return {strike,split,depth,reset,get deformation(){return sand.size?depth:null},get dirty(){return dirty},extra:q=>sand.size?depth(...offset(origin,q)):0};
}
