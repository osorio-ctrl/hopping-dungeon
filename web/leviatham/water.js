import {deck} from './body.js';
import {grid} from './landscape.js';
const {sin,cos,PI}=Math;

// Continuous strips. The river follows each vertebra, while each fountain
// and spillway shares the attachment of its masonry.
export function channel(g,river,width){
 g.land.surface('river',6400,-1,grid(1494,12,(a,b)=>{
   const x=451+a*11904,w=Math.min(width(x)*.192,122);
   return [x,deck(x)-1.4,river(x)+(b-.5)*w,.04,.28,.34,4,0,1,0,Math.min(1,b*8,(1-b)*8)];
 }),6100);
}
export function fountain(g,x,y,z){
 for(const k of [-1,1]){
   g.box(x+49*k,y+25,z,5,16,80,0x948d84);
   g.box(x,y+25,z+37*k,101,16,5,0x948d84);
 }
 g.land.surface('pool',x,x,grid(24,18,(u,v)=>[x+(u-.5)*95,y+30,z+(v-.5)*73,.07,.48,.53,4,0,1,0,.55]));
 for(let j=0;j<12;j++){
   const a=j*PI/6;
   g.land.surface('jet',x,x,grid(32,7,(t,k)=>{
     const b=2*PI*k,r=11+24*t+.73*cos(b),s=.73*sin(b);
     return [x+cos(a)*r-s*sin(a),y+67+83*t-120*t*t,z+sin(a)*r*.86+s*cos(a),
       .28,.73,.85,7,cos(b),0,sin(b),t];
   }));
 }
}
export function spillway(g,x,start,end){
 const y=deck(x),len=end-start;
 g.group('Acueducto '+x,x);
 g.box(x,y-13,start+len/2,39,18,len,0x454957);
 for(const k of [-1,1])g.box(x+19*k,y-3,start+len/2,5,17,len,0x82777d);
 g.land.surface('sluice',x,x,grid(10,62,(u,v)=>[x+(u-.5)*34,y-1,start+len*v,.06,.38,.42,4,0,1,0,.88]));
 g.group('Cascada '+x,x);
 g.land.surface('falls',x,x,grid(24,46,(u,t)=>{
   const span=(u-.5)*(34+6*t);
   return [x+span,y-1-(171+12*sin(u*16))*t*t,end+22*t+.8*sin(u*19)*t,
     .31,.66,.75,5,u,t,0,0];
 }));
}
