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
     rows.push({lo:v[i+1]-v[i+7]/2,hi:v[i+1]+v[i+7]/2,
       inner:v[i+2]-v[i+11]/2,outer:v[i+2]+v[i+11]/2});
   }
 }
 for(const rows of sections)rows?.sort((a,b)=>a.lo-b.lo);
 return x=>sections[floor(x/72)];
}
export function dorsal(model){
 if(!model.wild)return null;
 if(cache.has(model))return cache.get(model);
 const top=new Float32Array(n*m),base=new Float32Array(n*m),rgb=new Float32Array(n*m*3);
 const holes=new Uint8Array(n*m),sheets=[],skin=mantle(model);
 for(const {name,mesh,roots} of model.landscape){
   if(mesh.points[6]===4&&roots[5]<0)sheets.push(ground(mesh));
   if(mesh.points[6]!==3)continue;
   if(/^(Valle|Islote)/.test(name))projectSurvey(mesh,top,grid,rgb);
   else projectSurvey(mesh,base,grid,null,true);
 }
 function surface(x,z){
   for(const sheet of sheets){
     const y=sheet(x,z);
     if(y!==undefined)return y;
   }
 }
 // Open only the deep, continuously flooded part of the lake. Leave the
 // islands, banks, river and shallows in place. localTerraces closes the
 // rim down to the same underside that becomes the chamber ceiling.
 const quant=terraceStep(15);
 for(let i=0;i<top.length;i++){
   if(!top[i])continue;
   const x=x0+(i%n+.5)*step,z=z0+(floor(i/n)+.5)*step;
   const rows=skin(x),cap=rows.at(-1);
   top[i]=terraceHeight(top[i],quant);
   base[i]=terraceHeight(min(base[i]||cap.lo,cap.lo,top[i]-step),quant);
   if(x>6500&&x<8300&&abs(z)<cap.inner-32&&surface(x,z)-top[i]>=20){
     holes[i]=1;top[i]=base[i]=0;
   }
 }
 const mesh=localTerraces(grid,top,rgb,base);
 function sample(x,z){
   const i=cell(x,z);
   if(holes[i])return {height:interior(x,z).height,level:surface(x,z),opening:true,ceiling:Infinity};
   if(top[i])return {height:top[i],base:base[i],level:surface(x,z),ceiling:Infinity,terrain:true};
   const row=skin(x)?.findLast(a=>a.outer>=abs(z));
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
   for(const row of skin(x)??[])if(row.lo<=y&&row.hi>=y)radius=max(radius,row.outer);
   for(let z=step/2;z<-z0;z+=step){
     const i=cell(x,z*sign);
     if(top[i]&&y>=base[i]&&y<=top[i])radius=max(radius,z+step/2);
   }
   return radius;
 }
 const chart={sample,interior,side,surface,mesh,skin};
 cache.set(model,chart);
 return chart;
}
