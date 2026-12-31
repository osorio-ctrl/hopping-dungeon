import {hullBatches} from './voxelHull.js';
import {heart,heartScale} from './appearance.js';
import {spanRatio} from './span.js';
import {townEnabled} from './townSwitch.js';

// Intersect the actual oriented cuboids, not the filled 120 m anatomy
// lattice. In particular, a weapon inside an air pocket must miss.
export function hullIndex(model,grid){
 const shell=new Map(),pulse=new Map(),key=(x,z)=>Math.floor(x/128)*256+Math.floor(z/128);
 for(const {layer,lod,values:v} of hullBatches(model)){
   if(lod||layer===6||layer>=14)continue;
   const bins=layer===4?pulse:shell;
   for(let i=0;i<v.length;i+=18){
     if(Math.abs(v[i+17])>1.5)continue;
     if(layer===0&&Math.max(Math.abs(v[i+3]),Math.abs(v[i+7]),Math.abs(v[i+11]))<13)continue;
     const extent=k=>.5*(Math.abs(v[i+3+k])+Math.abs(v[i+6+k])+Math.abs(v[i+9+k]))+.5;
     const x=v[i],z=v[i+2],w=extent(0),d=extent(2),h=extent(1);
     const box={v,i,h,id:grid.key(x,z,v[i+1])};
     for(let a=Math.floor((x-w)/128);a<=Math.floor((x+w)/128);a++)
     for(let b=Math.floor((z-d)/128);b<=Math.floor((z+d)/128);b++){
       const k=a*256+b;
       if(!bins.has(k))bins.set(k,[]);
       bins.get(k).push(box);
     }
   }
 }
 function probe(bins,x,y,z,r,holes){
   boxes:for(const {v,i,h,id} of bins.get(key(x,z))??[]){
     const b=y-v[i+1];
     if(Math.abs(b)>h+r||holes?.has(id))continue;
     const a=x-v[i],c=z-v[i+2];
     for(let j=i+3;j<i+12;j+=3){
       const u=v[j],s=v[j+1],t=v[j+2],l=u*u+s*s+t*t;
       if(Math.abs(a*u+b*s+c*t)>.5*l+r*Math.sqrt(l))continue boxes;
     }
     const cell=grid.cells.get(id);
     if(cell)return cell;
   }
 }
 return (x,y,z,r,holes,clock)=>{
   if(Math.abs(x-heart.x)<700&&Math.abs(z-heart.z)<650&&Math.abs(y-heart.y)<650){
     const scale=clock===undefined?1:heartScale(clock);
     const cell=probe(pulse,heart.x+(x-heart.x)/scale,heart.y+(y-heart.y)/scale,
       heart.z+(z-heart.z)/scale,r/scale,holes);
     if(cell)return cell;
   }
   return probe(shell,x,y,z,r,holes);
 };
}

// London is now instanced across the back, well outside the old city
// rectangle. Cache only the neighbourhood of an actual weapon query.
export function townImpact(town,mask){
 let cx=Infinity,cz=Infinity;
 const local=[];
 return (x,y,z,r,sword,probe=false,radius)=>{
   if(!townEnabled||!town.reserved(x,z,1))return false;
   if(Math.abs(x-cx)>8||Math.abs(z-cz)>8){
     cx=x;cz=z;local.length=0;
     for(const {district,near,roots:v} of town.layers){
       if(district&&(!near||Math.abs(x-district.x)>140||Math.abs(z-district.z)>150))continue;
       for(let i=0;i<v.length;i+=14){
         const lim=9+(v[i+8]+v[i+9]+v[i+10])*.5;
         if(Math.abs(x-v[i])<=lim&&Math.abs(z-v[i+2])<=lim)local.push({v,i});
       }
     }
   }
   for(const {v,i} of local){
     const yaw=v[i+4],pitch=v[i+6],c=Math.cos(yaw),s=Math.sin(yaw),u=Math.cos(pitch),t=Math.sin(pitch);
     const a=x-v[i],b=y-v[i+1],d=z-v[i+2],e=a*c+d*s;
     const clamp=(n,j)=>Math.sign(n)*Math.min(Math.abs(n),v[i+j]*.5);
     if(v[i+7]<0){
       const mid=v[i+13],w=v[i+10]/2,k=mid+clamp(d*c-a*s-mid,10);
       const ratio=spanRatio(e,k,-v[i+8]/2,v[i+8]/2,v[i+11],v[i+12],mid-w,mid+w);
       if(ratio===undefined)continue;
       const offset=pitch*(ratio-.5);
       const X=v[i]+e*c-k*s,Y=v[i+1]+offset+clamp(b-offset,9),Z=v[i+2]+e*s+k*c;
       if((X-x)**2+(Y-y)**2+(Z-z)**2<=r*r&&!mask.missing(X,Y,Z)&&mask.carve(X,Y,Z,sword?.61:.44))return true;
       continue;
     }
     const l=clamp(e*u+b*t,8),h=clamp(b*u-e*t,9),k=clamp(d*c-a*s,10);
     const X=v[i]+(l*u-h*t)*c-k*s,Y=v[i+1]+l*t+h*u,Z=v[i+2]+(l*u-h*t)*s+k*c;
     if((X-x)**2+(Y-y)**2+(Z-z)**2>r*r||mask.missing(X,Y,Z))continue;
     if(probe||mask.carve(X,Y,Z,radius??(sword?.61:.44)))return true;
   }
   return false;
 };
}
