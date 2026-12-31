import {zones,links,forms,edges,ink,names,linework} from './plan.js';
export function atlas(panel,enter){
 const canvas=panel.querySelector('canvas'),ctx=canvas.getContext('2d'),find=id=>panel.querySelector('#'+id);
 let W,H,az=-.19,el=.45,z=1,dx=0,dy=0,selection=2,active=2,skin=true,paths=true,queued=false,hits=[];
 const fingers=new Map(),num=i=>('0'+i).slice(-2),cl=(n,a,b)=>Math.max(a,Math.min(n,b));
 const list=find('places');
 zones.forEach(([name,kind],i)=>list.add(new Option(num(i+1)+'   '+name,i+1)));
 function set(i){
  selection=i;
  const [name,kind,p,body]=zones[i-1];
  list.value=i;find('label').textContent=kind+'   /   '+(p[1]>0?'+':'')+p[1]+' m';
  find('about').textContent=body;find('enter').textContent=active===i?'Volver aquí':'Explorar zona';
  find('via').replaceChildren();
  for(const {a,b,k} of edges)if(a===i||b===i){
    const j=a===i?b:a,btn=document.createElement('button');
    btn.textContent='↗ '+zones[j-1][0];btn.style.color=ink[k];btn.onclick=()=>set(j);find('via').append(btn);
  }
  request();
 }
 function draw(){
  queued=false;if(panel.hidden)return;
  W=canvas.clientWidth;H=canvas.clientHeight;
  const dpi=Math.min(2,window.devicePixelRatio||1);
  canvas.width=W*dpi;canvas.height=H*dpi;ctx.scale(dpi,dpi);
  const c=Math.cos(az),s=Math.sin(az),u=Math.sin(el),v=Math.cos(el);
  const scale=Math.min(W/15400,H/8000)*z;
  function proj([x,y,b]){
    x-=7150;const f=b*c+x*s;
    return [W*.5+dx+(x*c-b*s)*scale,H*.49+dy+(-y*v+f*u)*scale,y*u+f*v];
  }
  const line=(p,col,opacity,width,fill=false)=>{
   ctx.globalAlpha=opacity;ctx.beginPath();for(let i=0;i<p.length;i++)ctx.lineTo(p[i][0],p[i][1]);
   if(fill){ctx.closePath();ctx.fillStyle=col;ctx.fill()}
   if(width){ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke()}
  };
  for(let j=-7;j<=7;j++){
   line([proj([7150+j*1000,-1650,-5000]),proj([7150+j*1000,-1650,5000])],'#81b4c8',.105,.7);
   line([proj([150,-1650,j*1000]),proj([14150,-1650,j*1000])],'#81b4c8',.105,.7);
  }
  const faces=[];
  for(let f of forms){
    if(f.group==='Piel'&&!skin||f.group==='Recorrido')continue;
    const p=f.p.map(proj);let d=0;
    for(const q of p)d+=q[2];
    faces.push({p,d:d/p.length,f});
  }
  faces.sort((a,b)=>a.d-b.d);
  for(let {p,f} of faces)line(p,f.c,f.opacity,f.opacity<.3?0:.6,true);
  if(skin)for(const [a,c,o,w] of linework)line(a.map(proj),c,o,w);
  if(paths)for(const {p,a,b,k} of edges){
    let q=p.map(proj),near=a===selection||b===selection;
    line(q,'#061725',.89,near?5:3);
    ctx.setLineDash(k===2?[6,5]:k===1?[2,3]:[]);
    line(q,ink[k],near?1:.83,near?2.8:1.8);ctx.setLineDash([]);
  }
  hits=[];
  const order=[selection,...zones.map((_,i)=>i+1).filter(i=>i!==selection)];
  for(let i of order){
   const [x,y]=proj(zones[i-1][2]),on=i===selection;
   if(x<0||x>W||y<0||y>H)continue;
   let bx=x,by=y;
   outer:for(let r=0;r<206;r+=13)for(let j=0;j<16;j++){
    let a=j*Math.PI/8+i*2.4;bx=cl(x+Math.cos(a)*r,19,W-19);by=cl(y+Math.sin(a)*r,20,H-21);
    if(hits.every(([l,m])=>Math.hypot(l-bx,m-by)>=(W<560?33:39)))break outer;
   }
   hits.push([bx,by,i]);
   const tint=on?'#ffe0a2':i===13?'#ff8389':i===active?'#8be5f1':'#bcdbdd';
   line([[x,y],[bx,by]],tint,.72,1);ctx.globalAlpha=1;
   ctx.fillStyle=tint;ctx.fillRect(x-2,y-2,4,4);
   ctx.beginPath();ctx.arc(bx,by,on?16:13,0,Math.PI*2);ctx.fillStyle=on?tint:'#081a26';ctx.fill();
   ctx.strokeStyle=tint;ctx.stroke();ctx.font='bold 11px monospace';ctx.textAlign='center';
   ctx.fillStyle=on?'#08131a':tint;ctx.fillText(num(i),bx,by+4);
  }
 }
 function request(){if(!queued){queued=true;requestAnimationFrame(draw)}}
 let start;
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,[e.clientX,e.clientY]);start=fingers.size===1?[e.clientX,e.clientY]:null};
 const dist=()=>{let [a,b]=fingers.values();return b?Math.hypot(a[0]-b[0],a[1]-b[1]):0};
 canvas.onpointermove=e=>{
  let old=fingers.get(e.pointerId);if(!old)return;
  let l=dist(),a=e.clientX-old[0],b=e.clientY-old[1];fingers.set(e.pointerId,[e.clientX,e.clientY]);
  if(start&&Math.hypot(start[0]-e.clientX,start[1]-e.clientY)>5)start=null;
  if(l||e.shiftKey||e.buttons===2){if(l)z=cl(z*dist()/l,.6,7);dx+=a/fingers.size;dy+=b/fingers.size}
  else{az+=a*.007;el=cl(el+b*.007,-1.54,1.57)}
  request()
 };
 canvas.onpointerup=e=>{
  fingers.delete(e.pointerId);if(!start)return;
  let r=canvas.getBoundingClientRect(),h=hits.find(([x,y])=>Math.hypot(x+r.left-e.clientX,y+r.top-e.clientY)<19);
  if(h)set(h[2]);start=null;
 };
 canvas.onpointercancel=canvas.onlostpointercapture=e=>fingers.delete(e.pointerId);
 canvas.oncontextmenu=e=>e.preventDefault();
 canvas.onwheel=e=>{e.preventDefault();z=cl(z*Math.exp(-e.deltaY*.001),.6,7);request()};
 list.onchange=()=>set(+list.value);
 find('enter').onclick=()=>enter(selection);
 for(let [key,a,b] of [['home',-.19,.45],['side',0,0],['top',0,1.57]])find(key).onclick=()=>{az=a;el=b;dx=dy=0;z=1;request()};
 for(let key of ['hideSkin','route'])find(key).onclick=()=>{
   const on=key==='route'?(paths=!paths):(skin=!skin);
   find(key).setAttribute('aria-pressed',String(on));request()
 };
 find('legend').innerHTML=names.map((s,i)=>'<span style="color:'+ink[i]+'">━ '+s+'</span>').join(' ');
 window.addEventListener('resize',request);
 return id=>{active=id;panel.hidden=false;set(id)};
}
