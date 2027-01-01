import {supportFrame} from '../moth/contact.js';
import {size as mothSize} from '../moth/range.js';
import {swimLift} from './wading.js';
import {swimBearing} from './aquatic.js';
import {bowPose,bowTarget,bowAxis,cursorPixel,cameraBearing} from './bow-aim.js';
import {errantGeometry} from './caster.js';
import {batchMageJoints} from './joints.js';
import {swivel} from './attention.js';
import {gaze} from './face.js';
import {mageGrid} from '../combat/volume.js';
import {bindAttribute,mageCuts,bindMage} from '../combat/skin.js';
import {errantGlb,actions as labels,duration as actionDuration} from './errant.js';
import {silhouette} from './visibility.js';
import {decode} from './skin.js';
import {pose} from './procedural.js';
import {bytes} from '../assets.js';
import {playRange} from './motion.js';

// Geographic bearing is clockwise from north. East is zero in the local ENU frame.
export function rotationForTravel(travel,heading,action){
  if(Number.isFinite(travel))return Math.PI/2-travel;
  return Math.PI/2;
}

// Use the same glTF tracks in the globe and in the inspection camera.
export function mage(C,scene,query,widget,inLake){
  const menu=document.getElementById('action'),inspect=document.getElementById('inspect');
  for(const [clip,name] of Object.entries(labels))if(clip!=='Dodge')menu.add(new Option(name,clip));
  if(query.get('action')!=='Dodge'&&Object.hasOwn(labels,query.get('action')))menu.value=query.get('action');
  document.getElementById('mageTools').hidden=false;
  const cuts=mageCuts(C,scene),caster={uniforms:cuts.shader.uniformMap};
  let bearing,grid,seat,actor,active,failed=false,rig,step,debug,clock=0;
  const frame=new C.Matrix4(),turn=new C.Matrix3(),origin=new C.Cartesian3();
  const flyout=document.getElementById('mageView'),child=flyout.querySelector('iframe');
  const close=document.getElementById('closeMage');
  const sea=document.getElementById('seaView');
  sea.onclick=()=>openFauna('mar');
  document.getElementById('birdView').onclick=()=>openFauna('aves');
  document.getElementById('citizenView').onclick=()=>{
    widget.useDefaultRenderLoop=false;
    flyout.hidden=false;close.hidden=true;
    child.title='Bestiario · Ciudadanos';
    child.removeAttribute('srcdoc');
    child.src='./ciudadanos.html';child.focus();
  };
  function openFauna(group){
    widget.useDefaultRenderLoop=false;
    flyout.hidden=false;close.hidden=true;
    child.title=group==='aves'?'Bestiario · Aves':'Fauna marina';
    if(window.HD_SEA)child.srcdoc=window.HD_SEA.replace('SEA_ASSETS','parent.HD_FILES').replace('data-fauna=""','data-fauna="'+group+'"');
    else child.src='./mar.html?grupo='+group;
    child.focus();
  };
  for(const id of ['insideEntry','pickInterior'])document.getElementById(id)?.addEventListener('click',()=>{
    location.assign("./?interior=11");
  });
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
    close.hidden=false;child.title='Errante';
    const name=menu.value||active||'Idle';
    widget.useDefaultRenderLoop=false;
    flyout.hidden=false;
    const params=new URLSearchParams({action:name});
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
    if(e.data?.mageClip==='Dodge'||!Object.hasOwn(labels,e.data?.mageClip))return;
    menu.value=e.data.mageClip;
    menu.onchange();
  });
  function unavailable(e){
    failed=true;
    if(actor)actor.show=false;
    menu.disabled=true;
    menu.options[0].textContent='Modelo no disponible';
    menu.value='';
    console.error('Errante 3D',e);
  }
  const ready=bytes('mage/maga.glb')
    .then(buffer=>{const bytes=errantGlb(new Uint8Array(buffer));rig=decode(bytes);grid=mageGrid(rig,bytes);
      caster.geometry=errantGeometry(rig,bytes);
      return C.Model.fromGltfAsync({
      gltf:bindAttribute(bytes),customShader:cuts.shader,allowPicking:false,scale:2.15,minimumPixelSize:22,maximumScale:36,
      lightColor:new C.Cartesian3(2.25,2.15,2.35),
      imageBasedLighting:new C.ImageBasedLighting({imageBasedLightingFactor:new C.Cartesian2(1,1)})
    })})
    .then(model=>{
      // The traveller crosses thousands of world metres even when idle on
      // the whale. Local light comes from the game's sky and key light.
      // Avoid regenerating a radiance cube and reading it back per move.
      if(model.environmentMapManager)model.environmentMapManager.enabled=false;
      actor=scene.primitives.add(model);
      silhouette(C,scene,actor,cuts.silhouette);
      actor.errorEvent.addEventListener(unavailable);
    }).catch(unavailable);
  function tick(state,surface,moving,dt,sample,air,frozen,animals){
    const {lon,lat,range,heading,travel}=state,free=state.scout||state.free||state.map;
    if(!actor||failed)return false;
    const water=!!state.body.swimming;
    const swimmingNow=water&&!state.body.ledge&&!state.body.ragdoll&&!free;
    // A detached camera must not switch a stationary swimmer to the
    // inspector's clip clock, or feed flight velocity into the stroke.
    const detached=water&&state.free&&!menu.value;
    const body=detached?{...state.body,speed:0,sink:0,turnRate:0,turnIntent:0}:
      swimmingNow||range<=playRange&&!free&&!menu.value?state.body:null;
    const motion=body?.action||(water?'Swim':moving?'Run':'Idle');
    const seated=state.scout?.seated||state.deck?.escort||state.deck?.mount?.riding;
    const action=seated?'Sit':swimmingNow?'Swim':state.portrait?'Sit':menu.value||motion;
    const base=surface+(body?.lift??0);
    const immersion=body?.immersionBlend??(water&&action==='Swim'?1:0);
    const height=base+.025-.805*immersion-(seated?.79:0);
    C.Cartesian3.fromDegrees(lon,lat,height,C.Ellipsoid.WGS84,origin);
    cuts.sync(state.wound);
    actor.show=!state.dead&&!state.deck?.v7?.ride?.vehicle&&!state.deck?.vehicle&&(free?C.Cartesian3.distance(scene.camera.positionWC,origin):range)<2500;
    // The Errant stays at the launch point. Do not let the stationary
    // model cover the scout when its orbit crosses the launch point.
    if(actor.show&&state.scout&&!state.scout.seated){
      const eye=scene.camera.positionWC;
      const d=C.Cartesian3.distance(eye,origin);
      if(d<22){
        const up=C.Cartesian3.normalize(origin,new C.Cartesian3());
        const ray=C.Cartesian3.subtract(origin,eye,new C.Cartesian3());
        const axis=scene.camera.directionWC;
        const range=C.Cartesian3.distance(eye,C.Cartesian3.fromDegrees(state.scout.lon,state.scout.lat,state.scout.altitude));
        for(let i=0;i<5;i++){
          C.Cartesian3.add(ray,C.Cartesian3.multiplyByScalar(up,.56,new C.Cartesian3()),ray);
          const along=C.Cartesian3.dot(axis,ray);
          if(along>0&&along<range&&C.Cartesian3.magnitudeSquared(ray)-along*along<1.3){actor.show=false;break}
        }
      }
    }
    if(!actor.show)return false;
    if(state.deck?.frame){
      C.Matrix4.clone(state.deck.frame,frame);
      if(state.deck.mount?.riding){
        // Rotate the saddle about the thorax, not about the contact point.
        const m=state.deck.mount,tilt=m.stride?.pitch||0,yaw=state.deck.travel;
        const h=tilt?m.seat-13*mothSize(m.a):0,back=-Math.sin(tilt)*h;
        C.Matrix4.multiplyByTranslation(frame,new C.Cartesian3(back*Math.sin(yaw),back*Math.cos(yaw),m.seat+h*(Math.cos(tilt)-1)),frame);
        if(tilt){
          const R=C.Matrix3,basis=R.fromRotationZ(-yaw);
          R.multiply(basis,R.fromRotationX(tilt),basis);
          R.multiply(basis,R.fromRotationZ(yaw),basis);
          C.Matrix4.multiplyByMatrix3(frame,basis,frame);
        }
      }
      // The chart follows the feet at chest depth. Align the swimming
      // rig to the same waterline as the ocean, leaving collision intact.
      if(state.deck.escort)C.Matrix4.multiplyByTranslation(frame,new C.Cartesian3(0,0,-.79),frame);
      if(Number.isFinite(state.deck.lake)){
        const lift=swimLift(state.deck,immersion);
        for(let i=0;i<3;i++)frame[12+i]+=frame[8+i]*lift;
      }
    }
    else if(state.supportFrame&&!seated)C.Matrix4.clone(supportFrame(C,origin,state.supportFrame),frame);
    else C.Transforms.eastNorthUpToFixedFrame(origin,undefined,frame);
    if(state.scout?.seated&&!state.scout.giant.rabbit){
      const a=state.scout,yaw=a.seatYaw??a.heading;
      const R=C.Matrix3;
      const basis=R.fromRotationZ(-yaw);
      R.multiply(basis,R.fromRotationY(-a.bank),basis);
      R.multiply(basis,R.fromRotationX(a.pitch),basis);
      R.multiply(basis,R.fromRotationZ(yaw),basis);
      C.Matrix4.multiplyByMatrix3(frame,basis,frame);
      const up=C.Cartesian3.fromDegrees(lon,lat,surface+.025);
      for(let i=0;i<3;i++)frame[12+i]=up[['x','y','z'][i]]-.79*frame[8+i];
    }
    // Cesium maps glTF +Z to local east after its axis correction.
    const tool=state.tool;
    const direct=!!(seated&&state.scout?.giant&&tool?.riderAim);
    const target=direct?cameraBearing(C,scene,frame,heading):tool?.focused?tool.aimBearing:seated&&tool?.id==='bow'?(state.scout?.viewHeading??heading):state.steering??travel??bearing;
    const aim=Number.isFinite(target)?target:heading;
    if(detached)bearing??=aim;
    else if(body&&water)bearing=swimBearing(bearing,aim,body,dt);
    else{
      if(body)body.turnRate=0;
      bearing=direct&&tool.fire?aim:body?.ledge?.dir??body?.ragdoll?.dir??swivel(bearing,aim,dt,11);
    }
    const facing=rotationForTravel(bearing,heading,action);
    state.bearing=bearing;
    if(tool){
      tool.swordTarget=null;
      if(tool.id==='sword'&&tool.assist){
        const [x,y,z]=tool.assist.point,c=Math.cos(bearing),s=Math.sin(bearing);
        tool.swordTarget=[(-c*x+s*y)/2.15,z/2.15,(s*x+c*y)/2.15];
      }
      if(tool.id==='bow'&&!tool.block){
        const pixel=cursorPixel(scene.canvas,tool.cursor);
        const point=direct?bowTarget(C,scene,frame,pixel,tool.cursorDepth,aim,tool.longShot,(state.scout.giant.rabbit?45:80)*mothSize(state.scout.giant)):
          tool.fire?.target??bowTarget(C,scene,frame,pixel,tool.cursorDepth,bearing,tool.longShot);
        tool.bowTarget=point;
        const grip=debug?.joints?.[26]||[0,0,1.7];
        if(point)bowPose(tool,bearing,bowAxis(grip,point,tool.fire?.draw??Math.max(.24,tool.pull),direct?undefined:tool.fire?tool.fire.assist:tool.assist));
      }else{
        tool.pitch=tool.y*.85;
        tool.yaw=bearing-tool.x*.65;
      }
      const incoming=state.danger?.bearing??bearing;
      tool.guardAngle=Math.max(-.61,Math.min(.61,Math.atan2(Math.sin(bearing-incoming),Math.cos(bearing-incoming))));
      tool.impact=state.parry||0;
    }
    const now=performance.now()*.001;
    state.lookAt=state.portrait?{x:.43*Math.sin(now*.54)+.16*Math.sin(now*1.13),y:.14+.13*Math.sin(now*.71)}:gaze(state,animals,height,bearing);
    C.Matrix3.fromRotationZ(facing,turn);
    C.Matrix4.multiplyByMatrix3(frame,turn,actor.modelMatrix);
    if(!actor.ready)return false;
    batchMageJoints(C,actor);
    seat??=actor.getNode('Asiento');
    seat.show=action==='Sit'&&!seated;
    if(action!==active){active=action;clock=0}
    menu.dataset.active=action;
    step??=pose(C,actor,rig);
    const duration=actionDuration(rig,action);
    clock=(clock+dt*(body?.rate??1))%duration;
    debug=step(action,state.portrait?clock/duration:body?.phase??clock/duration,dt,state,facing,base,sample,air,null,body);
    caster.matrices=rig.palette();caster.modelMatrix=actor.modelMatrix;caster.sitting=seat.show;
    bindMage(state,grid,height,facing,caster.matrices,scene.fragment);
    debug.face=cuts.express(dt,{action,tool,look:debug.eyes,health:state.hp,companion:state.companion,
      danger:state.danger,wound:state.wound?.version,parry:state.parry});
    debug.height=height;
    if(direct)debug.riderFrame=C.Matrix4.clone(frame);
    debug.swimming=action==='Swim'||!!state.body.swimming;
    return true;
  }
  return {tick,ready,caster,get debug(){return debug},get model(){return actor;}};
}
