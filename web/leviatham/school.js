// Low-detail, articulated geometry. The unit here is the animal's apparent
// length. It has no effect on its hit volume or on the close-range model.
import {species} from '../fauna/species.js';
const {sin,cos,max,min}=Math;
const triangles=[];
for(let axis=0;axis<3;axis++)for(const side of [-1,1]){
 for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
   const p=[0,0,0];p[axis]=side;p[(axis+1)%3]=a;p[(axis+2)%3]=b;
   triangles.push([...p,axis===2?(side>0?1:.58):axis===0?.84:.73]);
 }
}
export function silhouette(layer,a,origin,R,F,U,d,t,fade,wind){
 const {body,id}=species[a.kind];
 const bird=body==='bird',whale=body==='whale',ray=body==='fin',shark=id.endsWith('shark');
 const scale=max(a.size,min((d-50*a.size)*.054,whale?1370:bird?1120:shark||ray?1020:870));
 const phase=a.phase+t*(bird?3.6:whale?1.12:2.3);
 const color=bird?[.74,1,1]:whale?[.32,.88,.98]:[.39,1,.88];
 function box(x,y,z,w,l,h,light=1){
   for(const [u,v,r,k] of triangles){
     const i=(x+w*u*.5)*scale,j=(y+l*v*.5)*scale,q=(z+h*r*.5)*scale;
     const b=k*light;
     layer.add(origin[0]+R[0]*i+F[0]*j+U[0]*q,origin[1]+R[1]*i+F[1]*j+U[1]*q,
       origin[2]+R[2]*i+F[2]*j+U[2]*q,b*color[0],b*color[1],b*color[2],.76*fade);
   }
 }
 if(bird){
   box(0,0,0,.105,.34,.105);box(0,.17,.06,.085,.13,.09);box(0,.28,.06,.047,.11,.034);
   box(0,-.19,.014,.16,.11,.04,.75);
   const tips=[];
   for(const side of [-1,1])for(let k=0;k<5;k++){
     const flap=sin(phase-k*.23)*(.37+.15*sin(.38*phase));
     const x=side*(.083+.09*k)*cos(flap),y=.05-.012*k*k,z=(.085+.09*k)*sin(flap);
     box(x,y,z,.119,.173-.024*k,.086,.96-k*.055);
     if(k===4)tips.push([x+side*.0595,y,z]);
   }
   wind?.(tips,scale);
   return;
 }
 const deep=body==='angler',bend=sin(phase)*.12;
 for(let k=0;k<8;k++){
   const f=k/7,y=.42-k*.115,v=f*f*sin(phase-f*2.1)*.15;
   const height=[.17,.255,.32,.33,.29,.23,.145,.09][k];
   box(whale?0:v,y,whale?v:0,height*(ray?1.35:whale?1:.7),.142,height*(ray?.3:deep?1.55:whale?.82:1),1-f*.16);
 }
 for(const side of [-1,1]){
   for(let k=0;k<(ray?4:2);k++)box(side*(.16+k*.102),.11-.09*k,-.06+(ray?bend*k*.52:-k*.06),.128,ray?.38-k*.069:.16,.065);
   const v=.15*sin(phase-2.1);
   if(whale||ray)box(.1*side,-.442,v,.212,.135,.065);
   else box(v,-.441,.11*side,.064,.18,.24);
 }
 if(!ray)box(0,-.035,.177,.065,.164,id==='orca'?.27:.157,.83);
}
