import {gameStore} from '../saves.js';
// Permanent half-metre cuts in the rest coordinates of the island.
// Each occupied 4 m brick stores 64 vertical columns of eight bits.
// The GPU table is rebuilt only after a cut. No texture per building.
const storageKey='hopping.london.cuts.1';
const {floor}=Math;
const key=(x,y,z)=>((x+400)*1024+z+512)*1024+y+128;
export function scars(storage){
 const bricks=new Map(),events=[];
 let version=0,texture,uploaded=-1;
 function missing(x,y,z){
   if(!bricks.size)return false;
   const b=bricks.get(key(floor(x/4),floor(y/4),floor(z/4)));
   return !!(b&&b[(floor(x*2)&7)+8*(floor(z*2)&7)]&1<<(floor(y*2)&7));
 }
 function carve(x,y,z,r,save=true){
   if(!(x>=240&&x<=12400&&y>=0&&y<3500&&Math.abs(z)<1952&&r>0&&r<=12))return false;
   let changed=false;
   for(let i=floor((x-r)*2);i<=(x+r)*2;i++)
   for(let k=floor((z-r)*2);k<=(z+r)*2;k++){
     const h=r*r-(i*.5+.25-x)**2-(k*.5+.25-z)**2;
     if(h<=0)continue;
     const dy=Math.sqrt(h);
     for(let j=Math.ceil(2*(y-dy)-.5);j<=2*(y+dy)-.5;j++){
       const id=key(i>>3,j>>3,k>>3);
       let b=bricks.get(id);
       if(!b)bricks.set(id,b=new Uint8Array(64));
       const col=(i&7)+8*(k&7),bit=1<<(j&7);
       if(!(b[col]&bit)){b[col]|=bit;changed=true}
     }
   }
   if(!changed)return false;
   version++;events.push([x,y,z,r]);
   if(save)try{storage?.setItem(storageKey,JSON.stringify(events))}catch{/* session only */}
   return true;
 }
 try{
   storage??=gameStore();
   for(const e of JSON.parse(storage?.getItem(storageKey)||'[]'))carve(...e.slice(0,4),false);
 }catch{/* missing or unavailable save */}
 function sync(C,context){
   if(uploaded===version)return;
   let slots=128,data;
   while(slots<bricks.size*3)slots*=2;
   build:for(;;slots*=2){
     data=new Uint8Array(slots*128);
     for(const [id,b] of bricks){
       let n=Math.imul(id^(id>>>16),0x45d9f3b)&(slots-1),probe=0;
       while(data[n*128+3]){
         if(++probe>=16)continue build;
         n=(n+1)&(slots-1);
       }
       data.set([id,id>>>8,id>>>16,id>>>24],128*n);data.set(b,128*n+4);
     }
     break;
   }
   const source={width:1024,height:slots/32,arrayBufferView:data};
   if(texture?.height===source.height)texture.copyFrom({source});
   else{
     texture?.destroy();
     texture=new C.Texture({context,source,flipY:false,sampler:C.Sampler.NEAREST});
   }
   uploaded=version;
 }
 return {missing,carve,sync,get version(){return version},uniforms:{
   londonCuts:()=>texture,cityBroken:()=>bricks.size>0
 },destroy(){texture?.destroy()}};
}
export const scarShader=`
uniform sampler2D londonCuts;
uniform bool cityBroken;
ivec4 cutBytes(int n){
 return ivec4(texelFetch(londonCuts,ivec2(n&1023,n>>10),0)*255.+.5);
}
bool missingCity(vec3 point){
 if(!cityBroken||point.x<228.||point.x>12412.||point.y< -12.||point.y>3512.||abs(point.z)>1964.)return false;
 ivec3 b=ivec3(floor(point*.25));
 int id=((b.x+400)*1024+b.z+512)*1024+b.y+128;
 int mask=textureSize(londonCuts,0).y*32-1;
 int n=int((uint(id)^(uint(id)>>16))*0x45d9f3bu)&mask;
 for(int j=0;j<16;j++){
   ivec4 key=cutBytes(n*32);
   if(key.w==0)return false;
   if((key.x|(key.y<<8)|(key.z<<16)|(key.w<<24))==id){
     ivec3 c=ivec3(floor(point*2.))&ivec3(7);
     int col=c.x+c.z*8;
     return (cutBytes(n*32+1+(col>>2))[col&3]&(1<<c.y))!=0;
   }
   n=(n+1)&mask;
 }
 return false;
}`;
