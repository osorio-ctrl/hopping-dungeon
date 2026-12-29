import {sculptBird,feet} from './plumage.js';
import {siphon,vampire,seabird} from './pelagic.js';
// 0..3 shell / plumage ramp, 4 belly, 5..6 markings. The last
// five slots are shared mouth, eye, white, soft tissue and horn.
const swatches={
 'giant-siphonophore':'182a44 344c69 527d9e 91c9d7 f7cb55 fff6a3 fdf2da',
 'vampire-squid':'210e1c 631d2a 9b2e32 cd4534 f07a52 95f7f2 ffc286',
 'black-browed':'192130 344051 586575 fdfbef f9f7ec e88946 ffc164',
 'giant-petrel':'231d21 392e2b 554139 766050 483934 b29879 e1c69a',
 fulmar:'3a424f 637083 909fae f5f0df f9f5eb ad875f e8bf78',
 wilson:'121620 2e272a 3b3131 665657 f6f0e6 16141a f0b451',
 'spider-crab':'75342b c05632 e78846 f9b965 fff0cb a63b26 fff1d9',
 'tasmanian-crab':'411f21 783837 a84d38 cf7451 f6ce97 221b21 e9a579',
 'coconut-crab':'361e2a 613344 8d4742 bb6a50 e7ad78 492432 d69776',
 'red-king':'662228 952d26 bc4230 eb7247 ffc69a 762223 f6a66b',
 'mud-crab':'202c24 3a4731 566140 85885a cbc498 a24c2a a1ac69',
 'blue-king':'282240 473854 675886 9783ab e6cba3 694541 b2a4c8',
 'med-spider':'402f24 654434 906144 af8559 e7c699 596040 b8a277',
 'pink-slug':'1b1329 251a30 34203c 543451 ebc2ea f668a3 ffafcf',
 'gold-slug':'bb491b e6750d f69611 ffbe23 fff4c8 fff6df ff748c',
 'orange-tips':'564e72 968aaa c7c6e2 eef3fb e6e8ff fc5c13 fff7e4',
 'dark-rim':'29182a b4a47a f4da9e ffeece fff5dc 221936 48324c',
 'violet-slug':'6c367d aa72cb df9bee edb9ff fff0ff e1791a f7b324',
 'blue-dragon':'081939 103374 245aca 7abeee d7f3ff 18448b 84deff',
 dancer:'881327 b71521 ee3320 ff6230 ffb399 fff0e0 ff8959',
 'spot-slug':'872138 e3b2a2 ffe3cf fff5eb fff8e2 b52337 f09216',
 'lattice-slug':'2b1a24 3f2932 512d23 693c31 ffc670 f59722 fff1c2',
 'anna-slug':'101739 287ba5 4eacea 9be0ff f3fdff ff9f13 14142b',
 'striped-slug':'0a142c 147999 52bade bdefff fffada ff990d 101325',
 'lettuce-slug':'18423c 2e7055 65aa79 99ca87 e9fbc5 286e74 eaffee',
 flabellina:'623682 804fa3 b67bd1 d3a2fc f8deff e74a78 fde8fc',
 'green-turtle':'35241c 69412b 90532f ba8146 f7dda1 536044 9b9b58',
 'sea-snake':'111422 192234 242d38 303745 ffce28 f1a91a ffec87',
 adelie:'0d1522 172232 232f40 344354 fdf6df c16e51 f3b092',
 humboldt:'211d22 362f30 4c4140 605251 fdf4dc e3938b 39383d',
 emperor:'0d1424 192136 354157 526178 fff7e1 ffaf16 ffe09b',
 'emperor-chick':'171926 5d6777 939daa b5bfcb dce2e2 292d39 3e4656',
 rockhopper:'10141f 20212c 302d35 48434a fff5e8 d45126 ffce24',
 albatross:'141c2b 323843 dce3e6 f4f6ef fffcef e69c87 f9c2a5',
 fanfin:'211626 352334 593848 80565a b78b75 bfdad9 e3f9e6'
};
const {abs,max,min,round,sin,cos,PI}=Math;
const sides=[-1,1];
const speck=(x,y,z)=>(abs(x)*17+y*13+z*7+777)%23;
export function sculptCoast(s,g){
 g.joint('root',-1,0,s.body==='snake'?37.5:s.body==='siphon'?86:0,s.body==='penguin'?24:0,s.body==='penguin'?0:1);
 if(s.habit)return sculptBird(s,g);
 ({crab,slug,penguin,bird:s.id==='albatross'?bird:seabird,turtle,snake,angler,siphon,vampire})[s.body](s.id,g);
 if(s.body==='bird')feet(g,s.id==='fulmar'?7:s.id==='giant-petrel'?6:5,true,s.id==='wilson'?0:5);
 return (swatches[s.id]+' 55192b 070c18 fffaf0 ef9491 857970').split(' ').map(c=>parseInt(c,16));
}
function crab(id,{joint,joints,oval,line,dot}){
 const long=id==='spider-crab',king=id.endsWith('king'),coco=id==='coconut-crab',mud=id==='mud-crab',tas=id==='tasmanian-crab',med=id==='med-spider';
 const w=long?6:king?9:mud?15:coco?10:12,l=coco?14:long?7:mud?9:11,h=long?4:mud?4:6;
 const r=long?52:king?(id==='red-king'?43:39):coco?30:med?34:32,z=long?20:king?12:9;
 oval(0,0,z,w,l,h,(x,y,k)=>k<z-2?4:speck(x,y,k)<2?3:k>z+2?2:1);
 if(coco)oval(0,-12,z-1,7,9,5,(x,y)=>y%3?1:0);
 if(king||med||long)for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
   const d=(i*i+j*j)*.15;if(d>.9)continue;
   const a=i*w*.36,b=j*l*.36,t=z+h*Math.sqrt(1-d);
   line([a,b,t-1],[a,b+1,t+1+(i*j%2===0)],1,med?5:3,0,0);
 }
 const mouth=joint('mandible',0,0,l-2,z-2);
 oval(0,l-1,z-1,3,1.5,1.5,7);oval(0,l,z-2,2.6,1.4,1,4,mouth);
 for(const s of sides){
   const ex=s*round(w*.44);
   line([ex,l-3,z],[ex,l+1,z+1],1,2);dot(ex,l+2,z+1,8);dot(ex,l+1,z+2,8);
   line([s,l,z],[s*3,l+4,z+2],0,6);
   if(mud)for(let i=-2;i<=2;i++)line([s*12,3*i,z],[s*(16-abs(i)),3*i+1,z+1],1,1,0,0);
   const n=king||coco?3:4;
   for(let i=0;i<n;i++){
     const f=i/(n-1),reach=r*(1-.28*f*f),thick=long?1.18:coco?3.1:king?2:1.8;
     const a=[s*(w-3),( .4-f)*l,z],b=[s*reach*.69,(.39-f)*r*.85,z+(long?9:6)-i],c=[s*reach,(.36-f)*r*.99,3];
     const hip=joint('leg',0,...a,1,s,i),knee=joint('knee',hip,...b,1,s,i);
     line(a,b,thick+.4,u=>long&&u>.78?4:2,hip,thick);
     oval(...b,thick+.5,thick+.5,thick+.5,long?4:3,knee);
     line(b,c,thick,u=>long&&u>.61&&u<.76?4:2,knee,1);
     if(king||med)for(let k=1;k<6;k++)dot(a[0]+(b[0]-a[0])*k/6,a[1]+(b[1]-a[1])*k/6,a[2]+(b[2]-a[2])*k/6+thick+1,6,hip);
     if(mud&&i===3)oval(...c,4,5,1.5,2,knee);
     const toe=[s*(reach-1),c[1]-1,0];
     joints[knee].toe=toe;
     line(c,toe,1.1,long?1:0,knee,.5);
   }
   const a=[s*w*.56,l*.38,z],b=[s*(long?34:w+6),l+5,z+(long?14:1)];
   const p=[s*(long?47:w+3),l+(long?24:13),long?7:z-3],d=long?2:tas&&s===1?8:king?4:coco||mud?6:med?3.5:5;
   const arm=joint('arm',0,...a,0,s),palm=joint('palm',arm,...b,0,s);
   line(a,b,long?1.5:3,2,arm);line(b,p,long?1.25:3,u=>long&&u<.2?4:2,palm);
   oval(...p,d,d*1.36,d*.79,(x,y,k)=>k<p[2]-1?4:mud?5:2,palm);
   const finger=joint('pincer',palm,...p,2,s);
   for(const t of sides){
     const part=t===1?finger:palm,q=[p[0]-s*d*1.29,p[1]+d*1.96,p[2]];
     line([p[0]+t*s*d*.62,p[1]+d*.45,p[2]],[q[0]+t*s*1.5,q[1]+t,q[2]],d*.48,u=>u>.52?(tas?5:0):mud?5:2,part,.65);
   }
 }
}
function turtle(id,{joint,oval,line,dot}){
 const plates=[[0,15],[0,7],[0,-2],[0,-11],[0,-18]];
 for(const s of sides)for(const [x,y] of [[8,12],[10,3],[10,-6],[7,-14]])plates.push([x*s,y]);
 oval(0,-1,0,16,20,7,(x,y,z)=>{
   if(z< -1)return 4;
   if(z<=1)return z===1?3:1;
   let a=1e3,b=1e3;
   for(const [i,j] of plates){const d=(i-x)**2+(j-y)**2;if(d<a){b=a;a=d}else b=min(b,d)}
   return b-a<10?4:b-a<24?0:a<6?3:speck(x,y,z)<4?1:2;
 });
 const neck=joint('neck',0,0,14,0,0);
 oval(0,19,0,4,7,3,5,neck);
 oval(0,24,1,4.7,6,4,(x,y,z)=>z<1?4:(abs(x)+y+z)%5?5:6,neck);
 const jaw=joint('jaw',neck,0,24,-.5);
 oval(0,28,0,3,3,1.25,0,neck);oval(0,28,-1,3,3,1.1,4,jaw);
 line([0,-16,-1],[0,-23,-2],2,5,0,.45);
 for(const s of sides){
   dot(s*4,26,2,8,neck);dot(s*4,27,2,8,neck);
   for(const rear of [false,true]){
     const y=rear?-11:11,arm=joint(rear?'rudder':'flipper',0,s*10,y,-1,1,s),tip=joint('tip',arm,s*(rear?19:22),y+(rear?-10:2),-3,1,s);
     const end=rear?16:26;
     for(let j=0;j<=end;j++){
       const x=s*(10+j*(rear?.74:1)),cy=rear?y-j*.85:y+5*sin(j/9)-j*j*.015;
       const w=(rear?4.5:5.3)*Math.sqrt(1-(j/end)**2);
       oval(x,cy,-2-j*.18,1,max(1,w),1.5,(a,b)=>abs(b-cy)>w-1?4:(j+2*b)%6?5:6,j<12?arm:tip);
     }
   }
 }
}
function snake(id,{joint,oval,dot}){
 let parent=0;
 for(let i=0;i<19;i++){
   const y=37-i*4;
   for(let k=0;k<4;k++){
     // Two grid units per link. The last pivot is at the tail edge.
     if(k%2===0)parent=joint('spine',parent,0,y-k-1.5,0,2,0,2*i+k/2+1);
     const r=i<15?2.1+.55*sin(i*.24):1.1;
     oval(0,y-k,0,r,.6,i<15?r:i===18?2:3.5,(x,j,z)=>i>=15?(j+z+(z<0?3:0))%7< -3?4:0:z>=0?1:z===-1?4:5,parent);
   }
 }
 oval(0,40,.5,3.1,5.4,2.4,(x,y,z)=>z<0?5:1);
 const jaw=joint('jaw',0,0,39,-1);
 oval(0,43,-1,2.6,3,1,7);oval(0,42,-2,2.7,4,1,4,jaw);
 for(const s of sides){dot(3*s,42,1,8);dot(2*s,43,1,8);dot(1*s,44,-1,9)}
}
function penguin(id,{joint,oval,line,dot}){
 const chick=id==='emperor-chick',emp=id==='emperor',humb=id==='humboldt',rock=id==='rockhopper';
 const w=chick?12:emp?8:9,l=chick?11:9,h=chick?15:18,z=h+4;
 const chest=(x,y,k)=>{
   if(chick)return k<12||y>7?3:y< -5?1:2;
   const front=y>1.5+(k-z)*.09;
   if(emp&&front&&k>29)return k>32?5:6;
   if(humb&&front&&(abs(k-27+x*x*.045)<1.6||abs(x)>6&&k<27))return 0;
   if(humb&&front&&k>10&&k<23&&speck(x,y,k)===0)return 1;
   return front?4:y< -4?1:2;
 };
 oval(0,0,z,w,l,h,chest);
 line([0,-4,10],[0,-14,4],4,1,0,1);
 const neck=joint('neck',0,0,2,z+h-7,0);
 const top=z+h,face=joint('head',neck,0,3,top-1,0);
 oval(0,2,top-4,w*.81,7,8,(x,y,k)=>chick?3:y>4&&k<top-3?emp?6:4:1,neck);
 oval(0,3,top+1,chick?9:7.5,8,8,(x,y,k)=>{
   if(chick)return k>top+5||y<1||y>8&&k<top?0:9;
   if(emp&&y<5&&y> -2&&k<top+2&&k>=top-4)return k>top?6:5;
   if(humb&&abs(k-top-5+(y-5)**2*.15)<1.32)return 4;
   if(humb&&y>6&&k<top+4&&k>top-2)return 5;
   return 0;
 },face);
 const len=chick?5:emp?12:rock?7:8,bill=rock?5:chick?5:1;
 const jaw=joint('beak',face,0,9,top);
 line([0,9,top+1],[0,10+len,top],rock?3:2.25,bill,face,1);
 line([0,10,top-1],[0,10+len,top-1],1.35,emp?5:rock?10:0,jaw,.7);
 for(const s of sides){
   const x=s*(chick?8:6),y=7;
   if(id==='adelie')oval(x,y,top+2,1.5,1.65,1.65,4,face);
   if(id!=='adelie')oval(x+s*.34,y,top+2,1.22,1.2,1.2,rock?5:2,face);
   dot(x+s,y,top+2,8,face);dot(x+s,y+1,top+2,8,face);
   if(rock){
     for(let j=0;j<3;j++)line([s*5,8,top+4],[s*(10+j*2),-7+j,top+9-2*j],1,6,face,0);
     line([s*2,1,top+6],[s*3,-1,top+12],1.5,0,face,.5);
   }
   const arm=joint('flipper',0,s*(w-1),1,z+7,1,s);
   const n=chick?15:21;
   for(let i=0;i<n;i++)oval(s*(w+i*.24),1-i*.27,z+7-i,1.65,3.6-i*1.8/n,1.6,(x,y)=>chick?1:y< -1-i*.27?4:0,arm);
   const leg=joint('foot',0,s*4,0,6,0,s);
   // The ankle ends above a flat, webbed sole.
   const color=rock||id==='adelie'?10:1;
   oval(s*4,0,4,1.96,2,2.7,chick?5:1,leg);
   for(let y=-2;y<=7;y++){
     const width=y<0?1:y<3?2:3;
     for(let x=-width;x<=width;x++){
       if(y>=6&&Math.abs(x)===1||y===7&&x!==0)continue;
       dot(s*4+x,y,1,color,leg);
       if(y<4&&Math.abs(x)<2)dot(s*4+x,y,2,color,leg);
     }
   }
 }
}
function bird(id,{joint,oval,line,dot}){
 oval(0,0,0,5.2,13,5,(x,y,z)=>z>3&&y<3?1:4);
 oval(0,-13,0,4,6,1.6,1);
 const neck=joint('neck',0,0,8,1);
 line([0,8,0],[0,14,6],3.3,4,neck);
 oval(0,15,6,3.6,5,3.7,3,neck);
 line([0,18,6],[0,26,6],1.7,6,neck,1);
 dot(0,26,5,5,neck);
 const jaw=joint('beak',neck,0,18,5);
 line([0,18,4],[0,25,4],1,5,jaw,.7);
 for(const s of sides){
   dot(s*3,17,7,8,neck);
   const b=joint('wing',0,s*4,3,2,1,s);
   const elbow=joint('elbow',b,s*17,4.7,4,1,s);
   const wrist=joint('wrist',elbow,s*30,5,5,1,s);
   const primaries=joint('primaries',wrist,s*44,0,3,1,s);
   for(let i=3;i<=58;i++){
     const y=i<28?3+i*.1:6-(i-28)*.38,z=i<28?2+i*.12:5-(i-28)*.13;
     const w=i<28?6-i*.04:5-(i-28)*.143;
     oval(s*i,y,z,.95,max(w,1),1.5,(x,j,k)=>i>46||k>z||abs(j-y)>w-1?0:4,i<17?b:i<30?elbow:i<44?wrist:primaries);
   }
 }
}
function angler(id,{joint,oval,line,dot}){
 oval(0,-2,0,10,15,12,(x,y,z)=>z< -5?1:speck(x,y,z)<2?3:2);
 oval(0,8,3,10,8,9,(x,y,z)=>z<1&&y>10?7:2);
 const jaw=joint('jaw',0,0,4,-3);
 oval(0,9,-4,10,10,4,(x,y,z)=>z> -3?7:1,jaw);
 for(let i=-8;i<=8;i+=2){
   const y=15-i*i*.06;
   line([i,y,3],[i,y-1,-1+abs(i)%3],.5,6);
   line([i,y+2,-3],[i,y+1,1+abs(i)%3],.5,4,jaw);
 }
 const rod=joint('lure',0,0,8,10);
 line([0,8,10],[0,15,23],.5,4,rod);
 line([0,15,23],[0,22,20],.5,5,rod);
 oval(0,22,20,1.4,1.4,1.4,6,rod);
 let tail=0;
 for(let k=0;k<5;k++){
   const y=-10-4*k;
   tail=joint('tail',tail,0,y,0,2,0,k);
   if(k<3)line([0,y,0],[0,y-4,0],4-k,1,tail,3-k);
   if(k>=2)for(let i=-4;i<=4;i++){
     const ray=t=>[0,-18+(-13+abs(i))*t,i*2*t];
     line(ray((k-2)/3),ray((k-1)/3),.6,5,tail);
   }
 }
 for(const s of sides){
   oval(s*8,11,7,1.45,1.3,1.22,8);
   const fin=joint('fin',0,s*8,1,0,1,s);
   line([s*8,1,0],[s*15,-5,-4],2,3,fin,1);
   for(let i=0;i<11;i++){
     const p=[0,5-i*1.7,s*(i<7?8:5)],fan=joint('ray',0,...p,0,s,i);
     const angle=i*.145-.2;
     line(p,[i%3-1,p[1]-24*sin(angle),p[2]+s*23*cos(angle)],1.04,u=>u>.46?5:3,fan,.68);
   }
 }
}
function slug(id,{joint,oval,line,dot}){
 const blue=id==='blue-dragon',ruffle=id==='lettuce-slug'||id==='dark-rim',aeolid=id==='orange-tips'||id==='flabellina';
 const w=blue?3:aeolid?4:id==='dancer'?14:id==='dark-rim'?6:id==='pink-slug'?10:9;
 const segments=[];
 let parent=0;
 for(let i=0;i<8;i++){
   const b=i?joint('footwave',parent,0,20-5*i,2,0,0,i):0;segments.push(b);parent=b;
   for(let j=0;j<5;j++){
     const y=19-5*i-j,r=max(1,w*Math.sqrt(max(0,1-((y+.45)/20.3)**2))*(blue||aeolid?.3+.7*(y+20)/40:1)+(ruffle?1.15*sin(y*.88):0));
     oval(0,y,1,r*.64,.7,1.4,4,b);
     for(let x=-Math.floor(r);x<=r;x++){
       const f=abs(x)/r,wave=sin(y*.84+x*.41);
       const rim=round((ruffle?4:2)*f**3*wave+(id==='lettuce-slug'?f**2*6:0));
       const t=round(3+2*(1-f*f)+rim);
       for(let z=max(0,min(2,t-round(4-3*f)));z<=t;z++){
         let c=f>.85?3:2;
         if(blue)c=f>.74?4:f<.27?0:3;
         if(ruffle)c=f>.88?5:f>.74?6:2;
         if(id==='violet-slug'&&f>.79)c=4;
         if(id==='spot-slug')c=f>.87?6:((x+12+(i%2)*3)%7<3&&(y+28)%8<4)?5:3;
         if(id==='lattice-slug')c=(abs(x+y)%8<2||abs(x-y)%8<2)?5:1;
         if(id==='dancer')c=f>.8?5:speck(x,y,0)<2?3:2;
         if(['anna-slug','striped-slug'].includes(id))c=f>.88?5:f>.76?4:f>.59||id==='striped-slug'&&abs(x)<2?6:2;
         dot(x,y,z,c,b);
       }
     }
   }
 }
 const jaw=joint('oral',0,0,16,2);
 oval(0,19,2,2.6,2.2,1,7);oval(0,20,1,2.4,2,1,4,jaw);
 for(const s of sides){
   dot(s*2,19,4,8);
   const feel=joint('feeler',0,s*2,15,3,1,s);
   line([s*2,15,3],[s*(blue?4:5),19,blue?4:11],1.1,u=>u>.8?6:5,feel,.75);
   if(blue||aeolid)for(let i=0;i<(blue?3:6);i++){
     const y=10-i*(blue?10:4),b=joint('cerata',segments[Math.floor((19-y)/5)],s*2,y,3,1,s,i);
     for(let j=-3;j<=3;j++){
       const l=blue?18-4*i-abs(j):8-i*.5;
       line([s*2,y,3],[s*l,y+j*(blue?2:1.2),blue?4+j*.45:12-abs(j)],1,u=>u>.82?blue?0:6:u>.44?5:3,b,.5);
     }
   }
 }
 if(['pink-slug','gold-slug','lattice-slug'].includes(id)){
   for(let i=1;i<=6;i++)for(let x=-6;x<=6;x+=3){
     if(i===6&&abs(x)>3)continue;
     const y=17-i*5;
     line([x,y,4],[x,y,abs(x)>4?6:8],1.26,u=>u>.84?6:5,segments[i],1.1);
   }
 }else if(!blue&&!aeolid&&id!=='lettuce-slug'){
   const b=joint('gill',segments[5],0,-9,4);
   for(let i=0;i<9;i++)line([0,-9,4],[4*cos(2*PI*i/9),-9+4*sin(2*PI*i/9),10+i%2],1,u=>u>.8?6:5,b,.65);
 }
}
