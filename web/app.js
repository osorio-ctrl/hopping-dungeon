import {tideView} from './leviatham/tide.js';
import {levelOf,tideClock,atmosphere} from './leviatham/levels.js';
import {meals} from './leviatham/v7/meals.js';
import {pilotPin,walkPin,approach,globePoint} from './passage.js';
import {size as preySize} from './moth/range.js';
import {atlasControls} from './leviatham/v7/controls.js';
import {boarded,lens,tight} from './leviatham/v7/runtime.js';
import {outsideMenus} from './outside-menus.js';
import {scoutTouchOrbit} from './mage/giyerno.js';
import {touchCamera,touchTap,mountedPress} from './mage/touch-camera.js';
import {gameStore,resumePoint} from './saves.js';
import {heartBearing} from './leviatham/appearance.js';
import {visit,flyBeside} from './moth/expedition.js';
import {setTown,townEnabled} from './leviatham/townSwitch.js';
import {distance as animalDistance} from './fauna/ecology.js';
import {repairTransparency,openWorld,WorldContextError} from './graphics.js';
import {restoreMenu} from './combat/restore.js';
import {contactPaths,movePebbles} from './flora/motion.js';
import {sandContacts} from './magic/sand.js';
import {footing,bedFooting,plantFeet,pushOff,swimOrigin,chest} from './mage/wading.js';
import {caveWorld,destination as caveDestination} from './caves/world.js';
import {restraint} from './fauna/contact.js';
import {playTools} from './mage/play-tools.js';
import {bowView} from './mage/bow-aim.js';
import {flightViewer} from './mage/giyerno-viewer.js';
import {chase,cameraTravel,follow as damp,minTilt,orbitCamera,swimPitch} from './mage/camera.js';
import {passenger,strideOnDeck,deckCamera,streetTap} from './leviatham/footing.js';
import {combat} from './combat/world.js';
import {mobility,hasArm} from './combat/injury.js';
import {battleWorld} from './leviatham/encounter.js';
import {arsenal} from './leviatham/battle.js';
import {spiritWorld} from './leviatham/spiritWorld.js';
import {frameBudget} from './water/budget.js';
import {frameProfile} from './frame-profile.js';
import {liveOcean} from './water/live.js';
import {migration,nextPassage} from './leviatham/migration.js';
import {mountainPass,passDisplay} from './leviatham/pass.js';
import {worldBoss,followPose} from './leviatham/world.js';
import {depthAt,buoyancy} from './anywater/depth.js';
import {seabed} from './anywater/bed.js';
import {species,worldScale} from './fauna/species.js';
import {shift} from './fauna/ecology.js';
import {residents,localObserver} from './leviatham/valleyFauna.js';
import {wildlife} from './fauna/system.js';
import {supportFrame} from './moth/contact.js';
import {feedingShot} from './mage/feeding.js';
import {giantPrey} from './moth/wild.js';
import {wingWind} from './fauna/wing-wind.js';
import {characterShadow} from './mage/shadows.js';
import {orbitFocus,frameLook} from './mage/bow-tracking.js';
import {placeWindow} from './mage/visibility.js';
import {landscape} from './magic/field.js';
import {environment} from './environment.js';
import {rubble} from "./rocks/scree.js";
import {lakeIndex,rockFields} from './rocks/relief.js';
import {lakePolygons} from './anywater/lakes.js';
import {inspector} from './flora/inspector.js';
import {installGuide} from './flora/guide.js';
import {vegetation} from './flora/system.js';
import {freeCamera} from './free-camera.js';
import {installSky} from './sky/system.js';
import {advance,locomotion,playRange} from './mage/motion.js';
import {controls,movementBearing,boosted,stickDoubleTap} from './mage/controls.js';
import {mage} from './mage/world.js';
import {surfaceHeight} from './grass/horizon.js';
import {installJoins} from './joins.js';
import {shoreline} from './shore.js';
import {heightSampler} from './heights.js';
import {grassLayer} from './grass/system.js';
import {lakeMap} from './anywater/lakes.js';
import {immersion} from './water/immersion.js';
import {weather} from './weather/view.js';
import {asset,bytes} from './assets.js';
import {terrainProvider} from './terrain/provider.js';
import {prepareLocal} from './terrain/local.js';
import {gameMenu} from './menu.js';
import {installDawn} from './dawn.js';
import {actors} from './field.js';
import {appearance} from './render.js';
import {clamp,wrap,MIN,MAX,cameraPitch,zoomBlend,zoomStep,orbitSubject} from './world.js';

const followLimit=48;
const $=id=>document.getElementById(id),C=window.Cesium,rad=Math.PI/180;
import {qualityControl} from './qualityControl.js';
const query=new URLSearchParams(location.search);
if(query.has('interior')&&!query.has('block'))query.set('block','1');
const places=[
  ['Caldera',-109.484805,36.197093,3100,81],['Crestas',109.422563,28.26862,3400,56],
  ['Desfiladero',-109.514645,36.887658,4100,112],['Pedregal',-109.48377375,36.19916331,16,32],
  ['Amazonia',-60.21,-2.6,24,18],['Dosel',-60.21,-2.6,112,11],['Cascadas',-121.75,47.6,30,30],['Sabana',35,-2.4,24,0],
  ['Pradera',6.911,45.926,24,-40],['Montenvers',6.911,45.926,850,7],['Aconcagua',-70.011,-32.653,4400,320],
  ['Río de Janeiro',-43.25,-22.93,2800,155],['Caribe',-70,16,24,0],
  ['Himalaya',86.93,27.99,23000,315],['Antártida',0,-88,180000,0],
  ['Borrasca',152,46,3400000,0],['Playa',12.5892,41.4867,138,40],
  ['Córcega',9.1394,41.3883,135,0],['Lago Lemán',6.5,46.45,135,0]
];
const number=(key,def,min,max)=>query.has(key)&&Number.isFinite(+query.get(key))?clamp(+query.get(key),min,max):def;
function picture(name){
  const img=new Image();img.src=asset('maps/'+name+'.png');return img.decode().then(()=>img);
}
function failure(e){
  document.body.classList.remove('loading');
  console.error(String(e),e.stack);
  $('message').hidden=false;
  $('message').textContent='Error del visor 3D. '+e.message;
  if(!globalThis.HD_FILES){
    const link=document.createElement('a');
    link.href='./maga.html';link.textContent='Abrir solo al Errante';
    $('message').append(document.createElement('br'),link);
  }
}
async function boot(){
  if(!C)throw Error('No se pudo abrir Cesium. Recarga la página para reintentar.');
  if(!window.WebGL2RenderingContext)throw new WorldContextError('El navegador no ofrece WebGL 2.');
  if(query.has('offline'))globalThis.HD_OFFLINE=true;
  const [atlas,map,buffers,geometry,fields]=await Promise.all([picture('surface'),picture('terrain'),
    Promise.all([0,1,2].map(i=>bytes('weather/gfs'+i+'.bin'))),bytes('anywater/lakes.bin'),rockFields(),prepareLocal()]);
  const decode=document.createElement('canvas');
  decode.width=3600;decode.height=1800;
  const ctx=decode.getContext('2d');ctx.drawImage(map,0,0);
  const data=ctx.getImageData(0,0,3600,1800).data;
  decode.width=decode.height=1;
  const mobile=matchMedia('(pointer: coarse)').matches;
  if(globalThis.HD_LOGO)C.CreditDisplay.cesiumCredit=new C.Credit('<a href="https://cesium.com/"><img src="'+globalThis.HD_LOGO+'" title="Cesium ion"/></a>',true);
  const genshin=(query.get('terreno')==='genshin'||query.get('paredes')==='1')&&!query.has('original');
  const rocks=genshin?{fields,lake:lakeIndex(lakePolygons(geometry)),walls:query.get('paredes')==='1'}:null;
  const terrain=terrainProvider(C,data,mobile,rocks);
  repairTransparency(C);
  const widget=await openWorld(powerPreference=>new C.CesiumWidget('globe',{
      creditContainer:$('credits'),creditViewport:document.body,
      terrainProvider:terrain.provider,baseLayer:false,skyBox:false,scene3DOnly:true,
      useDefaultRenderLoop:false,showRenderLoopErrors:false,msaaSamples:1,
      orderIndependentTranslucency:query.get('compat')!=='1',
      contextOptions:{webgl:{antialias:false,powerPreference}}
    }),()=>{
      $('globe').replaceChildren();
      $('credits').replaceChildren();
      $('message').textContent='Reintentando la conexión gráfica…';
    });
  const {scene}=widget,{camera,globe,canvas}=scene;
  // Restrict the aperture to large foreground obstructions.
  scene.foregroundFade=query.get('degrade')!=='0';
  scene.treeFade=query.get('degrade')!=='0';
  scene.screenSpaceCameraController.enableInputs=false;
  scene.screenSpaceCameraController.enableCollisionDetection=false;
  const sky=C.Color.fromCssColorString('#9ac8e2'),space=C.Color.fromCssColorString('#060d23');
  const background=new C.Color();
  scene.fog.density=.00016;
  scene.fog.renderable=false;
  globe.depthTestAgainstTerrain=true;
  globe.enableLighting=false;
  globe.showGroundAtmosphere=false;
  // Our dive pass owns attenuation. A wave crossing the eye must not
  // synchronously compile a second copy of the full globe material.
  globe.undergroundColor=undefined;
  terrain.limitRefinement(globe);
  globe.preloadAncestors=true;
  globe.preloadSiblings=false;
  globe.showSkirts=true;
  globe.maximumScreenSpaceError=3;
  globe.tileCacheSize=mobile?320:480;
  // Keep geometry uploads within a short slice even when many DEMs finish together.
  if('_loadQueueTimeSlice' in globe._surface)globe._surface._loadQueueTimeSlice=mobile?1.65:2.25;
  globe.loadingDescendantLimit=mobile?8:14;
  globe.baseColor=C.Color.fromCssColorString('#3478a1');
  const mat=appearance(C,scene,atlas,data,!!rocks,rocks?.walls);
  const joins=installJoins(C,scene,mat,!!rocks);
  const lakes=lakeMap(C,scene,mat,geometry);
  const shore=shoreline(C,scene,mat);
  const bed=seabed(C,scene,data,mobile,shore);
  let diveStart=query.get('buceo')==='1';
  let storage;
  try{storage=gameStore()}catch{}
  const field=landscape(storage,fields);
  scene.waterDepth=(p,lake)=>depthAt(data,p,lake,shore)+bed.extraDepth(p)-(field.dens.active.size?field.dens.delta(p,true):0);
  window.addEventListener('pagehide',field.save);
  const heights=heightSampler(C,globe);
  const character=mage(C,scene,query,widget,lakes.contains);
  const cast=actors(C,scene,lakes.contains);
  const scree=rubble(C,scene,lakes.contains,field,ground);
  scree?.ready.catch(failure);
  const state={travel:0,lon:number('lon',6.911,-180,180),lat:number('lat',45.926,-89.999,89.999),
    range:number('range',14,MIN,followLimit),heading:number('heading',-40,-360,360)*rad,tilt:number('tilt',37,-89.95,89.95)};
  if(![...query.keys()].some(k=>!['magia','v','offline','lang'].includes(k))){
    Object.assign(state,resumePoint(storage));
    window.addEventListener('pagehide',()=>{
      if(!state.started||state.deck||state.dead)return;
      try{storage?.setItem('hd.lastPlace',JSON.stringify({lon:state.lon,lat:state.lat}))}catch{}
    });
  }
  let interior;
  const startingCave=caveDestination(query.get('cueva'));
  if(startingCave){
    Object.assign(state,startingCave,{heading:0,tilt:6,range:query.get('cueva')==='gruta'?6:11});
    diveStart=query.get('cueva')==='marina';
  }
  const caves=scene.caves=caveWorld(C,scene,mat.uniforms,ground,p=>depthAt(data,p,false,shore));
  field.caves=caves;
  function cavern(lon,lat,z=state.walkZ){
    if(interior)return interior.support(lon,lat);
    return !state.map&&!state.deck&&!state.free&&caves.net&&!caves.net.marine&&caves.locate({lon,lat},z,.23);
  }
  let goal=Math.log(state.range),block=number('block',2,1,4),surface=0,left=false,walking=null;
  let last=0,lastPlan=-Infinity,first=true,frames=0;
  let planKey,firstTile,relocating=false;
  // A coarse global tile can be kilometres below the actual spawn point.
  // Do not present it as the playable surface or seed chunks on that tile.
  function readyAt(lon,lat,range,t){
    if(interior)return true;
    if(range>1600)return true;
    firstTile??=t;
    if(t-firstTile>12000)return true;
    const p=C.Cartographic.fromDegrees(lon,lat);
    let tile=globe._surface._levelZeroTiles?.find(q=>C.Rectangle.contains(q.rectangle,p));
    while(tile){
      if(tile.level>=12&&tile.data?.vertexArray)return true;
      const w=p.longitude<(tile.rectangle.west+tile.rectangle.east)*.5;
      const n=p.latitude>(tile.rectangle.north+tile.rectangle.south)*.5;
      tile=n?(w?tile._northwestChild:tile._northeastChild):(w?tile._southwestChild:tile._southeastChild);
    }
    return false;
  }
  let resetTouches;
  const keys=new Set(),pointers=new Map(),help=document.querySelector('dialog');
  const work=new C.Cartographic();
  function ground(lon,lat){
    if(interior)return interior.floor(lon,lat);
    work.longitude=lon*rad;work.latitude=lat*rad;
    const h=heights.get(work);
    return Number.isFinite(h)?h+field.delta({lon,lat}):h;
  }
  ground.planted=(lon,lat)=>{
    work.longitude=lon*rad;work.latitude=lat*rad;
    const h=heights.planted(work);
    return Number.isFinite(h)?h+field.delta({lon,lat}):undefined;
  };
  ground.collision=(q,r)=>{
    work.longitude=q.lon*rad;work.latitude=q.lat*rad;
    const edit=field.delta(q);
    return heights.get(work,q.z-r-edit)+edit;
  };
  // Avoid hundreds of whole-mesh raycasts for each local weather refresh.
  const residentHeight=(lon,lat)=>{
    work.longitude=lon*rad;work.latitude=lat*rad;
    return surfaceHeight(C,globe,work,false)+field.delta({lon,lat});
  };
  const chartHeight=(lon,lat)=>{
    work.longitude=lon*rad;work.latitude=lat*rad;
    return surfaceHeight(C,globe,work,false,true);
  };
  const climate=weather(C,scene,mat,data,buffers,residentHeight,query,(air,lon,lat)=>{
    shore.breeze(air,lon,lat);
    field.affect(air,lon,lat);
  });
  const runoff=()=>terrainState.simulation.water;
  const grass=grassLayer(C,scene,mobile,climate.info.shift,lakes.contains,field,runoff);
  grass.ready.catch(failure);
  const flora=vegetation(C,scene,mobile,climate.info.shift,lakes.contains,field);
  scene.traceMount=query.get('diagnostico')==='polilla';
  const giants=scene.giantPrey=giantPrey(C,scene,mobile,residentHeight,lakes,flora,scree,field,ground,data);
  const shadows=characterShadow(C,scene,mat.uniforms,flora.lighting);
  flora.ready.catch(e=>console.warn('Atlas botánico',e));
  installGuide(help,flora.info);
  const studio=document.createElement('div');
  studio.hidden=true;document.body.append(studio);
  let viewer;
  $('leaves').onclick=()=>{
    keys.clear();walking=null;stopControls();
    widget.useDefaultRenderLoop=false;
    studio.hidden=false;
    if(viewer)viewer.show();
    else viewer=inspector(studio,()=>{
      studio.hidden=true;widget.useDefaultRenderLoop=true;$('leaves').focus();
    },flora.info.site?.biome||1);
  };
  let adaptive=query.get('autoFPS')==='1'&&!query.has('block')?qualityControl(block):null;
  // Hold the loading screen for actual world renders after assets arrive.
  // Stop on a short run of stable frames or a bounded timeout on slow GPUs.
  let settleStart=0,settledFrames=0;
  function pixelSize(){
    widget.resolutionScale=1/block;
    $('grid').textContent=block+'×';
  }
  pixelSize();
  function zoom(log){goal=clamp(log,Math.log(MIN),Math.log(state.deck?.visit==='escort'?110:followLimit));}
  let rotating=false;
  function setSpin(on){
    if(rotating===on)return;
    rotating=on;
    $('spin').setAttribute('aria-pressed',String(on));
    $('spin').title=on?'Detener el giro':'Girar la cámara';
  }
  const water=liveOcean(C,scene,mat,ground,lakes,shore,runoff,mobile,residentHeight);
  field.disturb=water.disturb;
  field.waveHeight=water.height;
  const battle=battleWorld(scene,field,state,ground,data,lakes,water,flora,scree);
  const boss=scene.boss=worldBoss(C,scene,water,battle);
  const mist=atmosphere(),journey=tideClock();
  tideView(C,scene,state);
  const atlasTick=atlasControls(C,scene,state,query);
  // Prepare the exterior now. The interior atlas loads on the first connection.
  const preflight=Promise.allSettled([boss.prepare()]);
  // A volume transfer belongs to a single local sea solver.
  field.toShore=(q,m,u=0,v=0)=>{
    if(!boss.receive(q,m,u,v))shore.receive(q,m,u,v);
  };
  const dome=await installSky(C,scene,mat,state,climate,query,mobile,setSpin,flora.lighting);
  water.attach(dome.info.shared,dome.info.whale);
  const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
  let tap=null;
  const worldTap=touchTap(8,500,true);
  const mountPress=mountedPress(id=>equipment.startMountedDraw(id),(id,charged,e)=>{if(!charged&&equipment.pet.revealHead(e))return;equipment.fireMounted(id)},id=>equipment.cancelMounted(id));
  let mountDrag;
  const dismissDrags=new Set();
  let dismissal;
  state.body=locomotion();
  const urgent=()=>!state.scout&&state.danger?.left>0&&state.danger.left<=.245;
  const pad=controls(()=>{
    walking=null;tap=null;setSpin(false);dome.ui.reset();$('action').value='';
  },()=>stickDoubleTap(state,equipment.belt),urgent);
  let rig={},equipment,followRig={};
  const cameraPath=cameraTravel(C,camera);
  const frame=new C.Matrix4(),eyeOffset=new C.Cartesian3(),eyeWorld=new C.Cartesian3(),eyeGeo=new C.Cartographic();
  function eyeProbe(span,z){
    const yaw=state.follow?.heading??state.heading;
    C.Cartesian3.fromElements(-Math.sin(yaw)*span,-Math.cos(yaw)*span,z,eyeOffset);
    C.Matrix4.multiplyByPoint(frame,eyeOffset,eyeWorld);
    C.Cartographic.fromCartesian(eyeWorld,C.Ellipsoid.WGS84,eyeGeo);
    const lon=eyeGeo.longitude/rad,lat=eyeGeo.latitude/rad;
    if(interior)return interior.eye(lon,lat,z);
    const room=cavern(lon,lat,z);
    if(room)return {height:room.height,ceiling:room.ceiling,solid:false};
    const top=ground(lon,lat);
    const lake=lakes.contains(lon,lat);
    if((top<.2||lake)&&!(field.cell({lon,lat}).heat<-.1)){
      const rock=bed.passage({lon,lat},z-top,.21);
      return {height:top+(rock.cave?rock.floor:Math.max(-scene.waterDepth({lon,lat},lake),rock.floor)),ceiling:top+rock.ceiling,solid:false};
    }
    const height=scree?.top(lon,lat,top)??top;
    return {height:Number.isFinite(height)?height:z,solid:height>state.walkZ+1};
  }
  function stepHeight(x,y){
    const room=cavern(x,y);
    if(room)return room.height;
    const z=ground(x,y);
    return flora.top(x,y,scree?.top(x,y,z)??z);
  }
  function deckStep(lon,lat){
    const q=state.deck,dy=(lat-state.lat)*111195;
    const dx=wrap(lon-state.lon)*111195*Math.cos(state.lat*rad);
    const h=(q.v7||boss.streets)?.sample(q.x+dx,q.z-dy,q.y,.03)?.height;
    return state.walkZ+(Number.isFinite(h)&&Math.abs(h-q.y)<=.8?h-q.y:0);
  }
  function support(lon,lat,check=true,base=ground(lon,lat)){
    let room=interior?interior.support(lon,lat,check):cavern(lon,lat);
    if(!interior&&check&&room&&Number.isFinite(room.ceiling)&&(state.body.lift>0||state.body.ledge)){
      const head=Math.max(state.body.ledge?.top??-Infinity,state.walkZ+state.body.lift+2.32);
      if(head>room.ceiling&&caves.locate(state,state.walkZ)?.cell.open)
        room=caves.locate({lon,lat},state.walkZ,.23,head);
    }
    if(room?.pool>room?.height)return {...room,...footing(room.pool,room.pool-room.height,state.body.swimming),pond:true,basin:true};
    if(room)return room;
    const pos={lon,lat},pond=terrainState.simulation.water.at(pos);
    const stone=scree?.top(lon,lat,base)??base;
    const logs=flora.top(lon,lat,stone);
    const height=scene.carrots?.top(pos,logs)??logs;
    const giant=giants.contact.surface(state,pos,height);
    if(giant?.grippable)return giant;
    if(check&&flora.blocked({lon,lat,z:height+state.body.lift},state))return {height:Infinity};
    const pad={height,water:false,terrain:height===stone,ceiling:giant?.ceiling};
    if(pond?.ice>=.04)return {...pad,height:Math.max(height,pond.level)};
    if(pond?.depth>0&&pond.level>height)
      return Object.assign(pad,footing(pond.level,Math.min(pond.depth,pond.level-height),state.body.swimming),{pond:true});
    if(height>base+.001)return pad;
    const lake=lakes.contains(lon,lat);
    if((base<.2||lake)&&!(field.cell(pos).heat<-.1)){
      const column=scene.waterDepth(pos,lake);
      Object.assign(pad,footing(base,column,state.body.swimming&&(lake||state.body.charted)));
      if(state.body.onBed)return bedFooting(pad,bed.passage(pos,-state.body.depth+.38,.41));
      if(check&&pad.water&&state.body.swimming&&state.body.depth>.5){
        const z=-state.body.depth,rock=bed.passage(pos,z,.41);
        if((!rock.cave&&caves.net?.marine&&column<-z+1.28)||rock.floor>z-1.28||rock.ceiling<z+1.48)pad.ceiling=pad.height;
      }
    }
    return pad;
  }
  const footProbe=(x,y)=>support(x,y,false).height;
  function stopControls(){
    equipment?.cancel();keys.clear();pointers.clear();dismissDrags.clear();dismissal?.reset();resetTouches?.();worldTap.reset();mountPress.reset();mountDrag=null;tap=walking=null;setSpin(false);pad.reset();
    state.body.swimFrame=undefined;
  }
  const terrainState=environment(C,scene,mat,state,field,ground,lakes.contains,(lon,lat)=>{
    work.longitude=lon*rad;work.latitude=lat*rad;
    return surfaceHeight(C,globe,work,false)+field.delta({lon,lat});
  },stepHeight,(lon,lat)=>{
    work.longitude=lon*rad;work.latitude=lat*rad;
    const z=surfaceHeight(C,globe,work,false)+field.delta({lon,lat});
    return scree?.top(lon,lat,z)??z;
  },storage);
  const pathsFor=contactPaths();
  const sand=sandContacts(scene,field,shore,flora,ground,scree,lakes,runoff);
  const flight=freeCamera(C,camera,state,axis,()=>{
    stopControls();if(!state.body.swimming&&!state.body.onBed)state.body=locomotion();
  },dome.ui);
  $('spin').onclick=()=>{dome.ui.cancel();setSpin(!rotating);};
  $('meadow').onclick=()=>{
    mat.uniforms.meadows=1-mat.uniforms.meadows;
    $('meadow').setAttribute('aria-pressed',String(!!mat.uniforms.meadows));
  };
  function rotate(dx,dy){
    if(!dx&&!dy)return;
    if(state.tool?.tracking&&!state.free&&!state.scout){
      orbitFocus(state.tool.tracking,-dx*.006,dy*.14*rad);
      return;
    }
    if(dx||dy)setSpin(false);
    if(watching){recenter();return}
    if(state.free){
      const scale=Math.PI/clamp(Math.min(innerWidth,innerHeight)*.85,285,630);
      flight.turn(dx*scale,-dy*scale);
      return;
    }
    state.heading-=dx*.006;
    if((dx||dy)&&dome.ui.rotate(dy))return;
    state.tilt=state.map||state.range>playRange?clamp(state.tilt+dy*.23,-89.95,89.95):clamp(state.tilt+dy*.14,minTilt,63);
  }
  function unboard(here=false){
    if(!state.deck)return;
    const q=state.deck,local=here&&scene.level==='back'&&q.placed&&q.frame&&Number.isFinite(state.walkZ);
    const old=local?{lon:state.lon,lat:state.lat,walkZ:state.walkZ,range:state.range,tilt:state.tilt,
      heading:state.heading+boss.pose.heading+Math.PI/2,travel:q.travel+boss.pose.heading+Math.PI/2}:q.home;
    const previous=state.body;
    if(local){
      // The explicit return command departs beyond the nearest flank.
      // Releasing above the central valley would put the falling player
      // inside the ghost mesh as soon as exterior collisions resume.
      const edge=(q.z<0?-1:1)*Math.max(2580,Math.abs(q.z)+80);
      const exit=C.Matrix4.multiplyByPoint(q.frame,new C.Cartesian3(0,q.z-edge,0),new C.Cartesian3());
      const dest=C.Cartographic.fromCartesian(exit);
      old.lon=dest.longitude/rad;old.lat=dest.latitude/rad;
    }
    delete state.routePin;
    if(state.deck.restoreTown)setTown(false);
    delete state.deck;Object.assign(state,old);
    state.body=locomotion();rig={};walking=null;goal=Math.log(state.range);
    if(local){
      mist.cross(q.submerged);
      state.noBoardUntil=performance.now()+2600;boss.approach=null;
      const h=support(old.lon,old.lat,false);
      const plane=h.water?Math.max(-chest,h.height):h.height;
      const wet=!!q.submerged&&old.walkZ<0;
      Object.assign(state.body,{speed:previous.speed,vy:wet?0:previous.vy+boss.pose.vertical,swimming:wet,
        depth:wet?Math.max(0,-old.walkZ-chest):0,holdDepth:wet,
        lift:wet?0:Math.max(0,old.walkZ-(Number.isFinite(plane)?plane:0)+previous.lift)});
      if(!wet)state.body.departure={z:old.walkZ+previous.lift,lift:state.body.lift,
        velocity:boss.pose.speed,heading:boss.pose.heading};
      if(q.mount?.riding){
        const m=q.mount,a=m.a;
        Object.assign(a,{lon:old.lon,lat:old.lat,z:Math.max(a.rabbit?old.walkZ:2,old.walkZ)+13*preySize(a),heading:old.travel,air:a.rabbit?0:1});
        equipment.pet.pilot(a);
        if(state.scout)Object.assign(state.scout,{seated:true,walking:!!a.rabbit,range:m.range,speed:previous.speed});
      }
      lastPlan=-Infinity;planKey='';
    }
    $('boardCity').textContent='Caminar sobre Leviatham';
    camera.lookAtTransform(C.Matrix4.IDENTITY);
  }
  function go(lon,lat){
    unboard();
    endScout();watching=null;flight.toggle(false);
    dome.ui.reset();
    stopControls();delete state.returnFromMount;diveStart=false;state.body=locomotion();delete state.supportFrame;delete state.perch;state.travel=0;state.walkZ=undefined;rig={};followRig={};
    delete state.map;state.lon=wrap(lon);state.lat=clamp(lat,-89.99999,89.99999);walking=null;lastPlan=-Infinity;
  }
  const bossZoomLimit=Math.log(MAX/18000);
  function bossZoom(delta){
    if(!watching?.boss||boss.pass)return false;
    watching.goal=clamp((watching.goal||0)+delta,0,bossZoomLimit);
    return true;
  }
  $('plus').onclick=()=>{if(!bossZoom(-.65))zoom(goal-.65)};
  $('minus').onclick=()=>{if(!bossZoom(.65))zoom(goal+.65)};
  $('near').onclick=()=>{endScout();watching=null;flight.toggle(false);delete state.map;dome.ui.reset();zoom(Math.log(11));};
  $('travelHere').onclick=()=>{if(state.map){go(state.map.lon,state.map.lat);zoom(Math.log(11))}};
  scene.wingWind=wingWind(C,scene);
  const escortTick=spiritWorld(C,scene,field);
  const menu=gameMenu(()=>{stopControls();flight.stopInput()});
  let watching;
  const fauna=wildlife(C,scene,mobile,data,flora,lakes,field,scree,a=>{
    endScout();flight.toggle(true);
    if(state.free){
      delete state.free.initialAGL;
      watching={id:a.id,azimuth:a.heading+1.18};
      setSpin(false);dome.ui.reset();
    }
    menu.toggle();
  },ground);
  const mealTick=meals(state,fauna,field,stepHeight);
  const localFauna=residents();
  const wounds=combat(C,scene,mobile,state,field,terrainState,fauna,boss,scree,lakes,stepHeight,()=>{if(state.deck){Object.assign(state.deck,passenger(state.deck.offset));state.body=locomotion()}else go(state.lon,state.lat)});
  equipment=playTools(C,scene,state,character,flora,scree,boss,wounds,ground,field,fauna,lakes.contains,rotate);
  flightViewer(widget);
  const {belt}=equipment;
  const cameraButton=$('freeCamera');
  function endScout(){if(state.scout)equipment.pet.leave()}
  function recenter(){boss.cancelPreview();endScout();watching=null;flight.toggle(false);state.heading=state.travel??state.heading;state.tilt=37;followRig={}}
  cameraButton.onclick=()=>{
    if(state.free)recenter();
    else{endScout();flight.toggle(true)}
  };
  function follow(dt){
    const q=state.deck;
    if(followRig.deck!==q)followRig={deck:q,city:!!q};
    const floor=q?.y??(state.walkZ+(state.body.stepOffset||0));
    const lift=state.body.lift;
    function blocked(x,y,z,r){
      if(q){
        const u=q.x+x,v=q.z-y,h=q.y+lift+z;
        if(q.v7?.cave&&!q.v7.cut){
          const space=q.v7.cave.sample(u,v,h);
          return !Number.isFinite(space.height)||space.height>h-r||space.ceiling<h+r;
        }
        if(q.v7&&!q.v7.cut&&!q.v7.hold&&!q.v7.route){
          const space=q.v7.sample(u,v,h);
          if(!Number.isFinite(space.height))return true;
          if(space.height>h-r)return space.height-h+r;
          return false;
        }
        if(q.flank||q.wall||boss.streets?.chart&&!q.inside)return false;
        const room=q.inside?boss.streets.chart.interior(u,v):boss.streets?.sample(u,v,q.y+lift,.2);
        return room&&(room.height>h-r||room.ceiling<h+r||!!boss.streets.damage.contact(u,h,v,r,false));
      }
      if(!Number.isFinite(floor))return false;
      const lat=state.lat+y/111195,lon=state.lon+x/(111195*Math.max(.001,Math.cos(state.lat*rad)));
      const h=floor+lift+z;
      if(state.body.swimming||state.body.onBed){
        const rock=bed.passage({lon,lat},h,r);
        return rock.floor>h-r||rock.ceiling<h+r;
      }
      const room=cavern(lon,lat,h);
      if(room)return room.height>h-r||room.ceiling<h+r;
      if(cavern(state.lon,state.lat)&&h<ground(lon,lat))return true;
      const rise=stepHeight(lon,lat)-h+r;
      if(rise>0)return rise;
      // Foreground trees fade in the shader instead of pumping the zoom.
      return false;
    }
    const tool=state.tool,aim=tool?.aim||0;
    const {yaw,pitch}=bowView(tool,state.heading,state.tilt*rad);
    // Keep the player's zoom setting intact when a lock asks for more room.
    followRig.extra??=0;
    const extra=damp(followRig,'extra',tool?.tracking?.extra||0,dt,5);
    const distance=Math.min(q?.escort?110:followLimit,state.range+extra);
    const view=chase(followRig,dt,yaw,pitch,Math.min(followLimit,distance),blocked,aim>0,state.body.swimming?state.body.depth:0);
    if(tool?.tracking){
      const roof=q?.inside?boss.streets.chart.interior(q.x,q.z):!q&&cavern(state.lon,state.lat);
      view.lowRoof=roof&&roof.ceiling-floor-lift<4;
      view.obstructed=followRig.blockTime>.2||followRig.lift>.15;
    }
    view.offset=0;
    if(q?.escort)view.range+=Math.max(0,distance-followLimit);
    return view;
  }
  function boardCity(action,touch,zone){
    if(state.deck){unboard(true);if(menu.open)menu.toggle();return}
    if(boss.dead)return;
    const offset=action?nextPassage(Date.now(),action):watching?.offset||0;
    const pilot=touch&&state.scout?.seated&&state.scout.giant?state.scout:null;
    const incoming=state.body,look={heading:state.heading,range:state.range,tilt:state.tilt};
    if(touch)mist.cross(incoming.swimming||state.walkZ<0);
    endScout();watching=null;flight.toggle(false);stopControls();dome.ui.reset();delete state.map;
    delete state.routePin;walking=null;
    const {lon,lat,range,heading,tilt,walkZ,travel}=state;
    state.deck={...passenger(offset),x:4256,z:886,home:{lon,lat,range,heading,tilt,walkZ,travel},travel:.188};
    const q=state.deck;
    if(touch)Object.assign(q,touch,{placed:true});
    if(pilot){
      const a=pilot.giant,k=preySize(a);
      delete state.returnFromMount;delete state.supportFrame;delete state.perch;
      delete a.leap;
      q.travel=pilot.heading-(boss.pose.heading||0)-Math.PI/2;
      q.mount={a,riding:true,seat:a.rabbit?Math.max(8*k,walkZ-a.z):13*k+(pilot.seatHeight??8*k),
        range:Math.max(85*k,pilot.range||0),x:q.x,y:q.y,z:q.z};
      a.heading=q.travel;
    }
    else if(zone){
      q.visit=zone;
      if(zone==='london'){q.london=true;q.restoreTown=!townEnabled;setTown(true)}
      if(zone==='skin'){q.x=7310;q.flank=1}
      if(zone==='shore'||zone==='lift')q.travel=Math.PI;
    }
    else if(query.get('zona')==='londres'){q.london=true;q.travel=Math.PI/2}
    else if(query.get('zona')==='lago')Object.assign(q,{x:7310,z:-339});
    else if(query.get('zona')==='piel')Object.assign(q,{x:7310,z:0,flank:1});
    state.travel=state.heading=q.flank?(q.flank>0?0:Math.PI):q.travel;state.tilt=37;state.range=14;zoom(Math.log(14));
    state.body=locomotion();diveStart=false;$('action').value='';
    if(touch&&!q.flank&&!pilot){
      q.travel=travel-boss.pose.heading-Math.PI/2;
      state.travel=q.travel;state.heading=look.heading-boss.pose.heading-Math.PI/2;
      state.tilt=look.tilt;state.range=look.range;zoom(Math.log(look.range));
      Object.assign(state.body,{speed:incoming.speed,action:incoming.action,stroke:incoming.stroke,swimming:incoming.swimming});
    }
    $('boardCity').textContent='Volver a tierra';
    if(menu.open)menu.toggle();
  }
  $('boardCity').onclick=()=>boardCity();
  for(const button of document.querySelectorAll('[data-visit]'))button.onclick=()=>{
    const zone=button.dataset.visit;
    if(zone==='replay7'){V7Replay.open(0);return}
    unboard();endScout();boss.cancelPreview();boss.provoked=false;
    equipment.line.reset();delete state.supportFrame;delete state.perch;
    $('action').value='';setSpin(false);
    if(zone==='atlas7'||zone.startsWith('cocina-')){boardCity();state.deck.requestAtlas=zone==='atlas7'?'barrio-5':zone;return}
    if(zone==='root'||zone==='moth'){
      const field=scene.carrots;
      let root=[...field.roots.values()].filter(a=>!a.eaten&&!a.unsupported&&!a.out)
        .sort((a,b)=>animalDistance(a,state)-animalDistance(b,state))[0];
      if(!root){
        field.survey({lon:6.911,lat:45.926},3);
        root=[...field.roots.values()].find(a=>!a.eaten&&!a.unsupported&&!a.out);
      }
      if(!root){equipment.pipe.toast('Busca tierra firme para esta prueba');return}
      let q=shift(root,0,-21),angle=0;
      if(zone==='root'){
        let best=Infinity;
        for(let i=0;i<24;i++){
          const t=i*Math.PI/12,at=d=>shift(root,-d*Math.sin(t),-d*Math.cos(t));
          const slope=[6,12,18,25,32,43,56].map(d=>{const p=at(d);return ground(p.lon,p.lat)-root.soil});
          const cost=slope.reduce((s,h)=>s+Math.abs(h-.5),0)+Math.max(0,...slope.slice(0,3))*3;
          if(cost<best){q=at(16);angle=t-.23;best=cost}
        }
      }
      go(q.lon,q.lat);state.heading=state.travel=angle;state.range=13;state.tilt=zone==='root'?-3:11;zoom(Math.log(13));
      if(zone==='root'){belt.select(2);equipment.selector.select(5)}
      else {belt.select(4);equipment.pipe.select(2)}
      giants.demo(root,zone==='root');
      if(menu.open)menu.toggle();
      equipment.pipe.toast(zone==='root'?'Dispara a la zanahoria y camina hacia atrás':'Toca la polilla para interactuar');
      return;
    }
    boardCity(null,null,zone);
    if(zone==='lift'){state.tilt=10;state.range=17;zoom(Math.log(17))}
    if(zone==='escort'){
      state.heading=state.deck.travel=0;state.range=58;zoom(Math.log(58));state.tilt=10;
      belt.select(2);equipment.selector.select(0);
      equipment.pipe.toast('Fijar / Ctrl · Mantén el arco y suelta para disparar');
    }
  };
  let passHUD;
  function trackBoss(action){
    boss.cancelPreview();
    unboard();
    endScout();flight.toggle(true);
    if(!state.free)return;
    delete state.free.initialAGL;
    const offset=nextPassage(Date.now(),action);
    if(offset)$('bossAction').value=action;
    watching={boss:true,offset};setSpin(false);dome.ui.reset();
  }
  for(const [id,name] of arsenal){
    $('bossStrike').add(new Option(name,id));
    $('attackChoice').add(new Option(name,id));
  }
  $('attackChoice').onchange=()=>watchStrike($('attackChoice').value);
  const zone=$('attackZone');
  if([...zone.options].some(o=>o.value===query.get('entorno')))zone.value=query.get('entorno');
  zone.onchange=()=>watchStrike($('bossStrike').value);
  function watchStrike(id){
    if(!arsenal.some(([k])=>k===id))return trackBoss();
    const passage={aire:['Dive',6],superficie:['Dive',33],profundo:['Dive',59],
      salto:['WaterBreach',6],giro:['Left',4]}[zone.value];
    const existing=watching?.boss?(watching.originOffset??watching.offset):0;
    trackBoss(passage?.[0]);
    if(!watching?.boss)return;
    watching.originOffset=existing;
    watching.offset=passage?watching.offset+clockLag+passage[1]*1000:existing;
    $('replayAttack').hidden=false;
    $('attackChoice').value=$('bossStrike').value=id;
    boss.preview(id);
    if(menu.open)menu.toggle();
  }
  $('replayAttack').onclick=()=>watchStrike($('bossStrike').value);
  $('nextAttack').onclick=()=>{
    const i=arsenal.findIndex(v=>v[0]===$('bossStrike').value);
    watchStrike(arsenal[(i+1)%arsenal.length][0]);
  };
  $('stopAttack').onclick=()=>{recenter();$('showcase').hidden=true};
  $('seeStrike').onclick=()=>watchStrike($('bossStrike').value);
  window.addEventListener('message',e=>{
    if(e.origin!==location.origin||!e.data?.leviathanPreview)return;
    if(e.source!==$('mageView').querySelector('iframe').contentWindow)return;
    $('closeMage').click();watchStrike(e.data.leviathanPreview);
  });
  if($('inkView'))$('inkView').onclick=()=>location.assign('./leviatham-ink.html');
  $('seeBossAction').onclick=()=>{trackBoss($('bossAction').value);if(menu.open)menu.toggle()};
  $('trackBoss').onclick=()=>{trackBoss();if(menu.open)menu.toggle()};
  // Tracking is subject-bound. Manual camera input returns to the player.
  function observe(dt){
    if(!watching)return;
    const p=state.free;
    const last=watching.pose;
    if(!p||last&&Object.keys(last).some(k=>p[k]!==last[k])){
      watching=null;flight.toggle(false);return;
    }
    if(watching.boss){
      watching.pose=boss.pass?.camera(boss.pose,camera.frustum.aspectRatio)??followPose(boss.pose,camera.frustum.aspectRatio);
      watching.zoom=zoomStep(watching.zoom||0,watching.goal||0,dt);
      if(watching.zoom>0&&!boss.pass){
        // Keep the same moving subject. Lift the eye and contract its
        // horizontal offset so the target stays framed even at orbital scale.
        const eye=watching.pose,focus=boss.pose.focus||boss.pose;
        orbitSubject(eye,focus,watching.zoom);
      }
      Object.assign(p,watching.pose);boss.tracking=true;
      return;
    }
    const a=fauna.actors.find(v=>v.id===watching.id);
    if(!a||a.dead){recenter();return;}
    const s=species[a.kind],r=Math.max(s.small?.64:2.4,s.size*worldScale*(s.body==='bird'?3.4:s.body==='siphon'?.82:2.45));
    const heading=watching.azimuth;
    const offset=shift(a,-Math.sin(heading)*r,-Math.cos(heading)*r);
    const surface=ground(a.lon,a.lat),base=ground(offset.lon,offset.lat);
    if(!Number.isFinite(surface)||!Number.isFinite(base))return;
    const target=surface+a.alt+(s.water?0:s.size*worldScale*.36);
    const wet=base<.2||lakes.contains(offset.lon,offset.lat);
    const altitude=s.water&&s.body!=='bird'&&wet?
      Math.max(base-scene.waterDepth(offset,lakes.contains(offset.lon,offset.lat))+.8,Math.min(base-.7,target+r*.18)):
      Math.max(1.7+Math.max(0,base),target+r*.24);
    watching.pose={...offset,altitude,heading,pitch:Math.atan2(target-altitude,r)};
    Object.assign(p,watching.pose);
  }
  function diveAt(lon,lat){
    go(lon,lat);setSpin(false);$('action').value='';
    state.heading=0;state.tilt=12;state.range=9;zoom(Math.log(9));
    // A distant teleport first sees a coarse tile, sometimes classified
    // as dry land. Wait for the same terrain and fauna readiness as boot.
    diveStart=true;firstTile=undefined;first=relocating=true;
    menu.toggle();document.body.classList.add('loading');
    $('message').hidden=false;delete canvas.dataset.ready;
  }
  $('visitEscort').onclick=()=>{
    // Intercept the actual migration, including a descent from orbit.
    const now=Date.now();let p;
    for(let n=10;n<=116;n++){
      p=migration(now+n*1000);
      if(Math.abs(p.z)<10500)break;
    }
    diveAt(p.lon,p.lat);diveStart=false;state.heading=p.heading+Math.PI;
  };
  for(const button of document.querySelectorAll('[data-cave]'))button.onclick=()=>{
    const kind=button.dataset.cave,p=caveDestination(kind);
    diveAt(p.lon,p.lat);diveStart=kind==='marina';
    state.tilt=6;state.range=kind==='gruta'?6:11;zoom(Math.log(state.range));
  };
  restoreMenu(field,state);
  $('visitReef').onclick=()=>diveAt(-38.6,-3.5);
  $('visitDeep').onclick=()=>diveAt(-70,16);
  $('far').onclick=()=>{if(!bossZoom(10))zoom(Math.log(followLimit))};
  $('distance').oninput=()=>{
    const ratio=+$('distance').value/1000;
    if(watching?.boss&&!boss.pass)watching.goal=bossZoomLimit*ratio;
    else zoom(Math.log(MIN)+Math.log(followLimit/MIN)*ratio);
  };
  $('grid').onclick=()=>{adaptive=null;block=block%4+1;pixelSize();};
  $('tilt').onclick=()=>{dome.ui.reset();state.tilt=state.tilt<28?43:state.tilt<60?72:21;};
  $('action').onchange=()=>{endScout();watching=null;flight.toggle(false);dome.ui.reset();if($('action').value){delete state.map;zoom(Math.log(16))};$('action').blur();};
  $('inspect').addEventListener('click',()=>{dome.ui.reset();stopControls();});
  $('help').onclick=()=>{stopControls();flight.stopInput();help.showModal();};
  for(const [name,lon,lat,range,heading] of places){
    const b=document.createElement('button');b.textContent=name;
    b.onclick=()=>{
      setSpin(false);go(lon,lat);state.heading=heading*rad;
      state.tilt=({Caldera:31,Crestas:22,Desfiladero:23,Pedregal:14,Dosel:68,Pradera:14,Playa:62,
        'Córcega':29,'Lago Lemán':29})[name]??24;
      if(name==='Borrasca'){
        $('variable').value='viento';$('layer').value='0';
        if($('climate').hidden)$('weather').click();
        else $('variable').onchange();
      }
      if(name==='Playa'&&!$('climate').hidden)$('weather').click();
      zoom(Math.log(range));help.close();
    };
    $('places').append(b);
  }
  canvas.oncontextmenu=e=>e.preventDefault();
  for(const target of [canvas,belt.bar,equipment.pet.belt.bar])target.addEventListener('wheel',e=>{
    e.preventDefault();
    const delta=clamp(e.deltaY*(e.deltaMode===1?16:1)*.0028,-1,1);
    if(bossZoom(delta))return;
    if(watching){recenter();return}
    if((inGame()||state.scout?.giant)&&equipment.cycle(e))return;
    if((inGame()||state.scout)&&e.shiftKey){(state.scout?equipment.pet.belt:belt).wheel(e);return}
    if(state.scout)equipment.pet.zoom(delta);
    else if(state.free)flight.dolly(-delta);else zoom(goal+delta);
  },{passive:false});
  const gesture=()=>{
    const [a,b=a]=pointers.values();
    return [(a.x+b.x)/2,(a.y+b.y)/2,Math.hypot(b.x-a.x,b.y-a.y)];
  };
  const riding=()=>!!(state.scout?.giant&&state.scout.seated);
  const directRiding=riding;
  const inside=(node,e)=>!!node&&node.contains(e.target);
  const menuItem=(open,close,inside)=>({open,close,inside});
  // Snapshot menus on pointer-down. This includes only dismissible
  // panels, not gameplay HUD, arrow selection or the initial title screen.
  dismissal=outsideMenus(document,()=>[
    menuItem(()=>menu.open&&$('gameMenu').dataset.page!=='start',()=>menu.dismiss(),e=>{
      const panel=$('gameMenu'),page=panel.dataset.page;
      if(inside($('menuButton'),e))return true;
      if(page==='map')return inside($('atlas'),e);
      const content=page==='dev'?$('journal'):$('d-'+page);
      return inside(content,e)&&e.target!==content;
    }),
    menuItem(()=>!$('skyPanel').hidden,()=>$('closeSky').click(),e=>inside($('skyPanel'),e)||inside($('cloud'),e)),
    menuItem(()=>!$('climate').hidden,()=>$('closeClimate').click(),e=>inside($('climate'),e)||inside($('weather'),e)),
    menuItem(()=>equipment.pipe.open,()=>equipment.pipe.close(),e=>inside(document.querySelector('.hd-pet'),e)),
    menuItem(()=>help.open,()=>help.close(),e=>{
      const r=help.getBoundingClientRect();
      return inside(help,e)&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
    }),
    menuItem(()=>menu.open&&!$('restoreQuestion').hidden,()=>$('keepWorld').click(),e=>inside($('restoreQuestion'),e)||inside($('restoreWorld'),e)),
    menuItem(()=>menu.open&&!$('bossChoices').hidden,()=>$('bossView').click(),e=>inside($('bossChoices'),e)||inside($('bossView'),e))
  ].filter(m=>m.open()),e=>{
    if(!e.composedPath().includes(canvas))return false;
    pointers.delete(e.pointerId);dismissDrags.delete(e.pointerId);tap=null;worldTap.reset();
    return true;
  });
  const inGame=()=>!state.scout&&!state.free&&!state.map&&state.range<=playRange;
  let objectPress;
  const saddleView=()=>riding()||state.deck?.mount?.riding||state.deck?.v7?.ride?.vehicle||state.deck?.vehicle||state.scout;
  const weaponTouch=()=>!saddleView()&&(state.tool?.id==='sword'||state.tool?.id==='bow');
  resetTouches=touchCamera(canvas,ids=>{
    objectPress=null;tap=null;worldTap.reset();mountPress.reset();mountDrag=null;
    for(const id of ids){pointers.delete(id);dismissDrags.delete(id)}
    equipment.cameraGesture(ids);
    scoutTouchOrbit(state.scout,true,performance.now());
  },(dx,dy)=>{
    if(state.scout)equipment.pet.steer(dx,dy);
    else rotate(dx,dy);
  },delta=>{
    if(state.scout)equipment.pet.zoom(delta*1.45);
    else if(state.free){if(!bossZoom(delta*1.45))flight.dolly(-delta*1.6)}
    else zoom(goal+delta*1.45);
  },()=>scoutTouchOrbit(state.scout,false,performance.now()),document,weaponTouch);
  canvas.onpointerdown=e=>{
    if(dismissal.pending(e.pointerId)){
      dismissDrags.add(e.pointerId);canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});tap=walking=null;return;
    }
    if(boss.frozen&&(inGame()||riding()))return;
    // Left click/touch on a ridden giant is a candidate shot, not a
    // weapon-down event: movement can still become a camera orbit.
    if(directRiding()&&e.button===0&&e.pointerType!=='touch'){
      if(mountPress.down(e)){
        canvas.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
        mountDrag=e.pointerId;tap=walking=null;e.preventDefault();
      }
      return;
    }
    const target=inGame()&&atlasTick.pick(e);
    if(target){
      objectPress={id:e.pointerId,x:e.clientX,y:e.clientY,target,start:e};
      canvas.setPointerCapture(e.pointerId);tap=walking=null;return;
    }
    if(!(saddleView()&&e.pointerType==='touch')&&!state.deck?.v7?.ride?.vehicle&&(inGame()||riding())&&equipment.down(e)){tap=walking=null;return}
    canvas.setPointerCapture(e.pointerId);
    if(!pointers.size&&e.button===0)worldTap.down(e);
    tap=!saddleView()&&!state.deck?.escort&&!state.scout&&!state.free&&!pointers.size&&e.button===0?[e.clientX,e.clientY]:null;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  };
  canvas.onpointermove=e=>{
    if(objectPress?.id===e.pointerId){
      if(Math.hypot(e.clientX-objectPress.x,e.clientY-objectPress.y)<=8)return;
      const {start}=objectPress;objectPress=null;
      if(weaponTouch())equipment.down(start);
    }
    const direct=e.pointerId===mountDrag,menuDrag=dismissDrags.has(e.pointerId),worldPointer=pointers.has(e.pointerId);
    if(direct&&mountPress.move(e))return;
    if(!direct&&!menuDrag&&!worldPointer&&!directRiding()&&(inGame()||riding())&&!boss.frozen&&equipment.move(e))return;
    if(!riding()&&state.scout?.giant&&e.pointerType==='mouse')equipment.mountedPointer(e);
    if(!pointers.has(e.pointerId))return;
    const [x,y,d]=gesture();
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const [u,v,l]=gesture(),dx=u-x,dy=v-y;
    if(!direct&&!menuDrag&&worldTap.move(e))return;
    if(e.pointerType==='touch'||e.buttons&1)tap=null;
    // Touch rotation belongs exclusively to the capture-phase recognizer.
    if(e.pointerType==='touch')return;
    if(state.scout){
      if(d>1&&l>1)equipment.pet.zoom(Math.log(d/l)*1.45);
      else equipment.pet.steer(dx,dy);
      return;
    }
    if(tap&&Math.hypot(tap[0]-u,tap[1]-v)>5)tap=null;
    if(state.free){
      if(pointers.size===1)rotate(dx,dy);
      else if(d>1&&l>1&&!bossZoom(Math.log(d/l)*1.45))flight.dolly(Math.log(l/d)*1.6);
      return;
    }
    if(d>1&&l>1){zoom(goal+Math.log(d/l)*1.45);if(Math.abs(l-d)<3)rotate(dx,dy);}
    else if((e.buttons&2)||e.shiftKey||(!tap&&!state.map))rotate(dx,dy);
  };
  canvas.onpointerup=e=>{
    if(objectPress?.id===e.pointerId){
      const {target,x,y}=objectPress;objectPress=null;
      if(inGame()&&Math.hypot(e.clientX-x,e.clientY-y)<=8)target.run();
      return;
    }
    if(dismissDrags.delete(e.pointerId)){pointers.delete(e.pointerId);tap=null;return}
    if(e.pointerId===mountDrag){
      if(directRiding()&&!boss.frozen)mountPress.up(e);else mountPress.reset();
      mountDrag=null;pointers.delete(e.pointerId);tap=null;return;
    }
    const realTap=worldTap.up(e);
    if(!realTap)tap=null;
    if(equipment.release(e))return;
    if(realTap&&riding()&&equipment.pet.revealHead(e)){walking=null;pointers.delete(e.pointerId);tap=null;return}
    if(realTap&&(state.scout&&!riding()?equipment.pet.clicked(e):
      (inGame()||riding())&&equipment.completeTouchTap(e))){
      walking=null;pointers.delete(e.pointerId);tap=null;return;
    }
    if(state.scout)tap=null;
    if(tap&&!state.free&&state.deck){
      walking=streetTap(C,state.deck,camera.getPickRay(new C.Cartesian2(e.clientX,e.clientY)),state.body.lift);
    }else if(tap&&!state.free){
      const ray=camera.getPickRay(new C.Cartesian2(e.clientX,e.clientY));
      let point=ray&&globe.pick(ray,scene);
      if(point&&(field.edits.length||field.earth.holes.length||field.earth.pits.length||field.dens.active.size)&&scene.pickPositionSupported&&state.range<300){
        const hit=scene.pickPosition(new C.Cartesian2(e.clientX,e.clientY));
        if(hit)point=hit;
      }
      if(point){
        const p=C.Cartographic.fromCartesian(point),lon=p.longitude/rad,lat=p.latitude/rad;
        $('action').value='';walking={lon,lat};
      }
    }
    pointers.delete(e.pointerId);tap=null;
  };
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(objectPress?.id===e.pointerId)objectPress=null;
    if(belt.tool.pointer===e.pointerId||belt.tool.guardPointer===e.pointerId)equipment.cancel();
    if(e.pointerId===mountDrag){mountPress.reset();mountDrag=null}
    pointers.delete(e.pointerId);dismissDrags.delete(e.pointerId);worldTap.reset();tap=null;
  };
  window.addEventListener('keydown',e=>{
    if(!studio.hidden){if(e.key==='Escape')viewer.close();return;}
    if(!$('mageView').hidden){
      if(e.key==='Escape')$('closeMage').click();
      return;
    }
    if(!help.open&&e.key==='Escape'&&!e.repeat){
      e.preventDefault();
      if(equipment.pipe.open)equipment.pipe.close();
      else if(!$('skyPanel').hidden)$('closeSky').click();
      else if(!$('climate').hidden&&!menu.open)$('weather').click();
      else menu.toggle();
      return;
    }
    if(menu.open)return;
    if(e.key==='Home'&&!help.open){e.preventDefault();$('near').click();return}
    if(help.open||e.target.tagName==='INPUT'||e.target.tagName==='SELECT'||e.altKey||e.metaKey)return;
    if(inGame()&&equipment.line.crossing&&['q','e'].includes(e.key.toLowerCase())){
      e.preventDefault();keys.delete(e.key.toLowerCase());
      if(!e.repeat)equipment.line.command(e.key.toLowerCase());
      walking=null;return;
    }
    if(e.key==='Control'&&(inGame()||state.scout?.giant)){
      e.preventDefault();
      if(!e.repeat){walking=null;setSpin(false);equipment.toggleFocus()}
      return;
    }
    if(e.ctrlKey)return;
    if(state.scout?.giant&&!state.scout.giant.rabbit&&['KeyI','KeyL'].includes(e.code)){
      e.preventDefault();
      if(!e.repeat)state.scout.trick=e.code==='KeyI'?'invert':'loop';
      return;
    }
    if(state.scout&&e.code==='Space'){
      e.preventDefault();
      if(!boss.frozen&&!e.repeat)pad.request('jump');
      return;
    }
    if((state.free||state.scout)&&(e.code==='Space'||e.key.toLowerCase()==='c')){
      e.preventDefault();keys.add(e.key.toLowerCase());return;
    }
    if(!state.free&&!state.map&&state.range<=playRange&&(e.code==='Space'||e.key.toLowerCase()==='c')){
      e.preventDefault();
      keys.add(e.key.toLowerCase());
      if(!boss.frozen&&!e.repeat)pad.request(e.code==='Space'?'jump':'dodge');
      return;
    }
    const k=e.key.toLowerCase();
    if(!e.repeat&&k==='f'&&!state.scout){e.preventDefault();recenter();return}
    if(!e.repeat&&inGame()&&/^[12345]$/.test(k)){belt.select(+k-1);return}
    if(k==='h'&&!e.repeat){document.body.classList.toggle('clean');$('restoreSky').hidden=true;}
    if(k==='?'&&!e.repeat)$('help').click();
    if(k==='+'||k==='='||k==='-'){
      const amount=k==='-'?-.42:.42;
      if(bossZoom(-amount))return;
      if(state.scout)equipment.pet.zoom(-amount);
      else if(state.free)flight.dolly(amount);else zoom(goal-amount);
    }
    if(['w','a','s','d','shift','q','e','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){
      e.preventDefault();if(watching)recenter();keys.add(k);walking=null;
    }
  });
  window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
  function pauseInput(){stopControls();flight.stopInput();}
  window.addEventListener('blur',pauseInput);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseInput()});
  function move(dt){
    if(!state.deck?.escort&&!equipment.line.crossing)rotate((axis('q','e')+axis('arrowleft','arrowright'))*dt*220,axis('arrowdown','arrowup')*dt*140);
    const input=pad.read(),x=axis('d','a')+input.x,y=axis('w','s')+input.y;
    if(!state.map&&state.range<=playRange){
      if(state.dead)return false;
      let strength=Math.hypot(x,y),direction=movementBearing(state,x,y),remaining;
      input.rise||=keys.has(' ');
      input.dive||=keys.has('c');
      if(!state.deck?.escort&&equipment.line.move(dt,y,input.jump,x)){walking=null;return true}
      // Space is vertical in water, including on a flooded street. Only
      // an intentional directional evasion can start a horizontal stroke.
      if(state.body.swimming){
        input.jump=input.dodge&&strength>0;
        if(input.rise||input.dive)walking=null;
      }
      const pace=1-.62*(state.tool?.aim||0);
      const aiming=state.tool?.focused;
      if(strength)walking=null;
      const auto=walkPin(state,input,strength>.08||input.jump||input.dive||input.rise);
      if(auto){walking=null;direction=auto.yaw;strength=1;remaining=auto.d}
      if(walking){
        const east=state.deck?walking.x-state.deck.x:wrap(walking.lon-state.lon)*Math.cos(state.lat*rad)*111195;
        const north=state.deck?state.deck.z-walking.z:(walking.lat-state.lat)*111195;
        remaining=Math.hypot(east,north);
        direction=Math.atan2(east,north);strength=1;
      }
      if(strength)state.steering=direction;
      if(strength||input.jump||input.dodge)$('action').value='';
      if(state.deck){
        if(!boss.streets)return false;
        if(state.deck.escort){
          flyBeside(state.deck,boss.streets.chart,{x,y,aim:state.tool?.down,rise:input.rise||keys.has('e'),dive:input.dive||keys.has('q'),boost:keys.has('shift')},dt);
          state.travel=state.deck.travel;state.steering=state.travel;
          return false;
        }
        const stride={...input,canGrip:hasArm(state,'L')&&hasArm(state,'R'),direction,strength,remaining,
          climbAxis:walking||auto?undefined:clamp(y,-1,1),run:input.run||keys.has('shift'),mobility:mobility(state),factor:terrainState.speed*1.48*pace};
          const mount=state.deck.mount;
          if(mount?.riding)stride.factor*=mount.a.rabbit?2.8:3.5;
          if(state.deck.v7){
            if(strength>.08||input.jump||input.dodge)state.deck.v7.cancelTravel();
            state.deck.v7.input=stride;
          }
          const moved=state.deck.v7?.ride?0:strideOnDeck(state.deck.v7||boss.streets,state.deck,state.body,stride,dt);
        if(walking&&(!moved||remaining<=state.body.speed*dt+.05))walking=null;
        if(state.body.ragdoll){walking=null;state.steering=undefined}
        else if(state.body.ledge?.climbing)state.steering=state.deck.travel;
        else if(aiming)state.deck.travel=state.tool.aimBearing;
        state.travel=state.deck.travel;
        return moved;
      }
      if(giants.contact.control(state,{...input,x,y,strength,direction,arms:hasArm(state,'L')&&hasArm(state,'R')},dt))return true;
      const hold=restraint(state,dt);
      const launch=!state.body.ragdoll&&state.body.onBed&&(input.jump||input.rise)&&mobility(state)*hold>0;
      if(launch)pushOff(state.body);
      const walkingBed=state.body.onBed;
      const entering=!state.body.swimming,down=Math.max(0,-state.body.vy);
      const moved=advance(state.body,state,{...input,canGrip:hasArm(state,'L')&&hasArm(state,'R'),jump:!launch&&input.jump,direction,strength,remaining,
        run:!walkingBed&&(input.run||keys.has('shift')),mobility:mobility(state),factor:terrainState.speed*1.48*pace*hold*(walkingBed?.62:1)},dt,support);
      const body=state.body;
      body.charted=shore.info.active;
      if(aiming&&!body.ledge&&!body.ragdoll)state.travel=state.tool.aimBearing;
      if(!body.lift&&!body.swimming){wounds.land(down);if(down>7)caves.disturb(state,state.walkZ,down)}
      if(body.ragdoll){walking=null;state.steering=undefined;return moved}
      const dive=(Number(input.dive)-Number(input.rise))*mobility(state)*hold;
      // After an intentional dive settle into neutral trim when the input
      // is released. Passive immersion after jumping retains its buoyancy.
      if(dive)body.holdDepth=(body.depth||0)>1.5;
      if((body.depth||0)<.6)body.holdDepth=false;
      if(entering&&body.swimming&&body.sink>.1)terrainState.simulation.displace(state,.075,body.sink);
      if(walkingBed){
        const supportHere=support(state.lon,state.lat,false);
        if(supportHere.column>=chest&&!supportHere.pond){
          if(body.lift>.02||body.autoJump)pushOff(body);
          else{
            body.depth=supportHere.column;
            body.immersionBlend*=Math.exp(-dt*8);
            if(walking&&(!moved||remaining<=body.speed*dt+.05))walking=null;
            return moved;
          }
        }else{body.onBed=false;body.depth=body.immersionBlend=0}
      }
      const pocket=body.swimming&&cavern(state.lon,state.lat);
      const poolDepth=pocket?.pool-pocket?.height;
      const waterDepth=poolDepth>0?poolDepth:body.swimming?(terrainState.simulation.water.at(state)?.depth??scene.waterDepth(state,lakes.contains(state.lon,state.lat))):0;
      const rock=poolDepth>0?{floor:-poolDepth,ceiling:pocket.ceiling-pocket.pool}:bed.passage(state,-(body.depth||0),.41);
      const column=rock.cave?-rock.floor:Math.min(waterDepth,-rock.floor);
      buoyancy(body,dive,column,dt,input.run||keys.has('shift'));
      if(body.swimming&&!(poolDepth>0)&&!terrainState.simulation.water.at(state)&&!lakes.contains(state.lon,state.lat))
        plantFeet(body,column,rock.ceiling,dive,dt);
      if(body.swimming&&body.depth<1.52-rock.ceiling){
        body.depth=1.52-rock.ceiling;body.sink=Math.max(0,body.sink);
      }
      if(walking&&(!moved&&!body.autoJump||remaining<=state.body.speed*dt+.05))walking=null;
      if(moved)left=Math.sin(direction-state.heading)<0;
      return moved;
    }
    if(state.body.action!=='Idle'||state.body.buffer)state.body=locomotion();
    walking=null;
    return false;
  }
  let clockLag=0;
  const profile=query.get('fps')==='1'?frameProfile():null;
  function update(t){
    profile?.begin();
    // Use the previous elapsed time to shrink the Cesium upload slice
    // during a hitch. Allow recovery when a landing site needs tiles.
    if('_loadQueueTimeSlice' in globe._surface){
      const delay=t-last;
      globe._surface._loadQueueTimeSlice=first?(mobile?1.65:2.25):
        delay>25?.55:delay>12?.9:1.35;
    }
    const realDt=Math.max(0,(t-last)/1000);last=t;
    if(adaptive&&inGame()&&!first&&!document.hidden){
      const next=adaptive(t,realDt*1000);
      if(next!==block){block=next;pixelSize()}
    }
    const focusDt=Math.min(.1,realDt);
    const browsing=menu.open||help.open||!$('skyPanel').hidden||!$('climate').hidden||equipment.pipe.open;
    const browsingRate=Math.min(belt.focus(focusDt,browsing),equipment.pet.belt.focus(focusDt));
    const blur=browsingRate<1&&!document.body.classList.contains('d-no-blur')?'blur('+((1-browsingRate)*2.9/.57).toFixed(2)+'px)':'';
    if(canvas.style.filter!==blur)canvas.style.filter=blur;
    const rate=browsingRate*boss.slowdown;
    clockLag+=realDt*1000*(1-rate);
    t-=clockLag;
    const dt=Math.min(.08,realDt)*rate;

    if(state.deck&&(boss.dead||state.free||state.map))unboard();
    if(state.deck?.mount?.riding&&!state.deck.mount.a.rabbit&&state.deck.waterColumn>0&&levelOf(state.deck)==='back'){
      unboard(true);
    }
    if(state.returnFromMount){
      const exit=state.returnFromMount;delete state.returnFromMount;
      if(!state.scout&&!state.free&&!state.map&&!state.deck){
        stopControls();
        // Return directly to the close chase camera. The scout's
        // distance and orientation are not a valid player camera.
        state.heading=exit.heading;state.tilt=37;state.range=14;goal=Math.log(14);
        if(Number.isFinite(exit.height))state.walkZ=exit.height;
        state.follow=null;rig={};followRig={};
        if(state.supportFrame)state.supportFrame.carry=0;
        cameraPath(false,0,true);
      }
    }
    const delta=state.free?0:goal-Math.log(state.range);
    // Limit travel in log-space. Never gate a frame on network or tile readiness.
    if(state.free){
      if(axis('arrowright','arrowleft')||axis('arrowup','arrowdown'))setSpin(false);
      if(!watching)flight.step(dt,keys.has('shift'));
    }else state.range=Math.exp(zoomStep(Math.log(state.range),goal,dt));
    const playing=inGame(),fighting=playing||riding();
    if(playing&&!state.map&&!state.free)mealTick(dt);
    if(!playing){
      walking=null;
      if(followRig.arm!=null)followRig={};
      if(!state.free&&!state.scout&&!menu.open&&!help.open)rotate((axis('q','e')+axis('arrowleft','arrowright'))*dt*220,axis('arrowdown','arrowup')*dt*140);
    }
    if(menu.open||help.open){
      pad.read();
      if(playing&&!boss.frozen&&!state.deck&&!state.body.ledge?.giant)advance(state.body,state,{strength:0,direction:state.heading},dt,support);
    }
    if(boss.frozen){pad.read();walking=null}
    state.danger=null;
    if(directRiding()&&!boss.frozen&&!menu.open&&!help.open)mountPress.tick(performance.now());else mountPress.reset();
    equipment.begin(dt,fighting&&!boss.frozen&&!first&&!menu.open&&!help.open&&$('mageView').hidden&&studio.hidden);
    state.steering=undefined;
    if(state.scout){
      const input=pad.read();
      state.body.speed=0;
      const controls={
        x:clamp(input.x+axis('d','a')+axis('arrowright','arrowleft'),-1,1),
        y:clamp(input.y+axis('w','s')+axis('arrowup','arrowdown'),-1,1),
        toggle:input.jump,rise:input.rise||keys.has('e'),dive:input.dive||keys.has('q'),
        bank:axis('e','q'),trick:input.trick||state.scout.trick,
        land:keys.has('c'),boost:boosted(state.scout,keys)
      };
      const running=!boss.frozen&&!menu.open&&!help.open&&!first;
      if(running)pilotPin(state,controls,boss);
      equipment.pet.step(running?dt:0,controls);
      if(state.scout)state.scout.trick=null;
    }
    if(playing&&!state.deck&&!state.scout&&!boss.frozen&&!menu.open&&!help.open)scene.carrots?.step(state,dt);
    const leave=state.body.departure;
    if(leave&&!state.deck&&playing&&!menu.open&&!boss.frozen){
      // Inherit the carrier's course, then let aerodynamic drag take over.
      const ds=leave.velocity*(1-Math.exp(-dt*1.7))/1.7;
      state.lon=wrap(state.lon+ds*Math.sin(leave.heading)/(111195*Math.max(.01,Math.cos(state.lat*rad))));
      state.lat=clamp(state.lat+ds*Math.cos(leave.heading)/111195,-89.999,89.999);
      leave.velocity*=Math.exp(-dt*1.7);
    }
    let moving=playing&&!boss.frozen&&!menu.open&&!help.open&&move(dt);
    interior?.tick(dt);
    const routeTime=Date.now()-clockLag+(state.deck?.offset||watching?.offset||0);
    if(state.deck?.v7?.hub)scene.journey=journey(routeTime-boss.journeyLag);
    else scene.journey=null;
    scene.v7Lake=boss.streets?.chart?.surface;
    atlasTick(dt);
    if(state.deck?.v7?.ride)moving=state.body.speed>.05;
    const sectionRoom=!state.deck&&!interior&&cavern(state.lon,state.lat);
    scene.sectionEarth=!!(sectionRoom?.cell&&caves.net&&tight(caves.net,sectionRoom.cell));
    if(!scene.sectionEarth&&!state.deck?.v7?.cut)delete state.sectionRig;
    if(state.boardFromLine){
      const entry=state.boardFromLine;delete state.boardFromLine;
      if(!state.deck)boardCity(null,entry);
    }
    const level=scene.level=levelOf(state.deck);
    const separateLevel=level==='inside',onEarth=level==='earth';
    if(separateLevel&&boss.spine){
      scene.journey=journey(routeTime-boss.journeyLag);
      boss.followJourney(scene.journey);
    }else boss.locate(routeTime,fighting&&!first?state:null,dt,!!watching?.boss);
    const deckView=state.deck;
    const horizon=!onEarth&&!separateLevel&&(state.range>95||Math.abs(deckView.z)>1260||deckView.x<1300||deckView.x>11300);
    globe.show=(onEarth||horizon)&&!scene.v7Hidden;
    mist.tick(dt,state,boss);
    boss.tracking=false;
    if(state.scout?.approach&&!boss.frozen&&!menu.open&&!help.open&&!first){
      approach(state,boss,dt,(p,enu)=>globePoint(C,p,enu),ground);
    }
    state.follow=playing&&!first?lens(follow(dt),state,dt,scene.sectionEarth||state.deck?.v7?.cut):null;
    if(state.follow&&state.deck?.v7?.hub){
      const cut=state.deck.v7.cut,pitch=cut?.48:Math.max(-.09,Math.min(1.37,state.tilt*rad-.10));
      Object.assign(state.follow,{pitch,lookPitch:pitch-(cut?.035:.108),range:cut?15:Math.min(30,Math.max(8,state.range*1.18))});
    }
    if(state.follow&&state.deck?.v7?.hold){
      const h=state.deck.v7.hold,k=Math.min(1,h.time/1.6);
      for(const a of ['pitch','lookPitch','range','heading'])if(Number.isFinite(h[a]))state.follow[a]=h[a]*(1-k)+state.follow[a]*k;
    }
    if(state.deck){
      boss.draw(state,dt);
      if(!boss.spine){
        const p=boss.pose;
        camera.lookAt(C.Cartesian3.fromDegrees(p.lon,p.lat,p.z),new C.HeadingPitchRange(p.heading,-.45,15000));
        return;
      }
      if(!state.deck.placed){
        const q=state.deck,chart=boss.streets.chart;
        const visited=chart&&visit(q,chart,state.body);
        if(q.london&&chart?.town){
          const {x,y,z}=chart.town.spawn;
          q.x=x;q.z=z;q.y=y;
        }
        if(visited)q.placed=true;
        else if(q.flank){
          q.y=530;q.z=q.flank*(chart.side(q.x,q.y,q.flank)+.45);
        }else{
          let h=boss.streets.sample(q.x,q.z,q.london?q.y:chart?.groundAt(q.x,q.z).height);
          if(h.blocked){
            const {x,y,z}=chart.town.nearest(q.x,q.z);
            q.x=x;q.z=z;h=boss.streets.sample(x,z,y);
          }
          q.y=h.height;
          if(h.level>q.y){
            q.lake=h.level;q.y=footing(h.level,h.level-q.y).height;
          }
        }
        state.deck.placed=true;
      }
      deckCamera(C,camera,boss,state,cameraPitch(state.range,state.tilt)*rad,dt);
      if(state.follow&&state.follow.lookPitch<state.follow.pitch){
        camera.lookUp(state.follow.pitch-state.follow.lookPitch);
        state.aimView.pitch=state.follow.lookPitch;
      }
    }
    observe(dt);
    if(passHUD){passHUD(boss);if(!boss.pass)passHUD=null}
    $('showcase').hidden=!boss.tracking||!boss.previewing;
    if(!$('showcase').hidden){
      const a=boss.battle;
      $('moveName').textContent=a?(a.age<0?'Carga':a.age<a.duration?'Activo':'Disipación'):'En ruta';
    }
    const status=$('bossStatus'),p=boss.pose;
    if((menu.open||boss.tracking)&&frames%12===0){
      status.textContent=(watching?.offset?'Vista previa · ':'')+p.stage+' · '+p.lat.toFixed(3)+'°, '+p.lon.toFixed(3)+'° · hacia '+p.next;
    }
    const observer=state.scout??state.free??state.map??state;
    $('travelHere').hidden=!state.map||!!state.free;
    if(rotating&&!watching&&!state.scout&&!playing&&!help.open)observer.heading+=dt*.34;
    const view=dome.start(t);
    const {lon,lat}=observer,heading=state.follow?.heading??observer.heading;
    const h=ground(lon,lat);
    if(onEarth&&!interior)caves.tick(state,t,!first||Number.isFinite(h)&&readyAt(lon,lat,observer.range,t),dome.info.shared.beam);
    if(state.scout)equipment.pet.camera();
    else if(state.free){
      const lake=lakes.contains(lon,lat);
      const pool=runoff().at(observer);
      const wet=Number.isFinite(h)&&(h<.2||lake)&&!(field.cell(observer).heat<-.1);
      if(boss.tracking&&boss.pose.z<1600){
        // During a long camera jump the globe may still resolve a coarse
        // inland tile. A dive is confined to the charted ocean basins.
        flight.place(0,undefined,scene.waterDepth(observer,false));
      }else if(pool?.depth>.5&&pool.ice<.02)flight.place(pool.level,view.elevation,pool.depth);
      else flight.place(wet?h:scree?.top(lon,lat,h)??h,view.elevation,wet?scene.waterDepth(observer,lake):0);
      if(boss.tracking)watching.pose.altitude=observer.altitude;
    }
    else if(state.map){if(Number.isFinite(h))observer.floor=h}
    else if(Number.isFinite(h))surface=h;
    const floor=observer.floor??surface,range=observer.range;
    scene.backgroundColor=C.Color.lerp(sky,space,clamp(Math.log(range/35000)/Math.log(8),0,1),background);
    // A fixed threshold while running avoids alternating two levels at every turn.
    const mothFlight=state.scout?.giant&&!state.scout.giant.rabbit&&!state.deck?state.scout:null;
    const landError=mothFlight?(mobile?4.8:3.7):boss.pass?3.5:(mobile?10:9)-(mobile?6:5.5)*clamp((range-30000)/120000,0,1);
    // The zoom is relative to the moving bridge, not the Earth below it.
    const earthRange=state.deck?Math.max(900,Math.abs(camera.positionCartographic.height-floor)):range;
    const blueWater=(state.body.swimming||state.body.onBed)&&!state.deck&&!state.map&&!state.free&&!state.scout&&h<.2&&range<130&&shore.shoreDistance(observer)>225;
    // Below the waves the globe shader discards the entire ocean surface.
    // Keep the height tiles resident without refining that invisible skin.
    const deepWater=blueWater&&state.body.depth>12;
    globe.maximumScreenSpaceError=state.deck?(mobile?38:26):deepWater?18:blueWater?(mobile?4:3):landError;
    if(adaptive&&block>2&&!state.deck&&!mothFlight)globe.maximumScreenSpaceError*=1+.18*(block-2);
    if((onEarth||horizon)&&t-lastPlan>(state.deck?1500:mothFlight?110:250)){
      const key=[lon,lat,earthRange,heading,delta<-.03].join('/');
      if(key!==planKey){
        terrain.plan(lon,lat,mothFlight?Math.max(earthRange,mothFlight.altitude-mothFlight.floor):earthRange,heading,!state.deck&&delta<-.03,mothFlight);
        planKey=key;
      }
      lastPlan=t;
    }
    if(onEarth||horizon)terrain.stream.tick();
    if(state.free||rig.map!==state.map||range>3000||first)rig={map:state.map};
    camera.frustum.near=range<3000?.10:Math.max(1,range*.0002);
    if(!state.scout&&!state.free&&!state.deck){
      const supportHere=state.map?null:support(lon,lat,false,surface);
      const supportHeight=state.map?floor:supportHere.height;
      if(!state.map){
        if(diveStart&&state.body.swimming&&readyAt(lon,lat,range,t)){
          const inlet=caves.net?.marine&&caves.locate(state,0);
          state.body.depth=Math.max(0,inlet?-inlet.height-1.7:scene.waterDepth(state,lakes.contains(lon,lat))-6);
          state.body.holdDepth=true;diveStart=false;rig={};$('action').value='';
        }
        const nextZ=state.body.cableZ??swimOrigin(supportHere,state.body)+(state.body.swimming&&(!supportHere.pond||supportHere.basin)?(water.height?.(state)||0)*Math.exp(-(state.body.depth||0)):0)+(state.body.swimming&&water.height?0:state.body.bob||0);
        // Terrain can change LOD on the first Earth frames. Rebase the
        // remaining fall instead of adding a newly loaded mountain twice.
        const d=state.body.departure;
        if(d&&Number.isFinite(nextZ)){
          d.z+=state.body.lift-d.lift;
          state.body.lift=d.lift=Math.max(0,d.z-nextZ);
          if(d.lift===0||d.velocity<1)delete state.body.departure;
        }
        if(Number.isFinite(nextZ))state.walkZ=nextZ;
        else if(!Number.isFinite(state.walkZ))state.walkZ=Number.isFinite(surface)?surface:0;
      }
      const submerged=clamp((state.body.depth||0)*.65,0,1);
      const trim=(state.body.immersionBlend||0)*(.59*(state.tool?.aim||0)+1.18*submerged*(1-.42*(state.tool?.aim||0)));
      const target=(state.map?supportHeight:state.walkZ+(state.body.stepOffset||0))+clamp((playRange-range)/(playRange-followLimit),0,1)*(1.86+Math.max(.68*state.body.lift,state.body.lift-.75)-trim);
      // Resolve the elevated orbit before the final ground clearance pass.
      const pitch=state.follow?.pitch??cameraPitch(range,state.tilt)*rad;
      let viewPitch=pitch;
      if(range<=3000){
        C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(lon,lat,0),C.Ellipsoid.WGS84,frame);
        const inside=cavern(lon,lat);
        const depth=!state.map&&(state.body.swimming||state.body.onBed)?(state.body.depth||0)*(1-zoomBlend(range,followLimit,playRange)):0;
        const zoomRange=state.follow?.range??range;
        const divePitch=swimPitch(pitch,zoomRange,depth);
        const lookPitch=Math.min(divePitch,state.follow?.lookPitch??divePitch);
        // A terrain tile can replace a provisional height by hundreds of metres.
        if(Math.abs(target-rig.pivot)>7)rig={map:state.map};
        if(!state.map&&state.body.lift>4&&Math.abs(state.body.vy)>14){
          rig.pivot=target;rig.pivotVelocity=0;
        }
        const ride=state.supportFrame;
        if(ride){if(Number.isFinite(rig.pivot))rig.pivot+=ride.carry;ride.carry=0}
        const shot=orbitCamera(rig,dt,target,zoomRange,divePitch,eyeProbe,!!inside,depth,lookPitch);
        const centre=C.Cartesian3.fromDegrees(lon,lat,shot.pivot),orbit=new C.HeadingPitchRange(heading,-shot.angle,shot.range);
        if(ride)camera.lookAtTransform(supportFrame(C,centre,ride),orbit);
        else camera.lookAt(centre,orbit);
        if(shot.look)camera.lookUp(shot.look);
        if(interior&&!state.tool?.aim)interior.compose(camera,dt,shot.range);
        viewPitch=shot.angle-shot.look;
        if(state.follow)state.follow.eyeRange=shot.range;
      }else camera.lookAt(C.Cartesian3.fromDegrees(lon,lat,target),
        new C.HeadingPitchRange(heading,-pitch,range));
      state.aimView={heading,pitch:viewPitch};
      if(!first&&view.elevation!==undefined&&range<26000)
        camera.lookUp((viewPitch+view.elevation)*(1-clamp((range-6000)/20000,0,1)));
    }
    if(state.follow){
      const view=state.follow,track=state.tool?.tracking;
      const pitch=state.aimView?.pitch??view.pitch;
      const arm=view.eyeRange??view.range,fov=camera.frustum.fovy;
      // Keep the centre reticle clear of the archer's head. With a short
      // boom the feet have less room below the centre of the image.
      const space=Math.max(0,.4*fov-Math.atan2(1.85,arm));
      const look=!track&&state.tool?.id==='bow'
        ? Math.min(.17*fov,space)*clamp(pitch/.38,0,1)
        : frameLook(track,view.heading,pitch,arm,fov);
      followRig.look??=0;
      const correction=damp(followRig,'look',look,dt,10);
      if(Math.abs(correction)>.0001){
        camera.lookUp(correction);
        if(state.aimView)state.aimView.pitch-=correction;
      }
    }
    // The giant moth can be hundreds of metres away and facing the rider.
    // Start on its tracking camera instead of sweeping past it during takeoff.
    const mountingMoth=state.scout?.giant&&!state.scout.giant.rabbit;
    cameraPath(!!state.scout,dt,first||mountingMoth||(!playing&&!state.scout));
    if(!state.deck){
      boss.draw(fighting?state:null,dt);
      if(boss.touch&&!(state.noBoardUntil>performance.now())&&(playing||riding()&&!boss.touch.flank)&&!first&&!menu.open)boardCity(null,boss.touch);
    }
    battle.camera(boss,camera);
    if(playing&&!state.deck&&!state.free&&!state.scout&&!boss.frozen)giants.shock.apply(camera);
    caves.updateEye();
    let eyeDepth=0,inPool=false,probe;
    if(state.portrait&&!state.deck&&!state.free&&!state.map&&Number.isFinite(state.walkZ)){
      const bearing=state.bearing??state.travel??state.heading;
      const elapsed=t*.001;
      const angle=bearing+Math.PI+.23+.085*Math.sin(elapsed*.19);
      const target=C.Cartesian3.fromDegrees(lon,lat,state.walkZ+1.33);
      const aspect=scene.canvas.clientWidth/Math.max(1,scene.canvas.clientHeight);
      camera.lookAt(target,new C.HeadingPitchRange(angle,-.135,Math.max(5.25,3.92*aspect)));
    }
    const meal=scene.carrots?.updateMeal();
    if(meal)feedingShot(C,camera,meal,giants.view,ground,state);
    const geo=camera.positionCartographic;
    const sampleEye={lon:geo.longitude/rad,lat:geo.latitude/rad};
    if(state.deck){
      const q=state.deck;
      eyeDepth=separateLevel||q.v7?.room?0:immersion(geo.height,Math.max(0,boss.crest),scene.diveDepth);
      if(q.lake!==undefined)eyeDepth=Math.max(eyeDepth,immersion(q.y+q.cameraHeight,q.lake,scene.diveDepth));
    }
    else if(state.free&&boss.tracking)eyeDepth=immersion(geo.height,boss.crest,scene.diveDepth);
    else if((state.free||state.scout||playing)&&geo.height<floor+3+Math.max(0,boss.crest)){
      const pool=runoff().at(sampleEye);
      const top=ground(sampleEye.lon,sampleEye.lat);
      const lake=lakes.contains(sampleEye.lon,sampleEye.lat);
      const wet=Number.isFinite(top)&&(top<.2||lake)&&!(field.cell(sampleEye).heat<-.1);
      const cavePool=cavern(sampleEye.lon,sampleEye.lat,geo.height)?.pool;
      const level=Number.isFinite(cavePool)?cavePool+water.height(sampleEye):pool?pool.ice<.02&&pool.depth>.04?pool.level:NaN:
        wet?(lake?top:boss.crest)+water.height(sampleEye):NaN;
      eyeDepth=immersion(geo.height,level,scene.diveDepth);
      if(Number.isFinite(cavePool))probe={...sampleEye,eye:geo.height,lake:true,base:0,previous:scene.diveDepth,basin:true};
      else if(wet&&!pool)probe={...sampleEye,eye:geo.height,lake:!!lake,
        base:lake?0:boss.crest,previous:scene.diveDepth};
      inPool=(!!pool||Number.isFinite(cavePool))&&eyeDepth>0;
    }
    // Decide the waterline once, after advancing this frame's waves and
    // before drawing the ocean, seabed, whale, sky or underwater filter.
    scene.diveDepth=eyeDepth;
    const combatWater=state.deck?.inside||state.deck?.escort||boss.visible&&(boss.provoked||scene.bowFocus===boss);
    scene.combatWater=(scene.combatWater||0)+(+!!combatWater-(scene.combatWater||0))*(1-Math.exp(-dt*3));
    profile?.mark('movement, camera and Leviathan simulation');
    if(onEarth)terrainState.step(dt,observer);
    if(onEarth)lakes.update(state.deck?{lon,lat,range:earthRange}:observer);
    observer.lake=lakes.contains(lon,lat);
    climate.tick(observer,floor,t);
    const earth=state.deck?{...observer,range:earthRange}:observer;
    if(onEarth)shore.tick(earth,h,t);
    if(onEarth&&Number.isFinite(h)){
      const basin=interior?interior.basin:caves.basin&&!state.deck&&!state.map&&(probe?.basin||caves.basin.near()&&
        (caves.locate(earth,state.walkZ)||caves.locate(sampleEye,geo.height)))?caves.basin:null;
      if(basin)water.tick({...earth,lake:true,basin},basin.level,t,probe?.basin?probe:null);
      else water.tick(earth,h,t,probe);
      if(boss.visible&&!basin)scene.waterContact.whale(boss.pose,boss.spine);
    }
    eyeDepth=scene.diveDepth;
    if(state.free)state.free.immersion=eyeDepth;
    const rider=state.deck;
    scene.onLeviathan=!!rider;
    if(rider)rider.wildlife=!rider.v7?.hub&&rider.frame&&boss.streets?.chart&&boarded(rider)&&!rider.inside&&!rider.v7?.room&&(!rider.v7?.route||rider.v7.route.kind==='Puente')?
      localFauna(rider.v7?.chart||boss.streets.chart,rider,boss.frozen?0:dt,t,view.utc,mobile):[];
    if(!separateLevel)boss.drawWater(dome.info.shared,t,state.body);
    mat.uniforms.submerged=eyeDepth;
    const lakeHere=lakes.contains(lon,lat);
    // On the whale the camera follows the valley at a few metres, even when
    // the seabed is kilometres away. Only build a reef within visual range.
    // Underwater transmission reaches zero at 62 m. Keep a margin for
    // relief and hysteresis, including on the return from the abyss.
    const offshore=!lakeHere&&h<.2&&shore.shoreDistance(observer)>225&&!boss.tracking;
    const bedVisible=!state.deck?.inside&&!state.deck?.v7&&((!state.deck&&!offshore)||
      Math.abs(geo.height-(lakeHere?floor:0)+scene.waterDepth(sampleEye,lakeHere))<(bed.active?104:90));
    const visibleBed=bedVisible&&range<80&&!state.map&&(lakeHere||h<.2||shore.shoreDistance(observer)<18);
    bed.tick(observer,lakeHere?floor:0,inPool||!bedVisible?0:eyeDepth,t,lakeHere,visibleBed&&!inPool);
    const depthLabel=$('diveGauge');
    depthLabel.hidden=eyeDepth<.1||!!state.free&&mobile;
    if(!depthLabel.hidden&&frames%4===0){
      depthLabel.value=eyeDepth.toFixed(1)+' m'+(state.deck?.inside?' · '+heartBearing(state.deck,heading):'');
    }
    dome.tick(t,view,observer);
    const eye=camera.positionWC;
    C.Cartesian3.fromElements(eye.x%4096,eye.y%4096,eye.z%4096,mat.uniforms.detailPhase);
    profile?.mark('terrain, ocean, water particles and atmosphere');
    const ready=!first||Number.isFinite(h)&&readyAt(lon,lat,range,t);
    if(state.deck)flora.suspendLighting();
    if(ready&&!state.deck&&!interior){
      scree.tick(observer,floor,t,state,dt);
      if(range<130)for(const rock of scree.bodies){
        if(rock.z<1||lakeHere)scene.waterContact.move(rock,rock,(lakeHere?floor:0)-rock.z,rock.r);
      }
      grass.tick(observer,floor,t);
      flora.tick(observer,floor,t,dome.info.shared.beam,boss.frozen?0:dt);
    }
    scene.wingWind.begin(boss.frozen?0:dt);
    if(!ready||state.deck){field.dens.clear();fauna.hideNests()}
    if(rider)fauna.deckTick(localObserver(rider),rider.y+state.body.lift+.025,rider.wildlife,t,view.utc,dome.info.shared.beam,rider.frame);
    const animalsReady=!!interior||ready&&!state.deck&&fauna.tick(observer,floor,t,view.utc,dome.info.shared.beam,state,first,dt);
    if(!rider?.v7?.hub&&(ready||state.scout?.giant||rider?.mount||rider?.inside||rider?.v7)&&!interior)giants.tick(observer,dt,view.utc,dome.info.shared.beam,state,dome.info.shared.solarDisk,realDt);
    escortTick(boss,ready&&!first&&!state.deck?fauna.actors:[],fighting&&!first?state:null,
      a=>({h:ground(a.lon,a.lat)}),dt,view.utc);
    // Keep the player's floor if the scout or DEV camera evicts the local tile.
    profile?.mark('vegetation, rocks and ecology');
    const standing=state.walkZ??surface;
    const hasModel=character.tick(state,standing,moving,boss.frozen?0:dt,state.deck?deckStep:footProbe,state.air,field.cell(state).heat<-.1,fauna.actors);
    equipment.finish(dt,hasModel);
    pad.display((playing||!!state.scout)&&!first,state.body,!!state.scout||!!state.deck?.escort,belt.tool.block||boosted(state.scout,keys),!!state.scout?.moving,!!state.scout?.walking,!!state.scout?.giant?.rabbit,
      !!state.scout?.giant&&!state.scout.giant.rabbit,!!state.scout?.landing);
    wounds.tick(dt,observer,fighting&&!first);
    shadows(state,standing,hasModel?character.caster:null,dome.info,t);
    if(!state.deck)placeWindow(C,scene,mat.uniforms,state,standing,!!state.scout||hasModel);
    if(!interior&&ready&&!state.deck&&!boss.frozen&&dt>0){
      const close=range<130&&!state.map;
      const paths=pathsFor(observer,state,close&&hasModel?character.debug:null,close?fauna.visible:[],
        close?scree.loose:[],close?flora.logs:[],dt,close?equipment.pet.contactPoints:[],close?equipment.arrows:[]);
      if(close&&scene.carrots)paths.push(...scene.carrots.paths);
      grass.info.contacts=paths.length;
      grass.info.impulses=movePebbles(paths,observer,scree.loose);
      grass.react(paths,dt);
      flora.react(paths,dt);
    }
    sand(state,observer,hasModel?character.debug:null,fauna.visible,dt,first||menu.open||help.open||boss.frozen);
    if(onEarth||horizon)terrainState.render(observer,floor);
    let deckEye;
    if(state.deck?.frame){
      const inv=C.Matrix4.inverseTransformation(state.deck.frame,new C.Matrix4());
      const p=C.Matrix4.multiplyByPoint(inv,eye,new C.Cartesian3());
      const f=C.Matrix4.multiplyByPointAsVector(inv,camera.directionWC,new C.Cartesian3());
      deckEye={x:state.deck.x+p.x,y:state.deck.y+state.body.lift+.025+p.z,z:state.deck.z-p.y,heading:Math.atan2(f.x,f.y)};
    }
    battle.render(boss,observer,dt,dome.info.shared.solarDisk,fauna,{
      eye:{...sampleEye,z:geo.height,heading:camera.heading},deckEye,ground,wave:water.height,
      pose:hasModel?character.debug:null,arrows:equipment.arrows,wake:scene.waterContact.info.wake,
      face:character.debug?.face,paused:first||menu.open||help.open||!$('mageView').hidden||!studio.hidden,
      shore,waterState:terrainState.simulation.water
    });
    cast.tick(observer,floor,t,moving,left,hasModel||!!state.dead,observer!==state||!playing||!!state.dead,state.body.lift);
    profile?.mark('character, combat, arrows and shadows');
    if(frames++%3===0){
      $('range').value=range>1000?(range/1000).toLocaleString('es',{maximumFractionDigits:1})+' km':Math.round(range)+' m';
      $('elevation').textContent='COTA '+Math.round(observer!==state?floor:standing)+' m';
      $('site').textContent=lat.toFixed(4)+'°  '+lon.toFixed(4)+'°';
      if(!$('distance').matches(':active')){
        const ratio=watching?.boss&&!boss.pass?(watching.zoom||0)/bossZoomLimit:Math.log(state.range/MIN)/Math.log(followLimit/MIN);
        $('distance').value=Math.round(1000*ratio);
      }
      if(first&&ready&&animalsReady){
        if(!relocating){
          settleStart||=t;
          settledFrames=realDt<.035?settledFrames+1:0;
          if(t-settleStart<2200&&(t-settleStart<500||settledFrames<5))return;
        }
        document.body.classList.remove('loading');
        $('message').hidden=true;canvas.dataset.ready='true';first=false;
        $('freeCamera').disabled=false;
        if(relocating){relocating=false;return;}
        installDawn({loot:equipment.loot,menu,state,boss,giants,data,residentHeight:chartHeight,lakes,pet:equipment.pet,query,C});
        if(query.get('colision')==='montana')requestAnimationFrame(()=>{
          trackBoss();boss.startPass(mountainPass());passHUD=passDisplay();
        });
        else if(['vuelo','interior'].includes(query.get('prueba')))requestAnimationFrame(()=>{
          const zone=query.get('prueba')==='vuelo'?'escort':'inside';
          document.querySelector('[data-visit="'+zone+'"]').click();
        });
        else if(['ciudad','lomo'].includes(query.get('leviatham')))requestAnimationFrame(()=>boardCity(query.get('maniobra')));
        else if(query.get('leviatham')==='1')requestAnimationFrame(()=>query.has("ataque")?watchStrike(query.get("ataque")):trackBoss(query.get("maniobra")));
      }
    }
  }
  scene.preUpdate.addEventListener(()=>update(performance.now()));
  // Update even with no player input, after the whale and the camera move
  // and before Cesium collects opaque geometry and silhouette commands.
  scene.preRender.addEventListener(()=>{
    if(state.deck)placeWindow(C,scene,mat.uniforms,state,state.walkZ,!!state.deck.focus&&!state.dead);
  });
  scene.renderError.addEventListener((_,e)=>failure(e));
  canvas.addEventListener('webglcontextlost',()=>failure(new Error('Se perdió la conexión con la GPU. Recarga la página para volver a intentarlo.')));
  if(query.has('debug'))window.hopping={field,caves,equipment,wounds,boss,bed,fauna,terrainState,ground,scree,flora,dome,character,lakes,climate,joins,shore,heights,grass,water,scene,state,terrain,widget,zoom,go};
  if(query.get('fps')==='1'){
    const meter=frameBudget(),counter=document.createElement('output');
    counter.id='frameMeter';
    counter.setAttribute('aria-label','Rendimiento');
    document.body.appendChild(counter);
    let lastReport=0;
    scene.postRender.addEventListener(()=>{
      profile.end();
      if(first||document.hidden)return;
      const now=performance.now();
      meter.update(now,true);
      if(!meter.stats.fps||now-lastReport<900)return;
      lastReport=now;
      const {fps,p95}=meter.stats;
      counter.textContent=Math.round(fps)+' FPS   ·   p95 '+p95.toFixed(1)+' ms';
      window.hoppingPerf={fps,p95,budgetMs:1000/120,...profile.sample(),
        zone:state.deck?'Leviathan':'Earth',arrows:equipment.arrows.length,
        grassSubmitted:grass.info.submitted,floraSubmitted:flora.info.submitted,
        waterParticles:boss.hydraulics?.surfaceParticles??0};
    });
  }
  if(query.has('interior')){
    const {exhibit}=await import('./leviatham/abyss/explore.js');
    interior=exhibit(C,scene,state,query,config=>{
      stopControls();rig={};followRig={};state.body=locomotion();
      Object.assign(state,config);goal=Math.log(config.range);
    });
  }
  // A missing optional resource must not strand the start screen.
  let timeout;
  const result=await Promise.race([preflight,new Promise(resolve=>{
    timeout=setTimeout(()=>resolve([]),18000);
  })]);
  clearTimeout(timeout);
  for(const item of result)if(item.status==='rejected')console.warn('Precarga de Leviathan',item.reason);
  widget.useDefaultRenderLoop=true;
}
boot().catch(failure);
