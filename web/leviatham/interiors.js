import {H,N,X,Z,dirs,index,neighbour,stairPoint,floorCount,mix} from './homes.js';
import {furniture,furnishing,floorPlan} from './furnish.js';
const {abs,min,max,floor,round}=Math;
const cream=0xf2e6d1,iron=0x24323e,rail=0xdb923e,glass=0x90cfe2;
const tile=[0xbe916a,0xe5cab0,0xa7aaaf,0x9b6649,0xd3c7b1,0x819a97];
const sideAngle=d=>d===N?0:d===-N?Math.PI:d===1?Math.PI/2:-Math.PI/2;
const steps=24;
function local(emit,x,y,z,dir=N,prop=false){
 const yaw=sideAngle(dir),c=Math.cos(yaw),s=Math.sin(yaw);
 return (u,v,w,l,h,b,col,mat=0)=>emit(x+c*u+s*w,y+v,z+c*w-s*u,l,h,b,col,mat,yaw,prop);
}
// A central corridor remains clear across neighbouring modules. Party walls
// separate dwellings, with passages to landings in enclosed lots.
export function interiors(map,damage){
 const {plots,owner,heights,doors,stairs}=map;
 const home=i=>plots[owner[i]];
 function room(x,z,y){
   const i=index(x,z),p=home(i);
   if(!p||y<p.base-2||y>heights[i]-.3)return;
   return {p,i,j:max(0,min(floorCount(p,heights[i])-1,floor((y-p.base+1)/H)))};
 }
 const porches=new Map();
 function addPorch(p,h){
   p.porch=h;
   const key=p.entry+p.dir;
   if(!porches.has(key))porches.set(key,[]);
   porches.get(key).push(p);
 }
 const obstacles=new Map();
 function fixtures(i,p,j){
   const key=i+j*owner.length;
   if(obstacles.has(key))return obstacles.get(key);
   const boxes=[],f=furnishing(map,p,i,j);
   const add=(x,y,z,w,h,l,col,mat,a)=>{
     if(y+h/2<.38||y-h/2>3.68||mat===2)return;
     const turn=abs(Math.sin(a))>.5;
     boxes.push([x,z,(turn?l:w)*.5,(turn?w:l)*.5,y-h/2,y+h/2]);
   };
   furniture(local(add,X(i),0,Z(i),f.d),f.kind,f.id,p.seed,true,f.entrance);
   if(obstacles.size>160)obstacles.clear();
   obstacles.set(key,boxes);return boxes;
 }
 // Interior partitions follow the same grid in the renderer and solver.
 function partition(i,k,p,j){return floorPlan(map,p,j).wall(i,k)}
 function sample(x,z,feet,radius){
   const i=index(x,z),p=home(i);
   if(!p&&porches.has(i)){
     for(const entry of porches.get(i)){
       const x1=x-X(entry.entry),z1=z-Z(entry.entry),axis=abs(entry.dir)===1;
       const along=(axis?x1:z1)*Math.sign(entry.dir)-2.5;
       if(along<2.4&&abs(axis?z1:x1)<1.7)
         return {height:entry.base-entry.porch*floor(along/.3)/8,ceiling:Infinity};
     }
   }
   if(!p||feet>=heights[i]-.05&&!damage?.missing(x,heights[i],z))return;
   const dx=x-X(i),dz=z-Z(i),st=stairs.get(i);
   let j=max(0,min(floorCount(p,heights[i])-1,floor((feet-p.base+.58)/H)));
   let height=p.base+j*H,ceiling=min(heights[i],height+H)-.27;
   let broken=!!damage?.missing(x,heights[i],z)&&feet>=heights[i]-.05;
   if(damage?.version){
     while(j>0&&damage.missing(x,height-.12,z)){
       broken=true;j--;height-=H;
     }
     if(broken||damage.missing(x,ceiling,z))ceiling=Infinity;
     if(!j&&damage.missing(x,height-.12,z)){
       height=damage.substrate(x,height,z);broken=true;
     }
   }
   if(st){
     const [u,v]=stairPoint(st,x,z);
     if(abs(u)<5&&v<-.2){
       const r=H*(floor((u+5)*steps/10)+1)/steps;
       const flight=max(0,min(floorCount(p,st.top)-2,round((feet-p.base-r)/H)));
       const step=p.base+flight*H+r;
       if(damage?.missing(x,step-.15,z)){
         height=min(height,p.base+flight*H);broken=true;ceiling=Infinity;
       }else{
         height=step;ceiling=min(st.top,height+H)-.34;
       }
     }
   }
   for(const d of dirs){
     const edge=(abs(d)===1?dx:dz)*Math.sign(d),across=abs(d)===1?dz:dx;
     if(!j&&doors[i]===d&&p.sill&&edge>.7&&abs(across)<1.7)
       height+=p.sill*min(6,Math.ceil((edge-.7)/.3))/6;
     if(edge<2.41-radius)continue;
     const k=neighbour(i,d);
     const u=abs(d)===1?X(i)+2.5*Math.sign(d):x,v=abs(d)===N?Z(i)+2.5*Math.sign(d):z;
     if(damage?.clear(u,height+.18,v,height+3.65))continue;
     if(owner[k]===p.id&&heights[k]>height+3.8){
       const wall=j<floorCount(p,heights[k])?partition(i,k,p,j):2;
       if(wall===2||wall&&abs(across)>1.4-radius)return {height:Infinity};
       continue;
     }
     if(!j&&doors[i]===d&&abs(across)<1.69-radius)continue;
     if(owner[k]&&abs(across)<1.4-radius&&heights[k]>height+3.8)continue;
     return {height:Infinity};
   }
   const slab=height;
   if(!st)for(const [u,v,w,l,lo,hi] of fixtures(i,p,j)){
     if(abs(x-u)<w+radius&&abs(z-v)<l+radius&&
         !damage?.clear(max(u-w,min(u+w,x)),slab+lo,min(v+l,max(v-l,z)),slab+hi)){
        if(slab+lo>feet+3.52)ceiling=min(ceiling,slab+lo);
        else height=max(height,slab+hi);
      }
   }
   return {height,ceiling,broken};
 }
 function stairsAt(b,theme){
   for(let k=0;k<steps;k++){
     const u=(k+.5)*10/steps-5,y=(k+1)*H/steps;
     b(u,y-.18,-1.32,10/steps+.02,.36,2.17,theme);
     b(u-.18,y+.015,-1.32,.058,.04,2.16,rail);
     if(k%3===0)b(u,y+1.07,-.26,.085,2.14,.085,iron);
     b(u,y+2.14,-.26,.44,.14,.17,iron);
   }
   b(0,4,-2.43,10,8,.13,cream);
   b(0,3,-2.34,10,.67,.07,rail);
   b(0,7.67,1.2,3.14,.19,.47,0xfff5c9,1);
 }
 function emitCell(i,p,j,near,emit){
   const x=X(i),z=Z(i),base=p.base+j*H,st=stairs.get(i);
   const b=local(emit,x,base,z),top=min(H,heights[i]-base),theme=tile[(p.seed+j)%tile.length];
   const flight=st&&i===st.i&&j<floorCount(p,st.top);
   const stair=flight&&local(emit,x,base,z,st.d===1?N:-1);
   if(st&&j>0&&j<floorCount(p,st.top)){
     const a=local(emit,x,base,z,st.d===1?N:-1),k=(i-st.i)/st.d;
     a(0,-.13,1.15,5.01,.26,2.7,theme);
     if(k)a(k*1.25,-.13,-1.35,2.5,.26,2.31,theme);
   }else b(0,-.13,0,5.01,.26,5.01,theme);
   if(j===floorCount(p,heights[i])-1)b(0,heights[i]-base-.18,0,5,.25,5,cream);
   for(const d of dirs){
     const k=neighbour(i,d);
     const wall=owner[k]===p.id&&j<floorCount(p,heights[k])?partition(i,k,p,j):1;
     if(!wall)continue;
     const w=local(emit,x,base,z,d);
     if(wall===2){
       if(d>0)w(0,top/2,2.5,5,top,.18,cream);
       continue;
     }
     if(owner[k]&&heights[k]>base+3.8){
       if(d<0)continue;
       for(const side of [-1,1])w(side*1.95,top/2,2.48,1.1,top,.18,cream);
       w(0,top*.5+2.36,2.48,2.85,top-4.72,.18,theme);
       if(near)for(const s of [-1,1])w(s*1.44,2.36,2.48,.12,4.72,.26,iron);
     }else if(doors[i]===d&&!j){
       if(p.porch)for(let k=0;k<8;k++)
         w(0,-p.porch*k/8-.16,2.65+k*.3,3.4,.32,.302,theme);
       if(p.sill)for(let k=1;k<=6;k++){
         const h=p.sill*k/6;
         w(0,h/2,.55+k*.3,3.4,h,.301,theme);
       }
       for(const side of [-1,1])w(side*1.79,2.52,2.5,.2,5.04,.46,iron);
       w(0,5.06,2.5,3.74,.26,.46,iron);
       for(const side of [-1,1]){
         w(side*.85,1.17,2.5,1.7,2.34,.18,0x734733,5);
         w(side*.85,4.79,2.5,1.7,.42,.18,0x734733,5);
         for(const edge of [-1,1])w(side*.85+edge*.732,3.46,2.5,.236,2.24,.18,0x734733,5);
         w(side*.85,3.46,2.5,1.23,2.24,.058,glass,6);
         w(side*.21,2.06,2.69,.1,1,.12,rail,5);
       }
       w(0,5.6,2.84,1.33,.27,.58,0xffd883,1);
     }else if(heights[i]-base>5.3){
       const wide=p.style===6,width=wide?4.4:3.35,h=wide?6.4:4.4;
       w(0,4,2.49,width,h,.04,glass,4);
       w(0,4,2.51,.099,h,.14,iron);
       w(0,4.91,2.51,width,.1,.14,iron);
       w(0,4-h/2-.05,2.5,width+.34,.17,.54,cream);
     }
   }
   if(st){
     if(flight&&j+1<floorCount(p,st.top))stairsAt(stair,theme);
     return;
   }
   const f=furnishing(map,p,i,j);
   const a=local(emit,x,base,z,f.d,true);
   if(near){
     furniture(a,f.kind,f.id,p.seed,true,f.entrance);
     // Twelve inlaid tiles encode the address, even in one-bay studios.
     if(f.entrance){
       const mat=local(emit,x,base,z,p.dir);
       mat(0,.06,1.76,2.02,.12,1.15,iron);
       for(let k=0;k<12;k++){
         mat((k%4-1.5)*.45,.133,1.45+floor(k/4)*.31,.411,.034,.28,
           p.id&(1<<k)?rail:cream);
       }
     }
     const r=mix(f.id+1);
     if(f.room.cells[0]===i&&r%3===0){
       b(0,top-.79,0,.08,1.41,.08,iron);
       b(0,top-1.51,0,1.19,.42,1.19,0xffbd57,1);
       b(0,top-1.77,0,.68,.19,.68,0xfff2c4,1);
     }else if(f.room.cells[0]===i||f.kind!=='aisle')b(0,top-.26,0,r%2?1.97:.8,.22,.75,0xfff3d9,1);
     if(f.id%5===2&&f.kind!=='aisle'){
       a(-1.98,3.88,1.74,.16,7.75,.16,iron);
       a(-1.98,5.63,1.74,.73,.64,.73,0xffd98a,1);
     }
   }else{
     if(f.kind!=='aisle')a(0,1.01,1.95,3,2.02,.89,theme);
     b(0,top-.26,0,1.8,.26,.67,0xffd197,1);
   }
 }
 function stream(q,emit){
   const i=index(q.x,q.z);
   for(let dz=-10;dz<=10;dz++)for(let dx=-10;dx<=10;dx++){
     const k=i+dz*N+dx,p=home(k);
     if(!p||abs(X(k)-q.x)>53)continue;
     const d2=(X(k)-q.x)**2+(Z(k)-q.z)**2;
     if(d2>49**2)continue;
     const j=floor((q.y-p.base)/H);
     for(let f=max(0,j-1);f<=min(j+2,floorCount(p,heights[k])-1);f++)
       emitCell(k,p,f,d2<23**2&&abs(q.y-p.base-f*H)<11,emit);
   }
 }
 return {plan:(p,j)=>floorPlan(map,p,j),room,sample,stream,plots,doors,emitCell,addPorch};
}
