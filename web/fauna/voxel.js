// Integer voxel grid in the same right / forward / up frame as HDW2.
// Mesh exposed faces, but retain both faces at articulated seams.
import {tailRig} from './tail.js';
import {sculptCoast} from './sculpt-coast.js';
const axes=[0,1,2],signs=[-1,1],strides=[1,256,65536];
const key=(x,y,z)=>x+256*y+65536*z;
function grid(){
 const cells=new Map(),joints=[];
 function joint(name,parent,x,y,z,axis=0,side=0,phase=0){
   return joints.push({name,parent,x,y,z,axis,side,phase})-1;
 }
 function dot(x,y,z,color,bone=0){
   x=Math.round(x);y=Math.round(y);z=Math.round(z);
   cells.set(key(x,y,z),{p:[x,y,z],color,bone});
 }
 function oval(x,y,z,w,l,h,col,b=0){
   for(let i=Math.ceil(x-w);i<=x+w;i++)for(let j=Math.ceil(y-l);j<=y+l;j++){
     const d=1-((i-x)/w)**2-((j-y)/l)**2;
     if(d<0)continue;
     const r=h*Math.sqrt(d);
     for(let k=Math.ceil(z-r);k<=z+r;k++){
       const c=typeof col==='function'?col(i,j,k):col;
       if(c!=null)dot(i,j,k,c,b);
     }
   }
 }
 function line(a,t,r,col,b=0,end=r){
   const delta=t.map((v,i)=>v-a[i]),n=Math.max(1,Math.ceil(Math.hypot(...delta)*1.5));
   for(let k=0;k<=n;k++){
     const u=k/n,pt=a.map((v,i)=>Math.round(v+u*delta[i])),w=r+(end-r)*u;
     const c=typeof col==='function'?col(u):col;
     if(w<1)dot(...pt,c,b);
     else oval(...pt,w,w,w,c,b);
   }
 }
 return {cells,joints,joint,dot,oval,line};
}
// Skin by position, independent of the voxel that owns each exposed
// face. Coincident vertices must get identical weights on both LODs.
function flexibleSkin(s,joints,center,extent,tail){
 if(s.body==='vampire'){
   const base=joints.findIndex(j=>j.name==='cloak');
    const rings=[base];
    for(let k=1;k<5;k++){
      const start=joints.length;rings.push(start);
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4,r=6+2.08*k;
        joints.push({...joints[base+i],parent:rings[k-1]+i,index:k,
          x:(r*Math.cos(a)-center[0])/extent,y:(1+5*k-center[1])/extent,z:(r*Math.sin(a)-center[2])/extent});
      }
    }
    return (bone,x,y,z)=>{
     if(joints[bone].name!=='cloak')return [bone,bone,0];
     const f=(Math.atan2(z,x)*4/Math.PI+8)%8,i=Math.floor(f);
      const ring=rings[Math.max(0,Math.min(4,Math.floor((y-1)/5)))];
      return [ring+i,ring+(i+1)%8,f-i];
   };
 }
 if(s.body==='snake'||s.body==='siphon'){
   const last=joints.findLastIndex(j=>j.name==='spine');
   const head=joints[0].y*extent+center[1];
   return (bone,x,y)=>{
     if(!['root','spine'].includes(joints[bone].name))return [bone,bone,0];
     const f=Math.max(0,Math.min(last,(head-y)/(s.body==='siphon'?4:2))),a=Math.floor(f);
     return [a,Math.min(a+1,last),f-a];
   };
 }
 if(s.body==='bird'){
   const shoulders=signs.map(side=>joints.findIndex(j=>j.name==='wing'&&j.side===side));
   return (bone,x,y)=>{
     if(tail&&bone===tail.ids[0]){
       // Both branches use the same pair of nodes at a given distance.
       const f=Math.max(0,Math.min(tail.ids.length-1,(tail.start-y)/tail.stride));
       const i=Math.min(tail.ids.length-2,Math.floor(f));
       return [tail.ids[i],tail.ids[i+1],f-i];
     }
     if(!['wing','elbow','wrist','primaries'].includes(joints[bone].name))return [bone,bone,0];
     const r=Math.abs(x),start=shoulders[+(x>0)];
     for(let i=0;i<4;i++){
       const b=start+i,pivot=Math.abs(joints[b].x*extent+center[0]),radius=s.habit?(i===0?.9:1.6):i===0?2:4;
       if(r<=pivot+radius){
         const t=Math.max(0,(r-pivot+radius)/(radius*2));
         return i===0?[b,b,0]:[b-1,b,t*t*(3-2*t)];
       }
     }
     return [start+3,start+3,0];
   };
 }
}
function surface(cells,center,extent,step,skin){
 const v=[],idx=[];
 if(step>1){
   const lod=new Map();
   for(const {p,bone,color} of cells.values()){
     const q=p.map(x=>Math.floor(x/step));
     lod.set(key(...q),{p:q,bone,color});
   }
   cells=lod;
 }
 for(const a of axes)for(const dir of signs){
   const u=(a+1)%3,w=(a+2)%3,du=strides[u],dv=strides[w],faces=new Map();
   for(const [k,c] of cells)if(cells.get(k+dir*strides[a])?.bone!==c.bone)faces.set(k,c);
   for(const [k,c] of faces){
     const match=i=>{const t=faces.get(i);return t&&t.bone===c.bone&&t.color===c.color};
     let start=k;
     while(!skin&&match(start-du))start-=du;
     let width=1,height=1;
     while(!skin&&match(start+width*du))width++;
     const row=i=>{for(let j=0;j<width;j++)if(!match(i+j*du))return false;return true};
     while(!skin&&row(start-dv))start-=dv;
     while(!skin&&row(start+height*dv))height++;
     const p=faces.get(start).p.map((x,i)=>x*step-.5-center[i]);
     for(let i=0;i<height;i++)for(let j=0;j<width;j++)faces.delete(start+i*dv+j*du);
     const first=v.length/11,normal=[0,0,0];normal[a]=dir;
     if(dir>0)p[a]+=step;
     for(const f of [0,1,2,3]){
       const q=p.slice();if((f===1||f===2)===(dir>0))q[u]+=step*width;
       if(f>=2)q[w]+=step*height;
       const [b0,b1,weight]=skin?skin(c.bone,q[0]+center[0],q[1]+center[1],q[2]+center[2]):[c.bone,c.bone,0];
       v.push(q[0]/extent,q[1]/extent,q[2]/extent,...normal,(c.color+.5)/16,.5,b0,b1,weight);
     }
     idx.push(first,first+1,first+2,first+2,first+3,first);
   }
 }
 if(v.length/11>65535)throw Error('Voxel index overflow');
 return {vertices:Float32Array.from(v),indices:Uint16Array.from(idx)};
}
export function coastModel(s){
 const g=grid(),{cells,joints}=g;
 const colors=sculptCoast(s,g);
 const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x);
 for(const {p} of cells.values())for(const i of axes){
   lo[i]=Math.min(lo[i],p[i]-.5);hi[i]=Math.max(hi[i],p[i]+.5);
 }
 const axis=s.body==='penguin'?2:['crab','bird'].includes(s.body)?0:1;
 const extent=hi[axis]-lo[axis],center=lo.map((x,i)=>i===2?x:(x+hi[i])/2);
 const tail=s.body==='bird'?tailRig(g,extent):null;
 for(const j of joints)for(const [i,k] of ['x','y','z'].entries()){
   j[k]=(j[k]-center[i])/extent;
   if(j.toe)j.toe[i]=(j.toe[i]-center[i])/extent;
 }
 const skin=flexibleSkin(s,joints,center,extent,tail);
 // Remove internal faces inside a continuous skin, keeping jaw seams.
 if(skin)for(const cell of cells.values()){
   const j=joints[cell.bone];
   if(j.name==='spine')cell.bone=0;
 }
 const levels=[1,2].map(step=>surface(cells,center,extent,step,skin));
 // Negative atlas V marks the luminous tips; keep regular UVs for all other species.
 if(['siphon','vampire'].includes(s.body))for(const {vertices:v} of levels){
   for(let i=0;i<v.length;i+=11)if(Math.floor(16*v[i+6])===5)v[i+7]=-.5;
 }
 const dimensions=hi.map((x,i)=>(x-lo[i])/extent);
 return {levels,rig:{joints,coast:true,tail},height:dimensions[2],dimensions,colors};
}
