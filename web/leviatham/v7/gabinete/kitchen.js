// Identical kitchen clock, inventory and prep geometry in the cabinet and game.
(()=>{
const {recipes,pantry,tech,powers}=V7Food;
const {min,max,round,floor}=Math;
const name=k=>pantry[k][0];
const bonus={f:1,s:1,S:1,b:5,h:9,c:3,e:8,r:6,i:2,g:0,M:4,E:9,j:6,L:7};
const extraPower=k=>bonus[k]??Object.keys(pantry).indexOf(k)%10;
function effectText([a,m,t]){
 const time=a===10||a>=15?'instantáneo':(a===12?min(4,min(12,t*.18)*.48).toFixed(1):a>=11?min(12,t*.18).toFixed(1):t)+' s';
 return powers[a]+' '+round(m*100)+' % · '+time;
}
function result(recipe,mix,quality){
 const [country,dish,method,keys,a,b,profile,tier]=recipe;
 const difficulty=(tier+keys.length*.35)/7;
 const rank=.62+.38*quality;
 const duration=round((31+21*difficulty+profile*1.5+(method==='H'?9:0))*rank);
 const intensity=(.56+.29*difficulty+.025*profile+(method==='F'?.05:0))*rank;
 const effects=[[a,intensity,duration],[b,.22+.045*profile,round(duration*.7)]];
 if(mix){
  const id=extraPower(mix),same=effects.find(e=>e[0]===id);
  if(same){same[1]+=rank*.09;same[2]+=round(duration*.15)}
  else effects.push([id,.31*rank,round(duration*.56)]);
 }
 return {country,dish,quality,method,keys:keys+mix,effects};
}
function serving(recipe,voxel){
 const keys=recipe[3];
 const tones=[0xe5e5db,...[0,1,2].map(j=>parseInt(pantry[keys[j%keys.length]][1],16)),0xc07e3c,0xf7bf69];
 for(const [a,b,c,n,tone] of V7Food.plates[recipe[8]])
  voxel((a+(n-1)*.5)*.039,.04+b*.039,c*.039,n*.039,.039,.039,tones[tone]);
}
function make(kit){
 const find=re=>kit.parts.find(o=>re.test(o.k)&&!o.body?.dead);
 const board=find(/Encimera|Mesa de amasado/)||find(/Tabla de corte/);
 if(!board)return null;
 // Find a clear patch of worktop, accounting for the cutting board and
 // any utensils already sitting there. Re-evaluate when starting a dish.
 function trayPosition(){
  const ca=Math.cos(board.a||0),sa=Math.sin(board.a||0);
  const u=max(0,board.w*.5-.76),v=max(0,board.d*.5-.39);
  let best=Infinity,pos=[0,0];
  for(let i=-6;i<=6;i++)for(let j=-3;j<=3;j++){
   const x=u*i/6,z=v*j/3;
   let score=x*x+z*z;
   for(const o of kit.parts){
    const b=o.body||o;
    if(b===board||o===board||b.dead||b.held||b.y<board.y+board.h-.1||b.y>board.y+board.h+.42)continue;
    const dx=b.x-board.x,dz=b.z-board.z;
    const a=(b.a||0)-(board.a||0),c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));
    const w=.8+(b.w*c+b.d*s)*.5-Math.abs(dx*ca+dz*sa-x);
    const d=.42+(b.d*c+b.w*s)*.5-Math.abs(dz*ca-dx*sa-z);
    if(w>0&&d>0)score+=100*w*d;
   }
   if(score<best){best=score;pos=[x,z]}
  }
  return pos;
 }
 const sink=find(/Grifo alto/)||find(/Grifo/),oven=find(/Horno/),hob=find(/Placa de cocción|Cocina compacta/),knife=find(/Cuchillo de chef/)||find(/Cuchillo de mesa/);
 const state=kit.store.prep??={phase:'libre',cuts:0,extra:'',id:0,elapsed:0,wash:0,dirty:false,ingredients:''};
 const recipe=()=>recipes[state.id];
 const appliance=()=>recipe()[2]==='H'?oven:recipe()[2]==='C'?null:hob||oven;
 const keys=()=>recipe()[3]+state.extra;
 const target=()=>({F:5,B:7,G:10,H:13,C:0}[recipe()[2]]+keys().length*.75);
 const cuttable=k=>!'rdzUH'.includes(k);
 const strokes=()=>[...keys()].filter(cuttable).length*2;
 function putBack(){
  if(knife&&kit.grip===knife)kit.releaseGrip();
  state.stroke=0;
 }
 let render=false;
 function action(cmd,arg){
  const s=state,stove=appliance();
  if(cmd==='select'&&s.phase==='libre'&&recipes[arg]){s.id=arg;return true}
  if(cmd==='start'&&s.phase==='libre'&&!s.dirty){
   if(recipe()[2]!=='C'&&!stove)return false;
   if(!sink||sink.body?.dead||board.body?.dead||arg&&!Object.hasOwn(pantry,arg))return false;
   if((!knife||knife.body?.dead)&&[...recipe()[3]+(arg||'')].some(cuttable))return false;
   if(kit.market&&!kit.market.pay())return false;
   Object.assign(s,{extra:arg||'',phase:'lavar',elapsed:0,wash:0,cuts:0,ingredients:'',scrub:0});
   s.tray=trayPosition();
   if(sink&&!sink.state.on)kit.use(sink);
  }else if(cmd==='cut'&&s.phase==='tabla'){
   if(knife?.body?.dead||!knife||kit.grip&&kit.grip!==knife)return false;
   if(knife&&!kit.grip&&kit.use(knife)===false)return false;
   s.cuts++;s.stroke=.25;
   if(s.cuts>=strokes())s.phase='listo';

  }else if(cmd==='heat'&&s.phase==='listo'){
   if(recipe()[2]!=='C'&&!stove)return false;
   putBack();
   if(stove&&!stove.state.on)kit.use(stove);
   s.phase=stove?'cocción':'servir';s.elapsed=0;
  }else if(cmd==='plate'&&['cocción','servir'].includes(s.phase)){
   const ratio=stove?s.elapsed/target():1;
   if(ratio<.72||ratio>1.41)return false;
   if(stove?.state.on)kit.use(stove);
   const plate=result(recipe(),s.extra,max(0,1-Math.abs(ratio-1)*2.4));
   Object.assign(s,{dirty:true,phase:'fregar',wash:0,elapsed:0,ingredients:''});
   render=true;return plate;
  }else if(cmd==='clean'&&s.dirty&&sink){
   if(!sink.state.on)kit.use(sink);
   s.scrub=1.2;
  }else if(cmd==='clear'&&s.phase!=='libre'){
   putBack();
   if(stove?.state.on)kit.use(stove);
   if(sink?.state.on)kit.use(sink);
   Object.assign(s,{dirty:true,phase:'fregar',wash:0,ingredients:''});
  }else return false;
  render=true;return true;
 }
 function tick(dt){
  const s=state,stove=appliance();
  if(s.stroke>0){s.stroke=max(0,s.stroke-dt);render=true}
  if(s.phase==='cocción'&&stove?.state.on){
   s.elapsed+=dt;
   if(s.elapsed>target()*1.41){s.phase='quemado';kit.use(stove)}
   render=true;
  }
  if(s.phase==='lavar'||s.phase==='fregar'){
   const dirty=s.phase==='fregar';
   if((!dirty||s.scrub>0)&&sink?.state.on&&kit.physics.liquid>0){
    s.wash+=dirty?min(dt,s.scrub):dt;s.scrub=max(0,(s.scrub||0)-dt);
    if(s.wash>=(dirty?2:1.35)){
     kit.use(sink);s.dirty=false;s.phase=dirty?'libre':strokes()?'tabla':'listo';
     s.ingredients=dirty?'':keys();s.wash=0;s.scrub=0;
    }
    render=true;
   }
  }
  const flag=render;render=false;return flag;
 }
 function paint(out,start){
  const s=state,station=s.phase==='cocción'||s.phase==='quemado'?appliance():s.phase==='lavar'||s.phase==='fregar'?sink:board;
  if(!station||s.phase==='libre')return;
  const ca=Math.cos(station.a||0),sa=Math.sin(station.a||0);
  const [dx,dz]=station===board?s.tray||[0,0]:[0,station===sink?-.3:station===oven?station.d*.6:0];
  const x=station.x+ca*dx-sa*dz,z=station.z+sa*dx+ca*dz;
  const y=station.y+(station===sink?.06:station===oven?station.h*.42:station.h)+.05;
  let i=start;
  const voxel=(a,b,c,w,h,d,color,m=3)=>{
   if(i+16>out.length)return;
   out.set([x+a*ca-c*sa,y+b,z+c*ca+a*sa,w,h,d,(color>>16&255)/255,(color>>8&255)/255,(color&255)/255,ca,sa,m,0,0,0,0],i);i+=16;
  };
  const wash=s.phase==='fregar';
  const food=keys(),heat=min(1,s.elapsed/target());
  if(s.phase==='servir'||s.phase==='cocción'&&heat>.72){
   serving(recipe(),voxel);
   return i;
  }
  voxel(0,0,0,1.48,.07,.74,wash?0x856143:0xeee0be);
  if(wash){voxel(0,.07,0,1.4*min(1,s.wash/2),.065,.69,0xcfe8e4);return i}
  let cuts=0,blade=0,rowOffset=0;
  for(let j=0;j<food.length;j++){
   if(cuttable(food[j]))cuts+=2;
   const split=cuttable(food[j])&&s.cuts>=cuts;
   const row=food.length>4,side=row?3:food.length;
   const offset=(j%side-(side-1)/2)*.37;
   const dz=row?j>=3?.16:-.16:0;
   if(cuttable(food[j])&&s.cuts<=cuts&&s.cuts>cuts-2){blade=offset;rowOffset=dz}
   for(const [a,b,c,n,tone] of pantry[food[j]][2]){
    const rgb=parseInt(tone,16),dye=s.phase==='quemado'?0x311e18:heat>.8&&b>2?0xbc7335:rgb;
    const piece=(start,len,dx)=>voxel((start+(len-1)*.5)*.024+offset+dx,.17+b*.024,c*.024+dz,len*.024,.024,.024,dye);
    if(!split)piece(a,n,0);
    else{
     const left=max(0,min(n,-a));
     if(left)piece(a,left,-.032);
     if(left<n)piece(a+left,n-left,.032);
    }
   }
  }
  if(s.stroke>0){
   const angle=Math.sin(12.56*s.stroke);
   voxel(blade,.43-.19*angle,rowOffset,.045,.19,.54,0xc0cccf,7);
   voxel(blade,.51-.19*angle,rowOffset+.39,.08,.11,.3,0x562d17,2)
  }
  return i;
 }
 return {get market(){return kit.market},board,sink,hob,oven,knife,state,action,tick,paint,recipe,target,strokes,appliance};
}
const css=`
.v7cook{position:fixed;z-index:160;bottom:16px;right:16px;width:min(324px,calc(100vw - 32px));padding:14px;box-sizing:border-box;background:#102a2df5;color:#f9efd4;border:1px solid #b99e6b;border-radius:15px;box-shadow:0 8px 36px #00131545;font:13px/1.45 system-ui;max-height:80vh;overflow:auto}
.v7cook strong{font:21px Georgia;color:#ffdfa2}.v7cook select,.v7cook button,.v7tray{color:inherit;background:#234448;border:1px solid #78948e;border-radius:7px;padding:7px;display:inline-block;position:static;font:inherit;max-width:100%;margin:3px 2px;cursor:pointer}
.v7cook select{width:100%}.v7cook button:hover,.v7cook .gold{color:#172d30;background:#f6d494}
.v7cook small{color:#b4d3cc;display:block}.v7cook progress{width:100%;accent-color:#e7bd71}.v7cook [hidden],.v7cook[hidden],.v7tray[hidden]{display:none!important}
.v7tray{font:13px system-ui;background:#12383c;color:#ffe3a6;position:fixed;right:18px;bottom:72px;z-index:150;pointer-events:auto}
`;
function interfaceFor(preview=false){
 const style=document.createElement('style');style.textContent=css;document.head.append(style);
 const tray=document.createElement('button'),panel=document.createElement('section');
 tray.className='v7tray';panel.className='v7cook';panel.hidden=tray.hidden=true;
 document.body.append(tray,panel);
 const bag=[];let kitchen=null,msg='',player,revision='',stamp=0;
 const countries=[...new Set(recipes.map(r=>r[0]))].sort((a,b)=>a.localeCompare(b,'es'));
 tray.onclick=()=>{panel.hidden=!panel.hidden;revision=''};
 panel.onkeydown=e=>e.stopPropagation();
 for(const el of [panel,tray])for(const evt of ['pointerdown','wheel','touchstart'])el.addEventListener(evt,e=>e.stopPropagation());
 function refresh(){
  const K=kitchen,s=K?.state,r=K?.recipe();
  const wallet=K?.market?.stock();
  const signature=[wallet?.coin,wallet?.provisions,r?.[0],r?.[1],s?.phase,bag.length,!!K].join('/');
  if(signature!==revision){
   revision=signature;panel.replaceChildren();
   function line(t,tag='div'){const e=document.createElement(tag);e.textContent=t;panel.append(e);return e}
   function button(t,fn,gold){const b=line(t,'button');if(gold)b.className='gold';b.onclick=()=>{msg='';fn();refresh()};return b}
   const close=button('×',()=>panel.hidden=true);close.style.float='right';
   line(K?'Cocina · V7':'Alforja','strong');
   const select=(rows,v,fn)=>{const el=line('','select');for(const [key,text] of rows)el.add(new Option(text,key));el.value=v;el.onchange=()=>{fn(el.value);refresh()};return el};
   const run=(cmd,arg)=>{const ok=K.action(cmd,arg);if(!ok)msg='Falta un utensilio o la preparación aún no está lista.';return ok};
   if(K){
    button('Ver repetición del efecto',()=>V7Replay.open(s.id));
    if(s.phase==='libre'){
     select(countries.map(c=>[c,c]),r[0],v=>run('select',recipes.findIndex(t=>t[0]===v)));
     select(recipes.flatMap((t,i)=>t[0]===r[0]?[[i,t[1]]]:[]),s.id,v=>run('select',+v));
    }else line(r[1]+' · '+r[0]);
    line(tech[r[2]]+' · '+[...r[3]].map(name).join(', '));
    line(powers[r[4]]+' + '+powers[r[5]],'small');
    if(s.phase==='libre'){
     const extra=select([['','Sin ingrediente extra'],...Object.keys(pantry).map(k=>[k,'+ '+name(k)+' · '+powers[extraPower(k)]])],'',()=>{});
     if(!K.sink)line('Falta un grifo en esta planta.');
     else if(!K.oven&&r[2]==='H')line('Necesitas un horno. Prueba la panadería V0030.');
     else if(!K.appliance()&&r[2]!=='C')line('Necesitas una cocina.');
     else if(wallet&&!wallet.provisions&&!wallet.coin)line('Faltan ingredientes. Consigue una corona cazando o recolectando.');
     else button(wallet?(wallet.provisions?'Usar ingredientes y lavar':'Comprar y lavar · 1 corona'):'Sacar y lavar',()=>run('start',extra.value),true);
    }
    if(s.phase==='tabla')button('Cortar',()=>run('cut'),true);
    if(s.phase==='listo')button(tech[r[2]],()=>run('heat'),true);
    if(['cocción','servir'].includes(s.phase))button('Emplatar',()=>{
     if(bag.length>=6){msg='Alforja llena';return}
     const plate=run('plate');if(plate)bag.push(plate);
    },true);
    if(s.phase==='fregar')button('Frotar con agua',()=>run('clean'),true);
    if(!['libre','fregar'].includes(s.phase))button('Descartar',()=>run('clear'));
    line('').id='prepReadout';line('','progress').id='prepTime';
   }
   for(const [i,food] of bag.entries()){
    line(food.dish+' · '+round(food.quality*100)+' %');
    line(food.effects.map(effectText).join(' / '),'small');
    const offensive=food.effects[0][0]>=11;
    const index=recipes.findIndex(r=>r[0]===food.country&&r[1]===food.dish);
    if(location.protocol!=='file:'){
     const test=button(offensive?'Probar lanzamiento':'Probar consumo',async()=>{
      test.disabled=true;msg='Preparando prueba…';refresh();
      try{
       const {tryMeal}=await import('../trialMeal.js');
       const frames=await tryMeal(food);
       if(!panel.hidden&&bag.includes(food))V7Replay.open(index,{plate:food,frames});
       msg='';
      }catch(e){msg='No se pudo preparar esta prueba. '+e.message}
      finally{test.disabled=false;refresh()}
     });
    }
    button('Ver receta de referencia',()=>V7Replay.open(index));
    if(!preview){
     if(player?.deck&&offensive)line('Para lanzar en combate, baja de Leviathan y apunta a un depredador. Aquí puedes probarlo sin gastar el plato.','small');
     button(offensive?'Lanzar':'Consumir',()=>{
      if(player?.serveMeal?.(food))bag.splice(i,1);else msg=player?.deck&&offensive?'Elige Probar lanzamiento.':'Busca un objetivo al frente o un lugar libre.'
     });
    }else button('Retirar plato',()=>bag.splice(i,1));

   }
   line('','small').id='mealNotice';
  }
  if(s){
   const ratio=s.elapsed/K.target();
   panel.querySelector('#prepReadout').textContent=({libre:'Despensa de prueba · 195 países',lavar:'Lavando',tabla:'Cortes '+s.cuts+' / '+K.strokes(),listo:'Preparación lista',servir:'Plato frío',cocción:(ratio<.72?'Crudo':ratio<.92?'Casi listo':ratio<1.1?'En su punto':'Muy hecho')+' · '+s.elapsed.toFixed(1)+' / '+K.target().toFixed(1)+' s',quemado:'Quemado · descarta y limpia',fregar:'Vajilla sucia · frota hasta limpiarla'})[s.phase];
   panel.querySelector('#prepTime').value=s.dirty?s.wash/2:s.phase==='lavar'?s.wash/1.35:s.phase==='tabla'?s.cuts/K.strokes():ratio/1.41;
  }
  panel.querySelector('#mealNotice').textContent=msg;
 }
 return {bag,panel,show(){panel.hidden=false;revision='';refresh()},tick(kit,p,allowed=true){
  player=p;
  const k=kit?.kitchen;
  if(kitchen!==k){revision='';kitchen=k;msg=''}
  const active=p?.mealEffects?.map(e=>powers[e[0]]+' '+Math.ceil(e[2])+'s').join(' · ');
  tray.hidden=!allowed||(!k&&!bag.length&&!active);
  if(tray.hidden)panel.hidden=true;
  if(!preview&&p?.deck?.v7?.room)tray.hidden=true;
  const t=(k?'Cocina':'Alforja')+' · '+bag.length+(active?' · '+active:'');
  if(tray.textContent!==t)tray.textContent=t;
  if(!panel.hidden&&performance.now()-stamp>80){stamp=performance.now();refresh()}
 }};
}
globalThis.V7Kitchen={effectText,make,interfaceFor,result,bonus,serving};
})();
