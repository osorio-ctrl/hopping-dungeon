import {section} from './body.js';
import {heart} from './appearance.js';
import {townEnabled} from './townSwitch.js';
import {belowHull} from './tactics.js';

const {min,max,abs,round,hypot,PI}=Math;
const clamp=(v,a,b)=>max(a,min(b,v));
const lake={id:'lake',name:'Lago',x:7310,z:-339,y:948,color:'#6ce7ff'};
const harbour={id:'harbour',name:'Descenso a la ciudad',x:7310,y:-416,z:-780,color:'#83ffd5'};
const core={...heart,id:'heart',name:'Corazón',color:'#ff8294'};
const metres=d=>d<1000?round(d)+' m':(d/1000).toFixed(2).replace('.',',')+' km';
export function landmarks(chart){
 const city=townEnabled&&chart?.town?.spawn;
 if(city&&chart.town.destinations)return [core,lake,harbour,...chart.town.towns.map(t=>({...t.arrival,name:t.name,id:'D'+t.i,icon:t.icon,color:t.icon==='temple'?'#fff1a5':'#ffcd98'}))];
 return city?[core,{x:city.x,y:city.y,z:city.z,id:'city',name:'Londres',color:'#ffda91'},lake]:[core,lake];
}

// Changes of layer always go through the actual opening in the dorsal lake.
// Distances are relative to the current waypoint, not global Earth coordinates.
export function bearingTo(q,destination){
 const inside=belowHull(q)||!!(q.v7&&!q.v7.dorsal);
 const goal=destination??(inside?core:lake);
 const via=goal.id!=='harbour'&&goal.id!=='lake'&&inside!==(goal.id==='heart');
 const next=via?lake:goal;
 const horizontal=hypot(next.x-q.x,next.z-q.z);
 const dy=next.y-q.y;
 let cue=abs(dy)>12?(dy>0?'↑ ':'↓ ')+metres(abs(dy)):'';
 if(next.id==='lake'&&horizontal<60&&!inside)cue='Sumérgete';
 if(next.id==='lake'&&inside&&!q.inlet&&horizontal>60)cue='Busca la abertura';
 if(next.id==='heart'&&q.inlet&&q.y>100)cue='Desciende ↓ '+metres(q.y);
 return {next,goal,via,dy,horizontal,cue,distance:hypot(horizontal,dy)};
}

export function bodyView(w,h,open,scale=1,center={x:7150,z:0}){
 const portrait=open&&h>w*1.1;
 const angle=portrait?PI/2:0;
 const factor=(open?min((portrait?h*.78:w*.91)/14600,(portrait?w*.94:h*.75)/9600):min(w,h)*.83/14600)*scale;
 const pixel=({x,z})=>[w/2+(portrait?center.z-z:x-center.x)*factor,h/2+(portrait?x-center.x:z-center.z)*factor];
 const point=(x,y)=>({x:center.x+(portrait?y-h/2:x-w/2)/factor,z:center.z+(portrait?w/2-x:y-h/2)/factor});
 return {angle,portrait,factor,pixel,point};
}

// Same stations, fluke and pectoral spans as the articulated model.
// Sample the existing deck once per layer. Never ask the planet for tiles.
function relief(chart,inside){
 const raster=document.createElement('canvas');
 raster.width=548;raster.height=132;
 const c=raster.getContext('2d');
 for(let i=0;i<544;i++){
   const x=i*25+12.5,half=section(x)[0];
   for(let j=0;j<132;j++){
     const z=(j-65.5)*25;
     if(abs(z)>half)continue;
     const s=chart.sample(x,z);
     const lit=1-abs(z)/half;
     let color=lit>.55?'#418694':lit>.25?'#347787':'#256074';
     if(s.opening)color='#5ad6e3';
     else if(inside){
       const room=chart.interior(x,z);
       color=Number.isFinite(room.height)?(room.height< -890?'#286279':'#397d8b'):'#1a3e54';
     }else if(s.terrain){
       const level=s.height;
       color=s.level>level?'#379abc':level>1250?'#c6c891':level>1120?'#98b886':level>935?'#74a484':'#518c80';
     }
     c.fillStyle=color;c.fillRect(i,j,1,1);
   }
 }
 if(!inside&&townEnabled){
   c.fillStyle='#e7ca8b';
   for(const t of chart.town?.towns??[])c.fillRect(round(t.x/25),round(66+t.z/25),2,2);
 }
 return raster;
}
function outline(c,view,chart,raster){
 const [x,y]=view.pixel({x:0,z:0});
 c.save();c.translate(x,y);c.rotate(view.angle);c.scale(view.factor,view.factor);
 c.lineWidth=1/view.factor;c.strokeStyle='#93dada';c.fillStyle='#296178';
 function shape(left,right){
   c.beginPath();for(const [i,p] of left.concat(right.reverse()).entries())i?c.lineTo(...p):c.moveTo(...p);
   c.closePath();c.fill();c.stroke();
 }
 for(const sign of [-1,1]){
   for(const tail of [false,true]){
     const l=[],r=[];
     for(let i=0;i<=48;i++){
       const t=i/48;
       const a=tail?12860+1445*t**1.45:3720+2660*t**1.55;
       const b=sign*(tail?24+t*2100:1190+t*3520);
       const chord=tail?126+(1-t)**.67*(1100+650*Math.sin(t*PI)):134+1070*(1-t)**.66+120*Math.sin(t*PI);
       l.push([a-chord*.48,b]);r.push([a+chord*.52,b]);
     }
     shape(l,r);
   }
 }
 const l=[],r=[];
 for(let x=0;x<=13600;x+=100){const half=section(x)[0];l.push([x,-half]);r.push([x,half])}
 shape(l,r);c.clip();
 if(chart&&raster)c.drawImage(raster,0,-1650,13700,3300);
 c.strokeStyle='#b1eddf';c.stroke();
 c.restore();
}
function icon(c,p,x,y,r,selected){
 c.save();c.translate(x,y);c.fillStyle='#071d2b';c.strokeStyle=p.color;c.lineWidth=1.4;
 c.beginPath();c.arc(0,0,r,0,2*PI);c.fill();c.stroke();
 if(selected){c.beginPath();c.arc(0,0,r+3,0,2*PI);c.stroke()}
 c.fillStyle=p.color;
 if(r<6){c.fillRect(-1.5,-1.5,3,3);c.restore();return}
 const rows=p.id==='heart'?['0110110','1111111','1111111','0111110','0011100','0001000']:
 p.id==='lake'?['0001000','0011100','0111110','0111110','0101110','0011100']:
 ['0001000','0101010','1111111','1110111','1100011','1100011'];
 rows.forEach((row,j)=>[...row].forEach((v,i)=>{if(+v)c.fillRect(2*i-7,2*j-6,2,2)}));
 c.restore();
}

export function whaleAtlas(){
 let selected,passenger,source,image,layer,cityOn,view,targets=[];
 let zoom=1,center={x:7150,z:0},miniZoom=1;
 const reset=()=>{zoom=1;center={x:7150,z:0}};
 function pan(dx,dy){
   const a=view.point(0,0),b=view.point(dx,dy);
   center={x:clamp(center.x+a.x-b.x,0,14400),z:clamp(center.z+a.z-b.z,-4800,4800)};
 }
 function magnify(f,x,y,open,w,h){
   if(!open){miniZoom=clamp(miniZoom/f,1,12);return}
   const a=view.point(x,y);
   zoom=clamp(zoom/f,1,24);
   if(zoom===1)return reset();
   const b=bodyView(w,h,true,zoom,center).pixel(a);
   view=bodyView(w,h,true,zoom,center);pan(x-b[0],y-b[1]);
 }
 function choose(x,y){
   let best=26,mark;
   for(const t of targets){
     const d=hypot(t.x-x,t.y-y);
     if(d<best){best=d;mark=t.id}
   }
   if(mark)selected=selected===mark?null:mark;
   else reset();
   return !!mark;
 }
 function draw(c,w,h,q,chart,open){
   const inside=belowHull(q)||!!(q.v7&&!q.v7.dorsal),places=landmarks(chart);
   if(passenger!==q){reset();selected=null;passenger=q;miniZoom=1}
   if(chart!==source||inside!==layer||cityOn!==townEnabled){
     source=chart;layer=inside;cityOn=townEnabled;image=chart?.sample?relief(chart,inside):null;
   }
   const route=bearingTo(q,places.find(p=>p.id===selected)),{next,goal,via,distance,cue}=route;
   view=bodyView(w,h,open,open?zoom:miniZoom,open?center:miniZoom>1?q:undefined);
   const {pixel,portrait,factor}=view;
   c.save();
   const sea=c.createRadialGradient(w/2,h/2,0,w/2,h/2,max(w,h)*.61);
   sea.addColorStop(0,inside?'#1a4156':'#214952');sea.addColorStop(1,'#081827');
   c.fillStyle=sea;c.fillRect(0,0,w,h);
   if(open){
     const step=factor*(zoom>4?250:1000),[ox,oy]=pixel({x:0,z:0});
     c.fillStyle='#b8eee712';
     for(let i=ox%step;i<w;i+=step)c.fillRect(i,0,1,h);
     for(let j=oy%step;j<h;j+=step)c.fillRect(0,j,w,1);
   }
   outline(c,view,chart,image);
   if(open&&!inside&&townEnabled&&chart?.town?.destinations&&factor>.12){
     for(const p of chart.town.plots){
       c.beginPath();
       for(const [x,z] of p.foot)c.lineTo(...pixel({x,z}));
       c.closePath();
       c.fillStyle=p.kind==='shop'?'#ff9267':p.kind==='house'?'#edd5b3':p.kind==='temple'?'#fff6ad':'#90d4ef';
       c.fill();c.strokeStyle='#1e393e';c.lineWidth=.7;c.stroke()
     }
   }
   const [x,y]=pixel(q),[tx,ty]=pixel(next);
   c.strokeStyle='#ffe0a2';c.lineWidth=open?2:1;c.setLineDash(open?[5,5]:[2,2]);
   c.beginPath();c.moveTo(x,y);c.lineTo(tx,ty);c.stroke();c.setLineDash([]);
   targets=[];
   c.font='600 13px system-ui';c.textBaseline='middle';
   const labels=[];
   for(const p of places.sort((a,b)=>Number(b.id===next.id)-Number(a.id===next.id)||Number(b.icon==='temple')-Number(a.icon==='temple'))){
     const [u,v]=pixel(p);
     if(!open&&p.id!==next.id)continue;
     if(!open){
       const dx=u-w/2,dy=v-h/2,k=min(1,w*.37/(hypot(dx,dy)||1));
       icon(c,p,w/2+dx*k,h/2+dy*k,3.6,false);
       targets.push({id:p.id,x:w/2+dx*k,y:h/2+dy*k});continue;
     }
     if(u<0||v<0||u>w||v>h)continue;
     const side=p.icon?(p.z>0?1:-1):p.id==='city'?1:-1;
     const half=min(w*.4,Math.max(38,c.measureText(p.name).width*.5+8));
     const lx=clamp(portrait?u-side*min(w*.29,116):u,half+6,w-half-6);
     const ly=clamp(portrait?v:v+side*min(h*.22,105),54,h-59);
     if(p.icon&&p.id!==next.id&&(inside||p.icon==='square'&&zoom<3||labels.some(a=>abs(a.x-lx)<a.half+half+3&&abs(a.y-ly)<28))){
       if(!inside){icon(c,p,u,v,5,false);targets.push({id:p.id,x:u,y:v})}
       continue;
     }
     labels.push({x:lx,y:ly,half});
     c.strokeStyle=p.color;c.lineWidth=1;c.beginPath();c.moveTo(u,v);c.lineTo(lx,ly);c.stroke();
     icon(c,p,u,v,10,p.id===next.id);
     c.fillStyle='#081d2bf2';c.fillRect(lx-half,ly-12,2*half,24);
     c.textAlign='center';c.fillStyle=p.color;c.fillText(p.name,lx,ly,2*half-8);
     targets.push({id:p.id,x:u,y:v},{id:p.id,x:lx,y:ly});
   }
   c.save();c.translate(x,y);c.rotate((q.travel||0)+view.angle);
   const r=open?10:5;
   c.fillStyle='#fff2be';c.strokeStyle='#142336';c.lineWidth=1.8;
   c.beginPath();c.moveTo(0,-r*1.2);c.lineTo(r*.82,r);c.lineTo(0,r*.52);c.lineTo(-r*.82,r);c.closePath();c.fill();c.stroke();c.restore();
   if(open){
     c.textAlign='center';c.font='600 13px system-ui';c.fillStyle='#ffdfa4';
     c.fillText('LEVIATHAN   /   '+(inside?'INTERIOR':q.escort?'VUELO':'LOMO'),w/2,24);
   }
   c.restore();
   const label=via?goal.name+' vía '+next.name:next.name;
   if(!open)return label+'\n'+metres(distance)+(cue?(cue.length>12?'\n':'  ·  ')+cue:'');
   return [label,metres(distance),cue].filter(Boolean).join('  ·  ');
 }
 return {draw,magnify,pan,choose,reset,selection(){
   const at=targets.find(t=>t.id===selected),mark=landmarks(source).find(p=>p.id===selected);
   if(at&&mark)return {at,mark};
 }};
}
