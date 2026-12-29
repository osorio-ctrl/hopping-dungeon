import {mix,X,Z,N,dirs,neighbour} from './homes.js';
const chalk=0xffedce,iron=0x29303b,steel=0x93adbb,brass=0xe7aa58,porcelain=0xe3eceb,
 water=0x43dbe9,glass=0x8ad8ee;
const wood=[0x925138,0xb7734a,0xaa7356,0x674037,0xd89a60,0x82543e,0xe1b685];
const cloth=[0x27767c,0x536caa,0xae4c4e,0xe5a343,0x728957,0x48436c,0xb0756a,0x875176];
const plans=[
 ['kitchen','couch','dining','tv','bed','bath','plants','shelf'],
 ['desk','desk','shelf','conference','kitchen','plants','tv','bath'],
 ['bench','rack','machine','desk','kitchen','rack','bath','bench'],
 ['bed','tv','couch','dining','kitchen','bath','shelf','plants'],
 ['dining','kitchen','shelf','dining','plants','counter','counter','dining'],
 ['shelf','desk','shelf','couch','kitchen','shelf','counter','plants']
];
export function furnishing(map,p,i,j){
 const id=mix(p.seed^Math.imul(i,317)^Math.imul(j,3917)),dir=dirs[id%4];
 let d=dir;
 for(const side of dirs)if(!map.owner[neighbour(i,side)]){d=side;break}
 const entrance=i===p.entry&&j===0;
 if(entrance)d=Math.abs(p.dir)===1?N:1;
 // Keep a route through the larger open plans. Group the adjacent bays
 // by use so a workstation faces other desks, a sofa faces a TV, etc.
 const u=Math.round((X(i)-X(p.entry))/5),v=Math.round((Z(i)-Z(p.entry))/5);
 const zone=mix(p.seed+Math.floor(u/3)*119+Math.floor(v/3)*853+j*61);
 const main=p.type===0||p.type===3;
 let kind=plans[p.type][id%8];
 if(p.cells.length>=9){
   if(main)kind=[['couch','tv','plants','shelf'],['bed','shelf','bath','plants'],
     ['kitchen','dining','dining','plants']][zone%3][(u+v*2+64)&3];
   if(p.type===1&&zone%3!==0)kind=id%4?'desk':'shelf';
   if(p.type===4&&zone%3!==0)kind=id%3?'dining':'plants';
   if((u%4===0&&v%3!==0)||(v%4===0&&u%3!==0))kind='aisle';
 }
 if(entrance){
   d*=p.seed&8?1:-1;
   kind=['couch','desk','bench','kitchen','counter','shelf'][p.type];
 }
 return {kind,d,id,entrance};
}
// Local X is parallel to the wall. Positive Z points toward the furniture.
export function furniture(b,kind,id,theme,near,entrance=false){
 if(kind==='aisle')return;
 const oak=wood[theme%wood.length],fabric=cloth[(id>>>5)%cloth.length],accent=cloth[theme%cloth.length];
 const pair=[-1,1];
 function legs(w,h,z,y=0){
   for(const a of pair)for(const c of pair)b(a*w,h/2+y,z+.39*c,.13,h,.13,iron);
 }
 function plant(x,y,z,r){
   b(x,y+r*.34,z,r*.79,r*.68,r*.79,oak);
   for(let k=-1;k<=1;k++)b(x+k*r*.3,y+r*(1.1+.19*k),z+.15*k,r*.4,r*(k===0?1.2:.75),r*.5,k>0?0x4e9360:0x77b95b);
 }
 function pipe(){
   b(1.87,3.95,2.25,.18,7.96,.18,steel);
   b(-1.84,3.95,2.25,.16,7.96,.16,0xbb6240);
   b(0,6.65,2.25,3.8,.19,.19,steel);
   b(.1,1.26,2.24,3.5,.17,.17,steel);
   for(const x of [-1.84,1.87])b(x,1.25,2.25,.27,.28,.28,brass);
 }
 function basin(x,y){
   b(x,y,1.76,1.55,.22,1.16,porcelain);
   b(x,y+.13,1.76,1.26,.06,.89,water,2);
   b(x,y+.58,2.14,.12,1.1,.12,steel);
   b(x,y+1.1,1.93,.14,.14,.52,steel);
   b(x,y+.63,1.71,.068,.94,.07,water,2);
 }
 if(kind==='couch'){
   b(0,.68,1.68,4.13,.8,1.42,fabric);
   b(0,1.51,2.22,4.12,1.67,.39,fabric);
   for(const s of pair){
     b(s*1.92,1.31,1.68,.39,.95,1.48,fabric);
     b(s*.87,1.14,1.5,1.66,.36,1.09,0xd8cdc4);
     b(s*1.18,1.72,1.92,.77,.82,.32,s>0?accent:chalk);
   }
   b(0,.042,.04,4.45,.08,2.2,accent);
   b(0,.086,.04,4.11,.025,1.88,0xedcba0);
 }else if(kind==='bed'){
   b(0,.41,1.51,4.46,.66,1.76,oak);b(0,.88,1.51,4.46,.44,1.76,chalk);
   b(.54,1.17,1.51,3.32,.23,1.76,fabric);
   b(-1.62,1.29,1.51,.78,.32,1.34,porcelain);
   b(-2.25,1.12,1.13,.24,2.22,2.28,oak);
 }else if(kind==='kitchen'||kind==='bath'){
   pipe();b(0,.86,1.76,3.61,1.6,1.14,kind==='bath'?porcelain:oak);
   b(0,1.72,1.68,3.75,.21,1.42,chalk);
   basin(-.78,1.84);
   if(kind==='kitchen'){
     b(1.08,1.86,1.68,1.35,.1,1.07,iron);
     for(const s of pair)b(1.08+s*.34,1.93,1.68,.43,.055,.58,0xe78039);
     b(1,.94,1.15,1.37,.86,.11,iron);
     b(1,1.41,1.05,1.15,.09,.15,steel);
     for(let k=-1;k<=1;k++){
       b(k*1.14,4.38,1.96,1.1,1.66,.77,oak);
       b(k*1.14+.32,3.92,1.54,.08,.44,.12,brass);
     }
     b(-2,2.12,1.66,.79,4.22,1.45,steel);b(-2,2.91,.93,.82,.08,.09,iron);
   }else{
     b(-.77,3.91,2.24,1.94,2.14,.13,glass,4);
     b(1.13,3.24,2.03,1.22,.1,.14,steel);
     b(1.13,2.77,1.95,.91,1.05,.13,fabric);
   }
 }else if(kind==='shelf'||kind==='rack'){
   const frame=kind==='rack'?iron:oak;
   for(const s of pair)b(s*1.9,2.62,1.94,.18,5.24,.96,frame);
   for(let j=0;j<5;j++){
     b(0,.3+1.16*j,1.94,3.8,.14,.98,frame);
     if(j===4||!near)continue;
     const count=kind==='rack'?3:8;
     for(let i=0;i<count;i++){
       const a=mix(id+i+j*42),h=.54+(a%36)/100;
       b(-1.76+(i+.5)*3.52/count,.38+j*1.16+h/2,1.95,3.27/count,h,.71,cloth[a%8]);
     }
   }
 }else if(kind==='tv'){
   b(0,.73,1.8,4.3,1.33,1.17,oak);
   b(0,3.34,2.18,3.98,2.44,.26,iron);
   b(0,3.34,2.03,3.73,2.18,.085,0x4190bc,3);
   b(0,1.58,1.58,1.86,.21,.62,iron);plant(1.67,1.4,1.75,.59);
 }else if(kind==='plants'){
   plant(-.85,0,1.68,1.55);plant(1.1,0,1.87,.98);
 }else{
   const workshop=kind==='bench'||kind==='machine';
   const counter=kind==='counter';
   const y=counter?2.05:workshop?1.91:1.62;
   if(counter)b(0,y/2,1.62,3.8,y,1.2,accent);
   else legs(1.67,y,1.65);
   b(0,y,1.65,4.06,.22,1.43,workshop?steel:oak);
   if(kind==='desk'||counter){
     b(.54,y+.53,1.96,.19,.91,.23,iron);
     b(.54,y+1.15,1.99,1.87,1.19,.18,iron);
     b(.54,y+1.15,1.88,1.69,.96,.055,0x4ca9ce,3);
     b(.54,y+.15,1.21,1.39,.11,.41,iron);plant(-1.34,y+.12,1.83,.56);
   }else if(workshop){
     b(-1.22,y+1.54,1.96,.37,3.04,.39,iron);
     b(-1.22,y+2.84,1.6,.89,.68,1.12,accent);
     b(-1.22,y+1.84,1.24,.13,1.45,.14,steel);
     b(-1.22,y+.26,1.46,1.26,.28,1,iron);
     b(.97,y+.45,1.68,1.33,.68,.91,0xb73c31);
     b(.97,y+.77,1.68,1.45,.13,.98,iron);pipe();
   }else{
     for(const s of pair){
       b(s*1.17,y+.14,1.55,.79,.1,.77,porcelain);
       b(s*.74,y+.38,2.06,.36,.54,.36,chalk);
     }
     plant(0,y+.13,1.87,.61);
   }
   if(!workshop&&!counter&&!entrance){
     const x=kind==='desk'?1.36:-1.39;
     b(x,.5,.75,.27,.91,.27,iron);b(x,.97,.75,1.11,.24,.91,fabric);
     b(x,1.56,.35,1.09,1.3,.16,fabric);
   }
 }
}
