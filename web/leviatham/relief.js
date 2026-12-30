import {terraceStep,terraceHeight,projectSurvey,localTerraces,distantTerraces} from '../terrain/terraces.js';
import {seed} from '../world.js';

// Work in the whale's rest coordinates, before the common spine transform.
// A column replaces all overlapping terrain triangles, including paths and
// the three lake islands. Water, waterfalls and buildings remain independent.
const grid={x0:240,z0:-1940,n:606,m:194,step:20};
const {n,m,x0,z0,step}=grid;
const town=(x,z)=>x>=3000&&x<5600&&z>=-1300&&z<1300;
export function relief(parts){
 const top=new Float32Array(n*m),bottom=top.slice(),rgb=new Float32Array(n*m*3);
 const vertical=terraceStep(15),road=top.slice(),water=top.slice();
 for(const {name,mesh} of parts){
   if(mesh.points[6]===4)projectSurvey(mesh,water,grid);
   else if(/^(Acantilado|Basamento)/.test(name))projectSurvey(mesh,bottom,grid,null,true);
   else if(/^(Valle|Islote)/.test(name))projectSurvey(mesh,top,grid,rgb);
   else if(!name.startsWith('Cierre'))projectSurvey(mesh,road,grid);
 }
 function cell(x,z){
   const i=Math.floor((x-x0)/step),j=Math.floor((z-z0)/step);
   return i>=0&&i<n&&j>=0&&j<m?i+j*n:-1;
 }
 const floor=(x,z)=>top[cell(x,z)]||undefined;
 const meadow=(x,z)=>{
   const k=cell(x,z);
   return k>=0&&top[k]&&!town(x,z)&&!road[k]&&top[k]>water[k]+1&&
     rgb[3*k+1]>rgb[3*k]*1.06&&rgb[3*k+1]>.23?top[k]:undefined;
 };
 for(let k=0;k<top.length;k++){
   if(!top[k])continue;
   if(road[k]>=top[k]-.5){
     top[k]=Math.max(top[k],road[k]);rgb.set([.51,.46,.37],k*3);
   }else road[k]=0;
   // Preserve the channel at the original waterline after rounding.
   const h=terraceHeight(top[k],vertical);
   top[k]=water[k]&&top[k]<water[k]?Math.min(h,Math.floor((water[k]-.25)/vertical)*vertical):h;
   bottom[k]=Math.min(top[k]-vertical,terraceHeight(bottom[k]||top[k]-step,vertical));
 }
 const mesh=localTerraces(grid,top,rgb,bottom);
 mesh.distant=distantTerraces(grid,top,rgb,bottom,2);
 function populate(g,roots){
   let trees=0;
   const occupied=new Set();
   for(let i=0;i<roots.length;i+=4){
     const x=roots[i],z=roots[i+2],k=cell(x,z),y=floor(x,z);
     if(!y||road[k]||town(x,z)||y<=water[k]+1||x>6750&&x<8200&&y<=949)continue;
     const key=Math.floor(x/19)*512+Math.floor(z/19);
     if(occupied.has(key)||seed(i,72)>.72)continue;
     occupied.add(key);
     g.land.plant((x>7850?50:40)+Math.floor(5*seed(i,876)),x,y-.55,z,roots[i+3],seed(i,451)*6.28,x);
     trees++;
   }
   for(let k=0;k<top.length;k++){
     if(!top[k])continue;
     const x=x0+(k%n)*step,z=z0+Math.floor(k/n)*step;
     const h=meadow(x+10,z+10);
     if(!h)continue;
     const biome=x>7850?50:40;
     for(let j=0;j<4;j++){
       const u=x+step*seed(k,j,3),v=z+step*seed(k,j,4);
       g.land.plant(0,u,h,v,.52+.76*seed(k,j,5),6.28*seed(k,j,6),u);
       if(j===0&&seed(k,137)<.43)g.land.plant(biome+5+Math.floor(5*seed(k,181)),u,h,v,.62+1.45*seed(k,87),seed(k,2)*6.28,u);
     }
   }
   return trees;
 }
 return {mesh,floor,meadow,populate,waterAt:(x,z)=>water[cell(x,z)]||0};
}
