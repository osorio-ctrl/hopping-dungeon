import {plumages,plumageIndex,absentFeathers} from './morphs.js';
// Alt coats are per-individual, never regenerated with each render.
// New voxel recipes replace only the specified material ramp. Existing
// atlases retain dark eyes, white markings and relative lightness.
const ramps={
 'giant-petrel':['302922 554a40 837261 b7aa93 cdbfaa afab73 d7c998','97968a cecab9 dddacd f2efdc fff8e9 abb484 e0d598'],
 fulmar:['353a44 525962 606872 889198 989da6 997f48 cbb77c','424652 6b7481 818e98 b2bdc9 d7dada ac8654 e3cb84'],
 'black-browed':['19202a 313947 525969 bacaec edefe9 a38475 c1a58d','171c2a 232a35 3a4451 e5e4de fffff2 ef9753 ffd271'],
 'vampire-squid':['270e1a 461a29 71263b 963942 bb564e 90dbd6 ffd385','1c1623 302030 472437 64293b 783844 7bcfe7 f79e62'],
 'spider-crab':['873928 cb5c37 eb8551 fcbf91 fff2d6','8c482f bb633a e7995c f7c898 ffe6c1'],
 'tasmanian-crab':['572422 96312a c9482d ed8051 ffe2b6','542924 793f2d 9e583d c9784f f0ba86'],
 'coconut-crab':['211d3e 343564 425597 708fc4 b9b5cf 1c2148 9eacca','481b20 772922 b44028 dd743c ffbd83 681d22 cf8755'],
 'mud-crab':['2c1e22 453339 6a4f44 997056 d6b289 a45b34','103331 245046 376a59 719b71 c2ce9b 7f5130'],
 'red-king':['4d222c 742d39 933648 be5848 eca879','663128 954334 b35b42 d78864 f9bf92'],
 'blue-king':['322b36 504052 7f5e54 a27b6f e2bea3','222642 353960 505989 757faa b5bade'],
 'med-spider':['313322 484932 70733f 9d9950 c2b481','522620 75352d 974639 b36b56 d49e74'],
 'green-turtle':['32331b 4f5229 76743a 9d984c eada99 475737 828749','241f1e 463431 59423c 865949 ebd49d 4b4830 897755'],
 'pink-slug':['18121e 201926 2e2138 503457 ffaabb d787be f4cfe8','140f18 201629 2d2031 443350 ebc2dc b584ba e7a9ca'],
 'violet-slug':['914963 cb7c94 ee9bb3 f7c2d8 fff7e8 f6881e ffc03f','94508f d596d8 f7c9ed fce8f3 fffdff fca018 ffc858'],
 dancer:['991e19 d42d13 f65515 ff8b29 ffc687 fff3df','841028 a31628 c82236 ed4e3c f29775 ffe4ca'],
 'lettuce-slug':['214847 357064 62a79c 92c1b1 c5ebe2 2d77aa 99e5f9','433e1a 676934 8b9c50 b4c373 f0eeb8 735440 fcffdc'],
 'emperor-chick':['151923 758193 aab3be c9cfd5 e3e7ed','191929 525768 777f90 98a5b5 c9d0d9'],
 albatross:['181e28 36393f 998b80 b4aca0 dcd6c9','141820 3d4248 b8bbbf d8d8cf f4f4ea'],
 fanfin:['17121b 211929 322435 493847 957865','271717 3f2320 623830 86524b c69b85']
};
const pigments={
 'blue-whale':['738794','577490'],walrus:['a56347','785445'],manatee:['857763','697e65'],
 'whale-shark':['646866','495973'],'great-white-shark':['697376','545d6d'],
 'hammerhead-shark':['8e866b','5d7b82'],'bottlenose-dolphin':['728294','858687'],
 'sperm-whale':['685e59','535964'],narwhal:['667383','89898c'],
 'giant-manta-ray':['232634','394454'],'sea-star':['995777','e7aa45'],
 'sea-nettle':['e7a348','af6550'],cuttlefish:['a96c46','847562'],
 'longfin-squid':['ce7855','bc93a0'],'common-octopus':['a54d34','837352'],
 'leafy-seadragon':['8b9c4d','c68c48'],seahorse:['8c683c','71904d'],
 clownfish:['24222b','ec6424']
};
export const coatCount=id=>plumages[id]?.length??(ramps[id]||pigments[id]?3:1);
export const coatLabel=(id,i)=>plumages[id]?.[i]?.name??('Color '+(i+1));
export function palette(m,id,i){
 const colors=m.colors.slice();
 if(i&&plumages[id])for(const [k,c] of plumages[id][i].slots)colors[k]=c;
 else if(i)ramps[id][i-1].split(' ').forEach((v,k)=>colors[k]=parseInt(v,16));
 return colors;
}
export function coatIndex(id,a,juvenile=false,month){
 if(!a||coatCount(id)===1)return 0;
 if(plumages[id])return plumageIndex(plumages[id],a,juvenile,month);
 const v=(a.variation*13.371)%1;
 if(id==='clownfish'&&v>.4&&v<.7&&!(a.lon>129&&a.lon<133&&a.lat< -10&&a.lat> -14))return 2;
 return v<.4?0:v<.7?1:2;
}
const channels=n=>[n>>16,(n>>8)&255,n&255];
export async function atlas(m,id){
 const count=coatCount(id),img=m.colors?null:await createImageBitmap(new Blob([m.texture],{type:'image/webp'}));
 if(count===1&&img)return img;
 const w=img?.width??16,h=img?.height??1;
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h*count;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 if(img){ctx.drawImage(img,0,0);img.close()}
 for(let i=0;i<count;i++){
   const page=ctx.getImageData(0,0,w,h),data=page.data;
   if(m.colors){
     const absent=absentFeathers(id,i);
     palette(m,id,i).forEach((n,k)=>data.set([...channels(n),k===absent?0:255],4*k));
   }else if(i){
     const target=channels(parseInt(pigments[id][i-1],16));
     for(let j=0;j<data.length;j+=4){
       const r=data[j],g=data[j+1],b=data[j+2],y=.3*r+.57*g+.13*b;
       if(y<26||y>219||r>g*1.6&&b>g*.83&&id!=='sea-star')continue;
       if(id==='clownfish'&&(r<1.4*g||g<1.25*b))continue;
       const f=id==='clownfish'?.99:.75;
       for(let k=0;k<3;k++)data[j+k]=data[j+k]*(1-f)+target[k]*Math.min(1.5,y/122)*f;
     }
   }
   ctx.putImageData(page,0,i*h);
 }
 return createImageBitmap(canvas);
}
