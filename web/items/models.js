import {biomes} from '../flora/catalog.js';

export const ores=['iron','copper','gold','diamond','emerald','ruby','lapis'];
export const labels={
 coin:'Corona del Leviatán',provisions:'Ingredientes de mercado',wood:'Tronco',stone:'Piedra',iron:'Hierro',copper:'Cobre',gold:'Oro',diamond:'Diamante',
 emerald:'Esmeralda',ruby:'Rubí',lapis:'Lapislázuli',leaf:'Hoja',treeSeed:'Semilla de árbol',
 grass:'Semillas de césped',bush:'Semillas de arbusto',flower:'Flor',kelp:'Semillas de alga',
 coral:'Coral',cactus:'Cactus',bone:'Hueso',heart:'Corazón',feather:'Pluma',scale:'Escamas',
 leather:'Cuero',ectoplasm:'Ectoplasma',crystal:'Cristal'
};
const reefs=['naranja','rosa','violeta','turquesa','dorado','salmón','índigo'];
const polyps=[0xff450e,0xff1559,0xc42eff,0x12f0ff,0xffc20f,0xff6b4f,0x6b59ff];
const colors={coin:0xffc943,provisions:0xdd8940,iron:0xa9a9bd,copper:0xf47737,gold:0xffb926,diamond:0x67e6ff,
 emerald:0x26e6a3,ruby:0xf53463,lapis:0x385bdf,crystal:0xb1fcff};
const cache=new Map();
export function describe(id){
 const [key,v]=id.split(':');
 const plant=biomes[Math.floor(+v/10)]?.species[+v%10];
 const variant=key==='coral'?reefs[v]:key==='kelp'?['Alga','Laminaria','Pasto marino','Cinta'][v]:plant?.name;
 const name=labels[key]+(variant?' · '+variant:'');
 const tone=key==='coral'?polyps[v]??polyps[1]:colors[key]||parseInt(plant?.[key==='flower'?'bud':'leaf'],16);
 return {key,tone,name};
}
export function tint(col,f,glow=0){
 const ch=n=>Math.min(255,Math.max(0,Math.round(((col>>n)&255)*f+glow)));
 return (ch(16)<<16)+(ch(8)<<8)+ch(0);
}
// Metres are assigned only at draw time. The inventory and the world share
// these solid boxes, including the end grain and the stepped crystal tips.
export function model(id){
 if(cache.has(id))return cache.get(id);
 const {key,tone}=describe(id),boxes=[];
 const box=(x,y,z,w,d,h,c)=>boxes.push([x,y,z,w,d,h,c]);
 const cube=(x,y,z,s,c)=>box(x,y,z,s,s,s,c);
 const green=tone||0x73b937;
 if(key==='coin'){
   // Bevel, milled edge and raised diamond on both faces.
   for(let i=-5;i<=5;i++){
     const w=Math.floor(Math.sqrt(29-i*i))*2+1;
     box(0,0,i+5.5,w,1.8,1,i>1?0xffe489:i%2?0xffc63d:0xf3a218);
     if(w>4&&Math.abs(i)<5)box(0,0,i+5.5,w-2,2.1,1,0xda8218);
     if(Math.abs(i)<=3)box(0,0,i+5.5,7-2*Math.abs(i),2.5,1,i>0?0xfff1a6:0xffc63d);
   }
 }else if(key==='provisions'){
   box(0,0,3,9,6,6,0xbd7738);
   for(const i of [-1,1])box(0,0,3+i*2,9.5,6.5,.7,0x713719);
   cube(-2,0,6,3.6,0xd44426);cube(2,0,6,4,0x70ad42);
 }else if(key==='wood'){
   for(const [x,z] of [[-2.3,2],[2.3,2],[0,5.8]]){
     box(x,0,z,4.2,9,2.4,0x98512d);box(x,0,z,2.6,9,4.1,0xb86731);
     for(const s of [-1,1]){
       box(x,s*4.51,z,3.6,.16,2.1,0xf4b95a);box(x,s*4.51,z,2.1,.16,3.6,0xf4b95a);
       box(x,s*4.63,z,2,.14,2,0xb7652c);box(x,s*4.72,z,1,.12,1,0xffd677);
       box(x+s*1.4,s,z+1.36,.6,4,.6,0x7d4226);
     }
   }
   box(0,.7,8.4,.65,.6,2,0x78552a);box(-1,.7,9.3,2,1.35,1,0x65ab29);box(1,.7,10,2.2,1.6,1.3,0xa3d941);
 }else if(key==='stone'||['iron','copper','gold'].includes(key)){
   const c=tone||0x8d8291;
   for(const [x,z,f] of [[-2.3,1.6,.75],[2.3,1.6,.95],[0,4.65,1.08]]){
     box(x,0,z,4.25,7.8,2.1,tint(c,f));box(x,0,z+.27,3.2,6.7,3,tint(c,f,14));
     box(x-.64,-.6,z+1.84,1.1,4.2,.18,tint(c,1.1,48));
     if(key==='stone')box(x+.6,1,z+1.72,2.3,3.3,1.3,tint(c,f,4));
   }
 }else if(colors[key]){
   for(const [x,y,h,w,f] of [[0,1,11,4,1],[-3,-.5,6,2.8,.79],[2.65,-1,7.7,2.7,.9],[0,-2,4,2.3,.91]]){
     const c=tint(tone,f);
     box(x,y,(h-2)/2,w,w,h-2,c);box(x,y,h-1.55,w*.76,w*.76,1,tint(c,1,36));
     cube(x,y,h-.5,1.1,tint(c,1,83));
     box(x-w*.28,y-w*.5,(h-1)*.53,.55,.22,h-2.5,tint(c,1,94));
     box(x,y,.68,w+.35,w+.35,1.38,tint(c,.65));
   }
 }else if(key==='flower'){
   box(0,0,3.5,.8,.8,7,0x478440);
   for(const s of [-1,1]){
     box(2*s,0,3+s*.6,3.5,1.2,1.1,0x76b839);cube(s*3,0,4+s*.6,1.2,0x9fd548);
     for(const a of [0,1]){
       const c=tone||0xff879b;box(a?0:s*2.1,a?s*2.1:0,7,2.9,2.9,1.5,c);
       box(a?0:s*3,a?s*3:0,7.95,2,2,.72,tint(c,1,45));
     }
   }
   cube(0,0,8,2.6,0xffc147);
 }else if(key==='coral'||key==='cactus'){
   const cactus=key==='cactus',c=cactus?(tone||0x43ac63):tone;
   box(0,0,4,2.4,2.3,8,c);cube(0,0,8,1.9,tint(c,1,35));
   for(const s of [-1,1]){
     const z=3+s*.75;
     box(1.7*s,0,z,4,1.75,1.65,tint(c,.82));
     box(s*3.3,0,z+1.65,1.8,1.8,4,c);cube(s*3.3,0,z+3.9,1.4,tint(c,1,59));
     if(!cactus){
       box(s,1.4,z,1.8,3,1.4,c);box(s,2.5,z+1.4,1.45,1.5,3.8,tint(c,.88));cube(s,2.5,z+3.5,1.4,tint(c,1,76));
     }else for(let j=0;j<3;j++)cube(.45*s,-1.22,2+2*j+s*.4,.42,0xffefa7);
   }
   if(cactus){cube(.65,0,9,1.8,0xff4584);cube(.65,0,10,1,0xffc052)}
 }else if(key==='bone'){
   box(0,0,1.65,9,1.9,1.9,0xedd5a4);
   for(const s of [-1,1])for(const t of [-1,1])cube(s*4.1,t*1.1,1.7,2.65,t>0?0xfff4d0:0xffe5bd);
 }else if(key==='heart'||key==='leather'){
   const red=key==='heart',c=red?0xdc2348:0xad542c;
   for(const [j,w] of (red?[2,4,6,8,10,10,10]:[9,7,6,7,6,7,9]).entries())
     box(0,0,j+.5,w,red?Math.min(5,j+1,10-j):1.6,1,tint(c,.74+j*.055));
   for(const s of [-1,1])box(3*s,0,7.5,3,red?3:1.6,1,tint(c,1.1));
   if(red)box(-2.7,-2.45,5.7,1.6,.4,1.35,0xffa592);
   else for(let j=0;j<5;j++)cube(-2,-.82,j+1,.45,0xefad59);
 }else if(key==='leaf'||key==='feather'){
   const c=key==='leaf'?green:0xfff6d3;
   for(let i=0;i<9;i++){
     const w=Math.min(i,9-i)*(key==='leaf'?1.6:1.06);
     if(w)box(i*.55-2,0,i+1,w,1.5,1.1,tint(c,.68+.058*i));
     cube(i*.55-2,-.66,i+1,1.08,key==='leaf'?tint(c,1,48):0xb48359);
   }
 }else if(key==='scale'||key==='ectoplasm'){
   const ghost=key==='ectoplasm';
   for(const [x,y,h] of [[0,1,8],[2,-1,5],[-2,-2,4]]){
     const c=ghost?0x62f5d7:0x508ccc;
     for(let j=0;j<h;j++){
       const w=ghost?Math.min(4,h-j):Math.min(5,j+2,h-j+1);
       box(x+(ghost?Math.sin(j)*.6:0),y,j+.5,w,ghost?w:1.5,1,tint(c,.68+j*.06,j*7));
     }
   }
   if(ghost){cube(3,0,8,1.2,0xb2fff2);cube(-3,0,6,.8,0x50ddda)}
 }else{
   const c=key==='kelp'?0x36b3a2:key==='grass'?0xa8cb36:key==='treeSeed'?0xcd732d:tone||0x80ae33;
   for(const [x,y,z] of [[-2,0,2],[2,0,2],[0,2,2],[0,-1,4.2]]){
     cube(x,y,z,3.15,tint(c,.85));box(x,y,z+.35,2.3,2.3,4,c);cube(x-.62,y-1,z+1,.87,0xffed9c);
   }
   box(0,-1,6.5,.7,.7,2.8,0x538626);
   for(const s of [-1,1])box(s*1.6,-1,7.8+s*.41,3,1.4,1.35,s<0?0x74bc35:0xb5dd4a);
 }
 cache.set(id,boxes);return boxes;
}
