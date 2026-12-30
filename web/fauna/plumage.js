import {flockModel} from './wings.js';
// Small integer silhouettes. Back, coverts, shoulder, crown, breast, bill, accent.
// Slots 7–11 match the oral, eye, white, soft tissue and horn swatches.
const colors={
 'australian-pelican':'151b27 25303d ebefef fffff2 f6f8ef f39283 ffc695',
 'kelp-gull':'1b222e 313846 9299a5 fdfcf5 f0efeb f7c048 e86433',
 'arctic-tern':'273343 929faf ccd7db 141925 f9fbfb cd2434 141925',
 pekin:'d1cbb2 e9e5d4 f5f1e4 fffff2 fffdf2 ff9a20 ffc331',
 muscovy:'10161e 192b31 193a38 252732 171d27 b68779 d43a36',
 runner:'543528 925e3e b78960 88603f d5ae80 515032 6d4733',
 cayuga:'10151d 102232 164142 125044 152429 283434 216554',
 rouen:'384043 534339 928379 14513d 683628 cab13a 393e83',
 'crested-duck':'c1af94 e6d5b7 f0e2c8 fff0d3 f7ebd4 f3aa3c ffbd50',
 aylesbury:'d8d6cf e3e6de fefdf8 ffffff f8f9f3 e6aaa0 f9c3af',
 mallard:'263237 80776d a29c8c 105947 6e3423 ebb832 383f9a',
 mandarin:'1f1d37 205063 f6ce91 1b493f 48294a d64936 ff8a28',
 sparrow:'3d2821 78452a ba753f 867d74 e2d9c7 241e20 743923',
 forktail:'181b27 484747 a3a39a 181923 fafaf8 151622 d8d7c9',
 kiskadee:'593321 894529 ae6334 181823 ffdd2b 191b25 f9f6e6',
 'red-cardinal':'394350 636c7d 8d99a6 e72b19 fafafa e8ccad cf1b14',
 'blue-gold':'153c77 0071a2 079bc0 549b41 ffc32a 242735 1e83b0',
 scarlet:'164599 1869cc fbc729 df2820 d61a1a f6d5ae bb1316',
 'green-wing':'174b99 1b78b8 408941 bd191f a51820 e8c8a3 9c1318',
 hyacinth:'091745 102575 153494 2142aa 142f98 1a1b25 ffcc20',
 military:'123969 14559d 4e8b37 719a40 60963c 292e37 db3222',
 'blue-throated':'17407c 137ead 27a4b8 167e91 ffc736 2a2d32 00799f',
 'red-fronted':'174177 34609b 578f31 618f36 799b39 30302e e14321',
 cockatoo:'cbccc7 e6e7dd f6f5e8 fffffa fffdef 323443 ffe665',
 woodpecker:'131625 1c2030 292b3a e52119 f4edd9 41444e e52119'
};
export function sculptBird(s,g){
 if(s.family)return flockModel(s,g,feet);
 const {joint,oval,dot,line}=g,{id,habit}=s;
 const duck=habit==='duck',runner=id==='runner',mall=id==='mallard'||id==='rouen',mand=id==='mandarin';
 const parrot=habit==='macaw'||habit==='crest',mac=habit==='macaw',cock=habit==='crest';
 const pel=habit==='scoop',gull=id==='kelp-gull',tern=id==='arctic-tern',fork=id==='forktail',peck=habit==='tap';
 const tiny=habit==='hop'||habit==='seed'||habit==='sally',scarlet=id==='red-cardinal';
 const span=pel?32:gull?23:tern?24:fork?19:mac?22:duck?19:18;
 const w=pel?4.2:duck&&!runner?4:tiny?2.9:3.3,l=pel?10:runner?5:duck?8:tern?6:mac?7:5;
 const h=runner?5.5:pel?4:duck||mac?3.6:3;
 const y=pel?9:runner?4:duck?7:mac?5:4,z=pel?10:runner?12:duck?6:tern?2:parrot?6:peck?5:4;
 const head=pel?3.1:tern?2.05:parrot?3.25:2.55;
 const chest=(x,j,k)=>{
   if(mall)return j>3?4:k<0?2:1;
   if(mand)return k<0?9:j>=3?4:1;
   if(peck)return k<0&&j< -2?3:k<0||j>2?4:0;
   if(id==='sparrow'&&k>0)return (j+x)%3?2:1;
   return k>0&&j<l*.55?1:4;
 };
 oval(0,0,0,w,l,h,chest);
 const ny=runner?1:Math.floor(l*.52),neck=joint('neck',0,0,ny,1);
 const throat=mall?3:mand?6:parrot?4:scarlet?3:id==='kiskadee'?9:4;
 line([0,ny,1],[0,y,z],runner?2:pel?2.1:2.35,throat,neck,1.85);
 if(mall)oval(0,y-1,4,2.15,2.1,.65,9,neck);
 oval(0,y,z,head,head+.35,head,(x,j,k)=>{
   const dz=k-z,front=j-y;
   if(mac){
     if(id==='hyacinth')return dz<0&&front>=2?6:3;
     if(dz<=1&&dz>=-1&&front>=-1)return 9;
     if(dz>=1&&front>0&&['military','red-fronted'].includes(id))return 6;
     if(dz< -1&&front>0)return id==='blue-gold'?8:id==='blue-throated'?6:4;
     return 3;
   }
   if(id==='sparrow')return dz>1?3:dz>=0?(front<0?6:0):front>1?0:4;
   if(id==='kiskadee')return dz===1||dz<0?9:3;
   if(fork||tern)return dz<0?4:tern&&front>0?6:3;
   if(peck)return dz>0?3:dz===0?0:9;
   if(id==='muscovy'&&front>0&&Math.abs(dz)<=1)return 6;
   if(mand)return dz===1||front===0&&dz===0?9:dz<0?6:front>0?5:3;
   return 3;
 },neck);
 if(id==='crested-duck')oval(0,y-1,z+3,2.1,2.2,1.65,3,neck);
 if(cock||scarlet||peck){
   const crest=joint('crest',neck,0,y-1,z+2);
   for(let i=-1;i<=1;i++){
     const tip=cock?z+7-Math.abs(i):z+(peck?3:4);
     line([i,y,z+2],[i,y-(peck?5:3)+i,tip],.99,cock||peck?6:3,crest);
   }
 }
 const base=y+Math.floor(head),bill=pel?14:gull?4:tern||peck?5:duck?4:parrot||id==='kiskadee'?3:2;
 const jaw=joint('beak',neck,0,base,z-1);
 for(let i=0;i<=bill;i++){
   const wide=pel&&i<12||duck&&i<4||parrot&&i<3?1:0;
   for(let x=-wide;x<=wide;x++){
     dot(x,base+i,z,5,neck);
     if(parrot&&i<3)dot(x,base+i,z+1,5,neck);
     if(i<bill)dot(x,base+i,z-1,parrot?8:pel?6:5,jaw);
     if(pel&&i<11)dot(x,base+i,z-2,10,jaw);
   }
 }
 if(parrot||pel)dot(0,base+bill,z-1,pel?6:5,neck);
 if(parrot)dot(0,base+bill,z-2,5,neck);
 const tail=joint('fan',0,0,1-l,0);
 for(const d of [-1,1]){
   dot(d*Math.round(head),y,z,8,neck);
   if(id==='hyacinth')dot(d*3,y+1,z-1,6,neck);
   if(fork||tern){
     line([0,-l+2,0],[d*3,-l-5,0],1.15,0,tail,.7);
     line([d*3,-l-5,0],[d*(fork?9:5),-l-(fork?24:8),0],.7,0,tail);
   }else{
     const len=mac?(id==='hyacinth'?20:17):peck?10:duck?4:6;
     for(let i=0;i<=len;i++){
       const width=Math.round((duck?3:2)*(1-i/(len+2)));
       for(let x=0;x<=width;x++)dot(d*x,2-l-i,Math.round(i*(duck?.32:mac?-.18:0)),mac&&i<len*.47?3:duck&&!mall?1:0,tail);
     }
   }
   const start=Math.round(w),bone=joint('wing',0,d*start,2,1,1,d);
   for(const [i,name] of ['elbow','wrist','primaries'].entries())
     joint(name,bone+i,d*Math.round(start+(span-start)*(i+1)/4),2,1,1,d);
   for(let i=start;i<=span;i++){
     const t=(i-start)/(span-start),r=Math.ceil((pel?5:tern?3:4)*(1-.73*t*t));
     const mid=2-Math.round((tern?5:2)*t*t);
     for(let j=-r;j<=r;j++){
       if(t<.17&&Math.abs(j)>r-2||t>.89&&Math.abs(j)>1)continue;
       const band=t>.73||j===-r?0:t>.45?1:2;
       const col=mall&&t>.37&&t<.68?(j===0||j===1?6:j===-1||j===2?9:1):
         mand&&t<.42&&j>0?6:peck&&j===1?9:id==='sparrow'&&j===2?4:
         id==='red-fronted'&&t<.22?6:pel&&t>.46?0:band;
       dot(d*i,mid+j,1,col,bone+Math.min(3,Math.floor(t*4)));
       if(t<.47&&Math.abs(j)<r)dot(d*i,mid+j,2,col,bone+Math.floor(t*4));
     }
   }
   if(mand)line([d*3,-2,2],[d*3,-5,5],1,7,0,.5);
 }
 feet(g,Math.round(h),s.surface,duck?5:tern?5:11);
 return (colors[id]+(mand?' ff8a28':' 55192b')+' 060811 fffaf0 e68071 795543').split(' ').map(c=>parseInt(c,16));
}

export function feet({joint,line,dot},h,web,col,drop=h>4?3:2){
 for(const d of [-1,1]){
   const x=d*(h>=4?2:1),z=-h-drop;
   const leg=joint('shank',0,x,-1,1-h,0,d);
   line([x,-1,1-h],[x,-1,z+1],.6,col,leg);
   const foot=joint('toes',leg,x,-1,z,0,d);
   for(let j=-2;j<=1;j++){
     dot(x,j,z,col,foot);
     if(web&&j>=0)dot(x+d,j,z,col,foot);
   }
 }
}
