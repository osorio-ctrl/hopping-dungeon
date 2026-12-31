import {point,offset} from '../magic/coordinates.js';
import {stalks} from './carrotLeaves.js';
const {sin,cos,round,abs,hypot,min,max}=Math;
export const cell=.4;
const key=(x,y,z)=>x+64*y+4096*z;
const steps=[1,64,4096];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const leaf=[0x548c28,0x72af28,0x8bc332,0xa3ce37,0xc1dd46];
const orange=[0xf76a10,0xff7a12,0xff8614,0xff941c,0xffa628];
// Shared solid lattice. Individual plants store only the missing cells.
const cells=new Map();
let owner=-1;
function put(x,y,z,col){
 x=round(x);y=round(y);z=round(z);
 cells.set(key(x,y,z),{x,y,z,col,stalk:z>1?owner:-1});
}
for(let i=0;i<50;i++){
 const t=i/49,r=i<5?[4.2,5.8,6.75,7.4,7.8][i]:8*(1-(i-5)/46)**.74;
 const cx=1.4*t*t-.6*sin(6*t),cy=sin(8*t)*.55;
 for(let x=-9;x<=9;x++)for(let y=-9;y<=9;y++){
   const d=hypot(x-cx,(y-cy)*1.035);
   const scar=i>4&&(i+round(.12*x+sin(y*.35)+sin(i*.93)))%7===0&&d>r-1.2&&sin(.7*i+x*.25-y*.32)>-.4;
   if(d<=r+(scar?-.32:.08)){
     const c=round(2.2+1.35*cos(i*.18)+.48*sin(x*7+y*5+i*3));
     put(x,y,-i,scar?0xe35c0f:d<r*.48?0xffb52d:orange[c]);
   }
 }
}
// Umbel of pinnate fronds with opposite leaflets on each branching rachis.
function stem(a,b,col){
 const n=Math.ceil(hypot(...a.map((v,i)=>b[i]-v))*1.6);
 for(let i=0;i<=n;i++)put(...a.map((v,j)=>v+(b[j]-v)*i/max(n,1)),col);
}
for(let j=0;j<stalks;j++){
 owner=j;
 const angle=j*2.4,u=sin(angle),v=cos(angle),length=19+4*sin(j*3.7),spread=2+j*1.37;
 const at=(t,x=0)=>[u*spread*t**1.53+v*x,v*spread*t**1.53-u*x,length*t-spread*.57*t**3];
 stem([0,0,1],at(.33),0x87b535);
 for(let k=3;k<10;k++){
   const t=k/10;
   stem(at(t),at(t+.1),leaf[(j+k)%3+1]);
   if(k===3)continue;
   for(const side of [-1,1]){
     const w=side*(1+2.8*sin((t-.38)*5));
     stem(at(t),at(t+.11,w),leaf[(k+j)%4]);
     stem(at(t+.08,w*.62),at(t+.19,w*.74),leaf[(j+k)%3+2]);
   }
 }
}
export function basis(a){
 const t=a.tilt||0,s=sin(t),c=cos(t),u=sin(a.angle),v=cos(a.angle),l=cos(a.roll||0),r=sin(a.roll||0);
 return [[v*l+u*c*r,-u*l+v*c*r,-s*r],[u*c*l-v*r,v*c*l+u*r,-s*l],[u*s,v*s,c]];
}
export function vector([x,y,z],[u,v,w]){
 return [x[0]*u+y[0]*v+z[0]*w,x[1]*u+y[1]*v+z[1]*w,x[2]*u+y[2]*v+z[2]*w];
}
function localPoint(a,b,stalk,frame=basis(a)){
 const leaf=a.leaves?.[stalk];
 if(!leaf)return vector(frame,b);
 return vector(leaf.frame,b).map((x,i)=>x+leaf.base[i]);
}
export function socket(a,b,stalk=-1){
 const [x,y,z]=localPoint(a,b,stalk);return {...point(a,x,y),z:a.z+z};
}
function present(a,id){return cells.has(id)&&!a.cuts?.has(id)}
export function touch(a,q,r){
 const p=[...offset(a,q),q.z-a.z],R=r/cell+.5;
 let best=Infinity,hit;
 function probe(frame,local,stalk){
   const x=dot(frame[0],local)/cell,y=dot(frame[1],local)/cell,z=dot(frame[2],local)/cell;
   if(max(abs(x),abs(y))>19+R||z>26+R||z< -50-R)return;
   for(let i=Math.ceil(x-R);i<=x+R;i++)for(let j=Math.ceil(y-R);j<=y+R;j++)for(let k=Math.ceil(z-R);k<=z+R;k++){
     const id=key(i,j,k),d=(x-i)**2+(y-j)**2+(z-k)**2;
     if(d>=best||!present(a,id))continue;
     const branch=cells.get(id).stalk;
     if(stalk!=null&&branch!==stalk)continue;
     best=d;hit={id,b:[i*cell,j*cell,k*cell],stalk:branch};
   }
 }
 probe(basis(a),p,a.leaves?-1:null);
 if(a.leaves&&hypot(...p)<13+r)for(let j=0;j<a.leaves.length;j++){
   const l=a.leaves[j];
   probe(l.frame,[p[0]-l.base[0],p[1]-l.base[1],p[2]-l.base[2]],j);
 }
 return hit;
}
export function carve(a,hit,r){
 const cuts=a.cuts??=new Set(),n=r/cell;
 const {x,y,z}=cells.get(hit.id),frame=basis(a);
 const impact=localPoint(a,hit.b,hit.stalk,frame);
 for(const [id,c] of cells){
   if(c.stalk===hit.stalk){
     if((c.x-x)**2+(c.y-y)**2+(c.z-z)**2<=n*n)cuts.add(id);
   }else if(Math.abs(c.z-z)<=n+24){
     const p=localPoint(a,[c.x*cell,c.y*cell,c.z*cell],c.stalk,frame);
     if(hypot(p[0]-impact[0],p[1]-impact[1],p[2]-impact[2])<=r)cuts.add(id);
   }
 }
 a.faces=null;
 return cuts.size===cells.size||!Array.from(cells).some(([i,c])=>c.z<=0&&!cuts.has(i));
}
// Vertical ray in the rolling body's local frame. Only solid root voxels support feet.
export function surface(a,p){
 const B=basis(a),[x,y]=offset(a,p);
 let top=-Infinity;
 for(let i=0;i<50;i++){
   const h=-i*cell,r=i<6?3.6:3.6*(1-(i-5)/46)**.74+.8;
   if((x-h*B[2][0])**2+(y-h*B[2][1])**2>r*r)continue;
   top=max(top,h*B[2][2]+r);
 }
 if(!Number.isFinite(top))return;
 const [u,v,w]=B,rx=dot(u,[x,y,0]),ry=dot(v,[x,y,0]),rz=dot(w,[x,y,0]);
 for(let h=top;h>top-10;h-=.08){
   const i=round((rx+h*u[2])/cell),j=round((ry+h*v[2])/cell),k=round((rz+h*w[2])/cell);
   if(k<=0&&abs(i)<11&&abs(j)<11&&present(a,key(i,j,k)))return a.z+h+.04;
 }
}
export function carrotBlocks(a,visit){
 const b=basis(a);
 for(const [id,c] of cells)if(present(a,id))visit(localPoint(a,[c.x*cell,c.y*cell,c.z*cell],c.stalk,b),cell,cell,cell,c.col,c.stalk);
}
let whole;
// Remove successive cross sections, keeping any damage from extraction.
export function bite(a,row){
 if(a.bitten===row)return;
 a.bitten=row;a.cuts??=new Set();a.faces=null;
 for(const [id,c] of cells)if(c.z<row)a.cuts.add(id);
}
function skin(a){
 const list=[];
 for(const [id,{x,y,z,col,stalk}] of cells){
   if(a.cuts?.has(id))continue;
   for(let i=0;i<3;i++)for(const side of [-1,1]){
     const other=id+steps[i]*side;
     if(present(a,other)&&cells.get(other).stalk===stalk)continue;
     const c=[x*cell,y*cell,z*cell];c[i]+=side*cell/2;
     list.push({c,i,side,col,stalk});
   }
 }
 return list;
}
export function render(a,p,mesh,part='all'){
 const rigid=basis(a);
 const bases=a.leaves?.map(l=>l.base.map((v,i)=>v+p[i]));
 // Occlusion belongs to the terrain. A cave can expose any depth.
 const faces=a.cuts?(a.faces??=skin(a)):(whole??=skin(a));
 for(const {c,i,side,col,stalk} of faces){
   if(part==='root'&&stalk>=0||part==='leaves'&&stalk<0)continue;
   const frame=a.leaves?.[stalk]?.frame||rigid;
   const n=frame[i],light=.79+side*(n[2]*.19+n[0]*.12+n[1]*.08);
   mesh.face(bases?.[stalk]||p,frame,c,i,cell,col,light);
 }
}
