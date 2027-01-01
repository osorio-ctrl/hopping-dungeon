// V7 cabinet contact sheet. The main scene and cards share model assembly,
// camera fitting and the CPU rasterizer. No separate thumbnail assets.
globalThis.V7Gallery=(()=>{
 const $=id=>document.getElementById(id)
 const labels={all:'Todo',house:'Edificios',room:'Interiores',item:'Objetos',trim:'Arquitectura',sign:'Rótulos',raw:'Ingredientes',dish:'Platos',text:'Inscripciones'}
 const extra={surrey:'Templo de Londres',surreyGarden:'Jardines del templo',screen:'Pantalla',wall:'Muro',stucco:'Estuco',beam:'Viga',wood:'Madera',stone:'Piedra',iron:'Hierro',gold:'Oro',roof:'Cubierta',lamp:'Lámpara de fachada',tile:'Baldosa',flag:'Bandera',stool:'Taburete',rosca:'Rosca',trenza:'Trenza de pan',galleta:'Galleta',scarf:'Bufanda',gloves:'Guantes',skirt:'Falda',phone:'Teléfono',radio:'Radio',bolt:'Perno',binoculars:'Prismáticos'}
 const variants={window:'Ventana',awning:'Toldo',pillar:'Pilar',topiary:'Arbusto',shroom:'Seta',loaf:'Pan',flor:'Jardinera'}
 const structures=/^(door|awning|window|pillar|wall|stucco|beam|wood|stone|iron|gold|roof|lamp|tile|surrey|wheel|bridge|spire|rose|fence|chimney|market|flag|lantern)/
 const rows=[],byKey=new Map(),memo=new Map(),foodInfo=new Map()
 let group='all',matches=[],page=0,dialog,generation=0,selection=0
 const perPage=20
 const cap=s=>s[0].toUpperCase()+s.slice(1)
 function addRow(type,key,title,sub,filter,other='',index=-1){
  const row={type,key,title,sub,filter,index,search:plain([key,title,sub,filter,labels[type],other].join(' '))}
  rows.push(row);byKey.set(key,row)
 }
 function indexModels(){
  for(const i of order){
   const p=INDEX[i],label=p[4]?p[1]+' · '+p[4]:p[1],scope=(i<baseCount?'Interior de Leviathan':'Superficie del lomo')
   const terms=[...p.slice(0,5),scope].join(' ')
   addRow('house','ex:'+p[0],label,p[0]+' · '+p[2],p[3],terms,i)
   addRow('room','in:'+p[0],label,p[0]+' · '+p[8]+(p[8]===1?' planta':' plantas'),p[3],terms,i)
  }
  for(const [k,v] of Object.entries(inv))addRow('item',k,k,cap(v[4]),v[4],assets[k])
  for(const k of Object.keys(lib)){
   if(k.startsWith('obj:')&&assets[k.slice(4)]===k)continue
   const variant=k.match(/^(\w+?)(\d+)$/)
   const title=deco[k]||extra[k]||(variant&&variants[variant[1]]?variants[variant[1]]+' '+(+variant[2]+1):k.replace(/^(text|sign|obj):/,''))
   deco[k]=title
   if(k.startsWith('sign:')){
    const i=vendors.get(k),p=INDEX[i]
    addRow('sign',k,title,p?p[0]+' · '+p[1]:'Emblema',p?.[1]||'Otros',p?.[2],i)
   }else if(k.startsWith('text:')){
    const i=idLookup.get(title)??vendors.get('sign:'+title)
    addRow('text',k,title,INDEX[i]?.[1]||'Letras de fachada',INDEX[i]?.[3]||'Inscripción',INDEX[i]?.[0],i)
   }else{
    const type=structures.test(k)?'trim':'item'
    addRow(type,k,title,type==='trim'?'Detalle arquitectónico':'Complemento',variant&&variants[variant[1]]|| (type==='trim'?'Construcción':'Complementos'))
   }
  }
  const {pantry,tech,powers,recipes}=V7Food
  for(const [id,[name]] of Object.entries(pantry)){
   const key='ingredient:'+id,notes=powers[V7Kitchen.bonus[id]??Object.keys(pantry).indexOf(id)%10]
   foodInfo.set(key,{id,notes})
   addRow('raw',key,deco[key]=cap(name),cap(notes),cap(notes))
  }
  recipes.forEach((r,i)=>{
   const key='meal:'+i,[country,name,method,ingredients,a,b]=r
   const parts=[...ingredients].map(k=>pantry[k][0]).join(', '),notes=powers[a]+' · '+powers[b]
   foodInfo.set(key,{recipe:r,notes,parts})
   addRow('dish',key,deco[key]=name,country+' · '+tech[method],country,parts+' '+notes)
  })
  const featured=['ex:S0035','in:V0030','wheel','sign:Hogaza de avena','meal:8','ex:S0030','ingredient:M','Cuchillo de chef','bridge','in:V0891','ex:V0302','curtains','ingredient:f','meal:24','ex:C0004','door','Tomate','surreyGarden','in:V0705','ex:S0017']
  const priority=new Map(featured.map((k,i)=>[k,i]))
  rows.sort((a,b)=>(priority.get(a.key)??99)-(priority.get(b.key)??99))
 }
 function food(key){
  const meta=foodInfo.get(key)
  if(!meta||meta.runs)return meta
  const runs=[],low=[Infinity,Infinity,Infinity],high=low.map(n=>-n)
  function voxel(x,y,z,w,h,d,c){
   const p=[x,y,z],dim=[w,h,d]
   for(let i=0;i<3;i++){
    low[i]=Math.min(low[i],p[i]-dim[i]/2);high[i]=Math.max(high[i],p[i]+dim[i]/2)
   }
   runs.push(x,y,z,w,h,d,(c>>16&255)/255,(c>>8&255)/255,(c&255)/255,1,0,3,0,x,y,z)
  }
  if(meta.recipe)V7Kitchen.serving(meta.recipe,voxel)
  else for(const [a,b,c,n,hue] of V7Food.pantry[meta.id][2])
   voxel((a+(n-1)*.5)*.024,b*.024,c*.024,n*.024,.024,.024,parseInt(hue,16))
  meta.dims=high.map((v,j)=>v-low[j])
  for(let j=0;j<runs.length;j+=16){
   runs[j]-=(low[0]+high[0])/2;runs[j+1]-=low[1];runs[j+2]-=(low[2]+high[2])/2
  }
  meta.runs=runs
  return meta
 }
 function describe(k){
  const v=foodInfo.get(k),row=byKey.get(k)
  $('foodLinks').hidden=!v
  if(!v)return
  $('caption').textContent=v.recipe?'Recetario · '+row.filter:'Despensa'
  $('stamp').textContent=v.recipe?'Preparación':'Ingrediente extra'
  $('subtitle').textContent=row.sub
  $('name').textContent=v.recipe?V7Food.tech[v.recipe[2]]:row.title
  $('usage').textContent=v.recipe?cap(v.parts)+' · '+cap(v.notes):'Efecto al añadirlo a un plato · '+v.notes
  $('swatch').replaceChildren()
  for(const c of (v.recipe?v.recipe[3]:v.id)){
   const b=document.createElement('i');b.style.background='#'+V7Food.pantry[c][1];b.title=V7Food.pantry[c][0];$('swatch').append(b)
  }
  $('foodLinks').replaceChildren()
  function link(t,fn){const b=document.createElement('button');b.textContent=t;b.onclick=fn;$('foodLinks').append(b)}
  if(v.recipe){
   for(const c of new Set(v.recipe[3]))link(cap(V7Food.pantry[c][0]),()=>choose('ingredient:'+c))
   link('Ver repetición',()=>V7Replay.open(+k.slice(5)))
   link('Preparar en V0030',async()=>{
    await select(idLookup.get('V0030'),1)
    const kit=assembly.kitchen
    if(!kit)return
    kit.action('select',+k.slice(5))
    kitchenUI.tick(assembly,null,true)
    if(kitchenUI.panel.hidden)document.querySelector('.v7tray').click()
    const b=kit.board
    orbit=[b.x,b.y+1.1,b.z];size=5.4;pitch=.91;yaw=.3;update(true)
    document.querySelector('aside').classList.remove('open')
   })
  }else link('Ver recetas con '+row.title.toLowerCase(),()=>open('dish',row.title))
 }
 // Never await during assembly. The borrowed viewer variables are restored
 // before yielding, including on invalid data or a failed thumbnail.
 function geometry(row,record){
  const save=[batch,mode,rec,selected,floor,storage,piece,instance,pins,items,pickTargets,room,colors,center,radius,front,refOn,count]
  try{
   batch=[];floor=0;storage=false;refOn=false;instance=null
   mode=row.type==='house'?0:row.type==='room'?1:2
   selected=INDEX[row.index]||INDEX[0];rec=record;piece=row.key
   if(mode===2&&row.type==='sign'&&record){
    const sign=record[1].flatMap(g=>g[5]).find(o=>o[0]===piece)
    if(sign)instance=[piece,0,0,0,...sign.slice(4,7).map(i=>i*unit)]
   }
   composeScene()
   const az=front+(mode===2?.47:.55),el=mode===1?1.02:row.type==='dish'?.72:mode===2?.4:.43
   const [at,span]=frameScene(batch,center,az,el,1.6,1.14)
   batch.length-=16
   return {data:batch,at,az,el,span,type:mode}
  }finally{
   ;[batch,mode,rec,selected,floor,storage,piece,instance,pins,items,pickTargets,room,colors,center,radius,front,refOn,count]=save
  }
 }
 async function renderCard(row,canvas){
  const ctx=canvas.getContext('2d')
  let image=memo.get(row.key)
  if(!image){
   const record=row.index>=0&&row.type!=='text'?await modelo(row.index):null
   const g=geometry(row,record)
   if(!g.data.length||!Number.isFinite(g.span)||g.span<=0)throw Error('Geometría vacía')
   image=ctx.createImageData(320,200)
   projectVoxels(g.data,image,new Float32Array(64000),g.type,g.at,g.az,g.el,g.span,axes(g.az-.9,.89)[2],1,1,0,0,null)
   if(memo.size>=72)memo.delete(memo.keys().next().value)
   memo.set(row.key,image)
  }
  ctx.putImageData(image,0,0)
  canvas.dataset.ready='1'
 }
 let observer
 function sidebar(){
  observer?.disconnect()
  if(!window.IntersectionObserver)return
  observer=new IntersectionObserver(entries=>{
   for(const {target,isIntersecting} of entries){
    if(!isIntersecting)continue
    observer.unobserve(target)
    const row=byKey.get(target.dataset.preview)
    if(!row)continue
    const canvas=document.createElement('canvas')
    canvas.width=320;canvas.height=200
    renderCard(row,canvas).then(()=>{if(target.isConnected)target.replaceChildren(canvas)}).catch(()=>{})
   }
  },{root:$('list')})
  for(const el of $('list').querySelectorAll('.thumb'))observer.observe(el)
 }
 function filterRows(){
  const value=$('gFilter').value,words=plain($('gQuery').value).trim().split(/\s+/)
  matches=rows.filter(r=>(group==='all'||group===r.type)&&(!value||r.filter===value||INDEX[r.index]?.[1]===value||group==='house'&&INDEX[r.index][2]===value||group==='room'&&INDEX[r.index][2]===value)&&words.every(q=>r.search.includes(q)))
  page=0;paintGrid()
 }
 function switchGroup(key,search=''){
  group=key
  for(const b of $('gTabs').children)b.setAttribute('aria-pressed',String(b.dataset.key===key))
  const filters=new Set(rows.filter(r=>r.type===key).map(r=>r.filter))
  const loc=group==='house'||group==='room'
  if(loc)for(const p of INDEX){filters.add(p[1]);filters.add(p[2])}
  const drop=$('gFilter')
  drop.replaceChildren(new Option(loc?'Tipo o barrio':key==='dish'?'Todos los países':key==='raw'?'Todos los efectos':'Todas las categorías',''))
  for(const t of [...filters].sort((a,b)=>a.localeCompare(b,'es')))drop.add(new Option(t,t))
  drop.hidden=filters.size<2
  $('gQuery').value=search;filterRows()
 }
 const currentKey=()=>mode===2?piece:(mode===1?'in:':'ex:')+selected[0]
 async function show(row){
  const ticket=++selection
  try{
   $('gMessage').textContent='Abriendo '+row.title+'…'
   if(row.type==='house'||row.type==='room'){
    await select(row.index,row.type==='room'?1:0)
   }else await select(idx,2,row.key)
   if(ticket!==selection)return
   if(mode===2){
    $('category').value=({raw:'raw',dish:'dishes',sign:'sign'})[row.type]||''
    $('search').value='';filter()
   }
   document.querySelector('aside').classList.remove('open')
   dialog.close();update(true)
  }catch(e){$('gMessage').textContent='No se pudo abrir '+row.title+' · '+e.message}
 }
 async function paintGrid(){
  const version=++generation,grid=$('gGrid'),start=page*perPage
  const section=matches.slice(start,start+perPage)
  const total=Math.max(1,Math.ceil(matches.length/perPage))
  $('gMessage').textContent=matches.length?(start+1)+'–'+(start+section.length)+' de '+matches.length.toLocaleString('es-ES'):'Sin coincidencias'
  $('gPrev').disabled=!page;$('gNext').disabled=page>=total-1
  $('gPage').value=page+1;$('gPage').max=total;$('gMax').textContent='/ '+total
  grid.replaceChildren();grid.scrollTop=0
  if(!section.length){
   const reset=document.createElement('button');reset.textContent='Limpiar filtros';reset.onclick=()=>switchGroup('all');grid.append(reset)
  }
  const work=[]
  for(const row of section){
   const card=document.createElement('button')
   card.className='gCard';card.dataset.key=row.key;card.setAttribute('aria-current',String(currentKey()===row.key))
   card.innerHTML='<div><canvas width="320" height="200" aria-hidden="true"></canvas><span></span></div><b></b><small></small>'
   card.querySelector('span').textContent=labels[row.type]
   card.querySelector('b').textContent=row.title;card.querySelector('small').textContent=row.sub
   card.title=row.title+' · '+row.sub
   card.onclick=()=>show(row)
   grid.append(card);work.push([row,card])
  }
  for(const [row,card] of work){
   if(generation!==version||!dialog.open)return
   await new Promise(resolve=>requestAnimationFrame(resolve))
   if(generation!==version||!dialog.open)return
   try{await renderCard(row,card.querySelector('canvas'))}
   catch(e){card.querySelector('span').textContent='Reintentar en 3D';card.dataset.error=e.message}
  }
 }
 function open(key,search){
  if(!dialog.open)dialog.showModal()
  if(key||!matches.length)switchGroup(key||'all',search)
  else paintGrid()
 }
 function start(){
  indexModels()
  const style=document.createElement('style')
  style.textContent=styles
  document.head.append(style)
  $('summary').insertAdjacentHTML('afterend','<div id="foodLinks" hidden></div>')
  dialog=document.createElement('dialog')
  dialog.id='catalogue'
  dialog.setAttribute('aria-labelledby','gTitle')
  dialog.innerHTML=`<section id="gHead">
   <div id="gBrand"><div><small>LEVIATHAN &nbsp; / &nbsp; V7</small><h2 id="gTitle">Catálogo de modelos</h2></div>
   <div id="gForm"><input type="search" id="gQuery" aria-label="Buscar en el catálogo" placeholder="Buscar por nombre, código, país o efecto…" autocomplete="off"><select id="gFilter" aria-label="Filtrar colección"></select></div>
   <button id="gClose" title="Volver al visor" aria-label="Cerrar catálogo" autofocus>×</button></div>
   <div id="gLabs"><select id="gVisit" aria-label="Inspeccionar un interior"><option value="">Visitar un interior…</option></select><button id="gReplay">▶ Repeticiones de comida</button><select aria-label="Cocina de prueba" id="gLocation"></select><button id="gCook">Visitar cocina →</button></div>
   <nav id="gTabs" aria-label="Colecciones"></nav></section>
   <div id="gGrid"></div>
   <footer><span id="gMessage" role="status"></span><div><button id="gPrev" aria-label="Página anterior">‹</button><input type="number" id="gPage" min="1" aria-label="Página"><span id="gMax"></span><button id="gNext" aria-label="Página siguiente">›</button></div></footer>`
  document.body.append(dialog)
  for(const id of ['V0008','V0475','V0082','V0834','V0062','V0007','V0113','V1344','V0045','V0891']){
   const p=INDEX[idLookup.get(id)]
   if(p)$('gVisit').add(new Option(p[1]+' · '+id,id))
  }
  $('gVisit').onchange=async e=>{
   const id=e.target.value;if(!id)return
   e.target.value='';floor=0;storage=false
   await show(byKey.get('in:'+id))
  }
  for(const [id,label] of V7Replay.places)$('gLocation').add(new Option(label+' · '+id,id))
  $('gReplay').onclick=()=>V7Replay.open(0)
  $('gCook').onclick=async()=>{
   const id=$('gLocation').value
   floor=0;storage=false
   await select(idLookup.get(id),1)
   const k=assembly?.kitchen
   if(!k){$('gMessage').textContent='Cocina no disponible';return}
   dialog.close();document.querySelector('aside').classList.remove('open')
   const b=k.board
   orbit=[b.x,b.y+1.1,b.z];size=5.4;pitch=.91;yaw=.3;update(true)
   kitchenUI.tick(assembly,null,true);kitchenUI.show()
  }
  for(const [key,title] of Object.entries(labels)){
   const b=document.createElement('button');b.dataset.key=key
   b.textContent=title
   b.title=title+' · '+(key==='all'?rows.length:rows.filter(r=>r.type===key).length)
   b.onclick=()=>switchGroup(key)
   $('gTabs').append(b)
  }
  $('browse').disabled=false;$('browse').onclick=()=>open()
  $('gClose').onclick=()=>dialog.close()
  $('gPrev').onclick=()=>{if(page){page--;paintGrid()}}
  $('gNext').onclick=()=>{if((page+1)*perPage<matches.length){page++;paintGrid()}}
  $('gPage').onchange=()=>{page=clamp(Math.floor(+$('gPage').value)||1,1,+$('gPage').max)-1;paintGrid()}
  $('gPage').onkeydown=e=>{if(e.key==='Enter')e.target.blur()}
  $('gQuery').oninput=$('gFilter').onchange=filterRows
  $('gQuery').onkeydown=e=>{if(e.key==='Enter'&&matches.length)show(matches[0])}
  dialog.onclose=()=>{selection++;generation++;update(true)}
  dialog.onclick=e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()}}
 }
 const styles=`
 #browse{background:#efcf91;color:#102c32;border:none;font-weight:600}
 #download{color:#faf0d8;background:transparent;border:1px solid #537074}
 #foodLinks{display:flex;gap:4px;flex-wrap:wrap}
 #foodLinks button{font-size:12px;border-color:#bfcaca;padding:7px}
 #foodLinks button:last-child{color:#fff5df;background:#194448}
 #catalogue{width:min(1170px,96vw);height:min(960px,94dvh);max-width:none;max-height:none;padding:0;overflow:hidden;color:#f6f0df;background:#071f2a;border:1px solid #38606a;border-radius:20px;box-shadow:0 20px 100px #00161f80;font:14px/1.35 "Segoe UI",system-ui,sans-serif}
 #catalogue[open]{display:flex;flex-direction:column}
 #catalogue::backdrop{background:#03131ce6;backdrop-filter:blur(7px)}
 #gLabs{display:flex;flex-wrap:wrap;gap:7px;margin-top:12px}
 #gLabs :is(button,select){padding:7px 11px;background:#173840;color:#f6e6c8;border:1px solid #426466;border-radius:7px;max-width:100%;cursor:pointer;font:13px system-ui}
 #gLabs #gReplay{color:#152e32;background:#f1ce8b}
 #gHead{padding:20px 23px 12px;border-bottom:1px solid #ffffff20}
 #gBrand,#gForm,#catalogue footer,#catalogue footer>div{display:flex;align-items:center;gap:12px}
 #gBrand{justify-content:space-between}
 #gBrand small{font:600 10px system-ui;color:#edc88c;letter-spacing:2.6px}
 #gTitle{font:normal 29px/1.15 Georgia,serif;color:#fff4dc;margin:3px 0}
 #gForm{margin-left:auto;max-width:65%;flex:1;justify-content:flex-end}
 #catalogue :is(input,select){background:#112f3a;border:1px solid #365460;color:#f4efdd;height:37px;min-width:0;border-radius:9px;padding:0 11px;font-size:13px}
 #catalogue [hidden],#foodLinks[hidden]{display:none!important}
 #catalogue :focus-visible{outline:2px solid #eec588;outline-offset:-2px}
 #catalogue input::placeholder{color:#b4cbcd}
 #catalogue input{cursor:text}
 #gQuery{width:min(100%,328px)}
 #catalogue #gFilter{max-width:42%}
 #catalogue #gClose,#catalogue footer button{width:35px;height:35px;font:24px/1 Georgia;border:1px solid #385965;flex-shrink:0}
 #gTabs{display:flex;gap:6px;overflow:auto;padding:14px 0 1px;scrollbar-width:thin;scrollbar-color:#426771 transparent}
 #gTabs button{white-space:nowrap;font-size:13px;padding:9px 13px;color:#bfd5d6;border-radius:20px;border:1px solid #32515b}
 #gTabs [aria-pressed=true]{background:#f1d198;color:#102e35;font-weight:600;border-color:transparent}
 .row .thumb{width:56px;height:40px;background:#dddccc;overflow:hidden}
 .row .thumb canvas{width:100%;height:auto;display:block}
 #gGrid{display:grid;grid-auto-rows:max-content;grid-template-columns:repeat(5,minmax(0,1fr));overflow-y:auto;padding:17px 22px 23px;align-content:start;flex:1;gap:13px;scrollbar-width:thin;scrollbar-color:#50777c transparent;overscroll-behavior:contain}
 #gGrid .gCard{display:block;min-width:0;text-align:left;border:1px solid #284955;background:#0c2a36;border-radius:12px;padding:0 0 11px;overflow:hidden}
 #gGrid .gCard:hover,#gGrid .gCard[aria-current=true]{border-color:#edc889;background:#143d46}
 .gCard div{position:relative;background:radial-gradient(ellipse at 50% 70%,#336366,#113944 72%,#10303e);isolation:isolate}
 .gCard div:after{content:"";position:absolute;bottom:4%;left:24%;width:52%;height:16%;z-index:-1;background:radial-gradient(ellipse,#03172088,transparent 70%)}
 .gCard canvas{width:100%;height:auto;aspect-ratio:1.6;display:block;touch-action:pan-y;filter:drop-shadow(0 5px 3px #00101744)}
 .gCard span{position:absolute;left:8px;top:7px;color:#dfefea;background:#041e29bb;padding:3px 6px;border-radius:5px;font-size:10px}
 .gCard b,.gCard small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 11px}
 .gCard b{font:600 14px "Segoe UI",system-ui;margin:9px 0 4px}
 .gCard small,#gMessage,#gMax{font:12px system-ui;color:#abcac9}
 #catalogue footer{border-top:1px solid #ffffff1c;justify-content:space-between;padding:10px 22px}
 #catalogue #gPage{width:57px;height:31px;text-align:center;padding:0 4px;color:#edce95}
 #catalogue button:disabled{opacity:.4}
 @media(max-width:980px){#gGrid{grid-template-columns:repeat(4,minmax(0,1fr))}}
 @media(max-width:760px){
 #catalogue{width:100vw;height:100dvh;border-radius:0;border:none}
 #gHead{padding:12px 14px 9px}#gBrand{flex-wrap:wrap;gap:7px}
 #gForm{order:3;max-width:100%;flex-basis:100%;gap:6px}
 #gQuery{flex:1}#gTitle{font-size:22px}#gTabs{padding-top:9px}
 #gGrid{grid-template-columns:repeat(3,minmax(0,1fr));padding:12px;gap:9px}
 #catalogue footer{padding:8px 14px}#catalogue footer>div{gap:6px}
 #gTabs button{padding:8px 11px;font-size:12px}
 #browse{font-size:12px}#browse svg{display:none}
 }
 @media(max-width:540px){#gGrid{grid-template-columns:repeat(2,minmax(0,1fr))}#gGrid .gCard b{font-size:13px}.brand{font-size:17px}#catalogue #gFilter{max-width:39%}#gGrid .gCard small{font-size:11px}header{gap:6px;padding:0 7px}#atlas,#browse{padding:7px 5px}}
 @media(max-width:390px){.brand svg{display:none}header .brand{font-size:16px}}
 `
 return {start,open,food,describe,sidebar,sub:key=>byKey.get(key)?.sub,searchTerm:key=>byKey.get(key)?.search||'',rows,geometry,renderCard}
})()
