const icons={house:'M2 11L12 3L22 11M5 9V21H19V9M10 21V14H14V21',cube:'M3 7L12 2L21 7V17L12 22L3 17Z M3 7L12 12L21 7M12 12V22',chair:'M6 14V4Q12 1 18 4V14M3 12V17H21V12M7 17V21M17 17V21M6 13H18',map:'M2 5L8 3L16 6L22 4V19L16 21L8 18L2 20ZM8 3V18M16 6V21',save:'M12 3V15M7 10L12 15L17 10M4 15V20H20V15',search:'M17 10A7 7 0 1 1 3 10A7 7 0 0 1 17 10M15 15L21 21',fit:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15M9 12H15M12 9V15',door:'M4 20H20M6 20V5H18V20M10 20V9H15V20M12 15H12.1',minus:'M5 12H19',plus:'M5 12H19M12 5V19',mesh:'M3 3H21V21H3ZM3 9H21M3 15H21M9 3V21M15 3V21',top:'M3 3H21V21H3ZM3 14H9V3M15 21V12H21',rotate:'M4 9A9 9 0 1 1 4 16M4 3V9H10',person:'M9 5A3 3 0 1 0 15 5A3 3 0 1 0 9 5M5 14L10 10H14L19 14M10 10V15L7 21M14 10V15L17 21',moon:'M20 14A9 9 0 1 1 10 3A9 9 0 0 0 20 14Z',wind:'M3 8H13A3 3 0 1 0 10 5M3 12H19A2 2 0 1 0 17 10M3 16H14A3 3 0 1 1 11 19',dice:'M3 3H21V21H3Z M7 7H8M16 16H17M12 12H12.5 M16 7H17M7 16H8',left:'M15 5L8 12L15 19',right:'M9 5L16 12L9 19',fish:'M2 12Q8 3 17 10L22 6L20 12L22 18L17 14Q8 21 2 12ZM7 11H7.5M11 8L9 5L15 7L16 9',shroom:'M2 13Q3 3 12 3T22 13Q14 15 2 13ZM10 14L8 20Q12 22 16 20L14 14M7 10L8 9M13 7L14 7M17 11H18',loaf:'M3 16C-1 10 8 4 15 5Q22 6 21 14Q21 20 5 18ZM8 7L11 11M13 6L16 10',clock:'M3 12A9 9 0 1 1 21 12A9 9 0 1 1 3 12M12 6V12L17 15',shop:'M3 10L5 4H19L21 10Q18 15 15 10Q12 14 9 10Q6 14 3 10M5 12V20H19V12M9 20V14H13V20',tower:'M5 21H19M7 21V9L12 4L17 9V21M10 21V14Q12 11 14 14V21M12 2V5M4 21V13M20 21V13'}
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(icons[k]||icons.cube)+'"/></svg>'
document.querySelectorAll('[data-i]').forEach(b=>{b.insertAdjacentHTML('afterbegin',icon(b.dataset.i));if(b.title)b.setAttribute('aria-label',b.title)})
const features=['V0302','C0004','V0030','V0943','V0843','V0891','V0019',...['Cafetería','Tienda de moda','Casa con jardín','Mercado de algas','Librería','Tienda de animales','Taller de bicicletas','Casa de ricos','Vivero','Teatro','Invernaderos','Hospital'].map(t=>INDEX.find(p=>p[1]===t)?.[0])]
const order=[...new Set([...features.map(id=>INDEX.findIndex(p=>p[0]===id)).filter(i=>i>=0),...INDEX.keys()])]
const deco={bridge:'Puente de las mareas',wheel:'Noria del estuario',bike:'Bicicleta',car:'Automóvil de vapor',kettle:'Tetera de cobre',pie:'Tarta de frutos',hat:'Sombrero de copa',camera:'Cámara',fruit:'Manzana',carrot:'Zanahoria',lens:'Catalejo',fish:'Trucha del mercado',shroom0:'Seta escarlata',loaf0:'Hogaza dorada',mug:'Taza de la casa',gear:'Engranaje',book:'Pila de libros',paw:'Huella',coat:'Abrigo de paño',clock:'Esfera del reloj',algas:'Algas',bottle:'Frasco de botica',lantern:'Farol de latón',curtains:'Cortinas',awning0:'Toldo de lona',rug:'Alfombra',flor0:'Jardinera',topiary0:'Arbusto en maceta',market:'Puesto de mercado',chimney:'Chimenea',spire:'Aguja',rose:'Rosetón',fence:'Verja',window2:'Ventana con arco',door:'Puerta de entrada',barrel:'Barril',crate:'Cajón de fruta',tileSign:'Pizarra de acera'}
const vendors=new Map()
INDEX.forEach((t,i)=>{if(t[4]){deco['sign:'+t[4]]=t[4];vendors.set('sign:'+t[4],i)}})
let list=[],limit=65,refMap={},seen=new Set()
const plain=s=>String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,'')
const opt=(arr,sel)=>arr.map(([v,t])=>'<option value="'+v+'" '+(String(v)===String(sel)?'selected':'')+'>'+t+'</option>').join('')
function choices(){
 $('category').innerHTML=opt(mode===2?[['','Todas las piezas'],['here','En este edificio'],['sign','Rótulos de comercios'],['landmarks','Hitos de Londres'],['decor','Fachadas y calle'],...[...new Set(Object.values(inv).map(t=>t[4]))].sort().map(t=>[t,t])]:[['','Todos los edificios'],...['Comercio','Residencial','Neogótico','Industrial','Cívico'].map(t=>[t,t]),...Array.from(new Set(INDEX.map(t=>t[2]))).sort().map(t=>[t,t])],'')
 $('search').value=''
}
function filter(){
 let type=$('category').value,s=plain($('search').value).trim()
 list=mode===2?[...Object.keys(deco),...Object.keys(inv)].filter(t=>(!type||(type==='here'?seen.has(assets[t]||t):type==='sign'?vendors.has(t):type==='landmarks'?['bridge','wheel'].includes(t):type==='decor'?t in deco&&!vendors.has(t):inv[t]?.[4]===type))&&plain((deco[t]||t)+' '+(inv[t]?.[4]||'')).includes(s)):order.filter(i=>{let a=INDEX[i];return(!type||type===a[3]||type===a[2])&&plain(a.slice(0,5).join(' ')).includes(s)})
 limit=60;$('list').scrollTop=0;showList()
}
function showList(){
 $('counter').textContent=list.length.toLocaleString('es-ES')+' / '+(mode===2?Object.keys(inv).length+Object.keys(deco).length:INDEX.length)
 $('list').innerHTML=list.slice(0,limit).map((v,i)=>{
 const o=mode===2,a=o?null:INDEX[v],c=o?'#8c5631':'#'+a[5][0],ic=o?'cube':a[1]==='Torre del reloj'?'clock':a[3]==='Neogótico'?'tower':a[14]?a[14].replace(/\d/g,''):'house'
 const t=o?deco[v]||v:a[1],sub=o?inv[v]?.[4]||'Ornamento':a[0]+' · '+(a[4]||a[2])
 return '<button data-n="'+i+'" class="row '+(v===(o?piece:idx)?'active':'')+'"><span class="thumb" style="color:'+c+'">'+icon(icons[ic]?ic:'shop')+'</span><span><b>'+t+'</b><small>'+sub+'</small></span></button>'
 }).join('')||'<p>Sin coincidencias</p>'
}
function refreshPanel(){
 const p=selected,interior=mode===1,obj=mode===2
 $('headline').style.color=night?'#fff4dc':'';$('caption').style.color=night?'#f6be81':''
 $('headline').style.textShadow=night?'none':''
 $('caption').textContent=obj?'Colección de piezas':p[0]+'  /  '+p[3]
 $('title').textContent=obj?deco[piece]||piece:p[1]
 $('subtitle').textContent=obj?vendors.has(piece)?INDEX[vendors.get(piece)][1]:'Escala local de 4,3 cm':p[2]
 $('sign').hidden=obj?!vendors.has(piece):!p[4]
 $('sign').textContent=obj?'Ir a la tienda':'Aislar rótulo  ↗'
 $('sign').onclick=async()=>{if(obj){await select(vendors.get(piece),0);entrance()}else{await select(idx,2,'sign:'+p[4]);$('category').value='sign';filter()}}
 $('heading').textContent=obj?'Piezas':'Edificios'
 $('stamp').textContent=obj?(inv[piece]?'Material':'Colección'):p[4]?'Especialidad':'Ficha del inmueble'
 $('name').textContent=obj?vendors.has(piece)?'Rótulo de '+INDEX[vendors.get(piece)][0]:inv[piece]?.[4]||(['bridge','wheel'].includes(piece)?'Hitos de Londres':'Ornamento'):p[4]||p[1]
 $('usage').textContent=obj?(inv[piece]?inv[piece][0].toLocaleString('es')+' unidades en V7':'Detalle arquitectónico'):interior?items.length+' ambientes · '+p[9]+' objetos en el edificio':p[2]
 $('swatch').innerHTML=p[5].map(c=>'<i title="#'+c+'" style="background:#'+c+'"></i>').join('')
 let dims=obj?objectSize(piece):[]
 const stats=obj?dims.map((v,i)=>[['Ancho','Alto','Fondo'][i],Number(v.toFixed(2))+' m']):[['Huella',Math.round(p[7])+' m²'],['Altura',p[6]+' m'],['Plantas',p[8]]]
 $('stats').innerHTML=stats.map(([q,v])=>'<div><b>'+v+'</b><small>'+q+'</small></div>').join('')
 $('face').hidden=obj;$('details').hidden=$('tools').hidden=!interior
 if(interior){
 const stored=rec[3][floor][1][1]?.[5].length||0
 if(!stored&&storage){storage=false;inspectModel();return}
 $('stored').hidden=!stored;$('stored').classList.toggle('on',storage)
 $('stored').textContent=storage?'Volver al mobiliario':'Contenido guardado ('+stored+')'
 if(storage)$('usage').textContent='Solo objetos guardados en esta planta · Doble clic para aislar'
 $('floor').innerHTML=opt(Array.from({length:p[8]},(_,i)=>[i,i?'Piso '+(i+1):'Planta baja']),floor)
 $('room').innerHTML=opt([[-1,'Ambientes'],...items.map(([v],i)=>[i,v+' · '+(i+1)])],-1)
 }
 $('toggle').textContent=obj?'Ver piezas':interior?'Plantas y catálogo':'Ver edificios'
 showList()
}
async function select(i,tab=mode,obj=piece,target=null){
 if(tab===2&&vendors.has(obj))i=vendors.get(obj)
 const n=++request,old=mode
 if(!rec||i!==idx){
 const tmp=await unpack(PACK[i]);if(n!==request)return
 rec=tmp;idx=i;selected=INDEX[i];floor=0;storage=false
 seen=new Set(tmp[3].flatMap(f=>f.flatMap(l=>l.flatMap(g=>g[5].map(o=>o[0])))))
 }
 mode=tab;piece=obj;canvas.style.opacity=1;instance=target
 if(selected[4])seen.add('sign:'+selected[4])
 if(mode===2&&vendors.has(piece)){
  let place=rec
  if(n!==request)return
  let sign=place[1].flatMap(g=>g[5]).find(r=>r[0]===piece)
  instance=[piece,0,0,0,...sign.slice(4,7).map(i=>i*unit)]
 }
 $('help').innerHTML='Arrastra para girar · Rueda para ampliar<br>Botón derecho para desplazar · '+(mode===1?'Doble clic sobre una pieza para aislarla':'Doble clic para centrar')
 if(mode===2&&(obj==='bridge'||obj==='wheel'))$('help').innerHTML+=' · Hito independiente del atlas'
 if(old!==tab&&(old===2||mode===2)||!list.length){choices();filter()}
 ;[...$('tabs').children].forEach((b,i)=>b.classList.toggle('on',i===tab))
 inspectModel();home();$('load').hidden=true
}
function choose(v){
 if(v===undefined)return
 $('stage').nextElementSibling.nextElementSibling.classList.remove('open')
 return mode===2?select(idx,mode,v):select(v)
}
$('list').onclick=e=>{let b=e.target.closest('button');if(b)choose(list[+b.dataset.n])}
$('list').onscroll=()=>{let l=$('list');if(l.scrollTop+l.clientHeight>=l.scrollHeight-120&&limit<list.length){limit+=80;showList()}}
$('search').oninput=$('category').onchange=filter
$('search').onkeydown=e=>{if(e.key==='Enter')choose(list[0])}
;[...$('tabs').children].forEach((b,i)=>b.onclick=()=>select(idx,i))
$('floor').onchange=e=>{floor=+e.target.value;inspectModel();home()}
$('room').onchange=e=>{+e.target.value===-1?home():goRoom(+e.target.value);document.querySelector('aside').classList.remove('open')}
$('wall').onclick=()=>{cut=(cut+1)%3;$('wall').textContent=['Muros completos','Muros en corte','Sin muros'][cut];update(true)}
$('furn').onclick=async()=>{await select(idx,2,Object.keys(inv).find(k=>seen.has(assets[k]))||'Silla');$('category').value='here';filter()}
$('more').onclick=()=>{size=Math.max(.19,size*.7);update()};$('less').onclick=()=>{size=Math.min(200,size*1.4);update()}
$('face').onclick=async()=>{if(mode===1)await select(idx,0);entrance()}
$('reset').onclick=home;canvas.ondblclick=pickObject
$('stored').onclick=()=>{storage=!storage;inspectModel()}
$('top').onclick=()=>{yaw=0;pitch=pi*.499;fit();update(true)}
$('download').onclick=saveOBJ
$('ref').onclick=()=>{refOn=!refOn;$('ref').classList.toggle('on',refOn);inspectModel();if(mode===2)home()}
$('sun').onclick=()=>{night=1-night;$('sun').classList.toggle('on',!!night);refreshPanel();update()}
$('rotate').onclick=()=>{rotating=!rotating;$('rotate').classList.toggle('on',rotating)}
$('cloth').onclick=()=>{wind=1-wind;$('cloth').classList.toggle('on',!!wind);update()}
$('mesh').onclick=()=>{edge=1-edge;$('mesh').classList.toggle('on',!!edge);update()}
$('random').onclick=()=>choose(list[Math.floor(Math.random()*list.length)])
$('toggle').onclick=()=>document.querySelector('aside').classList.toggle('open')
function offsetList(delta){let i=list.indexOf(mode===2?piece:idx);choose(list[(i+delta+list.length)%list.length])}
$('prev').onclick=()=>offsetList(-1);$('next').onclick=()=>offsetList(1)
window.addEventListener('keydown',e=>{if(e.key==='Escape'){$('back').click();document.querySelector('aside').classList.remove('open')}if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT')return;if(e.key==='ArrowRight')offsetList(1);if(e.key==='ArrowLeft')offsetList(-1)})
const idLookup=new Map(INDEX.map((p,i)=>[p[0],i]))
let frameId=''
setInterval(()=>{
 if($('atlasWrap').hidden)return
 let doc=$('atlasFrame').contentDocument
 if(!doc)return
 let by=id=>doc.getElementById(id),studio=by('studio'),val='',interior=false
 if(studio&&!studio.hidden){
 let sub=studio.contentDocument
 if(sub?.getElementById('source6')?.hidden===false)val=sub.getElementById('from6')?.textContent||''
 interior=true
 }else if(by('lab7')?.getClientRects().length){
 val=by('select7')?.selectedOptions[0]?.textContent||by('title7')?.textContent||''
 }else if(by('building6')?.getClientRects().length)val=by('building6').value
 else if(by('detail')?.getClientRects().length)val=by('detail').querySelector('.over')?.textContent||''
 frameId=val.split(/[\s·,]+/).find(t=>idLookup.has(t))||''
 $('linkModel').hidden=!frameId;$('atlasName').hidden=!!frameId&&innerWidth<680
 $('linkModel').textContent='Ver '+frameId+' en vóxeles'
 $('linkModel').onclick=()=>{if(!frameId)return;$('back').click();select(idLookup.get(frameId),interior?1:0).then(()=>{choices();filter()})}
},400)
$('atlas').onclick=async()=>{
 rotating=false;$('rotate').classList.remove('on');$('linkModel').hidden=true;$('atlasWrap').hidden=false;
 if(!$('atlasFrame').hasAttribute('srcdoc')){
 let bytes=Uint8Array.from(atob(ATLAS),c=>c.charCodeAt(0))
 let html=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).blob()
 if(!$('atlasWrap').hidden)$('atlasFrame').srcdoc=await html.text()
 }}
$('back').onclick=()=>{$('atlasWrap').hidden=true;$('atlasFrame').removeAttribute('srcdoc')}
let lastKey=0;setInterval(()=>{if(size===lastKey)return;lastKey=size;let m=2*size/canvas.clientHeight;let v=[.01,.02,.05,.1,.2,.5,1,2,5,10,20,50,100].filter(t=>t/m<=95).pop()||.01;$('bar').style.width=v/m+'px';$('meters').textContent=v>=1?v+' m':Math.round(v*100)+' cm'},150)
async function init(){
 ;[lib,inv,assets]=await unpack(LIB);errante=await unpack(REF)
 const id=location.hash.slice(1)
 await select(Math.max(0,INDEX.findIndex(p=>p[0]===(id||'C0004'))),0)
 if(Object.hasOwn(deco,id)||Object.hasOwn(inv,id))await select(idx,2,id)
 if(id==='atlas')$('atlas').click()
}
init().catch(e=>{$('load').textContent='No se pudo abrir la colección. '+e.message})
