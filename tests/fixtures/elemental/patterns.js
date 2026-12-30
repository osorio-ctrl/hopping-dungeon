// Formation geometry in ground coordinates. A second or third glyph form
// can split the discharge, change material, or leave a moving source.
import {point} from '../../../web/magic/field.js';
import {recipe} from './book.js';
export function formation(p,l,dir,q,area=1){
 const shots=[],op=p.op;
 function at(x,y,spell=p,level=l){
   const s=Math.sin(dir),c=Math.cos(dir);
   shots.push({q:point(q,(x*c+y*s)*area,(y*c-x*s)*area),spell,level,area});
 }
 const arc=(count,r,spell)=>{for(let i=0;i<count;i++){
   const a=i*2*Math.PI/count;at(Math.cos(a)*r,Math.sin(a)*r,spell,1);
 }};
 const row=(n,gap,spell=p)=>{for(let i=0;i<n;i++)at((i-(n-1)/2)*gap,0,spell,i===n>>1?l:1)};
 const fire=recipe(0),wind=recipe(2),ice=recipe(1,2),lava=recipe(0,3),stone=recipe(3),water=recipe(1);
 switch(op){
 case 'ridge':
   for(let i=0;i<l;i++)at(0,(i-(l-1)/2)*7,p,i===1?2:1);
   if(l===3)for(const x of [-5,5])at(x,3,fire,1);
   break;
 case 'solar':row(l===1?1:3,3.7);break;
 case 'shower':case 'embers':case 'blast':case 'forge':case 'star':
   at(0,0);if(l>1||op==='shower')arc(l*2+2,7,fire);break;
 case 'lava':at(0,0,l<3?{...p,family:'fire'}:p);break;
 case 'volcano':at(0,0);break;
 case 'asteroid':row(l===3?3:1,12);break;
 case 'geyser':case 'comet':case 'hotfist':case 'slide':case 'fist':
   for(let j=0;j<l;j++)at(0,j*6,l===3&&['hotfist','fist'].includes(op)?lava:p,j?1:l);break;
 case 'doom':case 'quake':case 'grind':case 'flurry':
   for(let j=0;j<2+l;j++)at((j%2-.5)*4,j*4,p,j===0?l:1);
   if(l===3)at(0,4,lava,1);
   break;
 case 'garden':case 'rod':case 'roots':case 'float':case 'shards':
   if(l===1)at(0,0);else arc(l+(op==='rod'?0:3),6,stone);break;
 case 'snow':case 'icefield':at(0,0);if(l>1)arc(l+1,7,ice);break;
 case 'water':case 'rain':case 'storm':case 'tide':case 'cyclone':
   at(0,0);if(l>1)arc(l+1,7,water);
   if(l===3&&p.a===6&&p.b===13)at(0,0,ice);break;
 case 'breeze':case 'gale':case 'hook':case 'dust':case 'sand':
   at(0,0);if(l>1)arc(l+1,7,wind);break;
 case 'ash':case 'inferno':case 'waterspout':case 'cage':case 'fence':case 'firewall':
 case 'phoenix':case 'drain':case 'current':case 'mudfist':case 'clap':
   row(l,6);break;
 case 'hammer':case 'thunder':
   at(0,0);if(l===3)arc(4,5,recipe(10));break;
 case 'eruption':case 'magma':case 'titan':
   at(0,0);arc(3+l,8,fire);break;
 default:at(0,0);
 }
 return shots;
}
