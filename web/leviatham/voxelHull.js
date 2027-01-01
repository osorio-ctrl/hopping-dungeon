import {landing,apron} from './station.js';
import {excavation} from './excavation.js';
import {relief} from './v7/relief.js';
import {lakeReef,anatomyReef} from './lakeReef.js';
// One chart for the moving renderer, collision, swimming and climbing.
// Keep the survey intact: the hydraulic solver owns its original substrate.
import {localTerraces,projectSurvey,terraceHeight,terraceStep} from '../terrain/terraces.js';
import {ground} from './chart.js';

const {min,max,abs,floor}=Math;
const grid={x0:240,z0:-1952,n:760,m:244,step:16};
const {n,m,x0,z0,step}=grid;
const cache=new WeakMap();
const cell=(x,z)=>{
 const i=floor((x-x0)/step),j=floor((z-z0)/step);
 return i<0||i>=n||j<0||j>=m?-1:j*n+i;
};

// Read the actual interlocking skin boxes, excluding decorative barnacles.
// Each row has two distinct contact faces, one for each side of the skin.
function mantle(model){
 const sections=[];
 for(const {layer,values:v} of model.batches){
   if(layer!==1)continue;
   for(let i=0;i<v.length;i+=18){
     if(v[i+3]!==74||v[i+2]<0)continue;
     const rows=sections[floor(v[i]/72)]??=[];
     rows.push({x:v[i],y:v[i+1],z:v[i+2],lo:v[i+1]-v[i+7]/2,hi:v[i+1]+v[i+7]/2,
       inner:v[i+2]-v[i+11]/2,outer:v[i+2]+v[i+11]/2});
   }
 }
 for(const rows of sections)rows?.sort((a,b)=>a.lo-b.lo);
 return x=>sections[floor(x/72)];
}
// Keep the two river transitions. Replace only the level lake sheet
// with horizontal runs of wet cells. Give each opening its entire cap
// even where the original shoreline triangle missed a cell corner.
export function lakeSheet(mesh,wet){
 const {points,indices}=mesh,ids=[];
 for(let i=0;i<indices.length;i+=3){
   const a=indices[i],b=indices[i+1],c=indices[i+2];
   if(points[a*11+1]!==948||points[b*11+1]!==948||points[c*11+1]!==948)ids.push(a,b,c);
 }
 if(ids.length===indices.length)return mesh;
 const vertices=Array.from(points);
 for(let z=-992;z<784;z+=2){
   let start;
   for(let x=6620;x<=8470;x+=2){
     if(x<8470&&wet(x+1,z+1)){start??=x;continue}
     if(start==null)continue;
     // Split long runs at spine intervals to follow a turning whale.
     while(start<x){
       const end=min(x,start+32),a=vertices.length/11;
       for(const u of [start,end])for(const v of [z,z+2])
         vertices.push(u,948,v,.067,.525,.608,4,0,1,0,.78);
       ids.push(a,a+1,a+2,a+2,a+1,a+3);start=end;
     }
     start=undefined;
   }
 }
 return {points:new Float32Array(vertices),indices:new Uint32Array(ids)};
}
export function dorsal(model,bake=false){
 if(!model.wild)return null;
 if(cache.has(model))return cache.get(model);
 const skin=mantle(model),sheets=[];
 for(const {mesh,roots} of model.landscape)
   if(mesh.points[6]===4&&roots[5]<0)sheets.push(ground(mesh));
 let lake;
 const lakeBand=i=>abs(datum[i]-948)<12;
 function surface(x,z){
   if(lake&&x>=6620&&x<8470&&z>=-992&&z<784){
     if(lake[(floor(z/2)+496)*925+floor(x/2)-3310])return 948;
   }
   for(const sheet of sheets){
     const y=sheet(x,z);
     if(y!==undefined&&!(lake&&y===948&&x>=6620&&x<8470))return y;
   }
 }
 function compileSurvey(){
   const top=new Float32Array(n*m),base=new Float32Array(n*m),rgb=new Float32Array(n*m*3);
   const holes=new Uint16Array(n*m);
   for(const {name,mesh,roots} of model.landscape){
     if(mesh.points[6]!==3)continue;
     if(/^(Valle|Islote)/.test(name))projectSurvey(mesh,top,grid,rgb);
     else projectSurvey(mesh,base,grid,null,true);
   }
   // Reserve clearance through the old mantle where the surveyed lake
   // sits. A continuous mineral bed now seals the water above the city.
   const sites=[],quant=terraceStep(15);
   for(let i=0;i<top.length;i++){
     if(!top[i])continue;
     const x=x0+(i%n+.5)*step,z=z0+(floor(i/n)+.5)*step;
     const rows=skin(x),cap=rows.at(-1);
     top[i]=terraceHeight(top[i],quant);
     base[i]=terraceHeight(min(base[i]||cap.lo,cap.lo,top[i]-step),quant);
     const water=surface(x,z);
     const lake=water===948&&x>6500&&x<8500;
     if(lake)sites.push(i);
     // The last (narrowest) course is a shoulder, not the water boundary.
     // Only the lower, sealed hull must span the entire flooded footprint.
     const flooded=lake&&water>top[i];
     if((flooded||x>6500&&x<8300&&water-top[i]>=20)&&
        [-9.5,0,9.5].every(dx=>{
          const section=skin(x+dx),r=abs(z)+step/2+1;
          return flooded?section?.some(row=>row.lo>0&&row.inner>r):section?.at(-1).inner>r;
        })){
       holes[i]=water;
     }
   }
   // Distance to an actual water cell, shared by the foot probe and the
   // renderer. Keep the surveyed rock and hydraulic openings unchanged.
   const shore=new Float32Array(n*m).fill(192),datum=new Float32Array(n*m);
   for(let i=0;i<top.length;i++){
     if(!top[i]&&!holes[i])continue;
     const y=holes[i]||surface(x0+(i%n+.5)*step,z0+(floor(i/n)+.5)*step);
     if(holes[i]||y>top[i]){shore[i]=0;datum[i]=y}
   }
   for(const d of [1,-1])for(let i=d===1?0:top.length-1;i>=0&&i<top.length;i+=d){
     if(!top[i]||!shore[i])continue;
     for(const k of [d,d*n,d*(n+1),d*(n-1)]){
       if(abs(i%n-(i-k)%n)>1)continue;
       const r=shore[i-k]+(abs(k)===1||abs(k)===n?step:step*Math.SQRT2);
       if(r<shore[i]){shore[i]=r;datum[i]=datum[i-k]}
     }
   }
   // Opposite distance field inside the lake. Interpolate the signed
   // distance at each small tread, across the original 16 m survey seams.
   const depth=new Float32Array(n*m);
   const lakeBand=i=>abs(datum[i]-948)<12;
   // At either river mouth the water rises or falls continuously. Include
   // both transitions in the distance field instead of truncating at 948.
   for(let i=0;i<depth.length;i++)if(lakeBand(i)&&!shore[i])depth[i]=320;
   for(const d of [1,-1])for(let i=d===1?0:depth.length-1;i>=0&&i<depth.length;i+=d){
     if(!depth[i])continue;
     for(const k of [d,d*n,d*(n+1),d*(n-1)])depth[i]=min(depth[i],depth[i-k]+(abs(k)===1||abs(k)===n?step:step*Math.SQRT2));
   }
   for(let i=0;i<depth.length;i++){
     if(!depth[i]||datum[i]!==948)continue;
     const x=x0+(i%n+.5)*step,z=z0+(floor(i/n)+.5)*step;
     const d=depth[i]-8;
     const ripples=(Math.sin(x*.034+z*.021)+Math.cos(z*.041-x*.014))*min(1,d/84);
     top[i]=terraceHeight(948-min(48,d*.18)+ripples*1.35,.25);
     base[i]=min(base[i],top[i]-16);
     rgb.set([.69,.61,.42],3*i);
   }
   const sheetsByMesh=new Map();
   for(const p of model.landscape){
     if(p.mesh.points[6]!==4||p.roots[5]>=0)continue;
     const cells=new Uint8Array(925*888);
     const result=lakeSheet(p.mesh,(x,z)=>{
       const i=cell(x,z);
       if(holes[i]!==948&&surface(x,z)!==948&&!(datum[i]===948&&shore[i]<=16&&top[i]&&top[i]<=948))return false;
       cells[(floor(z/2)+496)*925+floor(x/2)-3310]=1;
       return true;
     });
     if(result!==p.mesh){sheetsByMesh.set(p.mesh,result);lake=cells}
   }
   const mesh=localTerraces(grid,top,rgb,base);
   // Keep the underside of the island visible below the near detail patch.
   for(let i=mesh.points.length/2+10;i<mesh.points.length;i+=11)mesh.points[i]=1;
   return {top,base,rgb,holes,shore,datum,depth,lake,mesh,sheetsByMesh,sites};
 }
 const baked=model.survey??compileSurvey();
 if(bake)return baked;
 const {top,base,rgb,holes,shore,datum,depth,mesh,sheetsByMesh,sites}=baked;
 lake=baked.lake;
 delete model.survey;
 function sample(x,z){
   const i=cell(x,z);

   if(top[i])return {height:top[i],base:base[i],level:surface(x,z),ceiling:Infinity,terrain:true};
   const row=skin(x)?.findLast(a=>a.outer>=abs(z)&&!chart.missing?.(a,z));
   return {height:row?.hi??Infinity,ceiling:Infinity,skin:true};
 }
 // The cavity is a second interval below the rock, not a height field
 // projected down from the player. Reject the outside even at course seams.
 function interior(x,z){
   let height=-Infinity,ceiling=Infinity;
   for(const dx of [-1.45,0,1.45]){
     const rows=skin(x+dx),i=cell(x+dx,z);
     if(!rows||(!base[i]&&!holes[i]))return {height:Infinity};
     const r=abs(z)+.48;
     const low=rows.findIndex(a=>a.inner>r),high=rows.findLastIndex(a=>a.inner>r);
     if(low<=0||high<low)return {height:Infinity};
     height=max(height,rows[low-1].hi+.08);
     if(!holes[i])ceiling=min(ceiling,base[i],rows[high+1]?.lo??rows[high].hi);
   }
   return {height,ceiling};
 }
 // Outer hull silhouette at a given height, including the underside of
 // overhangs. Walk the contour to the first tread without crossing rock.
 function side(x,y,sign){
   let radius=0;
   for(const row of skin(x)??[])if(row.lo<=y&&row.hi>=y&&!chart.missing?.(row,sign))radius=max(radius,row.outer);
   for(let z=step/2;z<-z0;z+=step){
     const i=cell(x,z*sign);
     if(top[i]&&y>=base[i]&&y<=top[i])radius=max(radius,z+step/2);
   }
   return radius;
 }
 // Retain the coarse chart as a survey and distant LOD. Between measured
 // centres, sample a half-metre footprint at Earth's finest vertical step.
 const fine=terraceStep(18);
 const detail=relief((x,z)=>top[cell(x,z)],948);
 const soil=excavation();
 function elevation(x,z){
   const h=natural(x,z);
   return h?Math.max(base[cell(x,z)]+fine,h-soil.depth(x,z)):h;
 }
 function natural(x,z){
   x=floor(x*2)*.5+.25;z=floor(z*2)*.5+.25;
   const i=cell(x,z),h=top[i];
   if(!h)return 0;
   const u=(x-x0)/step-.5,v=(z-z0)/step-.5;
   const a=floor(u),b=floor(v),t=u-a,r=v-b,k=b*n+a;
   if(a<0||a>=n-1||b<0||b>=m-1)return h;
   const mix=(p,q,s,l)=>(p*(1-t)+q*t)*(1-r)+(s*(1-t)+l*t)*r;
   const value=j=>top[j]||holes[j]||h;
   let e=mix(value(k),value(k+1),value(k+n),value(k+n+1));
   if(x>6440&&x<8650&&lakeBand(i)&&(depth[i]||shore[i]<112)){
     const coast=j=>depth[j]?8-depth[j]:shore[j]-8;
     const d=mix(coast(k),coast(k+1),coast(k+n),coast(k+n+1));
     const slope=min(1,max(0,(d-14)/90));
     const bank=948+max(-48,d*.18)+min(1,max(0,-d/84))*1.35*(Math.sin(x*.034+z*.021)+Math.cos(z*.041-x*.014));
     const beach=948+d*.18+max(0,d-18)*.83+max(0,d-95)**2*.14;
     const transition=max(0,min(1,(x-6440)/152,(8650-x)/154));
     const lakeHeight=bank+(min(e,beach)-bank)*slope*slope*(3-2*slope);
     e+=(lakeHeight-e)*transition*transition*(3-2*transition);
     e=apron(x,z,e);
     return max(base[i]+fine,terraceHeight(e,fine));
   }
   if(datum[i]&&shore[i]<192){
     const d=max(0,mix(shore[k],shore[k+1],shore[k+n],shore[k+n+1])-8);
     const beach=datum[i]+d*.18+max(0,d-18)*.83;
     if(e>datum[i]&&d<148)e=min(e,beach+max(0,d-95)**2*.14);
     if(d<12&&shore[i])e=min(e,datum[i]+d*.18);
   }
   // Preserve the cavity roof, the outer rim and civil engineering clearances.
   if(chart.town?.grade){
     const pad=chart.town.grade(x,z,e);
     if(pad!==undefined&&surface(x,z)===undefined)return max(base[i]+fine,pad);
   }
   if(!datum[i]&&e>h&&chart.town?.reserved(x,z,.4))return h;
   const delta=e>968&&!chart.town?.reserved(x,z,3)?detail(x,z):0;
   return max(base[i]+fine,terraceHeight(e+delta,fine));
 }
 function groundAt(x,z){
   const h=sample(x,z);
   if(h.terrain)h.height=elevation(x,z);
   return h;
 }
 function pigment(x,z){
   const i=cell(x,z)*3;
   if(datum[i/3]===948&&shore[i/3]<=48)return [.88,.73,.48];
   if(datum[i/3]&&shore[i/3]<=32||abs(top[i/3]-948)<4&&[0,16,-16].some(d=>surface(x+d,z)===948||surface(x,z+d)===948))return [.94,.81,.55];
   return [rgb[i],rgb[i+1],rgb[i+2]];
 }
 // Projectile queries require rock only. Avoid probing water, the hull
 // contour and underground chambers on each 14 cm trajectory sample.
 function solidAt(x,y,z,r){
   const i=cell(x,z);
   if(!top[i]||y<base[i]-r)return;
   const height=elevation(x,z);
   if(y<=height+r)return {height,base:base[i],terrain:true};
 }
 const chart={open:()=>false,mantleCut:(x,z)=>!!holes[cell(x,z)],landing,soil,sample,groundAt,solidAt,elevation,pigment,interior,side,surface,mesh,skin,sheetsByMesh};
 chart.reef=lakeReef(grid,top,base,new Uint16Array(top.length),sites,elevation).concat(anatomyReef(model));
 cache.set(model,chart);
 return chart;
}

// Clip only the upper mantle where the surveyed lake passes through it.
// Share the exact pieces between the two renderers and weapon probes.
// Leave the original rows intact for the exterior contour and belly.
const trimmed=new WeakMap();
export function hullBatches(model){
 const chart=dorsal(model);
 if(!chart)return model.batches;
 if(trimmed.has(model))return trimmed.get(model);
 const batches=model.batches.map(batch=>{
   if(batch.layer!==1)return batch;
   const v=batch.values,out=[];
   for(let i=0;i<v.length;i+=18){
     const x=v[i],y=v[i+1],z=v[i+2],w=v[i+3],d=v[i+11];
     // Barnacles growing on a removed panel have no support.
     if(y>0&&w!==74&&chart.mantleCut(x,z))continue;
     if(x<6450||x>8550||y<=0||w!==74){
       out.push(...v.subarray(i,i+18));continue;
     }
     const start=out.length;
     let cut=false;
     for(let a=x-w/2,b;a<x+w/2;a=b){
       b=min(x+w/2,(floor(a/step)+1)*step);
       let from=z-d/2;
       const emit=end=>{
         if(end<=from)return;
         const piece=v.slice(i,i+18);
         piece[0]=(a+b)/2;piece[2]=(from+end)/2;
         piece[3]=b-a;piece[11]=end-from;
         out.push(...piece);
       };
       for(let u=from,t;u<z+d/2;u=t){
         t=min(z+d/2,(floor(u/step)+1)*step);
         if(chart.mantleCut((a+b)/2,(u+t)/2)){
           emit(u);from=t;cut=true;
         }
       }
       emit(z+d/2);
     }
     if(!cut){out.length=start;out.push(...v.subarray(i,i+18))}
   }
   return {...batch,values:new Float32Array(out)};
 });
 trimmed.set(model,batches);
 return batches;
}

// Both cameras share this clearance check in the local spine frame.
// Advance along the ray instead of sampling only the camera endpoint.
export function meadowPitch(chart,x,y,z,yaw,pitch,radius){
 if(!chart?.elevation||radius>170)return pitch;
 const length=radius*Math.cos(pitch);
 for(let i=1;i<=18;i++){
   const d=length*i/18;
   const h=chart.elevation(x+Math.sin(yaw)*d,z+Math.cos(yaw)*d);
   if(h)pitch=max(pitch,Math.atan2(h+.85-y,d));
 }
 return pitch;
}
