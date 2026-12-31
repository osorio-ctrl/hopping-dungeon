// Rest-space measurements in hundredths of the catalogue axis, +Y rostral, +Z dorsal.
// Each voxel carries the same two joint indices and blend as the animated animal.
// A negative U packs a 24-bit pigment. The original skin and atlas stay untouched.
export const ghostSize=s=>s.size<2?3.2:s.size;
const bone=0xfff2c2,cart=0x84fff2,lung=0xe999ca,air=0x9ad7ff,heart=0xff435d,
 liver=0xb75b88,gut=0xffbc73,gill=0xf57ba0,brain=0xcda3ff,ink=0x332653;
const signs=[-1,1],{cos,sin,PI,hypot,abs,max,min}=Math;
export function anatomy(s,m,coreOnly=false,markBone){
 let core;
 const v=[],ix=[],j=m.rig.joints,id=s.id,b=s.body;
 const at=i=>[j[i].x*100,j[i].y*100,j[i].z*100];
 const key=n=>j.map((a,i)=>a.name===n?i:-1).filter(i=>i>=0);
 const axis=j.map((a,i)=>i).filter(i=>!i||/^(spine(\.\d+)?|caudal|tail|fan|footwave|coil|cranium|head|neck|snout)$/.test(j[i].name));
 function bind(x,y,z){
   let d=Infinity,e=d,i=0,k=0;
   for(const n of axis){
     const p=j[n],r=(p.x*100-x)**2+(p.y*100-y)**2+(p.z*100-z)**2;
     if(r<d){e=d;k=i;d=r;i=n}else if(r<e){e=r;k=n}
   }
   return [i,k,d/(d+e||1)];
 }
 function box(c,x,y,z,w,l,h,pin){
   if(coreOnly){
     if(c===bone)markBone?.(x*.01,y*.01,z*.01,w*.01,l*.01,h*.01);
     return;
   }
   const weights=pin==null?bind(x,y,z):[pin,pin,0];
   for(let n=0;n<3;n++)for(const side of signs){
     const first=v.length/11;
     for(const [u,t] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
       const p=[0,0,0];p[n]=side;p[(n+1)%3]=u*side;p[(n+2)%3]=t;
       v.push((x+p[0]*w/2)*.01,(y+p[1]*l/2)*.01,(z+p[2]*h/2)*.01,
         +(n===0)*side,+(n===1)*side,+(n===2)*side,-c,0,...weights);
     }
     ix.push(first,first+1,first+2,first,first+2,first+3);
   }
 }
 function oval(c,x,y,z,w,l,h,pin){
   if(c===heart)core=[x*.01,y*.01,z*.01];
   box(c,x,y,z,w*.7,l,h*.72,pin);box(c,x,y,z,w,l*.7,h*.72,pin);box(c,x,y,z,w*.7,l*.7,h,pin);
 }
 function line(c,a,d,r,pin){
   const count=max(1,Math.ceil(max(...a.map((x,i)=>abs(d[i]-x)))/r));
   for(let i=0;i<=count;i++)box(c,...a.map((x,k)=>x+(d[k]-x)*i/count),r*1.08,r*1.08,r*1.08,pin);
 }
 function path(c,points,r,pin){for(let i=1;i<points.length;i++)line(c,points[i-1],points[i],r,pin)}
 function coils(x,y,z,r,pin){
   for(let i=0;i<5;i++)box(gut,x+(i%2-.5)*r*.35,y+(i-2)*r*.36,z,r*1.8,r*.31,r*.42,pin);
 }
 let label;
 if(b==='whale'||b==='fish'&&!['seahorse','leafy-seadragon'].includes(id)||b==='angler'){
   const wal=id==='walrus',man=id==='manatee',mammal=b==='whale',shark=id.endsWith('shark'),deep=b==='angler';
   const c=shark?cart:bone,head={'blue-whale':22,'sperm-whale':18,'whale-shark':26,'walrus':31,'manatee':29,'bottlenose-dolphin':30,'hammerhead-shark':33,'clownfish':21,fanfin:11}[id]??28;
   const z=at(0)[2],r=deep?2.05:wal||man||id==='clownfish'?1.4:shark?.89:1;
   const back=y=>wal?max(5,19+min(y,0)*.39):z;
   for(let y=shark||id==="yellowfin-tuna"?-36:-42;y<head;y+=2){
     const h=back(y)+min(1,(y+43)/31)*4*r*(man||deep?max(0,min(1,(y+22)/16)):1);
     box(c,0,y,h,2.9,2.12,2.45);
     box(c,0,y,h+1.6,1.06,1.05,2.35);
   }
   const skullZ=wal?29:z+1.3*r;
   oval(c,0,head+5,skullZ,id==='hammerhead-shark'?33:9*r,10,7*r);
   oval(brain,0,head+4,skullZ+2*r,5*r,6,4*r);
   for(const side of signs){
     const dx=side*3*r;
     line(c,[dx,head,skullZ],[side*1.3,deep?36:46,skullZ-r*2],1.95);
     line(c,[dx,head,skullZ-r*2],[side*1.5,deep?36:45,skullZ-r*5],1.35,key('mandible')[0]??key('jaw')[0]);
     if(!shark){
       for(let i=0;i<(man?13:9);i++){
         const y=head-6-i*2.64,f=1-i*.045;
         path(c,[[0,y,back(y)+4*r],[side*5*r*f,y-1,back(y)+1.5*r],[side*4.3*r*f,y-2,back(y)-4.1*r*f]],1.05*r);
       }
     }
     if(mammal){
       // The shoulder pivots sit above the visible blades. Follow the
       // downward sweep of each flipper into the distal phalanges.
       const k=side<0?10:12,A=at(k);
       const [elbow,wrist,tip]=({
         'blue-whale':[[11,16,9],[14,11,5],[18,7,1.5]],
         'sperm-whale':[[9,12,8],[11,9,5],[13,6,1.7]],
         'bottlenose-dolphin':[[12,17,8],[15,13,5],[19,9,1.8]],
         narwhal:[[13,18,10],[16,15,6],[20,12,2]],
         manatee:[[13,22,10],[15,19,5],[18,15,1.7]],
         walrus:[[18,13,6],[21,9,4],[26,5,2]],
         orca:[[14,19,10],[17,15,6],[20,12,2]]
       })[id].map(([x,y,z])=>[side*x,y,z]);
       line(c,A,elbow,1.4,k);
       for(const n of [-1,1])line(c,elbow,[wrist[0],wrist[1]+n*.64,wrist[2]],.93,k);
       for(let n=-1;n<=1;n++)line(c,wrist,[tip[0],tip[1]+1.55*n,tip[2]],.82,k+1);
       oval(lung,side*2.65*r,man?1:head-14,z+.8*r,3.7*r,man?39:17,4.3*r);
       if(wal)path(c,[[0,-21,12],[side*6,-25,10],[side*10,-37,6],[side*12,-43,5]],2);
       else box(c,side*2,-21,z-2,1.1,4.5,1.25);
     }else{
       for(let n=0;n<(shark?5:4);n++)box(gill,side*4*r,head-n*1.42,z,1.6*r,.85,7*r);
       if(shark)oval(liver,side*2.15,3,z-2,3,29,3.2);
       else if(!deep)oval(air,0,4,z+1.1*r,4,18,3*r);
     }
   }
   oval(heart,0,head-7,z-3*r,4*r,5,4*r);
   if(!shark)oval(liver,0,head-14,z-3.65*r,6.2*r,6,3.3*r);
   oval(gut,-1,head-20,z-r,4*r,8,4*r);
   coils(0,head-27,z-r*2,3*r);
   if(id==='sperm-whale')oval(air,0,34,25,10,23,5,8);
   if(id==='narwhal')line(bone,[-1,41,z],[-1,91,z],1.1,8);
   if(wal)for(const side of signs)line(bone,[side*5,39,26],[side*5,47,14],2.1,8);
   label=shark?'Cartílago · branquias · hígado bilobulado':wal?'Costillas · pulmones · pelvis y patas traseras':man?'Costillas densas · pulmones longitudinales':mammal?'Cráneo · vértebras · pulmones · corazón · hígado':'Espinas · arcos branquiales · corazón · tubo digestivo';
 }else if(b==='fin'){
   line(cart,[0,-26,6],[0,22,6],2.3);
   oval(cart,0,17,6,15,10,6);
   for(const side of signs){
     for(let i=0;i<5;i++){
       box(gill,side*6,13-i*2.6,4,7,1.3,2);
       const fan=2-i,wing=key('wing').filter(k=>j[k].x*side>0);
       const p=[[10,3+fan*4,6],[21,1+fan*3.5,6],[31,-2+fan*2.9,6],[40,-6+fan*1.9,7],[47,-11+fan,9]];
       for(let k=1;k<p.length;k++){
         const mirrored=([x,y,z])=>[side*x,y,z];
         line(cart,mirrored(p[k-1]),mirrored(p[k]),1.1,wing[k-1]);
       }
     }
     oval(liver,side*4,-8,5,6,13,3);
   }
   oval(heart,0,5,4,4,4,3);label='Radios cartilaginosos · branquias ventrales · hígado';
 }else if(b==='fish'){
   const horse=id==='seahorse',z=horse?85:21,y=horse?7:25;
   path(bone,[...key('coil').map(at).reverse(),...(horse?[[0,-10,43],[0,-8,65],[0,-4,80]]:[[0,-12,19],[0,0,18],[0,14,21]]),[0,y,z]],2.4);
   oval(bone,0,y,z,9,13,9,1);line(bone,[0,y,z],at(2),2,1);
   const mid=horse?54:17;
   oval(air,0,-5,mid+5,5,horse?5:13,horse?14:4,0);
   oval(heart,0,horse?1:15,horse?73:19,4,5,4,0);oval(liver,0,2,mid,7,9,9,0);
   coils(0,0,mid-6,3,0);label='Hocico tubular · columna y cola · vejiga natatoria · intestino';
 }else if(b==='snake'){
   for(let i=0;i<43;i++){
     const y=39-i*1.96;
     box(bone,0,y,4.55,1.45,2.02,1.1);
     if(i<35)for(const side of signs)line(bone,[0,y,4.65],[side*1.85,y-.58,3.38],.49);
   }
   oval(bone,0,44,4.2,5,8,3.8,0);
   for(let y=33;y>-28;y--)box(air,.61,y,3.84,1.28,1.1,1.29);
   oval(heart,-.6,21,3.3,1.8,4,1.9);
   line(liver,[-.7,16,3.1],[-.7,-4,3.1],1.42);line(gut,[0,-6,3.1],[0,-26,3.1],1.08);
   label='Columna y costillas · pulmón derecho alargado · corazón e hígado';
 }else if(b==='turtle'){
   path(bone,[[0,-40,14],[0,-23,20],[0,11,21],[0,22,15],[0,38,15]],3);
   oval(bone,0,38,15,12,15,10,1);
   for(const side of signs){
     for(let i=0;i<8;i++){const y=17-6*i;line(bone,[0,y,21],[side*(25-abs(i-3.5)*2),y-3,14],1.9)}
     oval(lung,side*9,-7,17,13,40,6);
     for(const name of ['flipper','rudder']){
       const k=key(name).find(i=>j[i].x*side>0);line(bone,at(k),at(k+1),2.4,k);
       line(bone,at(k+1),[side*(name==='flipper'?54:38),name==='flipper'?9:-46,7],1.7,k+1);
     }
   }
   oval(heart,0,11,11,8,9,6);oval(liver,0,1,10,21,11,7);coils(0,-16,11,6);
   label='Costillas unidas al caparazón · pulmones dorsales · corazón';
 }else if(b==='bird'){
   const [,y,z]=at(0),head=at(2);
   path(bone,[[0,y-9,z],[0,y+3,z+1],at(1),head],1.22);
   oval(bone,0,head[1]-1,head[2]+.6,4.7,5,4.5,1);
   box(bone,0,y+1,z-2,1.25,9,3,0);
   for(const k of key('wing')){
     line(bone,at(k),at(k+1),1.23,k);
     for(const side of signs)line(bone,at(k+1),at(k+2).map((x,i)=>x+(i===1?side*.86:0)),.77,k+1);
     line(bone,at(k+2),at(k+3).map((x,i)=>i===0?x*.86:x),.94,k+2);
   }
   for(const side of signs){
     for(let t=-3;t<=3;t+=2)line(bone,[0,y+t,z+1],[side*2.7,y+t-.7,z-1.7],.65,0);
     oval(lung,side*1.25,y,z+.65,2,6,1.8,0);oval(air,side*1.4,y-5,z,2.1,4,2.6,0);
     line(bone,[side,y-5,z],[side*2,y-10,z-2],.85,0);
   }
   oval(heart,0,y+3,z-.8,2.5,3.6,2.5,0);oval(liver,0,y-1,z-1,4,3,2,0);
   oval(gut,-1,y-4,z-1.5,2.1,2.3,2,0);label='Quilla · húmero, radio y cúbito · pulmones y sacos aéreos';
 }else if(b==='penguin'){
   const [,y]=at(0),head=at(2);
   path(bone,[[0,y-5,21],[0,y-7,54],at(1),head],3.7);
   oval(bone,0,head[1],head[2]+6,15,17,14,2);line(bone,head,at(3),3,2);
   box(bone,0,y+11,48,3,5,24,0);
   for(const k of key('flipper')){
     const [x,h,z]=at(k),dir=Math.sign(x);
     path(bone,[at(k),[x+dir*5,h-2,z-13],[x+dir*7,h-7,z-26]],2.8,k);
     const foot=at(k+1);path(bone,[[dir*4,y-5,32],[dir*9,y+4,24],foot],3.1,0);
     line(bone,foot,[foot[0],foot[1]+6,6],2.4,k+1);
     for(let t=40;t<=60;t+=4)path(bone,[[0,y-6,t],[dir*11,y,t-2],[dir*6,y+9,t-5]],1.6,0);
     oval(lung,dir*4,y-3,54,6,7,16,0);oval(air,dir*6,y-3,37,6,8,13,0);
   }
   oval(heart,0,y+4,55,8,9,10,0);oval(liver,0,y+4,43,16,8,10,0);coils(0,y,31,5,0);
   label='Aletas óseas · quilla · patas · pulmones y sacos aéreos';
 }else if(b==='star'){
   oval(gut,0,0,6,20,20,8,0);
   for(const k of key('ray')){
     const a=Math.atan2(j[k].x,j[k].y),p=(d,x,z)=>[sin(a)*d+cos(a)*x,cos(a)*d-sin(a)*x,z];
     for(const side of signs){
       line(liver,p(9,side*3,6),p(32,side*1.35,6),2.7,k);
       for(let n=9;n<=41;n+=4)box(cart,...p(n,side*2,4),2,2,2,k);
     }
     line(air,p(8,0,3),p(44,0,3),1.4,k);
   }
   label='Osículos calcáreos · estómago · ciegos pilóricos · canales radiales';
 }else if(b==='jelly'){
   oval(gut,0,0,86,12,12,7,0);
   for(let i=0;i<16;i++){
     const a=PI*i/8;
     line(air,[0,0,87],[18*sin(a),18*cos(a),82],1.27,0);
     if(!(i%4))oval(liver,8*sin(a),8*cos(a),88,6,6,4,0);
   }
   line(gill,[0,0,86],[0,0,75],3,1);label='Cavidad gastrovascular · canales radiales · gónadas';
 }else if(b==='siphon'){
   for(let i=0;i<45;i++){
     const [,y,z]=at(i);box(air,0,y,z,.62,2.22,.62,i);
     if(i%2===0)oval(gut,0,y,z-.79,.92,1.3,1.46,i);
   }
   for(const k of key('bell'))oval(cart,0,46,j[k].z*100,1.48,6,1.65,k);
   label='Canal común · dos nectóforos · gastrozooides repetidos';
 }else if(b==='octopus'||b==='vampire'){
   const oct=id==='common-octopus',vamp=b==='vampire',sep=id==='cuttlefish';
   const z=oct?22:vamp?31:11,y=oct?-10:-24,r=vamp||oct?1.17:sep?1:.73;
   for(const side of signs){
     oval(gill,side*6*r,y+4,z,2.9*r,14,4*r,0);
     oval(heart,side*5*r,y-2,z,3*r,3,3*r,0);
   }
   oval(heart,0,y-1,z,4*r,4,4*r,0);
   oval(liver,0,y+7,z,6*r,10,6*r,0);
   oval(gut,0,y-8,z,7*r,8,5*r,0);
   oval(brain,0,oct?0:vamp?-5:3,oct?13:z,7*r,6,5*r,0);
   if(!oct)oval(cart,0,y,z+(vamp?11:5),sep?13:2,34,sep?3:1.35,0);
   if(!vamp)oval(ink,1,y+3,z-3.3*r,2,9,2,0);
   label=(sep?'Sepión':oct?'Saco de tinta':'Gladio')+' · branquias · tres corazones · glándula digestiva';
 }else if(b==='crab'){
   const [,y]=at(0),[w,,z]=at(2),r=abs(w),coco=id==='coconut-crab';
   oval(heart,0,y-r*.3,z+.19*r,r*.49,r*.42,r*.32,0);
   oval(gut,0,y+r*.37,z,r*.64,r*.6,r*.43,0);
   line(gut,[0,y,z-.1*r],[0,y-r*.72,z-.2*r],r*.14,0);
   for(const side of signs){
     oval(liver,side*r*.43,y,z,r*.42,r*.97,r*.45,0);
     for(let i=0;i<6;i++)box(coco?air:gill,side*r*.76,y+(.33-i*.15)*r,z,.2*r,.1*r,.39*r,0);
   }
   label='Exoesqueleto · corazón dorsal · hepatopáncreas · '+(coco?'pulmones branquiales':'branquias');
 }else if(b==='slug'){
   const cerata=['flabellina','orange-tips','blue-dragon'].includes(id),leaf=id==='lettuce-slug',flat=id==='blue-dragon';
   const z=flat?4:7;
   oval(brain,0,28,z,6,5,3);oval(gut,0,14,z,10,13,5);
   oval(heart,0,-12,z+1,6,6,3);
   for(let i=0;i<9;i++){
     const y=20-i*6;
     box(liver,0,y,z-1,cerata?4:10,6.2,3);
     if(leaf||cerata&&!flat)for(const side of signs)line(gut,[0,y,z],[side*(flat?14:9),y-2,z+(flat?1:4)],1.65);
   }
   if(flat)for(const k of key('cerata')){
     const [x,y,h]=at(k);
     line(gut,[0,y,z],[x,y,h],1.45);
     line(gut,[x,y,h],[x*3,y,h+1],1.35,k);
   }
   label='Corazón · estómago · '+(leaf?'ramas en parapodios':cerata?'divertículos en ceratas':'glándula digestiva');
 }else throw Error('Falta anatomía de '+id);
 if(coreOnly)return core;
 if(v.length/11>=65536)throw Error('Anatomía demasiado grande '+id);
 return {vertices:Float32Array.from(v),indices:Uint16Array.from(ix),label};
}
