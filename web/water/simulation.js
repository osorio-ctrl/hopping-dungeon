import {seaPressure,pressureHeight} from './pressure.js';
import {frameBudget} from './budget.js';
import {contacts} from './contact.js';
import {waterFlags,surfaceLift} from './coast.js';
import {surfaceCoupling} from './immersion.js';
import {waveField,size,cell,mid,span} from './waves.js';
import {point,offset} from '../magic/coordinates.js';
import {aeration} from './aeration.js';

// Physics runs in metres in a moving tangent frame. Inputs are callbacks and
// plain data. An arbitrary host can consume the snapshots without a GPU.
export function simulateWater({ground,residentHeight=ground,lakes,shore,runoff,mobile=false,flags=waterFlags()}){
  const playerTrack={};
  const contact=contacts(disturb,trail),waves=waveField(),air=aeration(Math.random,mobile?430:850);
  const pressure=seaPressure();
  const output={pressure,slope:{x:0,y:0},revision:0,pixels:null};
  let sample=0,windOrigin,spinUp=0,active=false,then,lastUpload=-Infinity,lastMask=-Infinity,prior;
  const budget=frameBudget();
  const info={performance:budget.stats,supported:true,frames:0,mode:'Gerstner + SPH',contact:contact.info,cell,particles:waves.particles.capacity};
  function height(q){
    const extra=pressure.count&&output.anchor?pressureHeight(pressure,...offset(output.anchor,q)):0;
    if(active){
      const w=waves.sea.state,[x,y]=offset(waves.anchor,q)
      const t=Math.min(1,Math.max(0,(Math.hypot(x,y)-15)/43))
      return extra+waves.height(q)+surfaceLift(x+w.ox,y+w.oy,output.seconds,output.energy*(1-t*t*(3-2*t)))
    }
    return extra+(windOrigin?waves.sea.sample(...offset(windOrigin,q)):0);
  }
  function trail(track,q,time,u,v,w,depth,radius,crossing,player){
    if(!active||waves.index(q)<0||runoff().at(q))return;
    waves.wake.emit(track,q,time,u,v,w,depth,radius,crossing,player);
  }
  function disturb(q,m3,u=0,v=0,w=0,depth=0,spray=true){
    if(!m3)return;
    const speed=Math.hypot(u,v,w);
    if(!Number.isFinite(speed+depth+m3))return;
    const pool=runoff().at(q);
    const gain=surfaceCoupling(depth);
    if(pool&&gain)runoff().stir(q,m3,u*gain,v*gain,w*gain);
    else if(!pool&&active&&gain)waves.impulse(q,m3,Math.max(speed,Math.sqrt(9.81*Math.abs(m3)))*gain,u,v);
    if(flags.bubbles&&spray&&speed>.045&&lastFocus&&Math.hypot(...offset(lastFocus,q))<24){
      const base=pool?.level??lastFocus.basin?.level??(lakes.contains?.(q.lon,q.lat)?ground(q.lon,q.lat):0);
      air.entrain(q,base+(pool?0:height(q)),depth,Math.min(.12,Math.abs(m3)*speed)*(typeof spray==="number"?spray:1),u,v,w);
    }
  }
  let lastFocus;
  function tick(state,h,t,dive=0,probe=null){
    if(state.basin!==lastFocus?.basin){
      active=false;output.mask=null;prior=null;
    }
    output.shelter=state.basin?.shade||0;
    lastFocus=state;contact.begin(state,t);
    const {lon,lat,range,lake}=state,dt=then==null?0:Math.min(.15,(t-then)*.001);
    then=t;output.slope.x=output.slope.y=0;
    const surface=lake?h:0;
    const close=range<130&&Number.isFinite(h)&&!state.map;
    const sea=lake||h<.2||shore.shoreDistance(state)<span;
    const level=output.detail=budget.update(t,close&&sea);
    const wasActive=active;
    
    // Keep the near solver warm for resurfacing. Hysteresis avoids
    // repeatedly resetting the field at the transition depth.
    active=close&&sea&&(!!probe||dive<(wasActive?1.8:1.35));
    windOrigin=!active&&close&&sea?{lon,lat}:null;
    info.solving=active;
    // Both components are velocities toward east/north. Offshore wind
    // sustains long swell while a local gust steers the shorter waves.
    const local=state.air,offshore=lake?local:(state.offshore??local);
    const wind={u:.72*local.u+.28*offshore.u,v:.72*local.v+.28*offshore.v};
    output.seconds=t*.001;output.lake=!!lake;output.surface=surface;output.close=close;output.visible=active&&!dive;
    if(active){
      if(!wasActive)waves.reset();
      const changed=waves.center(state,surface,q=>{
        // The 33 x 33 wet mask needs only the loaded height field.
        // A full raycast per sample stalls an entire frame on coarse tiles.
        if(state.basin)return state.basin.contains(q.lon,q.lat);
        const z=residentHeight(q.lon,q.lat)??h;
        return Number.isFinite(z)&&(lake?lakes.contains(q.lon,q.lat)&&Math.abs(z-surface)<.6:z<.2);
      },!state.basin&&t-lastMask>850);
      if(changed)lastMask=t;
      waves.step(dt,state,state.windAt,lake,lake?null:shore.sampleFlow,wind,level===2?2:3);
      if(lake&&(changed||!output.mask)){
        const mask=output.mask??=new Uint8Array(65*65)
        for(let y=0;y<65;y++)for(let x=0;x<65;x++){
          const p=point(waves.anchor,2*(x-32),2*(y-32))
          mask[x+65*y]=(state.basin??lakes).contains(p.lon,p.lat)?255:0
        }
        output.maskRevision=(output.maskRevision||0)+1
      }else if(!lake)output.mask=null
      if(flags.bubbles&&!dive&&air.particles.length<380){
        for(let i=0;i<128;i++){
          sample=(sample+6563)%waves.h.length;
          const strength=waves.foam[sample]-.14;
          if(strength<=0||waves.wet[sample]<.6)continue;
          const x=(sample%size-mid)*cell,y=(Math.floor(sample/size)-mid)*cell;
          if(x*x+y*y>=144)continue;
          const q=point(waves.anchor,x,y);
          air.entrain(q,surface+height(q),.03,strength*dt*1.7,
            .18*state.air.u,.18*state.air.v,waves.v[sample]);
        }
      }
      // The globe discards the water surface during immersion. Upload
      // the first visible frame immediately, even on a rapid crossing.
      const write=(!dive||probe)&&(changed||!output.pixels||t-lastUpload>=(mobile||level===2?40:24));
      if(dive&&!probe)lastUpload=-Infinity;
      if(write){output.pixels=waves.encode(output.seconds);output.revision++}
      const i=waves.index(probe||state);
      if(i>=0&&(dive||probe)){
        output.slope.x=(waves.h[i+1]-waves.h[i-1])/(2*cell);
        output.slope.y=(waves.h[i+size]-waves.h[i-size])/(2*cell);
      }
      if(write){lastUpload=t;info.frames++}
    }else{
      waves.sea.advance(dt,state,wind,lake);
      
      if(dive){
        const sea=waves.sea;
        output.slope.x=(sea.sample(cell,0)-sea.sample(-cell,0))/(2*cell);
        output.slope.y=(sea.sample(0,cell)-sea.sample(0,-cell))/(2*cell);
      }
    }
    const swell=output.swell=waves.sea.state;
    output.energy=lake?.23:Math.min(.93,.42+.064*swell.speed)
    if(!lake)output.mask=null
    output.anchor=active?waves.anchor:state;
    pressure.update(dt,output.anchor,surface);
    // A new set of parcels starts flat. Fade in the solved perturbations
    // only after they have had time to take up the wind forcing.
    spinUp=active?Math.min(1,spinUp+dt*1.25):0;
    const blend=spinUp*Math.min(1,Math.max(0,(130-range)/60));

    output.weight=blend*blend*(3-2*blend);
    info.swell=[swell.u,swell.v,swell.height];
    const player=close&&state.body,depth=player?.depth||0;
    const feet=player&&runoff().at(state);
    const wet=!!player&&(!state.basin||state.basin.contains(lon,lat))&&((lake||h<.2)&&Number.isFinite(state.walkZ)&&state.walkZ<surface+height(state)+.09||!!player.swimming)||!!(feet&&feet.depth>.016&&feet.ice<.02);
    if(prior&&dt>0&&player&&(wet||prior.wet)){
      const [x,y]=offset(prior,state),s=Math.hypot(x,y)/dt;
      if(s<35&&Math.abs(depth-prior.depth)<2){
        const rise=(prior.depth-depth)/dt,exit=!wet&&prior.wet;
        if(exit||s>.08||Math.abs(rise)>.1){
          if(!feet)trail(playerTrack,exit?prior:state,t*.001,x/dt,y/dt,rise,depth,.65,exit||!prior.wet,true);
          const m=exit?.09:dt*(.058+.048*Math.min(s,6));
          disturb(exit?prior:state,feet?Math.min(m,feet.depth*.12):m,x/dt,y/dt,exit?Math.max(2,rise):rise,depth,true);
        }
      }
    }
    prior=player?{lon,lat,wet,depth}:null;
    if(!flags.bubbles){air.particles.length=air.currents.length=0;air.reset()}
    else air.tick(dt,state,state.air,q=>runoff().at(q)?.level??(active||sea?surface+height(q):NaN));
    info.air=air.particles.length;info.wind=[state.air.u,state.air.v];
  }

  return {tick,info,height,disturb,pressure,waves,air,output,contact,flags};
}
