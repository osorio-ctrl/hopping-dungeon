import {projectSurvey,localTerraces,distantTerraces,terraceHeight,terraceStep} from '../terrain/terraces.js';
import {seed} from '../world.js';
import {planHomes} from './homes.js';
import {lanes} from './lanes.js';
// AccuCities TQ3280, CC BY-SA 4.0, see CREDITS.md. Sample the source
// triangles in the whale's rest frame. Empty courtyards stay empty.
import {embankment,streetFurniture,skyline} from './streets.js';
import {random} from './body.js';
const {min,max,abs,floor,round}=Math;
const step=5,n=520,size=n*n;
const xAt=i=>3000+(i%n+.5)*step,zAt=i=>-1300+(floor(i/n)+.5)*step;
const neighbours=[1,-1,n,-n];
const brick=[0xd77a5d,0xca6570,0xf1b882,0xfece9c,0xb47669,0xefa475,0xeeceae,0xa65b64,0xc58483,0xf6dcbd,0xb09ac1,0x89a7bb];
const tiles=[0x43507d,0x396477,0x9e4554,0x354467,0x526192,0x3e887e,0x79608b,0xac594c,0x584467];
// Only the highest triangle at each sample can own a roof or a pavement.
const grid={n,m:n,step,x0:3000,z0:-1300};
const project=(mesh,out)=>projectSurvey(mesh,out,grid);

// Emit just the exposed faces. Adjacent, coplanar roof voxels form runs.
// The fragment shader restores the individual brick edges and window bays.
function masonry(g,heights,owner,plots,doors){
 // Count visible faces before allocating, avoiding a multi-million-value
 // JavaScript array and a second full copy on mobile.
 let count=0;
 for(let i=0;i<size;i++)if(owner[i]){
   if(i%n===0||heights[i-1]!==heights[i]||owner[i-1]!==owner[i])count++;
   for(const dir of neighbours){
     if(dir===1&&i%n===n-1||dir===-1&&i%n===0||(heights[i+dir]||0)<heights[i])count++;
   }
 }
 const points=new Float32Array(count*44),indices=new Uint32Array(count*6);
 let cursor=0;
 function quad(x,z,w,d,low,high,col,kind,style,top,level=0,door=0){
   const start=cursor*4;
   for(let j=0;j<4;j++){
     const a=j===1||j===2,b=j>=2;
     points.set([x+(a?w:0),b?high:low,z+((high===low?b:a)?d:0),
       (col>>16)/255,(col>>8&255)/255,(col&255)/255,kind,style,top,level,door],start*11+j*11);
   }
   indices.set([start,start+1,start+2,start,start+2,start+3],cursor++*6);
 }
 for(let i=0;i<size;i++){
   if(!owner[i])continue;
   const {wall,roof,style}=plots[owner[i]],h=heights[i],x=xAt(i)-2.5,z=zAt(i)-2.5;
   if(i%n===0||heights[i-1]!==h||owner[i-1]!==owner[i]){
     let len=1;
     while(i%n+len<n&&heights[i+len]===h&&owner[i+len]===owner[i])len++;
     quad(x,z,len*step,step,h,h,roof,11,style,h);
   }
   for(const dir of neighbours){
     const boundary=dir===1&&i%n===n-1||dir===-1&&i%n===0;
     const base=boundary?0:heights[i+dir]||0;
     if(base>=h)continue;
     quad(x+(dir===1?step:0),z+(dir===n?step:0),abs(dir)===n?step:0,abs(dir)===1?step:0,
       base||1094,h,wall,10,style,h,plots[owner[i]].base,doors[i]===dir?1:0);
   }
 }
 g.land.surface('Barrios · TQ3280',4300,-1,{points,indices},1300);
 return points.length/44;
}

export function boroughs(g,parts,landOnly=false,terraced=false){
 // Preserve the deterministic park mask and its original random sequence.
 const rooftop=landOnly?()=>{}:g.box;
 const rand=random(32080),pick=a=>a[floor(rand()*a.length)];
 const roofs=new Float32Array(size),road=new Float32Array(size),ground=new Float32Array(size),green=new Float32Array(size);
 const colors=new Float32Array(size*3);
 const owner=new Uint32Array(size),heights=new Uint16Array(size);
 for(const {name,mesh,x,reach} of parts){
   if(name==='Trees'||name==='WATER')continue;
   if(['The_shard','Ground','Glass','Frame','Floor_siling','Floor_siling_2'].includes(name))continue;
   if(mesh.points[6]===8){project(mesh,roofs);continue}
   if(name==='TERRAIN'||name==='MAN_MADE_SURFACE'){projectSurvey(mesh,ground,grid,colors);if(terraced)continue}
   if(name==='GREEN_SPACE'){project(mesh,green);if(terraced)continue}
   if(name==='ROAD'||name==='ROAD_BRIDGE')project(mesh,road);
   if(landOnly)continue;
   const kind=name.startsWith('ROAD')?12:['TERRAIN','TERRAIN_BRIDGE','MAN_MADE_SURFACE','WALL'].includes(name)?13:0;
   if(kind)for(let i=6;i<mesh.points.length;i+=11)mesh.points[i]=kind;
   g.land.surface(name,x,-1,mesh,reach);
 }
 // Separate roof terraces at their vertical breaks, not on a regular city grid.
 for(let i=0;i<size;i++){
   const x=xAt(i),z=zAt(i);
   if(roofs[i]<max(1128,ground[i]+5,road[i]+6)||x>5250&&x<5450&&z>860&&z<1120||
     x>=5215&&x<=5400&&z>-332&&z<-245)roofs[i]=0;
 }
 const plots=[null],towers=[];
 let chimneys=0,dormers=0;
 if(!landOnly){g.layer=6;g.detail=1;g.group('Cubiertas · buhardillas y chimeneas')}
 for(let start=0;start<size;start++){
   if(!roofs[start]||owner[start])continue;
   const id=plots.length,cells=[start];
   owner[start]=id;
   let sum=0,peak=0;
   for(let j=0;j<cells.length;j++){
     const i=cells[j];sum+=roofs[i];peak=max(peak,roofs[i]);
     for(const d of neighbours){
       const k=i+d;
       if(!roofs[k]||owner[k]||abs(xAt(i)-xAt(k))>step||abs(roofs[start]-roofs[k])>13||abs(roofs[i]-roofs[k])>9)continue;
       owner[k]=id;cells.push(k);
     }
   }
   const style=floor(rand()*6),glass=peak>1250&&style%2===0;
   const plot={wall:glass?pick([0x80bcd2,0x7aa6d1,0x56bdb9]):pick(brick),
     roof:glass?0x385a83:pick(tiles),style:glass?6:style};
   plot.cells=cells;plots.push(plot);
   const base=round((sum/cells.length-1110)*(1.06+rand()*.36)/step)*step+1110;
   const axis=rand()<.5?1:n,mode=floor(rand()*5);
   let centre=start,depth=0;
   for(const i of cells){
     let a=0,b=0;
     for(let j=1;j<=13;j++){
       if(owner[i+j]!==id||owner[i-j]!==id||i%n<j||i%n+j>=n)break;
       a=j;
     }
     for(let j=1;j<=13;j++){
       if(owner[i+j*n]!==id||owner[i-j*n]!==id)break;
       b=j;
     }
     const r=min(a,b);
     if(r>depth){depth=r;centre=i}
     const rise=mode===0?min(6,axis===1?a:b):mode===1?min(5,r):mode===2?(r===0?1:0):mode===3?floor(r*.55):0;
     heights[i]=base+rise*step;
   }
   if(depth>=5&&peak>1180)towers.push({x:xAt(centre),y:heights[centre],z:zAt(centre),r:depth*step});
   if(cells.length<18)continue;
   for(let j=0;j<min(7,1+cells.length/100);j++){
     const i=pick(cells),x=xAt(i),y=heights[i],z=zAt(i);
     if(j===0&&depth>=3){
       rooftop(x,y+3,z,8,8,9,0x394763);rooftop(x,y+7,z,10,2,10,0x99b3bd);
       for(let k=-1;k<=1;k++)rooftop(x+k*2.5,y+8.3,z,1.3,.8,6,0x485472);
       if(rand()<.4){
         rooftop(x+3,y+16,z,1,21,1,0xe1bb8e);
         rooftop(x+3,y+27,z,1.8,2.5,1.8,0xff5441,1.4);
       }
     }else if(rand()<.46){
       rooftop(x,y+5,z,4.4,13,4.4,0x98494a);rooftop(x,y+11,z,5.8,2,5.8,0xf2b782);
       for(const q of [-1,1])rooftop(x+q*1.2,y+13,z,1.8,3,2,0x773444);
       chimneys++;
     }else{
       rooftop(x,y+1.8,z,5.6,5.4,5,0xfce0b9);
       rooftop(x,y+2,z+2.54,3,3,.5,0xffba63,1.05);
       for(let k=0;k<3;k++)rooftop(x,y+4.6+k,z,7-k*2,1.1,6,plot.roof);
       dormers++;
     }
   }
 }
 // The paved street network remains surveyed. Replace the ground underneath
 // with one stepped surface shared with walking and the planting mask.
 const tops=new Float32Array(size);
 if(terraced){
   const level=terraceStep(18);
   for(let i=0;i<size;i++){
     if(!ground[i]&&!green[i])continue;
     const turf=green[i]&&green[i]>=ground[i]-.3&&!road[i];
     const h=terraceHeight(max(ground[i],green[i]),level);
     tops[i]=road[i]&&Math.abs(h-road[i])<.55?min(h,road[i]-.13):h;
     if(turf){
       const c=.85+.25*seed(i,651);
       colors.set([.18*c,.375*c,.115*c],i*3);
       if(!owner[i]&&h>1113){
         for(let j=0;j<3;j++){
           const x=xAt(i)+4*(seed(i,j,711)-.5),z=zAt(i)+4*(seed(i,j,712)-.5);
           if(j===0&&seed(i,176)<.31)g.land.plant(45+floor(5*seed(i,54)),x,h,z,.75+1.7*seed(i,243),6.28*seed(i,75),x);
           else g.land.plant(0,x,h,z,.43+.63*seed(i,j,676),6.28*seed(i,j,156),x);
         }
       }
     }
   }
   const surface=localTerraces(grid,tops,colors);
   surface.distant=distantTerraces(grid,tops,colors,null,4);
   g.land.surface('TERRAIN',4300,-1,surface,1300);
 }
 function meadow(x,z){
   if(x<3000||x>=5600||z< -1300||z>=1300)return;
   const i=floor((x-3000)/step)+n*floor((z+1300)/step);
   if(!owner[i]&&!road[i]&&green[i]>1113&&green[i]>=ground[i]-.3)return tops[i];
 }
 const blocks={plots,heights,owner,ground,green,road};
 if(!landOnly)Object.assign(blocks,planHomes(blocks));
 const faces=!landOnly&&masonry(g,heights,owner,plots,blocks.doors);
 const stats=!landOnly&&skyline(g,towers);
 let trees=0;
 // Replace the FBX crowns with the very same temperate species as on Earth.
 // Sample the actual park triangles, rather than centring trees in the roads.
 const occupied=new Set();
 for(let i=0;i<size;i++){
   if(!green[i]||green[i]<1114||road[i]||owner[i]||rand()>.18)continue;
   const x=xAt(i),z=zAt(i),cell=floor(x/24)*200+floor(z/24);
   if(occupied.has(cell)||x>5200&&x<5420&&z>-345&&z<-235)continue;
   occupied.add(cell);
   g.land.plant(40+floor(rand()*4),x,(terraced?tops[i]:green[i])-.5,z,18+rand()*24,rand()*6.28,x);
   trees++;
 }
 if(landOnly)return {trees,meadow,ground:(x,z)=>tops[floor((x-3000)/step)+n*floor((z+1300)/step)]};
 // Keep the swept width of heavy vehicles clear of kerbs and street props.
 const paths=lanes(road),clearance=new Uint8Array(size);
 for(const lane of paths)for(const {x,z} of lane.nodes){
   const i=floor((x-3000)/step)+n*floor((z+1300)/step);
   for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
     const k=i+a+b*n;
     if((xAt(k)-x)**2+(zAt(k)-z)**2<7.8**2)clearance[k]=1;
   }
 }
 const furniture=streetFurniture(g,{road,ground,owner,n,xAt,zAt,clearance});
 embankment(g);
 g.detail=0;g.layer=0;
 function obstacle(x,y,z){
   const u=(x-5092+.19*z)/1.018,v=(z-.19*(x-5092))/1.018;
   if(abs(abs(v)-159)<30&&abs(u)<55&&(abs(u)>9.6||y>1180))return true;
   if(abs(v)<152&&abs(abs(u)-30)<10&&y>1240&&y<1264)return true;
   const i=floor((x-3000)/step),j=floor((z+1300)/step);
   return i>=0&&i<n&&j>=0&&j<n&&heights[i+j*n]>y-2;
 }
 function pavement(x,z){
   const i=floor((x-3000)/step),j=floor((z+1300)/step),k=i+n*j;
   if(heights[k])return heights[k];
   if(tops[k]&&!road[k])return tops[k];
   // Interpolate within a walkable slope, never across a building.
   const base=k=>max(ground[k],green[k],road[k]);
   const y=base(k);
   const u=(x-xAt(k))/step,v=(z-zAt(k))/step;
   function adjacent(j){const h=base(j);return abs(h-y)<4?h:y}
   const a=k+Math.sign(u),b=k+n*Math.sign(v);
   return (1-abs(v))*(y+abs(u)*(adjacent(a)-y))+abs(v)*(adjacent(b)+abs(u)*(adjacent(b+a-k)-adjacent(b)));
 }
 return {blocks,meadow:terraced?meadow:undefined,pavement,obstacle,lanes:paths,plots:plots.length-1,trees,faces,chimneys,dormers,...stats,...furniture};
}
