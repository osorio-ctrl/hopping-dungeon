// Sculpt on one lattice per LOD. Units are hundredths of the reference
// dimension. X is lateral, Y points to the nose and Z points up.
import {writeFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import sharp from 'sharp';
import {reefNames} from '../../web/fauna/soft.js';
const {sin,cos,abs,sqrt,round,PI,max,min,floor,ceil,hypot}=Math;
const ink=0x0b1728,pearl=0xfff3dc,gold=0xffbd52,rose=0xe87879,wine=0x652b41;
const sides=[-1,1];
function sample(rows,t){
 let i=1;
 while(i<rows.length-1&&t>rows[i][0])i++;
 const a=rows[i-1],b=rows[i],u=min(1,max(0,(t-a[0])/(b[0]-a[0])));
 return a.slice(1).map((v,j)=>v+(b[j+1]-v)*u);
}
function model(id,low,palette){
 const shapes=[],joints=[];
 const unit=low?3.125:id==='sea-star'||id==='seahorse'?2.5:2;
 function joint(name,parent=0,x=0,y=0,z=0,axis=0,slot=0,index=0){
   joints.push({name,parent,x:x/100,y:y/100,z:z/100,axis,slot,index});
   return joints.length-1;
 }
 joint('body',-1);
 function box(x,y,z,w,l,h,c,b=0){
   if(!palette.has(c))palette.set(c,palette.size);
   shapes.push([x,y,z,w,l,h].map(v=>round(v*100)).concat(palette.get(c),b));
 }
 const field=new Map(),key=(i,j,k)=>i*65536+j*256+k;
 // Even width on the centre line, including mirrored patterns.
 function solid(x,y,z,w,l,h,paint,bone=0){
   for(let i=ceil((x-w)/unit-.5);i<=(x+w)/unit-.5;i++)
   for(let j=ceil((y-l)/unit);j<=(y+l)/unit;j++)
   for(let k=ceil((z-h)/unit);k<=(z+h)/unit;k++){
     const color=paint((i+.5)*unit,j*unit,k*unit);
     if(color==null)continue;
     const [c,b]=Array.isArray(color)?color:[color,bone];
     field.set(key(i,j,k),{i,j,k,c,b});
   }
 }
 function bulb(x,y,z,w,l,h,paint,bone=0){
   solid(x,y,z,w,l,h,(u,v,r)=>{
     if(((u-x)/w)**2+((v-y)/l)**2+((r-z)/h)**2<=1)
       return typeof paint==='function'?paint(u,v,r):paint;
   },bone);
 }
 // A tapered chain of ellipsoids. Only the last colour at a cell survives.
 function stroke(points,c,b=0,scale=[1,1,1]){
   for(let i=1;i<points.length;i++){
     const a=points[i-1],end=points[i],n=ceil(hypot(...end.slice(0,3).map((v,j)=>v-a[j]))/unit*2)||1;
     for(let k=0;k<=n;k++){
       const [x,y,z,r]=a.map((v,j)=>v+(end[j]-v)*k/n);
       bulb(x,y,z,...scale.map(t=>max(unit*.88,r*t)),c,b);
     }
   }
 }
 // Merge only identical material and bone. Never bridge a hinge.
 function pack(order){
   const left=new Map(field),out=[];
   for(const [key0,{i,j,k,c,b}] of left){
     const size=[1,1,1];
     const match=(x,y,z)=>{
       const v=left.get(key(x,y,z));return v&&v.c===c&&v.b===b;
     };
     for(const d of order){
       outer:for(;;){
         const at=[i,j,k];at[d]+=size[d];
         for(let x=0;x<(d===0?1:size[0]);x++)
         for(let y=0;y<(d===1?1:size[1]);y++)
         for(let z=0;z<(d===2?1:size[2]);z++)
           if(!match(at[0]+x,at[1]+y,at[2]+z))break outer;
         size[d]++;
       }
     }
     const [w,l,h]=size;
     for(let x=0;x<w;x++)for(let y=0;y<l;y++)for(let z=0;z<h;z++)left.delete(key0+key(x,y,z));
     out.push([(i+w*.5)*unit,(j+(l-1)*.5)*unit,(k+(h-1)*.5)*unit,w*unit,l*unit,h*unit,c,b]);
   }
   return out;
 }
 function eyes(y,z,r,d,b=0,iris=0x88bed8,slit=false){
   for(const s of sides){
     box(s*r,y,z,2.7,d,d,ink,b);
     box(s*(r+1.38),y,z,.44,d*.73,d*.73,iris,b);
     box(s*(r+1.65),y+.14,z,.42,d*.57,d*(slit?.2:.56),ink,b);
     box(s*(r+1.95),y+d*.15,z+d*.16,.33,d*.22,d*.22,pearl,b);
   }
 }
 if(id==='giant-manta-ray'){
   const back=0x193555,shoulder=0x849fba,belly=0xfff1d9;
   const jaw=joint('jaw',0,0,10,-1);
   // Integrate the disc and wings on a common grid. The white shoulder
   // patches rake back along the leading edge on each side of the head.
   const wings=[];
   for(const s of sides){
     let parent=0;
     for(let j=0;j<4;j++){
       parent=joint('wing',parent,s*(12+10*j),2,0,1,s,j);
       wings.push(parent);
     }
   }
   const disc=[[0,21,-23,6],[7,21,-19,6],[12,19,-14,5],[18,14,-11,3.8],
     [29,6,-11,2.65],[40,-2,-13,2],[46,-7,-14,1.8],[50,-11,-14,1]];
   solid(0,-1,0,50,24,8,(x,y,z)=>{
     const u=abs(x),[front,rear,h]=sample(disc,u);
     const t=(front-y)/(front-rear);
     if(t<0||t>1)return;
     const rise=u>18?max(0,round((u-28)/12))*unit:0;
     const half=max(unit*.52,h*sqrt(max(0,1-(t-.34)**2*1.86)));
     const lower=rise-(u>17?max(unit,half):half);
     if(z>rise+half||z<lower)return;
     if(y>=12&&u<=9&&z<0)return [z>=-unit?wine:belly,jaw];
     if(z<rise)return u>35&&t>.68?ink:belly;
     if(z===0&&y>=13&&u<10)return ink;
     if(u>5&&u<27&&y>11-u*.39&&y<18-u*.37&&t>.06)return u<16?0xd3e4e7:shoulder;
     if(u<5&&y< -6)return ink;
     return t>.7||u>36?ink:u<13?back:0x112941;
   });
   // Give each wing its own ventral surface and pigment under articulation.
   for(const v of field.values()){
     const x=(v.i+.5)*unit;
     if(abs(x)>=12)v.b=wings[(x<0?0:4)+floor((abs(x)-12)/10)];
   }
   box(0,17,-.7,16,8,.7,0x381d34);
   eyes(18,3,12.7,4.35,0,0x8db0c5);
   for(const s of sides){
     const lobe=joint('lobe',0,s*9,17,0,2,s);
     stroke([[s*9,18,1,3.3],[s*11,24,-1,2.7],[s*10,30,-3,1.8]],
       (x,y,z)=>z< -1&&abs(x)<11?belly:back,lobe);
     for(let k=0;k<5;k++)box(s*6,9-k*3,-5.3,5-k*.3,1.05,1.75,0x38516b);
   }
   const tail=joint('tail',0,0,-17,0,2);
   box(0,-35,0,1.28,35,1.28,ink,tail);
   for(let j=0;j<4;j++)box(0,-12-2*j,4+j*.6,2,2.1,4+j,ink,tail);
 }else if(id==='clownfish'||id==='yellowfin-tuna'){
   const clown=id==='clownfish',navy=clown?0x21192a:0x173657;
   const tail=joint('tail',0,0,-17,0,2),fan=joint('fan',tail,0,-31,0,2);
   const jaw=joint('jaw',0,0,35,-2);
   const profile=clown?[[0,3,4,0],[6,7,12,1],[17,10,18,2],[34,11,20,2],[49,9,17,1],[70,5,8,0],[82,3,5,0]]:
     [[0,2,3,0],[9,6,8,1],[22,9,13,1],[35,10,14,1],[52,8,11,0],[70,4,5,0],[82,2.4,2.7,0]];
   solid(0,9,1,12,41,23,(x,y,z)=>{
     const i=50-y,[w,h,mid]=sample(profile,i),k=(z-mid)/h;
     if((x/w)**2+k*k>1)return;
     const band=min(abs(i-19-4*k),abs(i-45+5*cos(k*3)),abs(i-74));
     const c=clown?(band<5?pearl:band<7?navy:k>.64?0xd94a1b:k<-.5?0xffb449:0xf77a22):
        k>.65?navy:k>.22?0x28608a:z>0?0x5ca1b6:z===0?0xffcf68:k<-.52?pearl:0xaacbdb;
     return [c,y>=36&&z<0?jaw:y< -17?tail:0];
   });
   for(let i=0;i<4;i++){
     const w=13-i*2;
     box(0,38+i*3.3,-1,w,3.41,.7,ink);
     box(0,38+i*3.3,-1.15,w-.1,3.4,.7,wine,jaw);
   }
   eyes(39,4,clown?8:6.9,clown?6.2:5.6,0,clown?gold:0x91c7de);
   for(const s of sides){
     const fin=joint('pectoral',0,9*s,20,0,2,s);
     stroke([[9*s,20,0,3.5],[14*s,11,-3,clown?6:3],[17*s,clown?5:-3,-4,1.8]],
       (x,y,z)=>clown&&y>7&&z> -7?0xff8421:navy,fin,[.4,1,1]);
     if(clown)continue;
     stroke([[0,-2,s*9,4],[0,-10,s*16,2.6],[0,-22,s*22,1.7]],gold,0,[.4,1,1]);
     for(let i=0;i<6;i++){
       const y=-10-i*3.8,[,h]=sample(profile,50-y);
       box(0,y,s*(h+.25),2.1,2.2,4.4,gold,y< -17?tail:0);
     }
   }
   if(clown){
     stroke([[0,25,15,4],[0,12,21,5],[0,-6,19,4],[0,-21,9,4]],
         (x,y,z)=>z>23||y< -19?navy:0xe96520,0,[.35,1,1]);
     stroke([[0,6,-15,4],[0,-9,-16,4],[0,-19,-11,3]],(x,y,z)=>z< -17?navy:0xe96923,0,[.35,1,1]);
     solid(0,-40,0,3,11,14,(x,y,z)=>{
       const t=(-y-30)/20;
       if(t<0||abs(x)>2||abs(z)>5+9*t||t*t+(z/22)**2>1.06)return;
       return t*t+(z/22)**2>.78||abs(z)>3+9*t?navy:0xff8723;
     },fan);
   }else{
     stroke([[0,25,10,3],[0,15,14,4],[0,10,19,2.6]],(x,y,z)=>z>=18?gold:navy,0,[.35,1,1]);
     for(const s of sides)stroke([[0,-31,0,3],[0,-36,s*8,3.1],[0,-49,s*20,1.3]],navy,fan,[.4,1,1]);
   }
 }else if(id==='sea-star'){
   const mouth=joint('stomach',0,0,0,1);
   bulb(0,0,4,13,13,5,0xe77624);
   box(0,0,.3,9,9,1.7,wine);
   box(0,0,-.2,6,6,2.1,rose,mouth);
   for(let i=0;i<5;i++){
     const a=2*PI*i/5,x=sin(a),y=cos(a),b=joint('ray',0,7*x,7*y,3,0,i);
     const feet=joint('feet',b,0,0,1,0,i);
     stroke([[9*x,9*y,4,11],[26*x,26*y,3,7],[46*x,46*y,2,2.3]],
       (u,v,z)=>z<2?0xffc477:abs(u*y-v*x)<3&&z>=4?0xffaa41:0xd95424,b,[1,1,.53]);
     for(let j=10;j<=44;j+=low?10:6){
       const f=(46-j)/36;
       for(const s of sides)box(x*j+s*y*3*f,y*j-s*x*3*f,.05,1.8,1.8,3.8,pearl,feet);
       box(x*j,y*j,3+6*f,2.4,2.4,2.7,0xffcf72,b);
     }
   }
 }else if(id==='sea-nettle'){
   const mouth=joint('oral',0,0,0,27);
   box(0,0,26,6,6,4,wine,mouth);
   // Anchor the central mouth and the four oral arms inside the bell.
   bulb(0,0,34,6,6,8,0xf79a99);
   bulb(0,0,29,7,7,3,0xffc2a2);
   // Hollow bell with scalloped edge, eight radial canals and four oral arms.
   solid(0,0,36,20,20,11,(x,y,z)=>{
     const r=hypot(x,y),stripe=cos(8*Math.atan2(x,y)),k=z-28;
     const d=(r/19)**2+(max(0,k)/16)**2;
     if(k< -1.6-stripe||d>1.04||d<.56)return;
     return k<2?0xffb070:stripe>.76||k>13?0xffdfcf:k<7?0xd97589:0xf2a2ae;
   });
   for(let i=0;i<12;i++){
     const oral=i>=8,a=oral?i*PI/2:i*PI/4,r=oral?4:17;
     const x=r*sin(a),y=r*cos(a),len=oral?9:11+1.5*sin(i*3.2);
     let parent=0;
     for(let j=0;j<6;j++){
       const z=28-j*len;
       const b=joint(oral?'frill':'thread',parent,x,y,z,0,i,j);parent=b;
       if(oral){
         const d=1-j*.12;
         for(let k=0;k<(low?1:3);k++){
           const f=low?0:sin((j*3+k)*1.35+i)*1.65*d;
           box(x+f*cos(a),y-f*sin(a),z-(k+.5)*(low?9:3),5.5*d,5.5*d,low?10:4,
             k===1?0xffc6a3:j%2?0xff988d:0xdf6078,b);
         }
       }else for(let k=-1;k<=1;k++)
         box(r*sin(a+k*.235),r*cos(a+k*.235),z-len*.5,.64,.64,len+.5,k?0xffbcaf:0xffdec6,b);
     }
   }
 }else if(['common-octopus','longfin-squid','cuttlefish'].includes(id)){
   const oct=id==='common-octopus',sep=id==='cuttlefish';
   if(oct){
     bulb(0,-8,19,15,15,16,(x,y,z)=>z>29?0xe77532:z<11?0x93342a:0xc3512b);
     bulb(0,4,12,15,11,10,0xda642e);
     for(const v of field.values()){
       const x=abs(v.i+.5),z=v.k*unit;
       if(!low&&x>3&&z>15&&(floor(x)+v.j*3+v.k*5)%13===2)v.c=0xffb35e;
     }
   }else{
     const w=sep?16:9,h=sep?10:8;
     bulb(0,-19,0,w,28,h,(x,y,z)=>{
       if(z< -2)return sep?0xf5d3b7:0xffdfbe;
       if(sep)return cos(y*.84+abs(x)*.52)>.64?0xf1c1a2:z>4?0x764356:0xab7472;
       return z>3?0xa15346:z>0?0xcb7251:0xf6ae7d;
     });
     bulb(0,7,0,11,11,9,sep?0xc69592:0xf2ad78);
     for(const s of sides)for(let i=0;i<7;i++){
       const y=-42+i*(sep?7:4),x=(sep?14:8)*sqrt(max(.25,1-((y+19)/29)**2));
       const b=joint('skirt',0,s*x,y,0,1,s,i);
       const span=sep?6:4+9*sin(i*.5);
       box(s*(x+span*.32),y,0,span+3,sep?7.4:4.4,2,sep?0xe3a683:0xd98563,b);
       if(!low)box(s*(x+span*.82+1),y,0,2,sep?7.4:4.4,2.1,0xffdaae,b);
     }
   }
   eyes(oct?8:10,oct?15:3,oct?12:9.4,oct?8:7,0,sep?0x9bdccd:gold,oct||sep);
   const beak=joint('beak',0,0,oct?-2:13,oct?4:0);
   box(0,oct?2:17,oct?.45:1.4,4,4,3,ink);
   box(0,oct?1:19,oct?-1.1:.25,2.5,1.6,1.7,ink);
   box(0,oct?-1.8:17,oct?.4:-1.6,3.6,4,3,wine,beak);
   for(let i=0;i<(oct?8:10);i++){
     const club=i>=8,a=club?(i===8?-1:1)*PI*.5:i*PI/4;
     let parent=0;
     for(let j=0;j<6;j++){
       const r=oct?6+j*7:club?2.8:6+j*.21;
       const x=sin(a)*r,y=oct?cos(a)*r:11+j*(club?5.6:sep?3.6:4.5),z=oct?5-j*.43:cos(a)*r;
       const b=joint(club?'club':oct?'crawl':'arm',parent,x,y,z,0,i,j);parent=b;
       const w=club?(j===5?3.8:1.7):oct?9-j*1.33:4.3-j*.5;
       const L=oct?7:club?5.6:sep?3.6:4.5;
       const n=oct&&i%2?(low?2:3):1;
       for(let k=0;k<n;k++){
         const f=(k+.5)/n;
         const X=x+(oct?sin(a)*L*f:0),Y=y+(oct?cos(a):1)*L*f,Z=z-(oct?.43*f:0);
         const l=L/n+1.3;
         const color=oct?(j<2?0xc54f29:j<4?0xd66130:0xe78141):sep?0xd99c96:0xf5b280;
         const width=oct?max(w,.8*l):w;
         const alongX=oct&&(i===2||i===6);
         box(X,Y,Z,alongX?l:width,alongX?w:oct&&i%2?width:l,w,color,b);
         if(!low&&(!club||j===5)&&k===0){
           const d=max(.93,w*.28);
           for(const side of sides)box(X+(oct?side*d*cos(a):side*d*cos(a)-d*sin(a)),Y-(oct?side*d*sin(a):0),
             Z-(oct?w*.48:d*cos(a)+side*d*sin(a)),d,d,d,pearl,b);
         }
       }
     }
   }
 }else{
   const horse=id==='seahorse',ochre=horse?0xc96124:0xc88631;
   const hy=horse?9:27,hz=horse?32:5;
   const head=joint('snout',0,0,horse?4:23,horse?28:5);
   const tip=joint('tube',head,0,hy+18,hz-(horse?6:16));
   const path=horse?[[0,6,32,6],[0,-5,24,7],[0,-3,12,7],[0,1,2,11],[0,-4,-11,7],[0,-14,-24,4]]:
     [[0,25,8,4],[0,14,2,5],[0,3,8,8],[0,-8,14,6],[0,-19,6,4],[0,-29,3,3]];
   stroke(path,(x,y,z)=>{
     const ridge=round((horse?z:y)/unit)%3===0;
     if(horse?y>3&&z<17:z<6&&y> -15)return ridge?0xffdfa1:gold;
     return ridge?0xe49732:ochre;
   },0,[.73,1,1]);
   bulb(0,hy,hz,7,9,8,ochre,head);
   eyes(hy+3,hz+1,6,5,head,gold);
   for(const s of sides){
     const b=joint('steer',head,s*5,hy-3,hz-3,2,s);
     box(s*7,hy-5,hz-4,4,6,1.6,0x90dbcc,b);
   }
   for(let j=0;j<3;j++)box(0,hy-6+j*3,hz+7,3,3,6+(j%2)*5,gold,head);
   const ty=hy+21,tz=hz-(horse?6:16);
   stroke([[0,hy+4,hz-2,3.6],[0,ty-2,tz,2.3]],gold,head);
   box(0,ty,tz+1,5,2.1,2.4,0xffd97e,head);
   box(0,ty+.1,tz,3.8,2,1,ink,head);
   box(0,ty-1,tz-1.3,5,4.2,1.9,gold,tip);
   for(let i=0;i<7;i++){
     const y=horse?-10:-12-i*2.7,z=horse?15-3.3*i:12-i*1.2;
     const b=joint('flutter',0,0,y,z,2,0,i);
     box(0,y-(horse?5:2),z+(horse?0:5),1.6,horse?11+3*sin(i*.6):3.4,horse?3.8:11,i%2?0xa4e1d8:0x72c9c6,b);
   }
   let parent=0;
   const point=t=>horse?[0,1-(15-1.31*t)*cos(t*.79),-24-(15-1.31*t)*sin(t*.79)]:
       [0,-29-t*1.97,3+4*sin(t*.48)];
   for(let i=0;i<10;i++){
     const b=joint('coil',parent,...point(i),horse?0:2,0,i);parent=b;
     const n=horse?max(1,ceil((12-i)/unit)):1;
     for(let j=0;j<n;j++){
       const p=point(i+(j+.5)/n),d=6.1-i*.34;
       box(...p,d-.14*j,d,d-.09*j,i%2?gold:ochre,b);
     }
   }
   if(!horse)for(const [i,[y,z,dy,dz]] of [[24,9,6,17],[15,4,5,-20],[4,12,-4,25],[-3,6,-7,-20],[-17,8,-9,21],[-26,3,-8,-18],[-38,2,-8,14],[-44,0,-5,-14]].entries()){
     const b=joint('leaf',i===6?parent-5:i===7?parent-2:0,0,y,z,0,i);
     const n=low?5:8;
     for(let j=0;j<n;j++){
       const t=(j+.5)/n,yy=y+t*dy+2*sin(5*t),zz=z+dz*t;
       box(0,yy,zz,2,t<.25?3:4+4*sin(PI*t),abs(dz)/n+.25,t<.25?0x976424:t>.8?0xe6cd66:0x94a343,b);
       if(!low&&(j===3||j===5))for(const s of sides)
         box(s*1.2,yy+s*4,zz+Math.sign(dz)*2,2,5,3,0xb8b54c,b);
     }
   }
 }
 const compact=[[0,1,2],[1,0,2],[0,2,1],[2,1,0]].map(pack).sort((a,b)=>a.length-b.length)[0];
 for(const p of compact)box(...p);
 // Metric reference uses span for mantas, height for seahorses and
 // jellyfish, and total length for elongated swimmers.
 const axis=id==='giant-manta-ray'?0:['seahorse','sea-nettle'].includes(id)?2:1;
 const extent=Math.max(...shapes.map(b=>b[axis]+b[axis+3]/2))-Math.min(...shapes.map(b=>b[axis]-b[axis+3]/2));
 return {joints,shapes,extent};
}
for(const id of Object.keys(reefNames)){
 const colors=new Map(),hi=model(id,false,colors),lo=model(id,true,colors);
 if(colors.size>64||hi.joints.length>76||JSON.stringify(hi.joints)!==JSON.stringify(lo.joints))throw Error(id);
 const atlas=Buffer.alloc(64*64*3);
 for(const [c,n] of colors)for(let i=0;i<64;i++){
   const p=3*((8*(n>>3)+(i>>3))*64+8*(n%8)+i%8);
   atlas[p]=c>>16;atlas[p+1]=c>>8;atlas[p+2]=c;
 }
 const image=await sharp(atlas,{raw:{width:64,height:64,channels:3}}).webp({lossless:true}).toBuffer();
 const scale=10000/hi.extent;
 for(const b of [...hi.shapes,...lo.shapes])for(let i=0;i<6;i++)b[i]=round(b[i]*scale);
 for(const j of hi.joints)for(const axis of ['x','y','z'])j[axis]*=scale;
 const json=Buffer.from(JSON.stringify({joints:hi.joints,boxes:[hi.shapes,lo.shapes]}));
 const head=Buffer.alloc(8);head.write('HDW3');head.writeUInt32LE(json.length,4);
 const data=gzipSync(Buffer.concat([head,json,image]),{level:9});
 await writeFile('web/fauna/models/'+id+'.bin',data);
 console.log(id,hi.joints.length,hi.shapes.length,lo.shapes.length,data.length);
}
