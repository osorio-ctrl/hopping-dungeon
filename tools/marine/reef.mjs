// Dimensions in hundredths of the reference length. X right, Y forward, Z up.
// Store the cuboids themselves, sharing the same joint list across detail levels.
import {writeFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import sharp from 'sharp';
import {reefNames} from '../../web/fauna/soft.js';
const {sin,cos,abs,sqrt,round,PI,max,min}=Math;
const ink=0x08172e,pearl=0xfff4dc,gold=0xffbc42,rose=0xe87879,wine=0x652b41;
function model(id,low,palette){
 const shapes=[],joints=[];
 const step=low?2:1;
 const joint=(name,parent=0,x=0,y=0,z=0,axis=0,slot=0,index=0)=>{
   joints.push({name,parent,x:x/100,y:y/100,z:z/100,axis,slot,index});
   return joints.length-1;
 };
 joint('body',-1);
 function box(x,y,z,w,l,h,c,b=0){
   if(!palette.has(c))palette.set(c,palette.size);
   shapes.push([x,y,z,w,l,h].map(v=>round(v*100)).concat(palette.get(c),b));
 }
 function oval(x,y,z,w,l,h,c,b=0){
   const n=max(2,round(l/step));
   for(let i=0;i<n;i++){
     const t=(i+.5)*2/n-1,f=sqrt(1-t*t);
     box(x,y+t*l/2,z,w*f,l/n+.02,h*f,c,b);
   }
 }
 function eye(x,y,z,d,b=0,c=gold){
   const s=Math.sign(x);
   oval(x,y,z,d*.45,d,d,c,b);
   oval(x+s*d*.13,y+.1,z,d*.35,d*.72,d*.76,ink,b);
   box(x+s*d*.32,y+d*.14,z+d*.16,d*.1,d*.2,d*.2,pearl,b);
 }
 function arc(points,fn){
   for(let i=1;i<points.length;i++){
     const [x,y,z]=points[i-1],p=points[i],n=Math.ceil(Math.hypot(p[0]-x,p[1]-y,p[2]-z)/step);
     for(let j=0;j<n;j++)fn(...p.map((v,k)=>points[i-1][k]+(v-points[i-1][k])*j/n),i-1,j/n);
   }
 }
 if(id==='yellowfin-tuna'||id==='clownfish'){
   const clown=id==='clownfish',navy=clown?0x171528:0x13355d;
   const tail=joint('tail',0,0,-17,0,2),fan=joint('fan',tail,0,-31,0,2);
   const jaw=joint('jaw',0,0,35,-2);
   for(let i=0;i<83;i+=step){
     const y=49.5-i,t=i/82,r=Math.pow(sin((t+.014)*3.07),.8)*(1.27-.65*t);
     const h=3+r*(clown?18:12),w=1.5+r*(clown?9:8),b=y< -17?tail:0;
     for(let k=-1;k<=1;k+=.25){
       const band=min(abs(i-18-3*k),abs(i-47+5*cos(k*3)),abs(i-76));
       const color=clown?(band<5?0xfff4de:band<7?navy:k>.68?0xf05117:k<-.56?0xffb532:0xff7619):
        k>.68?navy:k>.19?0x256094:k>.02?0x70b4b3:k===0?0xe4c66d:k<-.59?0xf6f1db:0xa6ccdf;
       const lip=i<15&&k<0;
       box(0,y,k*h,w*(.32+1.68*sqrt(1-k*k)),step+.03,h*.27,color,lip?jaw:b);
     }
     if(i<15){
       box(0,y,-h*.12,w*1.98,step,.65,wine,jaw);
       box(0,y,-h*.09,w*1.99,step,.52,ink);
     }
   }
   for(const s of [-1,1]){
     eye(s*7.65,36,4,clown?8:6,0,clown?0xf9b551:0x95d6ff);
     const fin=joint('pectoral',0,8*s,18,0,2,s);
     for(let i=0;i<16;i+=step){
       const t=i/16;
       box(s*(9+t*7),18-i,-2-i*.24,2.4,step+1,clown?14*sqrt(1-t*t):6*(1-t)+1,
         clown?(i>12?ink:0xff9025):navy,fin);
       if(!clown||s>0)box(0,-32-i,clown?0:s*19*t**1.35,2,step+.5,clown?9+16*sin(t*2.25):12*(1-t)+3,
         clown?(i>12?ink:0xff8223):navy,fan);
       if(clown)box(0,17-i*1.86,s*(15+5*sin(PI*t)),2,step*2,7+5*sin(t*PI),i<2||i>13?ink:0xe96723);
       else{
         box(0,-5-i,s*(12+12*t),1.5,step*1.3,8*(1-t)+1,gold,tail);
         if(s===1)box(0,23-i,14+6*(1-t),1.7,step+.2,10*(1-t)+3,0xd2a439);
       }
     }
     if(!clown)for(let i=0;i<8;i++)box(0,-10-i*3,s*(13-i*1.14),1.4,2.2,2.7,gold,i>2?tail:0);
   }
 }else if(id==='giant-manta-ray'){
   const jaw=joint('jaw',0,0,10,-1);
   for(let i=0;i<42;i+=step){
     const t=i/42,y=19-i,w=9+6*sin(t*PI)-8*t,h=2+3*sin(t*PI);
     box(0,y,1,w*2,step+.03,h,0x112d49);
     box(0,y,-h*.57,w*1.94,step+.03,h*.63,pearl,i<10?jaw:0);
     if(i<10)box(0,y,-h*.25,w*1.95,step+.1,1.1,ink,jaw);
   }
   for(const s of [-1,1]){
     let parent=0;
     for(let j=0;j<4;j++){
       const wing=joint('wing',parent,s*(9+10*j),2,0,1,s,j);parent=wing;
       for(let i=0;i<10;i+=step){
         const t=(10*j+i)/40,l=28*(1-t)+2,x=s*(9+10*j+i);
         box(x,3-13*t,0,step+.25,l,2.8-t*1.8,0x102039,wing);
         box(x,3-13*t,-1.4+t*.85,step+.24,l*.93,1,0xe7f3ee,wing);
         if(t<.45)box(x,13-19*t,1.4-t*.85,step+.24,6*(1-t*2),.7,0xafcede,wing);
       }
     }
     eye(s*10,14,1,3.7);
     const lobe=joint('lobe',0,s*8,17,0,2,s);
     for(let i=0;i<12;i+=step){
       box(s*(8+sin(i*.27)*2),17+i,-i*.34,4-i*.2,step+.4,4,0x203b53,lobe);
       box(s*(6.7+sin(i*.27)*2),17+i,-1-i*.34,2-i*.1,step+.4,2.4,pearl,lobe);
     }
   }
   const tail=joint('tail',0,0,-17,0,2);
   box(0,-35,0,.84,37,.85,ink,tail);
   for(let i=0;i<7;i++)box(0,-12-i,2+i*.39,1.1,1.2,3+i*.32,ink,tail);
 }else if(id==='sea-star'){
   const mouth=joint('stomach',0,0,0,1);
   oval(0,0,4,27,27,7,0xf28d24);
   oval(0,0,.6,10,10,1.3,wine);
   oval(0,0,.2,6,6,1.3,rose,mouth);
   for(let i=0;i<5;i++){
     const a=2*PI*i/5,b=joint('ray',0,7*sin(a),7*cos(a),3,0,i);
     const feet=joint('feet',b,0,0,1,0,i);
     for(let j=7;j<=48;j+=step){
       const r=(49-j)/42,x=sin(a)*j,y=cos(a)*j;
       box(x,y,2+2*r,3+15*r,3+15*r,2+6*r,0xe87222,b);
       box(x,y,3+3*r,2+10*r,2+10*r,1+5*r,0xffa034,b);
       if(j%4===2||!low&&j%5===0)box(x,y,4+5*r,2.3,2.3,2.2,0xffcc64,b);
       if(j%3===0)for(const s of [-1,1])box(x+s*cos(a)*3*r,y-s*sin(a)*3*r,.75,1.5,1.5,2.2,pearl,feet);
     }
   }
 }else if(id==='sea-nettle'){
   const mouth=joint('oral',0,0,0,27);
   oval(0,0,26,6,6,4,wine,mouth);
   for(let j=0;j<16;j+=step){
     const w=18*sqrt(1-(j/16)**2);
     for(let i=0;i<64;i+=step){
       const a=i*PI/32,r=w*(1+.034*cos(8*a)),d=max(1.5,r*.11*step);
       box(sin(a)*r,cos(a)*r,28+j+.8*cos(8*a),d,d,step+1,
         j<2?0xffad79:i%8===0?0xffdcbe:j<7?0xf29aaa:j>12?0xffced4:0xdc92c1);
     }
   }
   box(0,0,43.5,11,11,1.6,0xffd0d7);
   for(let i=0;i<12;i++){
     const oral=i>=8,a=oral?i*PI/2:i*PI/4,r=oral?3:17;
     const x=r*sin(a),y=r*cos(a),len=oral?10:11+1.5*sin(i*3.2);
     let parent=0;
     for(let j=0;j<6;j++){
       const z=28-j*len;
       const b=joint(oral?'frill':'thread',parent,x,y,z,0,i,j);parent=b;
       if(oral){
         for(let k=0;k<10;k+=step){
           const f=j*10+k,d=1-f/78;
           box(x+2*d*sin(f*.52+i),y+2*d*cos(f*.52+i),z-k,5*d,4*d,step+1,
             (k+j)%3?0xf7868d:0xffc2a2,b);
         }
       }else for(let k=-1;k<=1;k++){
         box(r*sin(a+k*.235),r*cos(a+k*.235),z-len*.5,.38,.38,len+.55,k?0xffbcaf:0xffdec6,b);
       }
     }
   }
 }else if(['common-octopus','longfin-squid','cuttlefish'].includes(id)){
   const oct=id==='common-octopus',sep=id==='cuttlefish',color=oct?0xb94929:sep?0x79526a:0xbb7761;
   const head=oct?0:6,top=oct?12:0;
   if(oct){
     for(let k=0;k<27;k+=step*1.5){
       const f=sqrt(max(.02,1-((k-13)/14)**2));
       const r=14*f;
       for(let j=-Math.floor(r);j<=r;j+=step*1.5){
         const w=2*sqrt(max(.6,r*r-j*j));
         box(0,j-7,7+k,w,step*1.55,step*1.55,
           cos(j*2+k*1.2)>.8?0xcd5c31:k>19?0xe37843:k<7?0x93352a:color);
       }
     }
     oval(0,4,11,26,16,15,0xd65b32);
   }else{
     oval(0,-19,0,sep?33:17,55,sep?17:14,color);
     oval(0,head,top,21,17,16,sep?0xceb5ae:0xf1c7ad);
   }
   for(const s of [-1,1]){
     if(!oct)for(let i=0;i<7;i++){
       const y=-42+i*(sep?7:4),x=(sep?14:8)*sqrt(max(.25,1-((y+19)/29)**2));
       const b=joint('skirt',0,s*x,y,0,1,s,i);
       box(s*(x+1.6),y,0,sep?9:5+11*sin(i*.46),sep?8:5,1.7,sep?0xffdcab:0xeeb99a,b);
       if(!sep)for(let k=0;k<4;k++){
         const u=(y+19)/27.5,v=(k+.5)/5;
         if(u*u+v*v<.92)box(s*v*8.5,y+sin(k*3+i),7*sqrt(1-u*u-v*v),1.2,1.5,1,k%2?0x823f39:pearl);
       }
       if(sep)for(let k=0;k<6;k++)box(s*k*2.1,y+2*cos(k),8.4*sqrt(max(.08,1-((y+19)/29)**2-(k/8)**2)),2.5,1.8,1.25,0xeac5c9);
     }
     eye(s*(oct?12:9.5),head+(oct?8:3),top+3,oct?9:8,0,sep?0x9bdccd:gold);
     if(sep)for(let j=-3;j<=3;j++)box(11.5*s,head+3+j,3+.75*cos(j*1.8),1.4,1.1,1.2,ink);
     if(oct)for(let j=0;j<15;j++){
       const z=(j%5-2)*4,y=(Math.floor(j/5)-1)*6;
       box(s*sqrt(188-z*z-y*y),-7+y,20+z,1.45,2,1.6,j%2?0xf79860:0xffbf81);
     }
   }
   const beak=joint('beak',0,0,oct?-2:13,oct?4:0);
   box(0,oct?1.3:15,oct?3:1.5,4,3,3,ink);
   box(0,oct?.6:16.6,oct?1.1:.55,2.5,1.6,1.7,0x362339);
   box(0,oct?-1.8:15,oct?2.1:-1.5,3.6,3,3,wine,beak);
   for(let i=0;i<(oct?8:10);i++){
     const club=i>=8,a=club?(i===8?-1:1)*PI*.5:i*PI/4;
     let parent=0;
     for(let j=0;j<6;j++){
       const r=oct?6+j*7:club?2.8:6+j*.21;
       const x=sin(a)*r,y=oct?cos(a)*r:11+j*(club?5.6:sep?3.6:4.5),z=oct?5-j*.43:cos(a)*r;
       const b=joint(club?'club':oct?'crawl':'arm',parent,x,y,z,0,i,j);parent=b;
       const w=club?(j===5?3.6:1.4):oct?8.6-j*1.32:4.3-j*.55;
       for(let k=0;k<6;k+=step){
         const f=k/6,L=oct?7:club?5.6:sep?3.6:4.5;
         const X=x+(oct?sin(a)*L*f:0),Y=y+(oct?cos(a):1)*L*f,Z=z-(oct?.43*f:0);
         box(X,Y,Z,max(step*1.3,w),max(step*1.35,w*.85),w,oct?(k===0?0xc4522b:0xe57a43):sep?0xd4abb0:0xffd4ab,b);
         if(k%3===0&&!low&&(!club||j===5)){
           const d=w*.28;
           for(const side of [-1,1])box(X+(oct?side*d*cos(a):-d*sin(a)),Y-(oct?side*d*sin(a):0),Z-(oct?w*.47:d*cos(a)),d,d,d,pearl,b);
         }
       }
     }
   }
 }else{
   const horse=id==='seahorse',ochre=horse?0xd06020:0xda8120;
   const head=joint('snout',0,0,horse?4:23,horse?28:5);
   const tip=joint('tube',head,0,horse?27:45,horse?26:-10);
   const path=horse?[[0,6,34,5],[0,-5,24,8],[0,-2,12,8],[0,1,2,11],[0,-4,-11,7],[0,-14,-24,4]]:
     [[0,25,8,4],[0,14,2,5],[0,3,8,8],[0,-8,14,6],[0,-19,6,4],[0,-29,3,3]];
   arc(path,(x,y,z,r,i,t)=>{
     const ridge=(round(t*12)%4===0),thick=step*1.7;
     const l=horse?r*2:thick,h=horse?thick:r*2;
     box(x,y,z,r*1.44,l,h,ridge?gold:ochre);
     box(x,horse?y+r*.72:y,horse?z:z-r*.66,r*1.22,horse?r*.78:l,horse?h:r*.88,ridge?0xffe695:0xffb53f);
     if(ridge){
       box(x,horse?y-r:y,horse?z:z+r,r*.83,horse?4:2.6,horse?2:4,0x9a401c);
       for(const side of [-1,1])box(side*r*.73,y,z,1.7,horse?r*1.44:1.3,horse?1.4:r*1.43,0xf2ab41);
     }
   });
   const hy=horse?9:27,hz=horse?32:5;
   oval(0,hy,hz,13,17,15,ochre,head);
   for(const s of [-1,1]){
     eye(s*5.9,hy+3,hz+1,5.1,head);
     const b=joint('steer',head,s*5,hy-3,hz-3,2,s);
     box(s*7,hy-5,hz-4,4,6,1.6,0x90dbcc,b);
   }
   for(let j=0;j<4;j++)box(0,hy-6+j*3,hz+7,3,2,4+(j%2)*4,gold,head);
   for(let j=0;j<17;j+=step)box(0,hy+4+j,hz-2-j*(horse?.25:.86),4,step+.5,4.2,j%3?gold:0xf18b34,head);
   const ty=hy+21,tz=hz-(horse?6:16);
   box(0,ty,tz+1,5,2.1,2.4,0xffd97e,head);
   box(0,ty+.1,tz,3.8,2,1,ink,head);
   box(0,ty-1,tz-1.3,5,4.2,1.9,gold,tip);
   for(let i=0;i<7;i++){
     const y=horse?-10:-12-i*2.7,z=horse?15-3.3*i:12-i*1.2;
     const b=joint('flutter',0,0,y,z,2,0,i);
     box(0,y-(horse?5:2),z+(horse?0:5),1.1,horse?11+3*sin(i*.6):3.4,horse?3.8:11,i%2?0xa4e1d8:0x72c9c6,b);
   }
   let parent=0;
   for(let i=0;i<10;i++){
     const point=t=>horse?[0,1-(15-1.31*t)*cos(t*.79),-24-(15-1.31*t)*sin(t*.79)]:
       [0,-29-t*1.97,3+4*sin(t*.48)];
     const b=joint('coil',parent,...point(i),horse?0:2,0,i);parent=b;
     arc([point(i),point(i+1)],(x,y,z)=>box(x,y,z,6-i*.37,6-i*.32,6-i*.29,i%2?gold:ochre,b));
   }
   if(!horse)for(const [i,[y,z,dy,dz]] of [[24,9,6,17],[15,4,5,-20],[4,12,-4,25],[-3,6,-7,-20],[-17,8,-9,21],[-26,3,-8,-18],[-38,2,-8,14],[-44,0,-5,-14]].entries()){
     const b=joint('leaf',i===6?parent-5:i===7?parent-2:0,0,y,z,0,i);
     for(let j=0;j<=16;j+=step){
       const t=j/16,yy=y+t*dy+2*sin(5*t),zz=z+dz*t;
       box(0,yy,zz,1.6,2+step,step+1,0xb08543,b);
       if(j>4)box(0,yy+1.5,zz,2,3+3*sin(PI*t),step+1,j>13?0xe0cb70:0x9fa24c,b);
       if(j===6||j===12)for(const s of [-1,1])for(let a=0;a<5;a+=step){
         box(s*.4*a,yy+s*(1+a*1.2),zz+Math.sign(dz)*a*.83,1.8,step*2,2.6+sin(.8*a),a>3?0xe0cc6a:0xaaa445,b);
       }
     }
   }
 }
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
