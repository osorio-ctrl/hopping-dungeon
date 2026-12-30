import {simulationThread} from './thread.js';
import {gustSide,gustStep} from './gust-map.js';
import {atmosphere,patch,width,height,side,spacing,wingLayer} from './air.js';
import {clamp,seed,wrap} from '../world.js';

const $=id=>document.getElementById(id),rad=Math.PI/180;
const fields={
  viento:['Viento','speed',0,26,'m/s'], temperatura:['Temperatura','temp',-40,40,'°C'],
  humedad:['Humedad','rh',0,100,'%'], presion:['Presión','pressure',950,1050,'hPa'],
  nubes:['Nubosidad','cloud',0,100,'%'], ascenso:['Viento vertical','w',-.5,.5,'m/s'],
  turbulencia:['Turbulencia','turb',0,100,'%']
};
function scale(field,layer){
  const [label,key,low,high,unit]=fields[field];
  if(key==='temp'&&layer===2)return [label,key,-70,-20,unit];
  if(key==='temp'&&layer===1)return [label,key,-40,20,unit];
  if(key==='speed'&&layer)return [label,key,0,layer===1?45:80,unit];
  if(key==='w'&&!layer)return [label,key,-.15,.15,unit];
  return fields[field];
}
function fill(bytes,g,field,layer,cover){
  const [,key,low,high]=scale(field,layer);
  for(let i=0;i<g.u.length;i++){
    const v=key==='speed'?Math.sqrt(g.u[i]**2+g.v[i]**2):g[key][i];
    bytes[i*4]=128+g.u[i]*3;bytes[i*4+1]=128+g.v[i]*3;
    bytes[i*4+2]=255*(v-low)/(high-low);
    // Only the global texture uses alpha for cloud cover. The local one
    // carries transient pressure alongside horizontal wind for vegetation.
    bytes[i*4+3]=cover?cover[i]*2.55:(g.wash?.[i]??0)*255;
  }
}
function texture(C,context,w,h,repeat){
  const pixels=new Uint8ClampedArray(w*h*4);
  const source={arrayBufferView:new Uint8Array(pixels.buffer),width:w,height:h};
  const map=new C.Texture({context,source,flipY:false,
    sampler:new C.Sampler({wrapS:repeat?C.TextureWrap.REPEAT:C.TextureWrap.CLAMP_TO_EDGE})});
  return {map,update(...args){fill(pixels,...args);map.copyFrom({source});}};
}
export function weather(C,scene,mat,data,buffers,ground,query,affect){
  const model=atmosphere(buffers),local=patch(data,ground,affect),u=mat.uniforms;
  const globalMap=texture(C,scene.context,width,height,true),micro=texture(C,scene.context,side,side,false);
  u.airMap=globalMap.map;u.localMap=micro.map;
  // Beyond the player weather grid, project only the wing pressure. No
  // extra terrain queries or regional forecast updates for distant crowns.
  const channel=()=>new Float32Array(gustSide*gustSide);
  const wide={u:channel(),v:channel(),w:channel()};
  const project=wingLayer(wide,local.offset,gustSide,gustStep);
  let gust;
  const info={model,local,shift:new C.Cartesian2(),get threaded(){return !!worker;}};
  let pending;
  let layer=0,field='viento',open=false,dirty=true,last=0,nextLocal=0,nextWash=0,nextRead=0,seconds=0,elapsed=0;
  let busy=false;
  let worker=simulationThread(result=>{
    model.accept(result);busy=false;dirty=true;
  },()=>{worker=null;busy=false;});
  worker?.postMessage({buffers});
  const trails=streamlines(C,scene);
  for(const [id,[label]] of Object.entries(fields))$('variable').add(new Option(label,id));
  function select(){
    field=$('variable').value;layer=+$('layer').value;dirty=true;
    const [,key,min,max,unit]=scale(field,layer);
    $('low').textContent=min;
    $('high').textContent=max+' '+unit;
    $('scale').hidden=key==='pressure'&&!!layer;
    u.airOverlay=open&&!(key==='pressure'&&layer)?1:0;
    $('currents').style.display=open?'block':'none';
    nextRead=nextLocal=0;
  }
  $('weather').onclick=()=>{
    open=!open;document.body.classList.toggle('weather-open',open);
    $('weather').setAttribute('aria-expanded',String(open));$('climate').hidden=!open;
    select();
  };
  $('variable').onchange=$('layer').onchange=select;
  const requested=query.get('clima');
  if(requested&&Object.hasOwn(fields,requested))$('variable').value=requested;
  if(query.has('clima'))$('weather').click();
  function tick(state,h,t){
    const {lon,lat,range}=state;
    const delta=last?Math.min(.4,(t-last)/1000):0;last=t;
    elapsed+=delta;seconds+=delta;
    if(!pending&&!busy&&elapsed>=.65){
      const dt=Math.min(1.6,elapsed)*900;elapsed=0;
      if(worker){busy=true;worker.postMessage({elapsed:dt});}
      else pending=model.integrate(dt);
    }
    if(pending){
      const budget=performance.now()+1.6;
      do{
        if(pending.next().done){pending=null;dirty=true;break;}
      }while(performance.now()<budget);
    }
    if(dirty){
      globalMap.update(model.layers[layer],field,layer,model.layers[0].cloud);
      dirty=false;
    }
    const base=model.at(lon,lat);
    let east=0,north=0;
    // A street on Leviatham moves across many ground cells each frame.
    // Keep the regional wind, without reconstructing a ground-level grid.
    const close=range<6500&&!state.deck;
    if(close){
      const refresh=t>=nextLocal||Math.hypot(...local.offset(lon,lat))>30;
      if(refresh){local.update(lon,lat,h,t,model,seconds);nextLocal=t+100}
      const sources=scene.giantPrey?.wind?.active;
      if(refresh||t>=nextWash&&(sources?.length||local.cells.wash)){
        const changed=local.downwash(sources,refresh);
        if(refresh||changed)micro.update(local.cells,field,0);
        if(sources?.length){
          gust??=texture(C,scene.context,gustSide,gustSide,false);
          project(sources,false);
          gust.update(wide,'viento',0);
          scene.gustMap=gust.map;
        }else scene.gustMap=null;
        nextWash=t+30;
      }
      [east,north]=local.offset(lon,lat);
    }else {nextLocal=0;scene.gustMap=null}
    const air=close?local.at(east,north):base;
    state.air=air;
    // Only the regional wind drives the common offshore spectrum. Local
    // gusts affect the individual water cells, never the whole viewport.
    state.offshore=model.offshore(lon,lat);
    state.windAt=close?(x,y)=>local.at(east+x,north+y):()=>air;
    // Never broadcast a local wing impulse to the entire distant forest.
    u.airWind.x=air.ambientU??air.u;u.airWind.y=air.ambientV??air.v;
    info.shift.x=east;info.shift.y=north;
    u.microWeight=close&&!layer?clamp((6500-range)/5400,0,1):0;
    if(close){
      const frame=C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(lon,lat,h));
      const eye=C.Matrix4.multiplyByPoint(C.Matrix4.inverseTransformation(frame,frame),scene.camera.positionWC,new C.Cartesian3());
      u.airEye.x=east+eye.x;u.airEye.y=north+eye.y;
    }
    if(!open)return;
    trails(state,model,layer,t);
    if(t<nextRead)return;
    nextRead=t+200;
    const a=layer?model.at(lon,lat,layer):air;
    const bearing=(Math.atan2(a.u,a.v)/rad+360)%360;
    $('bearing').style.transform='rotate('+bearing+'deg)';
    $('velocity').textContent=a.speed.toFixed(1)+' m/s · hacia '+['N','NE','E','SE','S','SO','O','NO'][Math.round(bearing/45)%8];
    $('airStats').textContent=a.temp.toFixed(1)+' °C   '+Math.round(a.rh)+' % HR   '+Math.round(a.pressure)+' hPa';
    $('metric').textContent=fields[field][0]+'  '+a[fields[field][1]].toFixed(field==='ascenso'?2:1)+' '+fields[field][4];
    $('stamp').textContent=(layer&&h>a.z?'Bajo el relieve':layer?'Cota '+Math.round(a.z)+' m':close?'Local · '+spacing+' m':'Global · 1°')+'  /  Sim. +'+Math.floor(model.time/3600)+'h '+Math.floor(model.time/60%60)+'m';
  }
  return {tick,info};
}

// Integrate short paths in geographical coordinates, then project onto the
// current Cesium camera. CSS moves the highlights between path rebuilds.
function streamlines(C,scene){
  const svg=$('currents'),paths=[];
  for(let i=0;i<4;i++){
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.style.animationDuration=(4-i*.97)+'s';svg.append(path);paths.push(path);
  }
  let last=-Infinity,key;
  const pos=new C.Cartesian2(),point=new C.Cartesian3(),screen=new C.Cartesian2();
  return (state,model,layer,t)=>{
    const {lon,lat,range,heading}=state,w=innerWidth,h=innerHeight;
    const next=[lon,lat,heading,range,w,h,layer].join('/');
    if(t-last<(key===next?1350:165))return;
    key=next;last=t;
    const lines=['','','',''],camera=scene.camera,near=range<50000;
    const count=Math.min(760,Math.ceil(w*h/940));
    const scale=range*1.15/Math.max(w,h);
    const cos=Math.cos(heading),sin=Math.sin(heading);
    for(let i=0;i<count;i++){
      let x=seed(i,2)*w,y=seed(i,3)*h,lng=lon,phi=lat;
      if(!near){
        pos.x=x;pos.y=y;
        if(!camera.pickEllipsoid(pos,C.Ellipsoid.WGS84,point))continue;
        const c=C.Cartographic.fromCartesian(point);
        lng=c.longitude/rad;phi=c.latitude/rad;
      }
      let path='M'+Math.round(x)+' '+Math.round(y),index;
      for(let j=0;j<7;j++){
        let air;
        if(near){
          const east=((x-w/2)*cos+(h/2-y)*sin)*scale,north=((h/2-y)*cos-(x-w/2)*sin)*scale;
          air=layer?model.at(lon,lat,layer):state.windAt(east,north);
        }else air=model.at(lng,phi,layer);
        if(air.speed<.25)break;
        index??=Math.min(3,Math.floor(air.speed/(layer?9:5)));
        const step=(6+seed(i,6)*6)/air.speed;
        if(near){
          x+=step*(air.u*cos-air.v*sin);y-=step*(air.v*cos+air.u*sin);
        }else{
          lng=wrap(lng+air.u*step*scale/(111195*Math.max(.025,Math.cos(phi*rad))));
          phi+=air.v*step*scale/111195;
          if(Math.abs(phi)>89.95)break;
          C.Cartesian3.fromDegrees(lng,phi,0,C.Ellipsoid.WGS84,point);
          if(C.Cartesian3.dot(point,camera.positionWC)<C.Cartesian3.magnitudeSquared(point)||
             !C.SceneTransforms.worldToWindowCoordinates(scene,point,screen))break;
          x=screen.x;y=screen.y;
        }
        path+='L'+Math.round(x)+' '+Math.round(y);
      }
      if(index!==undefined)lines[index]+=path;
    }
    paths.forEach((p,i)=>p.setAttribute('d',lines[i]));
  };
}

export const skySource=`
vec3 airTint(float f){
  vec3 a=mix(vec3(.10,.16,.42),vec3(.06,.48,.70),smoothstep(0.,.25,f));
  a=mix(a,vec3(.12,.74,.59),smoothstep(.25,.50,f));
  a=mix(a,vec3(1.,.76,.23),smoothstep(.5,.75,f));
  return mix(a,vec3(.89,.21,.35),smoothstep(.75,1.,f));
}
vec3 atmosphereColor(vec3 color,vec3 up,vec3 east,vec3 north,vec3 eye,float orbit){
  if(airOverlay<.5)return color;
  vec2 st=hdUV(up);
  vec4 cell=textureLod(airMap,vec2(st.x+.5/360.,((1.-st.y)*180.+.5)/181.),0.);
  if(microWeight>0.){
    vec2 p=airEye-vec2(dot(eye,east),dot(eye,north));
    float k=microWeight*(1.-smoothstep(94.,120.,length(p)));
    cell.b=mix(cell.b,textureLod(localMap,.5+p/${(side*spacing).toFixed(1)},0.).b,k);
  }
  return mix(color,airTint(cell.b),.78);
}`;
