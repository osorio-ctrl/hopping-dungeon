import {birdColors} from './feathers.js';
const {abs,round,floor,max,ceil}=Math;
const sides=[-1,1];
// Subfamilies share the same four-link wing rig. Change the primary
// lengths, shoulder, head profile, mask, crest, tail, legs and jaw in voxels.
export function flockModel(s,g,feet){
 const {joint,oval,line,dot}=g,{id,mark,habit,owl,eagle,parrot,soar}=s;
 const dove=s.family==='Palomas',tiny=habit==='hover',crow=habit==='corvid';
 const birdOfPrey=eagle||soar||owl,hook=birdOfPrey||parrot,bill=id==='toco';
 const stocky=id==='victoria'||id==='kakapo',bare=soar&&habit==='carrion';
 const span=soar?29:eagle?25:owl?20:tiny?16:stocky?17:crow?21:parrot?18:19;
 const w=stocky?4.4:tiny?2.2:owl?3.8:birdOfPrey?3.55:3.1;
 const l=stocky?7:tiny?4:owl?5:soar?8:eagle||crow?7:6;
 const h=stocky?4.5:tiny?2:owl?4.5:birdOfPrey?3.6:3;
 const y=owl?2:bare?8:stocky||eagle?6:tiny?3:5;
 const z=owl?6:bare?7:tiny?3:stocky?7:dove||parrot||eagle||bill||habit==='wade'?5:4;
 const R=owl?4.15:bare?2.1:tiny?2.02:parrot||bill||stocky?3.28:2.56;
 const ny=owl?1:floor(l*.48),neck=joint('neck',0,0,ny,1);
 oval(0,0,0,w,l,h,(x,j,k)=>{
   if(id==='osprey'&&j>=4&&k>=-1&&(x+j)%2===0)return 11;
   if(id==='lapwing'&&j>=3)return 7;
   if(id==='pied-crow'&&j<0)return 1;
   if(id==='troupial')return 4;
   if(k>0&&j<l*.5)return id==='white-backed'&&j<0?11:1;
   if(id==='kakapo'&&(x*7+j+3*k)%5===0)return 6;
   if((owl||['martial','crowned','short-toed'].includes(id))&&k<1&&j%2===0&&(x+j+k)%3===0)return 11;
   if(id==='senegal'&&j>abs(x))return 7;
   if(id==='lorikeet'&&j>1)return 7;
   if(id==='eclectus'&&abs(x)>1&&j>0)return 6;
   return 4;
 });
 const r=bare?1.32:tiny?1.45:owl?3:2.1;
 line([0,ny,1],[0,y,z],r+.25,7,neck,r);
 if(bare)oval(0,ny+1,3,2.88,2.36,1.5,id==='king-vulture'?7:6,neck);
 if(mark==='ring')oval(0,y-1,z-2,2.58,2.36,.64,(x,j)=>j<y?11:7,neck);
 if(id==='wood-pigeon'||mark==='band'||id==='picazuro')
   oval(0,y-1,z-2,2.2,1.8,.7,(x,j)=>j<y&&abs(x)>0?6:7,neck);
 oval(0,y,z,R,R+.1,owl?3.7:R,(x,j,k)=>{
   const dz=k-z,f=j-y;
   if(owl){
     if(f<1)return dz>0?3:2;
     if(mark==='heart')return abs(x)+max(0,-dz)>3||(!x&&dz>=2)?2:9;
     return dz>1||abs(x)>2&&dz<0?3:9;
   }
   if(mark==='mask'&&dz===0)return 9;
   if(mark==='nape'||mark==='massive')return f< -1&&dz<=0?6:3;
   if(mark==='beard')return dz===0?9:3;
   if(id==='lapwing')return f>0&&dz===0?6:3;
   if(id==='toco')return dz===0&&f>=0?5:dz<0?9:3;
   if(id==='white-crowned')return dz>=1?3:9;
   if(id==='amazon')return f>0?9:3;
   if(id==='pink-cockatoo')return dz>=1?1:3;
   if(id==='cockatiel'&&dz===-1&&f>=-1)return 6;
   if(id==='fig-parrot')return f>0?6:abs(x)>1?9:3;
   if(id==='lovebird'&&f<0)return 2;
   if(id==='budgie')return f<0&&dz%2===0?6:dz<0&&abs(x)>1?9:3;
   if(id==='rosella'&&dz<0&&f>=0)return 9;
   if(id==='forpus'&&dz===0&&f<0)return 9;
   if(id==='kakapo')return f>=1?9:(dz+f+x)%3===0?6:3;
   if(id==='lapwing'||id==='martin'||id==='troupial')return 3;
   if(tiny)return dz<0&&f>=0?7:dz===0?9:3;
   return dz<0&&f>=0?7:3;
 },neck);
 const reach=y+floor(R),len=bill?11:tiny?(mark==='sword'?16:id==='giant-hummer'?7:5):
   owl?1:crow?(mark==='massive'?5:4):habit==='wade'||id==='troupial'?4:hook?3:2;
 const jaw=joint('beak',neck,0,reach,z-1);
 for(let i=0;i<=len;i++){
   const end=i===len,wide=bill&&i<9||hook&&!owl&&i<2||mark==='massive'&&i<3?1:0;
   for(let x=-wide;x<=wide;x++){
     const shade=bill&&i>=9?0:mark==='massive'&&end?11:5;
     dot(x,reach+i,z,shade,neck);
     if(bill||hook&&!owl&&i<2||mark==='massive'&&i<3)
       dot(x,reach+i,z+1,shade,neck);
     if(bill&&i<8)dot(x,reach+i,z+2,5,neck);
     if(!end&&(!tiny||i<2))dot(x,reach+i,z-1,bill?6:5,jaw);
   }
 }
 if(hook||bill||mark==='massive')dot(0,reach+len,z-1,bill?0:5,neck);
 if(id==='budgie')dot(0,reach+1,z+2,11,neck);
 if(mark==='beard')line([0,reach,z-1],[0,reach+1,z-3],.8,6,jaw);
 if(mark==='caruncle'||mark==='comb')oval(0,reach,z+2,1.1,2,1.2,11,neck);
 for(const d of sides){
   if(owl){
     dot(d*2,y+3,z,8,neck);
     if(mark==='tufts')line([d*2,y,z+2],[d*4,y-1,z+(id==='blakiston'?4:5)],1.12,6,neck,.45);
   }else dot(d*floor(R),y,z,8,neck);
   if(mark==='hackles'||id==='nicobar')for(let n=0;n<3;n++)
     line([d*2,y-1,z-1],[d*(2+n%2),y-4+n,z-4],.7,n%2?1:6,neck);
 }
 if(['lace','mane','double','tuft','crest','spur'].includes(mark)){
   const crest=joint('crest',neck,0,y-1,z+2);
   const count=mark==='lace'?4:mark==='mane'?3:mark==='spur'?0:1;
   for(let i=-count;i<=count;i++){
     const x=mark==='double'?2*i:i,ty=y-(mark==='spur'?6:mark==='mane'?4:2)-abs(i)%2;
     const tz=z+(mark==='spur'?1:mark==='lace'?7-floor(abs(i)*.6):mark==='mane'?4-abs(i):5);
     line([0,y-1,z+2],[x,ty,tz],.82,mark==='crest'&&id==='cockatiel'?3:6,crest);
     dot(x,ty,tz,mark==='lace'||id==='pink-cockatoo'?11:mark==='crest'?3:6,crest);
   }
 }
 const tail=joint('fan',0,0,1-l,0);
 const long=mark==='ring'||['cockatiel','troupial','sun-conure','rosella','lorikeet','budgie'].includes(id);
 const tailLen=long?13:mark==='racket'?14:mark==='fork'?9:owl?4:tiny?5:parrot&&s.size<.27?4:crow||id==='mourning'||bill?9:7;
 for(let i=0;i<=tailLen;i++){
   const t=i/tailLen,tw=round((soar||eagle?3:2)*(1-(long||mark==='wedge'?.91:.33)*t));
   const j=1-l-i,k=long?-round(t*2):0;
   const col=id==='bald'||id==='nicobar'||mark==='imperial'&&t>.7?11:mark==='band'&&t>.7?11:
     id==='toco'&&t<.28?6:0;
   if(mark==='racket'&&i>4){
     for(const d of sides)dot(d*round(1+t*2),j,k,11,tail);
   }else for(let x=-tw;x<=tw;x++){
     if(mark==='fork'&&i>5&&!x)continue;
     dot(x,j,k,col,tail);
   }
 }
 if(mark==='racket')for(const d of sides)oval(d*3,1-l-tailLen,0,1.25,1.65,.65,11,tail);
 for(const d of sides){
   const start=round(w),b=joint('wing',0,d*start,2,1,1,d);
   for(const [i,name] of ['elbow','wrist','primaries'].entries())
     joint(name,b+i,d*round(start+(span-start)*(i+1)/4),2,1,1,d);
   const broad=soar||eagle,pointed=tiny||id==='martin';
   for(let i=start;i<=span;i++){
     const t=(i-start)/(span-start),chord=broad?5:tiny?2:4;
     const mid=2-round((pointed?5:owl?1:2)*t*t);
     const half=ceil(chord*(1-(pointed?.94:owl?.66:broad?.32:.78)*t*t));
     for(let j=-half;j<=half;j++){
       if(t<.12&&abs(j)>=chord||broad&&t>.81&&j%2&&i>span-2-abs(j)||t>.94&&abs(j)>2)continue;
       const segment=b+Math.min(3,floor(t*4));
       let c=t>.7?0:t>.4?1:2;
       if(mark==='bars'&&([round(span*.49),round(span*.64)].includes(i)||id==='budgie'&&i%2===0&&t<.64))c=6;
       if(['spots','scales','moss'].includes(mark)&&t<.78&&(i+j*3)%5===0)c=11;
       if(mark==='epaulet'&&t<.33)c=11;
       if(id==='troupial'&&i===start+7)c=6;
       if(id==='nicobar'&&t<.52)c=j>0?6:2;
       if(mark==='lace'&&t>.54&&t<.7||id==='wood-pigeon'&&t>.55&&t<.67)c=6;
       if(id==='condor'&&t<.6&&j>=-1)c=6;
       if(id==='lapwing'&&t<.51&&j<1)c=11;
       if(id==='cockatiel'&&j===1&&t<.8)c=11;
       if(id==='eclectus'&&j<0&&t<.48||id==='alexandrine'&&t<.24)c=6;
       if(id==='forpus'&&t>.45)c=6;
       if(id==='grey-parrot'&&t>.7)c=1;
       if(id==='hanging'&&t<.22)c=11;
       if(owl&&(i+2*j)%4===0)c=11;
       if(id==='golden'&&t>.52&&t<.71)c=11;
       dot(d*i,mid+j,1,c,segment);
       if(t<.48&&!tiny&&abs(j)<half)dot(d*i,mid+j,2,c,segment);
     }
   }
 }
 feet(g,round(h),false,10,habit==='wade'?5:birdOfPrey?2:tiny?1:2);
 const colors=birdColors(id);
 if(eagle)colors[10]=0xe3ab40;
 return colors;
}
