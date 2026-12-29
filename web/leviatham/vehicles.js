// The standing mage mesh is 1.697 m before the shared world scale.
// Dimensions below are design estimates from the references, in metres.
import {worldScale as S} from '../fauna/species.js';
export const fleet=[
 ['Compacto',4.18,1.79,1.46,0xede9df,1.3],
 ['Berlina',4.72,1.84,1.42,0x2473df,1.6],
 ['Todoterreno',4.97,1.99,1.85,0xe8edf1,2.3],
 ['Deportivo',4.43,1.81,1.17,0xfff1d8,1.4],
 ['Autobús de dos pisos',11.3,2.52,4.39,0xe62736,12],
 ['Policía',4.83,1.94,1.78,0xe6edeb,2.1],
 ['Furgoneta',5.22,1.98,2.02,0x246ab4,2.5],
 ['Bomberos',9.28,2.51,3.54,0xda2433,10],
 ['Recolector',9.7,2.52,3.32,0xf5eee0,14]
].map(([name,l,w,h,paint,mass],type)=>({name,type,l:l*S,w:w*S,h:h*S,paint,mass,r:(type===4||type>6?.49:type===3?.29:type<2?.32:.375)*S}));

const tyre=0x171625,trim=0x303144,metal=0x99aabd,white=0xfff7de,glass=0x172b49,shine=0x5182a0,
 gold=0xffba28,red=0xff172d,blue=0x1954bc,lime=0xe6fa32;
const sides=[-1,1];
// Pairs of enamel and roof colours. Keep emergency and London service
// liveries intact. The original paint remains available in every set.
const ivory=0xffeed2,graphite=0x262736;
const finishes={
 0:[[fleet[0].paint,graphite],[0xe9524d,ivory],[0x48b9a7,ivory],[0xf0ae2e,graphite],
    [0x6582cf],[0xb7cdd6],[0x782948],[0x95bd51,graphite],[0xb596dc,ivory],[0x434f64]],
 1:[[fleet[1].paint],[0x8c2d47],[0xc9d4da],[0x303749],[0x1b776c],[0xd8b37b],
    [0x563774],[0xc94533,graphite],[0xefe7dc],[0x3c577e]],
 2:[[fleet[2].paint,tyre],[0x385e47,ivory],[0xc97736,tyre],[0x354e79,tyre],
    [0xa8afb5,tyre],[0x7d2036,tyre],[0xb59a6e,ivory],[0x424454,tyre]],
 3:[[fleet[3].paint,tyre],[0xee263b,tyre],[0xffbb19,tyre],[0x109daa,tyre],
    [0x8b49d9,tyre],[0xff6825,tyre],[0x3365d3,tyre],[0xb5cf38,tyre]],
 6:[[fleet[6].paint],[0xefe8d8],[0x1a847d,ivory],[0xef9d36,ivory],
    [0x994954],[0x8598b8],[0x426a48,ivory],[0x525365]]
};
// Shuffle independently of route selection, braking and collision physics.
// Deal all finishes of a model before repeating any of them.
export function paintShop(random=Math.random){
 const bags=fleet.map(()=>[]),last=[];
 return (type,nearby=[])=>{
   const choices=finishes[type],bag=bags[type];
   if(!choices)return [fleet[type].paint,fleet[type].paint];
   if(!bag.length){
     bag.push(...choices);
     for(let i=bag.length-1;i>0;i--){
       const j=Math.floor(random()*(i+1));
       [bag[i],bag[j]]=[bag[j],bag[i]];
     }
     if(bag.at(-1)===last[type])bag.unshift(bag.pop());
   }
   // Prefer a distinct hue when two different models spawn side by side.
   for(let i=bag.length-1;i>=0;i--){
     const [rgb]=bag[i];
     if(bag[i]===last[type]||nearby.some(other=>
       Math.abs((rgb>>16)-(other>>16))+Math.abs((rgb>>8&255)-(other>>8&255))+
       Math.abs((rgb&255)-(other&255))<110))continue;
     [bag[i],bag[bag.length-1]]=[bag[bag.length-1],bag[i]];
     break;
   }
   const [body,roof=body]=last[type]=bag.pop();
   return [body,roof];
 };
}
export function vehicleMesh(type,far=false){
 const spec=fleet[type]??fleet[0],w=spec.w/S,h=spec.h/S,l=spec.l/S,r=spec.r/S,paint=spec.paint;
 const a=w/2,b=l/2,p=[],indices=[];
 // Negative channels select body (-1) or roof (-2) paint per instance.
 // Animation channels: 1 running light, 2 brakes, 3/4 beacons, 5 tyres,
 // 6 road contact, 7/8 crossing signals. Wheel pivots stay in model space.
 function box(x,y,z,dx,dy,dz,c,channel=0,pivot=0){
   if(!channel&&finishes[type]&&c===paint)channel=-1;
   for(let k=0;k<3;k++)for(const sign of sides){
     const light=[.85,sign>0?1.12:.48,sign>0?1:.78][k],i=p.length/11;
     const d=[dx,dy,dz];
     for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
       const q=[x,y,z];
       q[k]+=sign*d[k]*.5;q[(k+1)%3]+=sign*u*d[(k+1)%3]*.5;q[(k+2)%3]+=v*d[(k+2)%3]*.5;
       p.push(q[0]*S,q[1]*S,q[2]*S,(c>>16)/255,(c>>8&255)/255,(c&255)/255,33,r*S,pivot*S,channel,light);
     }
     indices.push(i,i+1,i+2,i,i+2,i+3);
   }
 }
 const panel=(s,y,z,dy,dz,c,x=.015)=>box(s*(a+x),y,z,.044,dy,dz,c);
 function wheels(z){
   for(const s of sides){
     const x=s*(a-.094);
     const wheel=(y,d,dy,dz,c,depth=.25,extra=0)=>box(x+s*extra,r+y,z+d,depth,dy,dz,c,5,z);
     if(far){wheel(0,0,2*r,2*r,tyre);continue}
     for(let j=-3;j<=3;j++){
       const span=Math.round(Math.sqrt(12.5-j*j)*2)*r/3.5;
       wheel(j*r/3.5,0,r/3.48,span,tyre);
     }
     wheel(0,0,1.25*r,r,metal,.055,.13);wheel(0,0,r,1.25*r,metal,.055,.13);
     wheel(0,0,.8*r,.8*r,trim,.06,.15);
     for(let j=0;j<5;j++)wheel(r*.37*Math.cos(j*1.257),r*.37*Math.sin(j*1.257),r*.28,r*.25,white,.04,.17);
     wheel(0,0,.4*r,.4*r,type===3?gold:metal,.055,.18);
   }
 }
 if(type===9){
   for(let j=0;j<3;j++)box(0,(2.5-j*2.5)/S,0,2.2/S,1.94/S,3.65/S,[red,gold,0x30ffa8][j],7+j);
   return {points:new Float32Array(p),indices:new Uint32Array(indices)};
 }
 const heavy=type===4||type>=7;
 const hood=heavy?1.03:type===3?.61:h*.53;
 box(0,r*.83,0,w*.92,r,l*.98,trim);
 box(0,(r+hood)*.5,0,w,hood-r,l,paint);
 box(0,.03,0,w*.94,.03,l*.96,0x282639,6);
 if(type===4){
   box(0,2.49,0,w,2.98,l-.16,paint);
   box(0,4.102,0,w-.11,.29,l-.31,paint);box(0,4.306,0,w-.31,.168,l-.68,paint);
   for(const sign of sides)for(const y of [1.53,3.42]){
     box(0,y,sign*(b-.061),w-.12,1.02,.09,glass);
     panel(sign,y,-.09,1.02,l-.47,glass);
     if(!far){
       for(let j=-4;j<=4;j++){
         panel(sign,y,j*1.12,.94,1.03,(j+sign)%4===0?0x42607b:0x223954,.035);
         panel(sign,y+.32,j*1.12,.085,1.03,shine,.055);
         panel(sign,y-.31,j*1.12,.16,.72,0x965344,.056);
       }
       box(0,y,sign*b,.064,1.02,.08,trim);
     }
   }
   for(const s of sides){
     panel(s,.86,-b+.65,1.6,1.16,paint,.067);
     if(!far){
       for(let i=0;i<6;i++)panel(s,.62+i*.15,-b+.65,.06,.98,trim,.092);
       for(let i=0;i<10;i++)panel(s,1.21+i*.268,1.74+i*.159,.29,.78,glass,.075);
       panel(s,2.36,-1.45,.45,2.44,0xc5192f,.053);
       panel(s,2.36,-1.45,.091,1.81,white,.079);
       for(const z of [-2.48,4.48]){
         panel(1,1.24,z,2.26,1.14,trim,.091);
         for(const t of sides)panel(1,1.3,z+t*.264,1.83,.433,glass,.121);
       }
     }
   }
   box(0,2.515,b-.033,2.32,.66,.12,tyre);
   if(!far){
     for(const [j,row] of ['010111','110100','010111','010101','010111'].entries())
       for(let k=0;k<6;k++)if(row[k]==='1')box(.34+k*.102,2.73-j*.11,b+.052,.096,.098,.04,0xffdf82,1);
     for(let i=0;i<8;i++)box(-.99+i*.141,2.49,b+.051,.084,i%3===0?.24:.17,.04,white,1);
     for(const s of sides)box(0,h+.053,2.36*s,1.38,.14,1.21,white);
   }
 }else if(type>=7){
   const fire=type===7,cab=fire?paint:0xf5f1db,body=fire?paint:0xfff9ee;
   box(0,1.87,b-1.08,w,1.94,2.13,cab);
   box(0,2.06,b-.014,w-.17,1.13,.064,glass);
   box(0,2.68,b+.019,w,.15,.14,cab);
   box(0,h/2+.39,-.86,w,h-.78,l-2.7,body);
   box(0,1.04,-.87,w+.04,.71,l-2.72,fire?paint:0x253f80);
   for(const s of sides){
     panel(s,2.06,b-.91,1.14,1.45,glass);
     panel(s,1,b-1.03,.53,1.96,fire?red:0x253f80);
     panel(s,1.49,-.62,.16,l-1.6,gold,.049);
     box(.82*s,2.94,b-1.39,.38,.22,.4,fire?0x28aaff:gold,s===1?3:4);
     if(far)continue;
     for(let i=0;i<12;i++){
       panel(s,h-.37+(i%2)*.23,i*.51-b+1.04,.23,.5,fire?white:metal,.04);
       box(s*.83,h+.03,i*.5-b+1,.52,.08,.08,metal);
     }
     for(let j=0;j<4;j++){
       panel(s,1.02,-b+1.46+j*1.49,.58,1.31,fire?0xb52535:0x273777,.052);
       panel(s,1.12,-b+1.46+j*1.49,.072,.29,metal,.081);
     }
     if(fire){
       panel(s,2.22,-1.3,.82,1.26,trim,.044);panel(s,2.23,-1.3,.66,1.1,glass,.067);
       panel(s,2.17,1,.94,.07,trim,.06);
     }else{
       box(s*1.07,1.94,-b+.09,.23,2.33,.45,metal);
       for(let j=0;j<8;j++)box(s*.92,1.32+j*.2,-b+.02+j*.09,.23,.28,.3,j%2?gold:red);
       box(s*.95,h+.082,-b+.83,.21,.22,.22,gold,3);
     }
   }
   box(0,1.06,b+.018,1.47,.68,.08,tyre);
   for(let i=0;i<3;i++)box(0,.86+i*.2,b+.07,1.35,.049,.07,metal);
   if(!fire){
     box(0,1.41,-b+.22,1.76,1.17,.61,tyre);box(0,.63,-b,2.16,.22,.44,metal);
     for(let j=0;j<5;j++)box(0,1.99+j*.29,-b+.04+j*.14,1.87,.3,.34,j%2?white:metal);
   }
 }else{
   const sport=type===3,van=type===6,tall=type===2||type===5||van;
   const rear=van?-.97:sport?-.51:type===1?-.60:-.84;
   const front=sport?.42:.48;
   const rows=far?2:7;
   for(let j=0;j<rows;j++){
     const f=(j+.5)/rows,lo=b*(rear+f*(tall?.07:.25)),hi=b*(front-f*(tall?.18:.34));
     const ht=(h-hood-.12)/rows;
     box(0,hood+(j+.5)*ht,(lo+hi)/2,w*(.98-.12*f),ht+.004,hi-lo,j===rows-1?shine:glass);
     if(van)box(0,hood+(j+.5)*ht,(lo-.19)/2,w*(.991-.12*f),ht+.006,-.19-lo,paint);
     if(!far)for(const s of sides){
       for(const z of [lo+.05,hi-.05,-.14])box(s*a*(.97-.12*f),hood+(j+.5)*ht,z,.081,ht+.009,.085,van?paint:trim);
     }
   }
   const roof=van?paint:sport||type===2?tyre:paint;
   box(0,h-.064,(rear+front-.11)*b*.5,w*.86,.13,b*(front-rear-(tall?.23:.545)),roof,finishes[type]?-2:0);
   if(sport){box(0,.82,-b+.21,w,.063,.32,paint);for(const s of sides)box(s*.61,.7,-b+.2,.09,.23,.13,trim)}
   for(const s of sides){
     panel(s,.34,0,.1,l*.54,trim);
     panel(s,hood-.09,.11,.047,.23,metal);
     if(van){
       panel(s,1.27,-1.25,.61,2.03,paint,-.063);panel(s,1.25,-1.17,.054,1.55,trim);
       box(0,h+.03,s*.91,w,.091,.1,trim);
       box(s*.57,h+.123,-.44,.13,.11,3.38,metal);
     }
     if(type===5){
       for(let j=0;j<7;j++)for(let k=0;k<2;k++)panel(s,.535+.31*k,(j-3)*.644,.307,.64,(j+k)%2?blue:lime,.016);
       box(.41*s,h+.136,0,.76,.14,.32,s===1?0x258dff:0x6dceff,s===1?3:4);
       box(0,h+.043,0,1.54,.084,.3,trim);
     }
     if(!far){
       panel(s,hood-.195,.29,.31,.025,trim);
       if(!sport&&!van){
         panel(s,hood-.09,-.91,.045,.22,metal);
         panel(s,hood-.19,-1.13,.32,.024,trim);
       }
       if(type===2){
         box(s*.68,h+.04,-.48,.06,.084,2.67,metal);
         panel(s,.74,b*.36,.12,.39,trim);
         panel(s,.75,b*.36,.03,.31,metal,.041);
       }
       if(type===0)box(0,h-.052,b*rear,.94,.058,.23,paint,-2);
       if(type===1||sport){
         for(let j=0;j<3;j++)box(s*(a-.09),hood-.04-j*.043,b-.29+j*.087,.16,.09,.29,paint);
         box(s*.58,hood*.45,b+.039,.31,.103,.074,tyre);
       }
       if(sport)panel(s,.43,-.83,.31,.41,trim);
       if(type===1)panel(s,.44,0,.051,2.54,metal);
     }
   }
   const grille=van?.69:type===1?1.04:sport?.73:type===2?1.19:.85;
   box(0,hood*.66,b+.009,grille,hood*.44,.04,tyre);
   if(!far)for(let j=0;j<5;j++){
     if(van)box((j-2)*.107,.66,b+.036,.044,.38,.036,metal);
     else box(0,hood*(.49+.075*j),b+.036,grille-.07,.022,.033,j%2?trim:metal);
   }
 }
 for(const s of sides){
   box(s*a*.77,hood*.74,b+.025,w*.194,type===3?.073:.14,.101,0xffecc1,1);
   if(!far){
     box(s*a*.935,hood*.74,b+.045,.042,.08,.101,gold,1);
     box(s*a*.77,hood*.74+.082,b+.036,w*.2,.034,.081,metal);
     box(s*a*.75,hood*.63,-b-.033,.19,.046,.078,gold);
   }
   box(s*a*.79,hood*.71,-b-.017,w*.17,.17,.083,red,2);
   box(s*(a+.061),hood+.14,b*(heavy?.87:.355),.2,heavy?.35:.11,.19,trim);
   box(0,.395,s*(b+.047),.46,.115,.051,s===1?white:gold);
   if(!far)box(0,.395,s*(b+.076),.31,.048,.017,trim);
 }
 wheels(b*(heavy?.68:.622));wheels(-b*(heavy?.54:.613));
 if(type===8)wheels(-b*.791);
 return {points:new Float32Array(p),indices:new Uint32Array(indices)};
}
