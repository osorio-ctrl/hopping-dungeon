// Read-only match replays. 60 Hz simulation, snapshots every five steps.
(()=>{
 const {sin,cos,min,max,round,PI}=Math;
 let archive,dialog,raf,active=0,time=0,speed=1,playing=true,previous;
 const places=[['V0030','Panadería de los muelles'],['V0036','Obrador de Londres alto'],['V0064','Panadería de la Ribera']];
 function open(index=0,trial=null){
  if(!dialog)setup();
  active=Number(index);time=0;playing=true;
  if(!dialog.open)dialog.showModal();
  const row=V7Food.recipes[active];
  const $=k=>dialog.querySelector('[data-'+k+']');
  $('mode').value=row[4]>=11?'throw':'eat';
  $('effect').value='';$('query').value='';
  dialog.filterRows(active);dialog.trial=trial;dialog.last=null;
  archive??=new Response(new Blob([Uint8Array.from(atob(V7Tracks),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  archive.then(data=>{
   if(!dialog.open)return;
   dialog.record=data;
   previous=performance.now();cancelAnimationFrame(raf);frame(previous)
  }).catch(e=>{$('status').textContent='No se pudo leer la grabación. '+e.message});
 }
 function setup(){
  dialog=document.createElement('dialog');
  dialog.className='v7Replay';
  dialog.innerHTML=`<style>
  dialog.v7Replay{position:fixed;inset:0;margin:auto;width:min(840px,94vw);max-height:94dvh;overflow:auto;border:1px solid #476064;background:#0e252b;color:#f8f0da;border-radius:18px;padding:18px;box-sizing:border-box;font:14px/1.45 system-ui;box-shadow:0 20px 90px #0014169c;pointer-events:auto;text-align:left}
  .v7Replay::backdrop{background:#041519cb}.v7Replay b{font:24px Georgia;color:#fff2d8}
  .v7Replay div{display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin:7px 0}
  .v7Replay :is(button,input,select){display:inline-block;position:static;box-sizing:border-box;width:auto;height:auto;min-width:0;max-width:100%;border-radius:7px;padding:8px;border:1px solid #ffffff35;font:inherit;color:inherit;background:#18383e;pointer-events:auto;cursor:pointer;transform:none}
  .v7Replay option{background:#193a40}.v7Replay [data-list],.v7Replay [data-time],.v7Replay [data-query]{flex:1}
  .v7Replay [data-play]{color:#12292a;background:#f4cd86}.v7Replay [data-time]{padding:0;accent-color:#f8ce83}
  .v7Replay canvas{display:block;position:static;inset:auto;width:100%;height:auto;border-radius:12px;background:#173d46}
  .v7Replay small{color:#b5d1ca;letter-spacing:.04em}.v7Replay [data-effects]{color:#f4d799}
  </style><div><b>Recetario del Errante</b><small>V7　/　REPETICIONES</small><button style="margin-left:auto" data-close>Cerrar</button></div>
  <div><select aria-label="Acción" data-mode><option value="">Todo</option><option value="eat">Comer</option><option value="throw">Lanzar</option></select>
  <select aria-label="Efecto principal" data-effect><option value="">Todos los efectos</option></select>
  <input type="search" data-query placeholder="País o plato" aria-label="País o plato"></div>
  <div><button data-prev aria-label="Anterior">‹</button><select aria-label="Receta grabada" data-list></select><button data-next aria-label="Siguiente">›</button><small data-count></small></div>
  <canvas width="920" height="350"></canvas>
  <div><button data-play>Pausa</button><button data-restart>Reiniciar</button><input data-time aria-label="Tiempo" type="range" min="0" max="4.5" step=".01" value="0"><small data-clock></small><select aria-label="Velocidad" data-speed><option value=".5">0,5×</option><option value="1" selected>1×</option><option value="2">2×</option></select></div>
  <div data-status>Abriendo grabaciones…</div><div data-effects></div>
  <small>Simulación grabada a 60 Hz · <span data-quality>Receta óptima sin extras</span> · Vista lateral ilustrada. No consume tu inventario.</small>`;
  document.body.append(dialog);
  const $=k=>dialog.querySelector('[data-'+k+']');
  for(const [i,name] of V7Food.powers.entries())$('effect').add(new Option(name,i));
  const norm=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  dialog.filterRows=want=>{
   const list=$('list'),q=norm($('query').value),mode=$('mode').value;
   list.replaceChildren();
   V7Food.recipes.forEach(([c,t,,,id],i)=>{
    if(mode&&(id>=11?'throw':'eat')!==mode||$('effect').value&&+$('effect').value!==id||!norm(c+' '+t).includes(q))return;
    list.add(new Option(c+' · '+t,i));
   });
   if(want!=null)list.value=want;
   $('count').textContent=list.length+' / '+V7Food.recipes.length;
   list.onchange();
  };
  $('list').onchange=()=>{active=$('list').length?+$('list').value:-1;time=0;playing=true;dialog.last=null;dialog.trial=null};
  $('query').oninput=$('mode').onchange=()=>dialog.filterRows();
  $('effect').onchange=()=>{if($('effect').value)$('mode').value=+$('effect').value>=11?'throw':'eat';dialog.filterRows()};
  $('mode').onchange=()=>{$('effect').value='';dialog.filterRows()};
  for(let d of [-1,1])$(d<0?'prev':'next').onclick=()=>{const l=$('list');if(l.length){l.selectedIndex=(l.selectedIndex+d+l.length)%l.length;l.onchange()}};
  $('play').onclick=()=>playing=!playing;
  $('time').oninput=()=>{time=+$('time').value;playing=false};
  $('restart').onclick=()=>{time=0;playing=true};
  $('speed').onchange=()=>speed=+$('speed').value;
  $('close').onclick=()=>dialog.close();
  dialog.onclose=()=>cancelAnimationFrame(raf);
  for(const event of ['keydown','keyup','pointerdown','wheel','touchstart'])dialog.addEventListener(event,e=>e.stopPropagation());
  dialog.refs=$;
 }
 function frame(now){
  if(!dialog.open)return;
  const $=dialog.refs,g=dialog.querySelector('canvas').getContext('2d'),data=dialog.record;
  if(playing)time=(time+min(.075,(now-previous)/1000)*speed)%4.5;
  previous=now;
  raf=requestAnimationFrame(frame);
  const key=active+'/'+round(time*60)+'/'+playing;
  if(dialog.last===key)return;
  dialog.last=key;
  $('time').value=time;$('clock').textContent=time.toFixed(1)+' / 4,5 s';$('play').textContent=playing?'Pausa':'Reproducir';
  if(active<0){g.clearRect(0,0,920,350);$('status').textContent='Sin coincidencias';$('effects').textContent='';return}
  const r=V7Food.recipes[active],id=r[4],track=dialog.trial?.frames||data.captures[active],n=time*12|0,a=track[n],b=track[n+1]||a;
  if(data.names[active]!==r[1])throw Error('Grabación desactualizada');
  const v=i=>a[i]+(b[i]-a[i])*(time*12-n);
  const text=(str,x,y,c='#ffedc8',font='bold 20px system-ui')=>{g.font=font;g.fillStyle=c;g.fillText(str,x,y)};
  const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(round(x),round(y),Math.ceil(w),Math.ceil(h))};
  const col=c=>'#'+(c>>>0).toString(16).padStart(6,'0');
  const sea=id===1||id>=11,t=max(0,time-.65),ground=277;
  const grad=g.createLinearGradient(0,0,0,350);
  grad.addColorStop(0,'#10252f');grad.addColorStop(1,sea?'#237485':'#466e6a');
  rect(0,0,920,350,grad);
  for(let i=0;i<46;i++){
   const y=124+round(sin(i*.82)*17)*3;
   rect(i*20,y,21,290,sea?'#194454':'#23464a');
   if(!sea)for(let j=0;j<3;j++)rect(i*20+6,y+12+j*24,5,9,(i+j)%4?'#2c5253':'#947753');
  }
  rect(0,ground,920,73,sea?'#11647b':'#536760');
  for(let i=-1;i<26;i++){
   rect(i*40,ground+(sea?sin(i*4+time*5)*3:0),39,6,sea?'#77dfdc':'#91a493');
   if(!sea)rect(i*40+17,ground+8,39,9,'#415252')
  }
  function sprite(arr,x,y,k,angle=0){
   g.save();g.translate(x,y);g.rotate(angle);
   for(const [u,w,c] of arr)rect(u*k,-w*k,k+.45,k+.45,col(c));
   g.restore();
  }
  const x=124+v(0)*.196,y=ground-v(1)*.222+(id===1?14:0);
  if(id===10&&t)rect(117,ground-6,x-117,5,'#80dbed');
  rect(x-30,ground+1,66,6,'#102c33');
  sprite(data.player,x,y,3.7,id===1?1.12:0);
  if(t&&[0,3,4,8,9,10].includes(id)){
   for(let j=0;j<16;j++){
    const a=j*PI/8+time;
    rect(x+cos(a)*55,y-51+sin(a)*65,6,6,id===9?'#fddd8e':'#9bf3db');
   }
  }
  if(id>=11){
   const hit=a[7]>=11||a[10],u=568+(a[7]===13?max(0,sin(time*5))*52:a[7]===12?0:sin(time*4)*13);
   sprite(data.orca,795,256,5);sprite(data.orca,u,253,6,a[7]===14?sin(t*8)*.28:0);
   if(hit){
    const color=['#ffb097','#ffe498','#daafff','#b8bad8','#acf5ff','#ff8d46'][id-11];
    text(V7Food.powers[id].toUpperCase(),u-55,135,color);
    for(let j=0;j<15;j++){
     let dx=(j*23%130)-65,dy=(time*120+j*11)%75;
     if(id===15){dx=sin(j*3+round(time*9))*14;dy=j*12}
     if(id===14){dx=23+j*3;dy=6}
     rect(u+dx,222-dy,id===15?17:7,id===16?22:8,color);
    }
    if(id===13&&a[9])text('−'+a[9]+' vóxeles',710,169,'#ffd0ae');
   }
  }else if(id===5||id===7||id===6){
   rect(686,139,12,138,'#996742');rect(655,136,72,75,'#efe0aa');rect(670,151,42,45,'#b65035');
   if(id!==6){
    g.save();g.translate(x+22,y-53);g.rotate(-1.1+1.35*Math.sin(Math.min(1,(t%1.35)*1.8)*PI));
    rect(0,-6,118*v(2)/100,13,'#d8eef3');rect(14,-23,9,46,'#ffca64');g.restore();
   }
   if(id!==5&&t){const pos=min(650,156+(t%1.23)*390*v(3)/100);rect(pos,169,44,4,'#ffe4b6');rect(pos+39,165,9,12,'#e6f4f6')}
  }
  if(!t||a[5]>=0){
   const px=a[5]<0?x+57:124+a[5]*.445,py=a[5]<0?y-65:ground-a[6]*.38;
   V7Kitchen.serving(r,(u,w,z,dx,dy,dz,c)=>rect(px+u*44,py-w*44+z*13,dx*44,dy*44,col(c)));
  }
  text(id>=11?'LANZAR':'COMER',26,36,'#90d8cb','bold 17px system-ui');
  text(r[1],26,72,'#fff0d2','bold 28px Georgia');
  const metric=[a[4]+' vóxeles heridos',(v(0)/100).toFixed(1)+' m',(v(0)/100).toFixed(1)+' m',...Array(2).fill((v(1)/100).toFixed(2)+' m de altura'),'Espada ×'+(v(2)/100).toFixed(2),'Flecha ×'+(v(3)/100).toFixed(2),'Espada ×'+(v(2)/100).toFixed(2)+' · Flecha ×'+(v(3)/100).toFixed(2),(v(1)/100).toFixed(2)+' m de altura','Reducción '+a[11]+' %',(v(0)/100).toFixed(2)+' m','Impacto · '+a[8]+' vóxeles','Movimiento suspendido','Daño al rival · '+a[9]+' vóxeles','Pierde el objetivo','Rayo · '+a[8]+' vóxeles','Fuego · '+a[8]+' vóxeles'][id];
  text(!t?'Antes del efecto':id>=11&&a[5]>=0?'En vuelo':metric,24,332);
  $('status').textContent=r[0]+' · '+r[1]+' · '+V7Food.tech[r[2]];
  const plate=dialog.trial?.plate;
  $('quality').textContent=plate?'Tu preparación · '+round(100*plate.quality)+' % · '+[...plate.keys].map(k=>V7Food.pantry[k][0]).join(', '):'Receta óptima sin extras';
  $('effects').textContent=(plate||V7Kitchen.result(r,'',1)).effects.map(V7Kitchen.effectText).join('   /   ');
 }
 globalThis.V7Replay={open,places};
})();
