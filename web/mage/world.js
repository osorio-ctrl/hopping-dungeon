import {bytes} from '../assets.js';
import {labels} from './clips.js';

// Geographic bearing is clockwise from north. East is zero in the local ENU frame.
export function rotationForTravel(travel,heading,action){
  if(Number.isFinite(travel))return Math.PI/2-travel;
  const initial=['Run','Fly','Swim'].includes(action)?1.16:.62;
  return initial-Math.PI/2-heading;
}

// Use the same glTF tracks in the globe and in the inspection camera.
export function mage(C,scene,query,widget,inLake){
  const menu=document.getElementById('action'),inspect=document.getElementById('inspect');
  for(const [clip,name] of Object.entries(labels))menu.add(new Option(name,clip));
  if(Object.hasOwn(labels,query.get('action')))menu.value=query.get('action');
  document.getElementById('mageTools').hidden=false;
  let actor,active,failed=false;
  const frame=new C.Matrix4(),turn=new C.Matrix3(),origin=new C.Cartesian3();
  const flyout=document.getElementById('mageView'),child=flyout.querySelector('iframe');
  inspect.onclick=()=>{
    const name=menu.value||active||'Idle';
    widget.useDefaultRenderLoop=false;
    flyout.hidden=false;
    if(window.HD_MAGE){
      child.srcdoc=window.HD_MAGE.replace('data-initial=""','data-initial="'+name+'"');
    }else child.src='./maga.html?action='+name;
    document.getElementById('closeMage').focus();
  };
  document.getElementById('closeMage').onclick=()=>{
    flyout.hidden=true;
    if(window.HD_MAGE)child.srcdoc='';
    else child.src='about:blank';
    widget.useDefaultRenderLoop=true;
    inspect.focus();
  };
  window.addEventListener('message',e=>{
    if(flyout.hidden||e.source!==child.contentWindow)return;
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
    .then(buffer=>C.Model.fromGltfAsync({
      gltf:new Uint8Array(buffer),allowPicking:false,scale:2.15,minimumPixelSize:22,maximumScale:36,
      lightColor:new C.Cartesian3(2.25,2.15,2.35),
      imageBasedLighting:new C.ImageBasedLighting({imageBasedLightingFactor:new C.Cartesian2(1,1)})
    }))
    .then(model=>{
      actor=scene.primitives.add(model);
      actor.errorEvent.addEventListener(unavailable);
    }).catch(unavailable);
  function tick({lon,lat,range,heading,travel,free},surface,moving){
    if(!actor||failed)return false;
    const water=surface<.2||inLake(lon,lat);
    const action=menu.value||(water?'Swim':moving?'Run':'Idle');
    const height=surface+(action==='Swim'&&water?-.78:.15);
    C.Cartesian3.fromDegrees(lon,lat,height,C.Ellipsoid.WGS84,origin);
    actor.show=(free?C.Cartesian3.distance(scene.camera.positionWC,origin):range)<2500;
    if(!actor.show)return false;
    C.Transforms.eastNorthUpToFixedFrame(origin,undefined,frame);
    // Cesium maps glTF +Z to local east after its axis correction.
    const facing=rotationForTravel(travel,heading,action);
    C.Matrix3.fromRotationZ(facing,turn);
    C.Matrix4.multiplyByMatrix3(frame,turn,actor.modelMatrix);
    if(!actor.ready)return false;
    if(action!==active){
      actor.activeAnimations.removeAll();
      actor.activeAnimations.add({name:action,loop:C.ModelAnimationLoop.REPEAT});
      active=action;
      menu.dataset.active=action;
    }
    return true;
  }
  return {tick,ready,get model(){return actor;}};
}
