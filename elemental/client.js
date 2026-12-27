(async()=>{
  'use strict';
  const D=globalThis.DungeonCombat,$=id=>document.getElementById(id);
  const cv=$('game'), select=$('recipe'), keys=new Set(), buttons=[];
  const map=new Map(D.recipes.map(f=>[D.key(f.a,f.b),f]));
  let room,hero,enemy,duel=false,ended=false,ink=false,held=false,age=0,fire=false,dodge=false;
  let aim=null, movement=[0,0],last=[6,8],pointer=null,version=0;
  const channel=()=>hero?.mao && (hero.mao.s2==null ? hero.mao.s<4 : D.key(hero.mao.s,hero.mao.s2)===10);
  const form=()=>Number($('form').value);
  function setLevels(){
    hero.mag=Number($('level').value);
    for(const f of D.recipes) room.setForm(hero,f.a,f.b,form());
  }
  function load(pair){
    if(!room||ended)return;
    room.cancel();
    setLevels();
    last=pair;
    for(const n of pair) room.glyph(n);
  }
  function describe(ev){
    for(const e of ev) if(e.i===0){
      if(e.t==='acende'){
        const f=map.get(e.fus);
        if(f){
          last=[f.a,f.b];select.value=String(e.fus);
          $('title').textContent=f.name;
          $('info').textContent=D.names[f.a]+' + '+D.names[f.b]+' · '+f.descriptions[form()-1];
        }else{
          last=[e.s];$('title').textContent=D.names[e.s];
          $('info').textContent='Dibuja o elige otro símbolo para fusionarlos.';
        }
      }else if(e.t==='semmana') $('info').textContent='Espera a recuperar maná.';
      else if(e.t==='falha') $('info').textContent='La magia se está recuperando.';
    }
  }
  const show=(n)=>Math.max(0,Math.ceil(n));
  const groundNames={scorch:'Quemado',moisture:'Húmedo',cracks:'Grietas',ash:'Ceniza',puddle:'Charco',mud:'Barro',ice:'Hielo',lava:'Lava'};
  function refresh(){
    const h=hero.mao;
    buttons.forEach((b,n)=>b.classList.toggle('active',h?.s===n||h?.s2===n||hero.junta>0&&hero.eco?.s===n));
    $('health').textContent='Vida '+show(hero.hp)+'  ·  Maná '+show(hero.fol)+'  ·  Rival '+show(enemy.hp);
    $('count').textContent=room.stage.part.length+' partículas';
    $('fire').textContent=ended?'Reiniciar':h?'Lanzar × '+h.c:'Preparar';
    const at=room.ground.sample(hero.x,hero.y);
    const effects=Object.keys(groundNames).filter(k=>at[k]>.08).map(k=>groundNames[k]);
    if(hero.poeira>.05)effects.push('Polvo en el cuerpo');
    $('floor').textContent=effects.join(' · ')||'Suelo seco';
  }
  function release(){
    held=false;age=0;fire=false;dodge=false;aim=null;movement=[0,0];keys.clear();pointer=null;
    if(room)room.stroke=null;
  }
  async function start(){
    const id=++version;
    release();ended=false;
    const next=await D.fromTiles(undefined,{training:!duel,onEvents:describe});
    if(id!==version)return;
    room=next.attach(cv);
    hero=room.addActor({x:74,y:94,hp:duel?250:1000});
    enemy=room.addActor({x:74,y:52,team:1,hp:duel?250:3000,bot:duel,elements:[1,0,2,3]});
    $('mode').textContent=duel?'Entrenar':'Iniciar duelo';
    load(last);
    room.draw();refresh();
  }
  for(const [i,name] of D.names.entries()){
    const b=document.createElement('button'),icon=document.createElement('canvas');
    D.paintGlyph(icon,i);b.append(icon,name);
    b.onclick=()=>{if(ended)return;if(hero.mao?.s2!=null)room.cancel();room.glyph(i);};
    buttons.push(b);$('spells').append(b);
  }
  for(const f of [...D.recipes].sort((x,y)=>x.name.localeCompare(y.name))){
    select.add(new Option(f.name+' · '+D.names[f.a]+' + '+D.names[f.b],D.key(f.a,f.b)));
  }
  select.value=String(D.key(...last));
  select.onchange=()=>{const f=map.get(+select.value);load([f.a,f.b]);};
  $('repeat').onclick=$('form').onchange=$('level').onchange=()=>load(last);
  $('mode').onclick=()=>{duel=!duel;start();};
  $('reset').onclick=()=>start();
  $('clear').onclick=()=>{room.cancel();$('title').textContent='Mano vacía';$('info').textContent='Elige uno o dos símbolos.';};
  $('draw').onclick=()=>{ink=!ink;$('draw').setAttribute('aria-pressed',String(ink));};
  function begin(){
    if(ended){start();return;}
    if(!hero.mao && !room.inbox[0].length){load(last);return;}
    held=true;age=0;
    if(!channel())fire=true;
  }
  function finish(){
    if(held && channel() && age<5)fire=true;
    held=false;
  }
  function bind(el,down,move,up){
    let id=null;
    el.onpointerdown=e=>{
      if(id!==null||e.button>0)return;
      id=e.pointerId;el.setPointerCapture(id);e.preventDefault();down(e);
    };
    el.onpointermove=e=>{if(id===e.pointerId)move(e);};
    el.onpointerup=e=>{if(id===e.pointerId){id=null;up(e);}};
    el.onlostpointercapture=el.onpointercancel=e=>{if(id===e.pointerId){id=null;release();}};
  }
  const pos=e=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height];};
  const pixel=e=>{const [x,y]=pos(e);return [x*240,y*208];};
  bind(cv,e=>{
    if(ink){room.stroke=[pixel(e)];pointer=e.pointerId;}
    else{aim=room.target(...pos(e));begin();}
  },e=>{
    if(room.stroke)room.stroke.push(pixel(e));else aim=room.target(...pos(e));
  },e=>{
    const path=room.stroke;
    if(path){
      room.stroke=null;pointer=null;
      path.push(pixel(e));
      const n=D.recognize(path);
      if(n>=0){
        if(hero.mao?.s2!=null)room.cancel();
        room.glyph(n);room.trace.pega(path,n&3,()=>[hero.x*1.625-room.stage.cam[0],hero.y*1.625-room.stage.cam[1]-10]);
      }else{room.trace.falha(path);$('info').textContent='Trazo no reconocido. Prueba otra vez.';}
    }else finish();
  });
  bind($('fire'),()=>{aim=null;begin();},()=>{},finish);
  $('dodge').onpointerdown=()=>{dodge=true;};
  let origin;
  bind($('pad'),e=>{origin=[e.clientX,e.clientY];},e=>{
    const x=e.clientX-origin[0],y=e.clientY-origin[1];
    movement=Math.hypot(x,y)<5?[0,0]:[x,y];
  },()=>{movement=[0,0];});
  addEventListener('keydown',e=>{
    if(e.target.tagName==='SELECT')return;
    if(e.code==='Space')e.preventDefault();
    if(e.repeat)return;
    keys.add(e.code);
    if(e.code==='Space'){aim=null;begin();}
    if(e.key==='Shift')dodge=true;
  });
  addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='Space')finish();});
  addEventListener('blur',release);
  function inputs(){
    const [x,y]=aim||[enemy.x,enemy.y];
    const cmd={dx:movement[0]||keys.has('KeyD')-keys.has('KeyA'),dy:movement[1]||keys.has('KeyS')-keys.has('KeyW'),
      fire,dodge,aimX:x-hero.x,aimY:y-hero.y,hold:held&&++age>=5&&!!channel(),drawing:pointer!==null};
    if(!held)aim=null;
    fire=dodge=false;
    return [cmd];
  }
  await start();
  let prev=performance.now(),sum=0;
  function frame(now){
    sum+=Math.min(100,now-prev);prev=now;
    if(sum>=1000/30 && !ended){
      room.advance(sum/1000,inputs);sum=0;
      room.draw();
      if(hero.hp<=0||enemy.hp<=0){
        ended=true;$('title').textContent=hero.hp>0?'Victoria':'Derrota';
        $('info').textContent='Reinicia para volver a la sala.';
      }
      refresh();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})().catch(e=>{document.getElementById('health').textContent='No se pudo cargar la sala. '+e.message;console.error(e);});
