import {lightWorld} from './leviatham/lightWorld.js';
import {restoreMenu} from './combat/restore.js';
import {contactPaths,movePebbles} from './flora/motion.js';
import {sandContacts} from './magic/sand.js';
import {footing,bedFooting,plantFeet,pushOff,swimOrigin,chest} from './mage/wading.js';
import {caveWorld,destination as caveDestination} from './caves/world.js';
import {restraint} from './fauna/contact.js';
import {playTools} from './mage/play-tools.js';
import {bowView} from './mage/bow-aim.js';
import {flightViewer} from './mage/giyerno-viewer.js';
import {chase,cameraTravel,minTilt,orbitCamera,swimPitch} from './mage/camera.js';
import {floorMap} from './leviatham/floorMap.js';
import {front,floorCount,X,Z,H} from './leviatham/homes.js';
import {passenger,strideOnDeck,deckCamera,streetTap} from './leviatham/footing.js';
import {combat} from './combat/world.js';
import {mobility,hasArm} from './combat/injury.js';
import {battleWorld} from './leviatham/encounter.js';
import {arsenal} from './leviatham/battle.js';
import {spiritWorld} from './leviatham/spiritWorld.js';
import {frameBudget} from './water/budget.js';
import {liveOcean} from './water/live.js';
import {migration,nextPassage} from './leviatham/migration.js';
import {mountainPass,passDisplay} from './leviatham/pass.js';
import {repairTransparency,previewErrors,openWorld,WorldContextError} from './leviatham/graphics.js';
import {islandEnabled} from './leviatham/island.js';
import {worldBoss,followPose} from './leviatham/world.js';
import {depthAt,buoyancy} from './anywater/depth.js';
import {seabed} from './anywater/bed.js';
import {species,worldScale} from './fauna/species.js';
import {shift} from './fauna/ecology.js';
import {wildlife} from './fauna/system.js';
import {giantPrey} from './moth/wild.js';
import {wingWind} from './fauna/wing-wind.js';
import {characterShadow} from './mage/shadows.js';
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
import {controls,movementBearing} from './mage/controls.js';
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
const followLimit=20;
import {gameMenu} from './menu.js';
import {actors} from './field.js';
import {appearance} from './render.js';
import {clamp,wrap,MIN,cameraPitch} from './world.js';

const $=id=>document.getElementById(id),C=window.Cesium,rad=Math.PI/180;
const query=new URLSearchParams(location.search);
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
function failure(e,offerExit=false){
  document.body.classList.remove('loading');
  console.error(String(e),e.stack);
  $('message').hidden=false;
  $('message').textContent='Error del visor 3D. '+e.message;
  if(offerExit){
    const exit=document.createElement('a');
    exit.href='./?magia=1';exit.textContent='Volver al juego';
    $('message').append(document.createElement('br'),exit);
  }
  if(!globalThis.HD_FILES){
    const link=document.createElement('a');
    for(const [href,label] of [['./leviatham.html','Bestiario'],['./?leviatham=1&cpu=1','Seguir a Leviatham · vista ligera']]){
      const a=document.createElement('a');a.href=href;a.textContent=label;
      $('message').append(document.createElement('br'),a);
    }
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
  try{storage=localStorage}catch{}
  const field=landscape(storage,fields);
  scene.waterDepth=(p,lake)=>depthAt(data,p,lake,shore)+bed.extraDepth(p)-(field.dens.active.size?field.dens.delta(p,true):0);
  window.addEventListener('pagehide',field.save);
  const heights=heightSampler(C,globe);
  const character=mage(C,scene,query,widget,lakes.contains);
  const cast=actors(C,scene,lakes.contains);
  const scree=rubble(C,scene,lakes.contains,field,ground);
  scree?.ready.catch(failure);
  const state={travel:0,lon:number('lon',6.911,-180,180),lat:number('lat',45.926,-89.999,89.999),
    range:number('range',11,MIN,followLimit),heading:number('heading',-40,-360,360)*rad,tilt:number('tilt',14,-89.95,89.95)};
  const startingCave=caveDestination(query.get('cueva'));
  if(startingCave){
    Object.assign(state,startingCave,{heading:0,tilt:6,range:query.get('cueva')==='gruta'?6:11});
    diveStart=query.get('cueva')==='marina';
  }
  const caves=scene.caves=caveWorld(C,scene,mat.uniforms,ground,p=>depthAt(data,p,false,shore));
  field.caves=caves;
  function cavern(lon,lat,z=state.walkZ){
    return !state.map&&!state.deck&&!state.free&&caves.net&&!caves.net.marine&&caves.locate({lon,lat},z,.23);
  }
  let goal=Math.log(state.range),block=number('block',2,1,4),surface=0,left=false,walking=null;
  let last=0,lastPlan=-Infinity,first=true,frames=0;
  let planKey,firstTile,relocating=false;
  // A coarse global tile can be kilometres below the actual spawn point.
  // Do not present it as the playable surface or seed chunks on that tile.
  function readyAt(lon,lat,range,t){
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
  const keys=new Set(),pointers=new Map(),help=document.querySelector('dialog');
  const work=new C.Cartographic();
  function ground(lon,lat){
    work.longitude=lon*rad;work.latitude=lat*rad;
    const h=heights.get(work);
    return Number.isFinite(h)?h+field.delta({lon,lat}):h;
  }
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
  const climate=weather(C,scene,mat,data,buffers,residentHeight,query,(air,lon,lat)=>{
    shore.breeze(air,lon,lat);
    field.affect(air,lon,lat);
  });
  const runoff=()=>terrainState.simulation.water;
  const grass=grassLayer(C,scene,mobile,climate.info.shift,lakes.contains,field,runoff);
  grass.ready.catch(failure);
  const flora=vegetation(C,scene,mobile,climate.info.shift,lakes.contains,field);
  const giants=scene.giantPrey=giantPrey(C,scene,mobile,residentHeight,lakes,flora,scree,field);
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
  function pixelSize(){
    widget.resolutionScale=1/block;
    $('grid').textContent=block+'×';
  }
  pixelSize();
  function zoom(log){goal=clamp(log,Math.log(MIN),Math.log(followLimit));}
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
  // A volume transfer belongs to a single local sea solver.
  field.toShore=(q,m,u=0,v=0)=>{
    if(!boss.receive(q,m,u,v))shore.receive(q,m,u,v);
  };
  const dome=await installSky(C,scene,mat,state,climate,query,mobile,setSpin,flora.lighting);
  water.attach(dome.info.shared,dome.info.whale);
  const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
  let tap=null;
  state.body=locomotion();
  const urgent=()=>!state.scout&&state.danger?.left>0&&state.danger.left<=.245;
  const pad=controls(()=>{
    walking=null;tap=null;setSpin(false);dome.ui.reset();$('action').value='';
  },()=>{
    if(state.scout)state.scout.turbo=!state.scout.turbo;
    else equipment.belt.doubleTap();
  },urgent);
  let rig={},equipment,followRig={};
  const cameraPath=cameraTravel(C,camera);
  const frame=new C.Matrix4(),eyeOffset=new C.Cartesian3(),eyeWorld=new C.Cartesian3(),eyeGeo=new C.Cartographic();
  function eyeProbe(span,z){
    const yaw=state.follow?.heading??state.heading;
    C.Cartesian3.fromElements(-Math.sin(yaw)*span,-Math.cos(yaw)*span,z,eyeOffset);
    C.Matrix4.multiplyByPoint(frame,eyeOffset,eyeWorld);
    C.Cartographic.fromCartesian(eyeWorld,C.Ellipsoid.WGS84,eyeGeo);
    const lon=eyeGeo.longitude/rad,lat=eyeGeo.latitude/rad;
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
    const h=boss.streets?.sample(q.x+dx,q.z-dy,q.y,.03)?.height;
    return state.walkZ+(Number.isFinite(h)&&Math.abs(h-q.y)<=.8?h-q.y:0);
  }
  function support(lon,lat,check=true,base=ground(lon,lat)){
    const room=cavern(lon,lat);
    if(room?.pool>room?.height)return {...room,...footing(room.pool,room.pool-room.height,state.body.swimming),pond:true,basin:true};
    if(room)return room;
    const pos={lon,lat},pond=terrainState.simulation.water.at(pos);
    const stone=scree?.top(lon,lat,base)??base;
    const height=flora.top(lon,lat,stone);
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
    equipment?.cancel();keys.clear();pointers.clear();tap=walking=null;setSpin(false);pad.reset();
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
    if(state.tool?.tracking&&!state.free&&!state.scout)return;
    if(dx||dy)setSpin(false);
    if(watching){recenter();return}
    if(state.free){
      const scale=Math.PI/clamp(Math.min(innerWidth,innerHeight)*.85,285,630);
      flight.turn(dx*scale,-dy*scale);
      return;
    }
    state.heading-=dx*.006;
    if((dx||dy)&&dome.ui.rotate(dy))return;
    state.tilt=state.map||state.range>playRange?clamp(state.tilt+dy*.23,-89.95,89.95):clamp(state.tilt+dy*.14,minTilt,38);
  }
  function unboard(){
    if(!state.deck)return;
    ignoreBackUntil=performance.now()+2600;
    const old=state.deck.home;$('addresses').hidden=true;
    delete state.deck;Object.assign(state,old);
    state.body=locomotion();rig={};walking=null;goal=Math.log(state.range);
    $('boardCity').textContent='Caminar por Londres';
    camera.lookAtTransform(C.Matrix4.IDENTITY);
  }
  function go(lon,lat){
    unboard();
    endScout();watching=null;flight.toggle(false);
    dome.ui.reset();
    stopControls();diveStart=false;state.body=locomotion();state.travel=0;state.walkZ=undefined;rig={};followRig={};
    delete state.map;state.lon=wrap(lon);state.lat=clamp(lat,-89.99999,89.99999);walking=null;lastPlan=-Infinity;
  }
  $('plus').onclick=()=>zoom(goal-.95);
  $('minus').onclick=()=>zoom(goal+.95);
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
  const wounds=combat(C,scene,mobile,state,field,terrainState,fauna,boss,scree,lakes,stepHeight,()=>{if(state.deck){Object.assign(state.deck,passenger(state.deck.offset));state.body=locomotion()}else go(state.lon,state.lat)});
  equipment=playTools(C,scene,state,character,flora,scree,boss,wounds,ground,field,fauna,lakes.contains,rotate);
  flightViewer(widget);
  const {belt}=equipment;
  const cameraButton=$('freeCamera');
  function endScout(){if(state.scout)equipment.pet.leave()}
  function recenter(){boss.cancelPreview();endScout();watching=null;flight.toggle(false);state.heading=state.travel??state.heading;state.tilt=15;followRig={}}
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
        const room=boss.streets?.sample(u,v,q.y+lift,.2);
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
    const distance=state.range;
    const view=chase(followRig,dt,yaw,pitch,distance,blocked,aim>0,state.body.swimming?state.body.depth:0);
    // Test the shoulder offset as well as the centre ray near door frames.
    if(aim){
      const s=Math.sin(view.heading),c=Math.cos(view.heading);
      const d=view.range*Math.cos(view.pitch),rise=view.range*Math.sin(view.pitch);
      const clear=side=>{
        const steps=Math.ceil(view.range/.56);
        for(let i=steps;i>=1;i--){
          const f=i/steps;
          if(blocked((-s*d+c*side)*f,(-c*d-s*side)*f,1.86+rise*f,.44))return false;
        }
        return true;
      };
      let side=aim*Math.min(1.14,view.range*.68);
      if(!clear(side))side=clear(side*.45)?side*.45:0;
      followRig.offset=(followRig.offset||0)+(side-(followRig.offset||0))*(1-Math.exp(-dt*15));
    }else followRig.offset=0;
    view.offset=followRig.offset;
    return view;
  }
  let ignoreBackUntil=0;
  function touchDown(){
    if(!boss.visible||state.dead||state.deck||watching||state.free||state.map||
       performance.now()<ignoreBackUntil||menu.open||help.open)return;
    const mount=state.scout;
    if(mount?!keys.has('c'):!inGame())return;
    const altitude=mount?mount.altitude:state.walkZ+state.body.lift;
    if(!Number.isFinite(altitude))return;
    const hit=boss.land(mount||state,altitude,mount?.orbitYaw??state.heading,mount?32:12);
    if(!hit)return;
    const {lon,lat,range,heading,tilt,walkZ,travel}=state;
    const {lift,...q}=hit;
    const vy=mount?mount.vertical:state.body.vy;
    if(mount)endScout();
    state.deck={...q,offset:0,home:{lon,lat,range,heading,tilt,walkZ,travel}};
    state.heading=state.travel=q.travel;
    state.body={...locomotion(),lift,vy:lift?clamp(vy||0,-7,3):0};
    state.range=clamp(range,5,16);goal=Math.log(state.range);
    walking=null;diveStart=false;rig={};followRig={};
    $('boardCity').textContent='Volver a tierra';
  }
  if(!islandEnabled)$('boardCity').hidden=$('visitHomes').hidden=true;
  function boardCity(action){
    if(!islandEnabled)return trackBoss(action);
    if(state.deck){unboard();if(menu.open)menu.toggle();return}
    if(boss.dead)return;
    const offset=action?nextPassage(Date.now(),action):watching?.offset||0;
    endScout();watching=null;flight.toggle(false);stopControls();dome.ui.reset();delete state.map;
    const {lon,lat,range,heading,tilt,walkZ,travel}=state;
    state.deck={...passenger(offset),home:{lon,lat,range,heading,tilt,walkZ,travel},travel:.188};
    state.travel=state.heading=.188;state.tilt=16;state.range=11;zoom(Math.log(11));
    state.body=locomotion();diveStart=false;$('action').value='';
    $('boardCity').textContent='Volver a tierra';
    if(menu.open)menu.toggle();
  }
  $('boardCity').onclick=()=>boardCity();
  const panel=$('addresses'),address=$('addressId'),category=$('addressType');
  const showPlan=floorMap($('floorNo'),$('roomMap'));
  function visit(id=7,level=0){
    if(!state.deck)boardCity();
    if(!state.deck)return;
    if(menu.open)menu.toggle();
    state.deck.visit={id,level};
  }
  $('visitHomes').onclick=()=>visit();
  $('hideAddresses').onclick=()=>{panel.hidden=true};
  $('addressJump').onsubmit=e=>{e.preventDefault();address.blur();visit(+address.value)};
  category.onchange=()=>{category.blur();visit(+category.value)};
  function directory(){
    const q=state.deck,homes=boss.streets.homes;
    if(!homes||!q.visit&&panel.hidden)return;
    if(!category.options.length){
      address.max=homes.plots.length-1;
      const seen=new Set();
      for(const p of homes.plots.slice(1)){
        if(seen.has(p.name)||p.cells.length<35||!p.stair)continue;
        category.add(new Option(p.name,p.id));seen.add(p.name);
      }
    }
    if(q.visit){
      const p=homes.plots[q.visit.id]||homes.plots[3332]||homes.plots[1];
      const level=clamp(q.visit.level,0,floorCount(p)-1);
      Object.assign(q,front(p));
      if(level){
        const k=p.cells.find(i=>homes.room(X(i),Z(i),p.base+level*H)?.j===level);
        if(k!=null){q.x=X(k);q.z=Z(k);q.y=p.base+level*H}
      }
      state.body=locomotion();state.travel=state.heading=q.travel;
      state.range=10.5;zoom(Math.log(state.range));state.tilt=18;walking=null;
      delete q.visit;panel.hidden=false;panel.dataset.current='';
    }
    const room=homes.room(q.x,q.z,q.y);
    const number=room?.j??0,building=room?.p;
    if(document.activeElement!==address&&building&&panel.dataset.current!==String(building.id)){
      panel.dataset.current=address.value=building.id;
      category.selectedIndex=Array.from(category.options).findIndex(o=>o.text===building.name);
    }
    showPlan(homes,room,q,boss.streets.damage);
    const name=building?'P'+(number+1)+' · '+(homes.plan(building,number).cells.get(room.i)?.room.name??'Escalera'):'Calle';
    if($('floorNo').textContent!==name)$('floorNo').textContent=name;
    $('lowerFloor').disabled=!number;
    $('higherFloor').disabled=!building||number+1>=floorCount(building);
  }
  for(const [button,d] of [['lowerFloor',-1],['higherFloor',1]])$(button).onclick=()=>{
    const q=state.deck,r=boss.streets.homes.room(q.x,q.z,q.y);if(r)visit(r.p.id,r.j+d);
  };
  let passHUD;
  function trackBoss(action){
    boss.cancelPreview();
    unboard();
    endScout();flight.toggle(true);
    if(!state.free)return;
    delete state.free.initialAGL;
    const offset=nextPassage(Date.now()-clockLag,action);
    if(offset&&action!=='Overland')$('bossAction').value=action;
    watching={boss:true,offset};setSpin(false);dome.ui.reset();
  }
  function watchMountain(){
    trackBoss();
    if(!watching?.boss)return;
    passHUD?.(boss);
    boss.startPass(mountainPass());
    passHUD=passDisplay(watchMountain,recenter);
    if(menu.open)menu.toggle();
  }
  $('mountainTrial').onclick=watchMountain;
  $('landFlight').onclick=()=>{trackBoss('Overland');if(menu.open)menu.toggle()};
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
    watching.offset=passage?watching.offset+passage[1]*1000:existing;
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
  function observe(){
    if(!watching)return;
    const p=state.free;
    const last=watching.pose;
    if(!p||last&&Object.keys(last).some(k=>p[k]!==last[k])){
      watching=null;flight.toggle(false);return;
    }
    if(watching.boss){
      watching.pose=boss.pass?.camera(boss.pose,camera.frustum.aspectRatio)??followPose(boss.pose,camera.frustum.aspectRatio);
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
  $('far').onclick=()=>zoom(Math.log(followLimit));
  $('distance').oninput=()=>zoom(Math.log(MIN)+Math.log(followLimit/MIN)*+$('distance').value/1000);
  $('grid').onclick=()=>{block=block%4+1;pixelSize();};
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
    if(watching){recenter();return}
    if(inGame()&&equipment.cycle(e))return;
    if((inGame()||state.scout)&&e.shiftKey){(state.scout?equipment.pet.belt:belt).wheel(e);return}
    const delta=clamp(e.deltaY*(e.deltaMode===1?16:1)*.0028,-1,1);
    if(state.scout)equipment.pet.zoom(delta);
    else if(state.free)flight.dolly(-delta);else zoom(goal+delta);
  },{passive:false});
  const gesture=()=>{
    const [a,b=a]=pointers.values();
    return [(a.x+b.x)/2,(a.y+b.y)/2,Math.hypot(b.x-a.x,b.y-a.y)];
  };
  const inGame=()=>!state.scout&&!state.free&&!state.map&&state.range<=playRange;
  canvas.onpointerdown=e=>{
    if(boss.frozen&&inGame())return;
    if(state.scout&&equipment.pet.clicked(e))tap=walking=null;
    if(inGame()&&equipment.down(e)){tap=walking=null;return}
    canvas.setPointerCapture(e.pointerId);
    tap=!state.scout&&!state.free&&!pointers.size&&e.button===0?[e.clientX,e.clientY]:null;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  };
  canvas.onpointermove=e=>{
    if(inGame()&&!boss.frozen&&equipment.move(e))return;
    if(!pointers.has(e.pointerId))return;
    const [x,y,d]=gesture();
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const [u,v,l]=gesture(),dx=u-x,dy=v-y;
    if(state.scout){
      if(d>1&&l>1)equipment.pet.zoom(Math.log(d/l)*1.45);
      else equipment.pet.steer(dx,dy);
      return;
    }
    if(tap&&Math.hypot(tap[0]-u,tap[1]-v)>5)tap=null;
    if(state.free){
      if(pointers.size===1)rotate(dx,dy);
      else if(d>1&&l>1)flight.dolly(Math.log(l/d)*1.6);
      return;
    }
    if(d>1&&l>1){zoom(goal+Math.log(d/l)*1.45);if(Math.abs(l-d)<3)rotate(dx,dy);}
    else if((e.buttons&2)||e.shiftKey||(!tap&&!state.map&&state.range<=playRange))rotate(dx,dy);
  };
  canvas.onpointerup=e=>{
    if(equipment.release(e))return;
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
    if(belt.tool.pointer===e.pointerId||belt.tool.guardPointer===e.pointerId)equipment.cancel();
    pointers.delete(e.pointerId);tap=null;
  };
  window.addEventListener('keydown',e=>{
    if(!studio.hidden){if(e.key==='Escape')viewer.close();return;}
    if(!$('mageView').hidden){
      if(e.key==='Escape')$('closeMage').click();
      return;
    }
    if(!help.open&&e.key==='Escape'&&!e.repeat){
      e.preventDefault();
      if(!$('skyPanel').hidden)$('closeSky').click();
      else if(!$('climate').hidden&&!menu.open)$('weather').click();
      else menu.toggle();
      return;
    }
    if(menu.open)return;
    if(e.key==='Home'&&!help.open){e.preventDefault();$('near').click();return}
    if(help.open||e.target.tagName==='INPUT'||e.target.tagName==='SELECT'||e.altKey||e.metaKey)return;
    if(e.key==='Control'&&inGame()){
      e.preventDefault();
      if(!e.repeat){walking=null;setSpin(false);equipment.toggleFocus()}
      return;
    }
    if(e.ctrlKey)return;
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
    if(!e.repeat&&k==='f'){e.preventDefault();recenter();return}
    if(!e.repeat&&inGame()&&/^[12345]$/.test(k)){belt.select(+k-1);return}
    if(k==='h'&&!e.repeat){document.body.classList.toggle('clean');$('restoreSky').hidden=true;}
    if(k==='?'&&!e.repeat)$('help').click();
    if(k==='+'||k==='='||k==='-'){
      const amount=k==='-'?-.42:.42;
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
    rotate((axis('q','e')+axis('arrowleft','arrowright'))*dt*220,axis('arrowdown','arrowup')*dt*140);
    const input=pad.read(),x=axis('d','a')+input.x,y=axis('w','s')+input.y;
    if(!state.map&&state.range<=playRange){
      if(state.dead)return false;
      let strength=Math.hypot(x,y),direction=movementBearing(state,x,y),remaining;
      input.rise||=keys.has(' ');
      input.dive||=keys.has('c');
      // Space is vertical in water, including on a flooded street. Only
      // an intentional directional evasion can start a horizontal stroke.
      if(state.body.swimming){
        input.jump=input.dodge&&strength>0;
        if(input.rise||input.dive)walking=null;
      }
      const pace=1-.62*(state.tool?.aim||0);
      const aiming=state.tool?.focused;
      if(strength)walking=null;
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
        const moved=strideOnDeck(boss.streets,state.deck,state.body,{...input,canGrip:hasArm(state,'L')&&hasArm(state,'R'),direction,strength,remaining,
          run:input.run||keys.has('shift'),mobility:mobility(state),factor:terrainState.speed*1.48*pace},dt);
        if(walking&&(!moved||remaining<=state.body.speed*dt+.05))walking=null;
        if(state.body.ragdoll){walking=null;state.steering=undefined}
        else if(aiming)state.deck.travel=state.tool.aimBearing;
        state.travel=state.deck.travel;
        return moved;
      }
      if(giants.contact.control(state,{...input,y,strength,direction,arms:hasArm(state,'L')&&hasArm(state,'R')},dt))return true;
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
  function update(t){
    const realDt=Math.max(0,(t-last)/1000);last=t;
    const focusDt=Math.min(.1,realDt);
    const rate=Math.min(belt.focus(focusDt),equipment.pet.belt.focus(focusDt))*boss.slowdown;
    clockLag+=realDt*1000*(1-rate);
    t-=clockLag;
    const dt=Math.min(.08,realDt)*rate;

    if(state.deck&&(boss.dead||state.free||state.map))unboard();
    const delta=state.free?0:goal-Math.log(state.range);
    // Limit travel in log-space. Never gate a frame on network or tile readiness.
    const step=clamp(delta*(1-Math.exp(-7*dt)),-3.7*dt,3.7*dt);
    if(state.free){
      if(axis('arrowright','arrowleft')||axis('arrowup','arrowdown'))setSpin(false);
      if(!watching)flight.step(dt,keys.has('shift'));
    }else state.range=Math.exp(Math.abs(delta)<.0001?goal:Math.log(state.range)+step);
    if(!first&&!boss.frozen)touchDown();
    const playing=inGame();
    if(!playing)walking=null;
    if(menu.open||help.open){
      pad.read();
      if(playing&&!boss.frozen&&!state.deck&&!state.body.ledge?.giant)advance(state.body,state,{strength:0,direction:state.heading},dt,support);
    }
    if(boss.frozen){pad.read();walking=null}
    state.danger=null;
    equipment.begin(dt,playing&&!boss.frozen&&!first&&!menu.open&&!help.open&&$('mageView').hidden&&studio.hidden);
    state.steering=undefined;
    if(state.scout){
      const input=pad.read();
      state.body.speed=0;
      equipment.pet.step(boss.frozen||menu.open||help.open?0:dt,{
        x:clamp(input.x+axis('d','a')+axis('arrowright','arrowleft'),-1,1),
        y:clamp(input.y+axis('w','s')+axis('arrowup','arrowdown'),-1,1),
        toggle:input.jump,rise:input.rise||keys.has('e'),dive:input.dive||keys.has('q'),
        land:keys.has('c'),boost:keys.has('shift')
      });
    }
    const moving=playing&&!boss.frozen&&!menu.open&&!help.open&&move(dt);
    boss.locate(Date.now()-clockLag+(state.deck?.offset||watching?.offset||0),playing&&!first?state:null,dt,!!watching?.boss);boss.tracking=false;
    state.follow=playing&&!first?follow(dt):null;
    if(state.deck){
      if(boss.streets)directory();
      boss.draw(state,dt);
      if(!boss.spine){
        const p=boss.pose;
        camera.lookAt(C.Cartesian3.fromDegrees(p.lon,p.lat,p.z),new C.HeadingPitchRange(p.heading,-.45,15000));
        return;
      }
      if(state.deck.visit)directory();
      deckCamera(C,camera,boss,state,state.tilt*rad,dt);
      if(state.follow&&state.follow.lookPitch<state.follow.pitch){
        camera.lookUp(state.follow.pitch-state.follow.lookPitch);
        state.aimView.pitch=state.follow.lookPitch;
      }
    }
    observe();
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
    caves.tick(state,t,!first||Number.isFinite(h)&&readyAt(lon,lat,observer.range,t),dome.info.shared.beam);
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
    const landError=boss.pass?3.5:(mobile?10:9)-(mobile?6:5.5)*clamp((range-30000)/120000,0,1);
    // The zoom is relative to the moving bridge, not the Earth below it.
    const earthRange=state.deck?Math.max(900,Math.abs(camera.positionCartographic.height-floor)):range;
    const blueWater=(state.body.swimming||state.body.onBed)&&!state.deck&&!state.map&&!state.free&&!state.scout&&h<.2&&range<130&&shore.shoreDistance(observer)>225;
    // Below the waves the globe shader discards the entire ocean surface.
    // Keep the height tiles resident without refining that invisible skin.
    const deepWater=blueWater&&state.body.depth>12;
    globe.maximumScreenSpaceError=state.deck?(mobile?6:4):deepWater?18:blueWater?(mobile?4:3):landError;
    if(t-lastPlan>(state.deck?1100:250)){
      const key=[lon,lat,range,heading,delta<-.03].join('/');
      if(key!==planKey){
        terrain.plan(lon,lat,earthRange,heading,!state.deck&&delta<-.03);
        planKey=key;
      }
      lastPlan=t;
    }
    terrain.stream.tick();
    if(state.free||rig.map!==state.map||range>3000||first)rig={map:state.map};
    camera.frustum.near=range<3000?.10:1;
    if(!state.scout&&!state.free&&!state.deck){
      const supportHere=state.map?null:support(lon,lat,false,surface);
      const supportHeight=state.map?floor:supportHere.height;
      if(!state.map){
        if(diveStart&&state.body.swimming&&readyAt(lon,lat,range,t)){
          const inlet=caves.net?.marine&&caves.locate(state,0);
          state.body.depth=Math.max(0,inlet?-inlet.height-1.7:scene.waterDepth(state,lakes.contains(lon,lat))-6);
          state.body.holdDepth=true;diveStart=false;rig={};$('action').value='';
        }
        state.walkZ=swimOrigin(supportHere,state.body)+(state.body.swimming&&(!supportHere.pond||supportHere.basin)?(water.height?.(state)||0)*Math.exp(-(state.body.depth||0)):0)+(state.body.swimming&&water.height?0:state.body.bob||0);
      }
      const submerged=clamp((state.body.depth||0)*.65,0,1);
      const trim=(state.body.immersionBlend||0)*(.59*(state.tool?.aim||0)+1.18*submerged*(1-.42*(state.tool?.aim||0)));
      const target=(state.map?supportHeight:state.walkZ+(state.body.stepOffset||0))+clamp((32-range)/16,0,1)*(1.86+.68*state.body.lift-trim);
      // The chase camera chooses a clear shoulder line before floor damping.
      const pitch=state.follow?.pitch??cameraPitch(range,state.tilt+Math.max(0,12-state.tilt)*clamp((range-playRange)/120,0,1))*rad;
      let viewPitch=pitch;
      if(range<=3000){
        C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(lon,lat,0),C.Ellipsoid.WGS84,frame);
        const inside=cavern(lon,lat);
        const depth=!state.map&&(state.body.swimming||state.body.onBed)?state.body.depth||0:0;
        const zoomRange=state.follow?.range??range;
        const divePitch=swimPitch(pitch,zoomRange,depth);
        const lookPitch=Math.min(divePitch,state.follow?.lookPitch??divePitch);
        // A terrain tile can replace a provisional height by hundreds of metres.
        if(Math.abs(target-rig.pivot)>7)rig={map:state.map};
        const shot=orbitCamera(rig,dt,target,zoomRange,divePitch,eyeProbe,!!inside,depth,lookPitch);
        camera.lookAt(C.Cartesian3.fromDegrees(lon,lat,shot.pivot),
          new C.HeadingPitchRange(heading,-shot.angle,shot.range));
        if(shot.look)camera.lookUp(shot.look);
        viewPitch=shot.angle-shot.look;
      }else camera.lookAt(C.Cartesian3.fromDegrees(lon,lat,target),
        new C.HeadingPitchRange(heading,-pitch,range));
      state.aimView={heading,pitch:viewPitch};
      if(!first&&view.elevation!==undefined&&range<26000)
        camera.lookUp((viewPitch+view.elevation)*(1-clamp((range-6000)/20000,0,1)));
    }
    if(state.follow&&state.tool?.aim){
      const tool=state.tool,view=state.follow;
      camera.moveRight(view.offset);
      // Converge the shoulder on the target even after zoom or a collision.
      const track=tool.tracking;
      const distance=view.range+(track?.distance??24);
      camera.lookRight(-Math.atan2(view.offset,distance));
      if(track){
        const pitch=state.deck?view.pitch:state.aimView.pitch;
        const look=(pitch-track.pitch)*view.range/distance+.046;
        camera.lookUp(tool.aim*clamp(look,-.24,.24));
      }
    }
    cameraPath(!!state.scout,dt,first||(!playing&&!state.scout));
    if(!state.deck)boss.draw(playing?state:null,dt);
    if(!state.deck)battle.camera(boss,camera);
    if(playing&&!state.deck&&!state.free&&!state.scout&&!boss.frozen)giants.shock.apply(camera);
    caves.updateEye();
    let eyeDepth=0,inPool=false,probe;
    const geo=camera.positionCartographic;
    const sampleEye={lon:geo.longitude/rad,lat:geo.latitude/rad};
    if(state.deck)eyeDepth=Math.max(0,(state.deck.flood||0)-state.deck.cameraHeight);
    else if(state.free&&boss.tracking)eyeDepth=immersion(geo.height,boss.crest,scene.diveDepth);
    else if((state.free||playing)&&geo.height<floor+3+Math.max(0,boss.crest)){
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
    terrainState.step(dt,observer);
    lakes.update(state.deck?{lon,lat,range:earthRange}:observer);
    observer.lake=lakes.contains(lon,lat);
    climate.tick(observer,floor,t);
    const earth=state.deck?{...observer,range:earthRange}:observer;
    shore.tick(earth,h,t);
    if(Number.isFinite(h)){
      const basin=caves.basin&&!state.deck&&!state.map&&(probe?.basin||caves.basin.near()&&
        (caves.locate(earth,state.walkZ)||caves.locate(sampleEye,geo.height)))?caves.basin:null;
      if(basin)water.tick({...earth,lake:true,basin},basin.level,t,probe?.basin?probe:null);
      else water.tick(earth,h,t,probe);
      if(boss.visible&&!basin)scene.waterContact.whale(boss.pose,boss.spine);
    }
    eyeDepth=scene.diveDepth;
    if(state.free)state.free.immersion=eyeDepth;
    boss.drawWater();
    mat.uniforms.submerged=eyeDepth;
    const lakeHere=lakes.contains(lon,lat);
    // In London the camera follows the bridge at a few metres, even when
    // the seabed is kilometres away. Only build a reef within visual range.
    // Underwater transmission reaches zero at 62 m. Keep a margin for
    // relief and hysteresis, including on the return from the abyss.
    const offshore=!lakeHere&&h<.2&&shore.shoreDistance(observer)>225&&!boss.tracking;
    const bedVisible=(!state.deck&&!offshore)||
      Math.abs(geo.height-(lakeHere?floor:0)+scene.waterDepth(sampleEye,lakeHere))<(bed.active?104:90);
    const visibleBed=bedVisible&&range<80&&!state.map&&(lakeHere||h<.2||shore.shoreDistance(observer)<18);
    bed.tick(observer,lakeHere?floor:0,inPool||!bedVisible?0:eyeDepth,t,lakeHere,visibleBed&&!inPool);
    const depthLabel=$('diveGauge');
    depthLabel.hidden=eyeDepth<.1||!!state.free&&mobile;
    if(!depthLabel.hidden&&frames%4===0)depthLabel.value=eyeDepth.toFixed(1)+' m';
    dome.tick(t,view,observer);
    const eye=camera.positionWC;
    C.Cartesian3.fromElements(eye.x%4096,eye.y%4096,eye.z%4096,mat.uniforms.detailPhase);
    const ready=!first||Number.isFinite(h)&&readyAt(lon,lat,range,t);
    if(ready&&!state.deck){
      scree.tick(observer,floor,t,state,dt);
      if(range<130)for(const rock of scree.bodies){
        if(rock.z<1||lakeHere)scene.waterContact.move(rock,rock,(lakeHere?floor:0)-rock.z,rock.r);
      }
      grass.tick(observer,floor,t);
      flora.tick(observer,floor,t,dome.info.shared.beam,boss.frozen?0:dt);
    }
    scene.wingWind.begin(boss.frozen?0:dt);
    if(!ready||state.deck){field.dens.clear();fauna.hideNests()}
    const animalsReady=ready&&!state.deck&&fauna.tick(observer,floor,t,view.utc,dome.info.shared.beam,state,first,dt);
    if(ready)giants.tick(observer,dt,view.utc,dome.info.shared.beam,state);
    escortTick(boss,ready&&!first&&!state.deck?fauna.actors:[],playing&&!first?state:null,
      a=>({h:ground(a.lon,a.lat)}),dt,view.utc);
    // Keep the player's floor if the scout or DEV camera evicts the local tile.
    const standing=state.walkZ??surface;
    const hasModel=character.tick(state,standing,moving,boss.frozen?0:dt,state.deck?deckStep:footProbe,state.air,field.cell(state).heat<-.1,fauna.actors);
    equipment.finish(dt,hasModel);
    pad.display((playing||!!state.scout)&&!first,state.body,!!state.scout,belt.tool.block||!!state.scout?.turbo,!!state.scout?.moving,!!state.scout?.walking);
    wounds.tick(dt,observer,playing&&!first);
    shadows(state,standing,hasModel?character.caster:null,dome.info,t);
    if(!state.deck)placeWindow(C,scene,mat.uniforms,state,standing,(!!state.scout||hasModel&&!character.debug?.swimming)&&!eyeDepth);
    flora.updateCover(state,standing,dt);
    if(ready&&!state.deck&&!boss.frozen&&dt>0){
      const close=range<130&&!state.map;
      const paths=pathsFor(observer,state,close&&hasModel?character.debug:null,close?fauna.visible:[],
        close?scree.loose:[],close?flora.logs:[],dt,close?equipment.pet.contactPoints:[],close?equipment.arrows:[]);
      grass.info.contacts=paths.length;
      grass.info.impulses=movePebbles(paths,observer,scree.loose);
      grass.react(paths,dt);
      flora.react(paths,dt);
    }
    sand(state,observer,hasModel?character.debug:null,fauna.visible,dt,first||menu.open||help.open||boss.frozen);
    terrainState.render(observer,floor);
    let deckEye;
    if(state.deck?.frame){
      state.deck.plantPose=hasModel&&!state.dead?{joints:character.debug.joints,height:state.deck.y+state.body.lift+.025}:null;
      state.deck.plantDt=boss.frozen?0:dt;
      const inv=C.Matrix4.inverseTransformation(state.deck.frame,new C.Matrix4());
      const p=C.Matrix4.multiplyByPoint(inv,eye,new C.Cartesian3());
      const f=C.Matrix4.multiplyByPointAsVector(inv,camera.directionWC,new C.Cartesian3());
      deckEye=state.deck.treeEye={x:state.deck.x+p.x,y:state.deck.y+state.body.lift+.025+p.z,z:state.deck.z-p.y,heading:Math.atan2(f.x,f.y)};
    }
    battle.render(boss,observer,dt,dome.info.shared.solarDisk,fauna,{
      eye:{...sampleEye,z:geo.height,heading:camera.heading},deckEye,ground,wave:water.height,
      pose:hasModel?character.debug:null,arrows:equipment.arrows,wake:scene.waterContact.info.wake,
      face:character.debug?.face,paused:first||menu.open||help.open||!$('mageView').hidden||!studio.hidden,
      shore,waterState:terrainState.simulation.water
    });
    cast.tick(observer,floor,t,moving,left,hasModel||!!state.dead,observer!==state||!playing||!!state.dead,state.body.lift);
    if(frames++%3===0){
      $('range').value=range>1000?(range/1000).toLocaleString('es',{maximumFractionDigits:1})+' km':Math.round(range)+' m';
      $('elevation').textContent='COTA '+Math.round(observer!==state?floor:standing)+' m';
      $('site').textContent=lat.toFixed(4)+'°  '+lon.toFixed(4)+'°';
      if(!$('distance').matches(':active'))$('distance').value=Math.round(1000*Math.log(state.range/MIN)/Math.log(followLimit/MIN));
      if(first&&ready&&animalsReady){
        document.body.classList.remove('loading');
        $('message').hidden=true;canvas.dataset.ready='true';first=false;
        $('freeCamera').disabled=false;
        if(relocating){relocating=false;return;}
        if(query.get('colision')==='montana')requestAnimationFrame(watchMountain);
        else if(['ciudad','valle'].includes(query.get('leviatham')))requestAnimationFrame(()=>{
          boardCity(query.get('maniobra'));
          if(query.get('leviatham')==='valle'&&state.deck){
            Object.assign(state.deck,{x:7630,z:890,y:1030});
            state.range=16;zoom(Math.log(16));
          }else if(query.has('edificio'))visit(Number(query.get('edificio')));
        });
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
  const graphicsFailure=previewErrors({widget,boss,attack:$('attackChoice'),zone,
    fail:failure,href:()=>location.href,navigate:url=>location.replace(url)});
  scene.renderError.addEventListener((_,e)=>graphicsFailure(e,scene.context._gl?.isContextLost?.()));
  canvas.addEventListener('webglcontextlost',event=>{
    if(boss.previewing||boss.tracking||follow){
      event.preventDefault();
      graphicsFailure(new Error('WebGL context lost'),true);
    }
  });
  if(query.has('debug'))window.hopping={field,caves,equipment,wounds,boss,bed,fauna,terrainState,ground,scree,flora,dome,character,lakes,climate,joins,shore,heights,grass,water,scene,state,terrain,widget,zoom,go};
  if(query.get('fps')==='1'){
    const meter=frameBudget(),counter=document.createElement('output');
    counter.id='frameMeter';
    counter.setAttribute('aria-label','Rendimiento');
    document.body.appendChild(counter);
    let lastReport=0;
    scene.postRender.addEventListener(()=>{
      if(first||document.hidden)return;
      const now=performance.now();
      meter.update(now,true);
      if(!meter.stats.fps||now-lastReport<900)return;
      lastReport=now;
      const {fps,p95}=meter.stats;
      const attack=boss.battle?.name;
      counter.textContent=(attack?attack+' · ':'')+Math.round(fps)+' FPS   ·   p95 '+p95.toFixed(1)+' ms'+
        (attack?' / 8.33 ms':'');
    });
  }
  widget.useDefaultRenderLoop=true;
}
const follow=query.get('leviatham')==='1';
if(follow&&query.get('cpu')==='1')lightWorld(picture).catch(failure);
else boot().catch(error=>{
  if(follow&&error instanceof WorldContextError){
    console.warn(error);
    return lightWorld(picture,error.message).catch(failure);
  }
  failure(error);
});
