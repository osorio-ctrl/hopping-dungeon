import {section} from './body.js';
import {heart} from './appearance.js';
import {townEnabled} from './townSwitch.js';
import {belowHull} from './tactics.js';

const {min,max,abs,round,hypot,PI}=Math;
const clamp=(v,a,b)=>max(a,min(b,v));
const lake={id:'lake',name:'Lago',x:7310,z:-339,y:948,color:'#6ce7ff'};
import {landing as harbour} from './station.js';
const core={...heart,id:'heart',name:'Corazón',color:'#ff8294'};
const metres=d=>d<1000?round(d)+' m':(d/1000).toFixed(2).replace('.',',')+' km';
export function landmarks(chart){
 const city=townEnabled&&chart?.town?.spawn;
 if(city&&chart.town.destinations)return [core,lake,harbour,...chart.town.towns.map(t=>({...t.arrival,name:t.name,id:'D'+t.i,icon:t.icon,color:t.icon==='temple'?'#fff1a5':'#ffcd98'}))];
 return city?[core,{x:city.x,y:city.y,z:city.z,id:'city',name:'Londres',color:'#ffda91'},lake]:[core,lake];
}

// The station connects the two maps.
// Distances are relative to the current waypoint, not global Earth coordinates.
export function bearingTo(q,destination){
 const inside=belowHull(q)||!!(q.v7&&!q.v7.dorsal);
 const goal=destination??(inside?core:lake);
 const via=goal.id!=='harbour'&&goal.id!=='lake'&&inside!==(goal.id==='heart');
 const next=via||goal.id==='harbour'?harbour:goal;
 const horizontal=hypot(next.x-q.x,next.z-q.z);
 const dy=next.y-q.y;
 let cue=abs(dy)>12?(dy>0?'↑ ':'↓ ')+metres(abs(dy)):'';
 if(next.id==='lake'&&horizontal<60&&!inside)cue='Sumérgete';
 if(next.id==='harbour'&&horizontal<20)cue='Entra al ascensor';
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

// Orthographic projection of the game's voxel batches, including the fins,
// flukes, skeleton and organs. Cache the static layer, never the player.
export function relief(chart,inside){
 const raster=document.createElement('canvas');
 raster.width=1500;raster.height=1000;
 const c=raster.getContext('2d');
 c.translate(25,500);c.scale(.1,.1);
 const layers=inside?[1,10,12,5,3,2,4]:[1,10,12];
 for(const layer of layers){
  const blocks=[];
  for(const b of chart.atlasBatches||[])if(b.layer===layer){
   const v=b.values;
   for(let i=0;i<v.length;i+=18)blocks.push(v.subarray(i,i+18));
  }
  blocks.sort((a,b)=>a[1]-b[1]);
  for(const v of blocks){
   const light=inside&&layer===1?.56:.93+clamp(v[1]/4000,-.2,.35);
   const col=j=>Math.round(min(255,v[j]*255*light+12));
   c.fillStyle='rgb('+col(12)+','+col(13)+','+col(14)+')';
   // The projection of a box is the sum of its three projected axes.
   const axes=[];
   for(let j=3;j<=9;j+=3){
    let x=v[j],z=v[j+2];
    if(!x&&!z)continue;
    if(z<0||z===0&&x<0){x=-x;z=-z}
    axes.push([x,z,Math.atan2(z,x)]);
   }
   axes.sort((a,b)=>a[2]-b[2]);
   let x=v[0],z=v[2];
   for(const [u,w] of axes){x-=u/2;z-=w/2}
   c.beginPath();c.moveTo(x,z);
   for(const sign of [1,-1])for(const [u,w] of axes){x+=sign*u;z+=sign*w;c.lineTo(x,z)}
   c.closePath();c.fill();
  }
 }
 if(!inside){
  for(let x=0;x<13600;x+=25)for(let z=-section(x)[0];z<section(x)[0];z+=25){
   const s=chart.sample(x,z);
   if(!s.terrain&&!s.opening)continue;
   c.fillStyle=s.opening?'#5ad6e3':s.level>s.height?'#379abc':s.height>1250?'#c6c891':s.height>1120?'#98b886':s.height>935?'#74a484':'#518c80';
   c.fillRect(x,z,26,26);
  }
 }
 return raster;
}
// A projected overview is reused while the passenger moves. At street
// scale query the same spatial indices as collision and render local plots.
const plans=new WeakMap();
function overview(atlas){
 if(plans.has(atlas))return plans.get(atlas);
 const canvas=document.createElement('canvas');canvas.width=3000;canvas.height=2000;
 const ctx=canvas.getContext('2d');ctx.translate(50,1000);ctx.scale(.2,.2);
 if(atlas.roads){
  ctx.beginPath();ctx.lineWidth=6;ctx.strokeStyle='#a4ede5ae';
  for(const r of atlas.roads){ctx.moveTo(r.x,r.z);ctx.lineTo(r.x+r.dx,r.z+r.dz)}
  ctx.stroke();
 }
 for(const p of atlas.plots||[])lot(ctx,p,false);
 plans.set(atlas,canvas);return canvas;
}
function lot(c,p,stroke){
 c.beginPath();for(const [x,z] of p.foot)c.lineTo(x,z);
 c.closePath();c.fillStyle=p.kind==='shop'||p.group===1?'#ff9267':p.kind==='temple'?'#fff6ad':'#edd5b3';
 c.fill();if(stroke)c.stroke();
}
function outline(c,view,raster,q,chart,inside,w,h){
 if(!raster)return;
 const [x,y]=view.pixel({x:0,z:0});
 c.save();c.translate(x,y);c.rotate(view.angle);c.scale(view.factor,view.factor);
 c.drawImage(raster,-250,-5000,15000,10000);
 const atlas=inside?(q.v7??q.subcity)?.atlas:chart?.town;
 if(atlas&&(inside||townEnabled)){
  const a=view.point(0,0),b=view.point(w,h);
  const radius=max(abs(a.x-b.x),abs(a.z-b.z))*.5+24;
  if(radius>610||view.factor<.2)c.drawImage(overview(atlas),-250,-5000,15000,10000);
  else{
   const X=(a.x+b.x)*.5,Z=(a.z+b.z)*.5;
   if(inside){
    c.beginPath();c.lineWidth=max(4,1/view.factor);c.strokeStyle='#9ae8e1a6';
    for(const r of atlas.links(X,Z,radius)){c.moveTo(r.x,r.z);c.lineTo(r.x+r.dx,r.z+r.dz)}
    c.stroke();
   }
   c.strokeStyle='#1e393e';c.lineWidth=.7/view.factor;
   for(const p of inside?atlas.nearby(X,Z,radius):atlas.plots)lot(c,p,true);
  }
 }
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
   if(!open){miniZoom=clamp(miniZoom/f,1,180);return}
   const a=view.point(x,y);
   zoom=clamp(zoom/f,1,320);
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
function hubMap(c,w,h,q,open){
 const scale=min(w,h)/128;
 c.save();c.fillStyle='#071d2b';c.fillRect(0,0,w,h);
 c.translate(w/2,h/2);c.scale(scale,scale);c.translate(0,43);
 c.fillStyle='#143747';c.fillRect(-49,-88,98,94);
 c.strokeStyle='#9e8357';c.lineWidth=1;c.strokeRect(-49,-88,98,94);
 c.fillStyle='#51808a';c.fillRect(-6,-81,12,80);c.fillRect(-37,-51,74,10);
 c.fillStyle='#ebad63';
 for(const s of [-1,1])for(const z of [-26,-48,-70])c.fillRect(s*21-7,z-3,14,6);
 c.fillStyle='#71e5eb';c.fillRect(-6,-5,12,10);c.fillRect(-42,-85,84,5);
 c.beginPath();c.arc(0,-46,9,0,2*PI);c.fill();
 c.fillStyle='#fff0d6';c.font='bold 5px system-ui';c.textAlign='center';
 c.fillText('METRO',0,-90);c.fillText('LAGO',0,12);
 if(open){
   c.fillText('Londres',-31,-90);c.fillText('Puerto',31,-90);
   c.fillText('Frutas',-22,-35);c.fillText('Pan',22,-35);c.fillText('Corazón',0,-58);
 }
 c.translate(q.x-harbour.x,q.z-harbour.z);c.rotate(q.travel||0);
 c.strokeStyle='#09111a';c.fillStyle='#fff3bd';c.lineWidth=1.2;
 c.beginPath();c.moveTo(0,-6);c.lineTo(4,4);c.lineTo(0,2);c.lineTo(-4,4);c.closePath();c.fill();c.stroke();c.restore();
 return open?'Plaza Abisal · Ascensor al lago y conexiones de metro':'';
}
 function draw(c,w,h,q,chart,open){
   if(q.v7?.hub){targets=[];return hubMap(c,w,h,q,open)}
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
   outline(c,view,image,q,chart,inside,w,h);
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
   if(!open)return '';
   return [label,metres(distance),cue].filter(Boolean).join('  ·  ');
 }
 return {draw,magnify,pan,choose,reset,selection(){
   const at=targets.find(t=>t.id===selected),mark=landmarks(source).find(p=>p.id===selected);
   if(at&&mark)return {at,mark};
 }};
}
