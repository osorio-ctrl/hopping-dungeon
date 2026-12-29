import {mageGrid} from '../combat/volume.js';
import {bindAttribute,mageCuts,bindMage} from '../combat/skin.js';
import {hasArm} from '../combat/injury.js';
import {magePartVisible} from './clips.js';
import {silhouette} from './visibility.js';
import {decode} from './skin.js';
import {pose} from './procedural.js';
import {bytes} from '../assets.js';
import {playRange} from './motion.js';
import {actions as labels,actionDuration} from './handling.js';

// Geographic bearing is clockwise from north. East is zero in the local ENU frame.
export function rotationForTravel(travel,heading,action){
  if(Number.isFinite(travel))return Math.PI/2-travel;
  return Math.PI/2;
}

// Use the same glTF tracks in the globe and in the inspection camera.
export function mage(C,scene,query,widget,inLake){
  const menu=document.getElementById('action'),inspect=document.getElementById('inspect');
  for(const [clip,name] of Object.entries(labels))menu.add(new Option(name,clip));
  if(Object.hasOwn(labels,query.get('action')))menu.value=query.get('action');
  document.getElementById('mageTools').hidden=false;
  const cuts=mageCuts(C,scene);
  let grid,equipment,actor,active,failed=false,rig,step,debug,clock=0,orientation,recovery=0;
  const frame=new C.Matrix4(),turn=new C.Matrix3(),origin=new C.Cartesian3();
  const flyout=document.getElementById('mageView'),child=flyout.querySelector('iframe');
  const close=document.getElementById('closeMage');
  const sea=document.getElementById('seaView');
  sea.onclick=()=>openFauna('mar');
  document.getElementById('birdView').onclick=()=>openFauna('aves');
  function openFauna(group){
    widget.useDefaultRenderLoop=false;
    flyout.hidden=false;close.hidden=true;
    child.title=group==='aves'?'Bestiario · Aves':'Fauna marina';
    if(window.HD_SEA)child.srcdoc=window.HD_SEA.replace('SEA_ASSETS','parent.HD_FILES').replace('data-fauna=""','data-fauna="'+group+'"');
    else child.src='./mar.html?grupo='+group;
    child.focus();
  };
  function openBoss(moth,rabbit=false){
    widget.useDefaultRenderLoop=false;
    flyout.hidden=false;close.hidden=true;
    child.title=rabbit?'Conejo gigante':moth?'Polilla gigante':'Leviatham ballena';
    const page=moth?window.HD_MOTH:window.HD_WHALE;
    if(page)child.srcdoc=rabbit?page.replace('<body>','<body data-prey="rabbit">'):page;
    else {
      child.removeAttribute('srcdoc');
      child.src=rabbit?'./polilla.html#conejo':moth?'./polilla.html':'./leviatham.html';
    }
    child.focus();
  }
  for(const id of ['whaleEntry','pickWhale'])document.getElementById(id).onclick=()=>openBoss(false);
  for(const id of ['mothEntry','pickMoth'])document.getElementById(id).onclick=()=>openBoss(true);
  for(const id of ['rabbitEntry','pickRabbit'])document.getElementById(id).onclick=()=>openBoss(true,true);
  inspect.onclick=()=>{
    close.hidden=false;child.title='Maga de rubí';
    const name=menu.value||active||'Idle';
    widget.useDefaultRenderLoop=false;
    flyout.hidden=false;
    const {magic,level}=inspect.dataset;
    const params=new URLSearchParams({action:name});
    if(magic){params.set('magic',magic);params.set('level',level)}
    if(window.HD_MAGE){
      child.srcdoc=window.HD_MAGE.replace('data-initial=""','data-initial="'+name+'" data-preview="'+params.toString()+'"');
    }else child.src='./maga.html?'+params;
    document.getElementById('closeMage').focus();
  };
  document.getElementById('closeMage').onclick=()=>{
    flyout.hidden=true;
    if(window.HD_MAGE)child.srcdoc='';
    else child.src='about:blank';
    widget.useDefaultRenderLoop=true;
    if(close.hidden)document.getElementById('menuButton').focus();
    else inspect.focus();
    close.hidden=false;
  };
  window.addEventListener('message',e=>{
    if(flyout.hidden||e.source!==child.contentWindow)return;
    if(close.hidden&&['whale','moth'].includes(e.data?.bossPage)){
      openBoss(e.data.bossPage==='moth');return;
    }
    if(e.data?.trackLeviatham&&close.hidden){
      close.click();document.getElementById('trackBoss').click();return;
    }
    if(e.data?.closeMage){document.getElementById('closeMage').click();return;}
    if(!Object.hasOwn(labels,e.data?.mageClip))return;
    menu.value=e.data.mageClip;
    menu.onchange();
  });
  function unavailable(e){
    failed=true;
    if(actor)actor.show=false;
    menu.disabled=true;
    menu.options[0].textContent='Modelo no disponible';
    menu.value='';
    console.error('Maga 3D',e);
  }
  const ready=bytes('mage/maga.glb')
    .then(buffer=>{const bytes=new Uint8Array(buffer);rig=decode(bytes);grid=mageGrid(rig,bytes);return C.Model.fromGltfAsync({
      gltf:bindAttribute(bytes),customShader:cuts.shader,allowPicking:false,scale:2.15,minimumPixelSize:22,maximumScale:36,
      lightColor:new C.Cartesian3(2.25,2.15,2.35),
      imageBasedLighting:new C.ImageBasedLighting({imageBasedLightingFactor:new C.Cartesian2(1,1)})
    })})
    .then(model=>{
      actor=scene.primitives.add(model);
      silhouette(C,scene,actor,cuts.silhouette);
      actor.errorEvent.addEventListener(unavailable);
    }).catch(unavailable);
  function tick(state,surface,moving,dt,sample,air,cast,frozen){
    const {lon,lat,range,heading,travel}=state,free=state.free||state.map;
    // Charge is an authored clip. Only the release needs the procedural cast solver.
    const aim=cast?.dir,charging=cast?.action==='Charge';
    if(charging)cast=null;
    if(!actor||failed)return false;
    const water=!state.deck&&!frozen&&(state.body.swimming||surface<.2||inLake(lon,lat));
    const body=range<=playRange&&!free&&!menu.value?state.body:null;
    const motion=body?.action||(water?'Swim':moving?'Run':'Idle');
    const action=charging?'Charge':cast?.action||(water&&menu.value==='Idle'?'Swim':menu.value)||(motion==='Walk'?'Run':motion);
    const base=surface+(body?.lift??0);
    const height=base+(water&&(action==='Swim'||cast||charging)?-.78:.025);
    C.Cartesian3.fromDegrees(lon,lat,height,C.Ellipsoid.WGS84,origin);
    cuts.sync(state.wound);
    actor.show=!state.dead&&(free?C.Cartesian3.distance(scene.camera.positionWC,origin):range)<2500;
    if(!actor.show)return false;
    if(state.deck?.frame)C.Matrix4.clone(state.deck.frame,frame);
    else C.Transforms.eastNorthUpToFixedFrame(origin,undefined,frame);
    // Cesium maps glTF +Z to local east after its axis correction.
    const goal=rotationForTravel(aim??travel,heading,action);
    recovery=aim==null?Math.max(0,recovery-dt):.26;
    if(orientation==null||!recovery)orientation=goal;
    else orientation+=Math.atan2(Math.sin(goal-orientation),Math.cos(goal-orientation))*(1-Math.exp(-dt*15));
    const facing=orientation;
    C.Matrix3.fromRotationZ(facing,turn);
    C.Matrix4.multiplyByMatrix3(frame,turn,actor.modelMatrix);
    if(!actor.ready)return false;
    equipment??=['Vara','Gema','Asiento','Efectos'].map(name=>[name,actor.getNode(name)]);
    if(action!==active){
      actor.activeAnimations.removeAll();
      actor.activeAnimations.add({name:action==='Draw'?'Idle':action,loop:C.ModelAnimationLoop.REPEAT});
      active=action;clock=0;
    }
    menu.dataset.active=charging?'Charge':cast||!body?action:motion;
    step??=pose(C,actor,rig);
    const duration=actionDuration(rig,action);
    clock=charging?Math.min(duration-.56,clock+dt*1.8):(clock+dt*(body?.rate??1))%duration;
    debug=step(action,charging?clock/duration:cast?.progress??body?.phase??clock/duration,dt,state,facing,base,sample,air,cast,body);
    bindMage(state,grid,height,facing,rig.palette(),scene.fragment);
    if(!hasArm(state,'R')||!hasArm(state,'L')){
      const [x,y,z]=debug.joints[hasArm(state,'R')?14:26];
      debug.origin={lon:lon+x/(111195*Math.cos(lat*Math.PI/180)),lat:lat+y/111195,h:height+z};
      debug.staff=false;
    }
    debug.swimming=action==='Swim'||!!state.body.swimming;
    for(const [name,mesh] of equipment){
      if(mesh)mesh.show=(!(name==='Vara'||name==='Gema')||hasArm(state,'R')&&hasArm(state,'L'))&&magePartVisible(name,action,debug.staff,!!cast);
    }
    return true;
  }
  return {tick,ready,get debug(){return debug},get model(){return actor;}};
}
