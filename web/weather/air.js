import {clamp,wrap,sample} from '../world.js';

export const width=360,height=181,side=49,spacing=5;
const size=width*height,rad=Math.PI/180;
const keys=['u','v','w','temp','rh','pressure','cloud','z','turb'];
function grid(n){
  return Object.fromEntries(keys.map(key=>[key,new Float32Array(n)]));
}
function interpolate(a,i,j,k,l,x,y){
  return (a[i]*(1-x)+a[j]*x)*(1-y)+(a[k]*(1-x)+a[l]*x)*y;
}
function read(g,x,y,n,rows,repeat){
  const a=Math.floor(x),b=Math.floor(y),i=b*n+a,j=repeat&&a===n-1?i-n+1:Math.min(i+1,b*n+n-1);
  const d=b===rows-1?0:n;
  const o={};
  for(const key of keys)o[key]=interpolate(g[key],i,j,i+d,j+d,x-a,y-b);
  if(g.wash){
    o.wash=interpolate(g.wash,i,j,i+d,j+d,x-a,y-b);
    o.ambientU=interpolate(g.ambient.u,i,j,i+d,j+d,x-a,y-b);
    o.ambientV=interpolate(g.ambient.v,i,j,i+d,j+d,x-a,y-b);
  }
  o.speed=Math.hypot(o.u,o.v);
  return o;
}
function level(data,layer){
  const raw=new Uint8Array(data);
  if(raw.length!==size*8)throw Error('Datos GFS incompletos');
  const g=grid(size);
  for(let i=0;i<size;i++){
    const p=8*i;
    g.u[i]=raw[p]-128;g.v[i]=raw[p+1]-128;
    g.z[i]=raw[p+6]+256*raw[p+7]-1000;
    g.temp[i]=raw[p+2]-128;g.rh[i]=raw[p+3];g.cloud[i]=raw[p+4];
    g.pressure[i]=layer===0?(raw[p+5]+900)*Math.exp(-g.z[i]/8434):layer===1?700:300;
    g.w[i]=layer?(raw[p+5]-128)/64:0;
  }
  for(let i=0;i<size;i++){
    const j=i%width===359?i-359:i+1,k=i+width<size?i+width:i;
    if(!layer){
      const metres=111195*Math.max(.08,Math.sin(Math.floor(i/width)*rad));
      g.w[i]=clamp(g.u[i]*(g.z[j]-g.z[i])/metres+g.v[i]*(g.z[i]-g.z[k])/111195,-1,1);
    }
    const shear=Math.abs(g.u[k]-g.u[i])+Math.abs(g.v[j]-g.v[i]);
    g.turb[i]=clamp(3*shear+Math.abs(g.w[i])*90,0,100);
  }
  return {...g,baseU:g.u.slice(),baseV:g.v.slice(),baseRH:g.rh.slice(),baseCloud:g.cloud.slice(),
    nextRH:new Float32Array(size),nextCloud:new Float32Array(size),
    nextU:new Float32Array(size),nextV:new Float32Array(size)};
}

// Backtrace on the sphere. Reseed from the forecast so numerical diffusion
// doesn't erase fronts when the game runs for hours.
function transport(g,carrier,dt,clock,start,end){
  const relax=1-Math.exp(-dt/10400);
  for(let y=start;y<end;y++){
    const dx=dt/(111195*Math.max(.08,Math.sin(y*rad)));
    const phase=clock/4200+.16*y;
    for(let x=0;x<width;x++){
      const i=y*width+x;
      const wave=Math.sin(phase+x*rad*11),cross=Math.cos(.18*y-x*rad*7-clock/5100);
      const a=.06*wave+.0012*g.turb[i]*cross,b=1+.09*cross;
      g.nextU[i]=g.baseU[i]*b-g.baseV[i]*a;
      g.nextV[i]=g.baseV[i]*b+g.baseU[i]*a;
      const sx=(x+width-carrier.u[i]*dx)%width;
      const sy=clamp(y+carrier.v[i]*dt/111195,0,180);
      const col=Math.floor(sx),row=Math.floor(sy),j=row*width+col,k=col===359?j-359:j+1,d=row===180?0:width;
      const c=interpolate(g.cloud,j,k,j+d,k+d,sx-col,sy-row);
      const r=interpolate(g.rh,j,k,j+d,k+d,sx-col,sy-row);
      g.nextRH[i]=r+relax*(g.baseRH[i]-r);
      g.nextCloud[i]=clamp(c+relax*(g.baseCloud[i]-c+Math.max(0,r-85)*.45),0,100);
    }
  }
}
function swap(g){
  [g.u,g.nextU]=[g.nextU,g.u];
  [g.v,g.nextV]=[g.nextV,g.v];
  [g.rh,g.nextRH]=[g.nextRH,g.rh];
  [g.cloud,g.nextCloud]=[g.nextCloud,g.cloud];
}
export function atmosphere(buffers){
  const layers=buffers.map(level);
  // Swell remembers the wind at each ocean coordinate, even off screen.
  const swell={...layers[0],u:layers[0].u.slice(),v:layers[0].v.slice()};
  function settle(dt){
    const k=1-Math.exp(-dt/2600);
    for(let i=0;i<size;i++){
      swell.u[i]+=(layers[0].u[i]-swell.u[i])*k;
      swell.v[i]+=(layers[0].v[i]-swell.v[i])*k;
    }
  }
  function offshore(lon,lat){
    const {u,v,speed}=read(swell,wrap(lon)+180,clamp(90-lat,0,180),width,height,true);
    return {u,v,speed};
  }
  let time=0;
  function at(lon,lat,index=0){
    return read(layers[index],wrap(lon)+180,clamp(90-lat,0,180),width,height,true);
  }
  // Slice the work over frames. Publish all three levels together.
  function* integrate(dt){
    for(let y=0;y<height;y+=15){
      // Total column cover travels with the cloud-bearing flow at 700 hPa.
      for(const i of [2,1,0])transport(layers[i],layers[i||1],dt,time+dt,y,Math.min(height,y+15));
      if(y+15<height)yield;
    }
    for(const g of layers)swap(g);
    settle(dt);time+=dt;
  }
  function advance(dt){for(const _ of integrate(dt)){}}
  function accept(result){
    result.layers.forEach((fields,i)=>Object.assign(layers[i],fields));
    settle(result.time-time);time=result.time;
  }
  return {layers,at,offshore,advance,integrate,accept,get time(){return time;}};
}

// Sample ocean exposure in concentric rings on the existing biome map.
export function marine(data,lon,lat){
  if(sample(data,lon,lat).id===0)return 1;
  const scale=1/Math.max(.06,Math.cos(lat*rad));
  let amount=0;
  for(const r of [.12,.4,1.2])for(let i=0;i<8;i++){
    if(sample(data,lon+r*scale*Math.sin(i*Math.PI/4),lat+r*Math.cos(i*Math.PI/4)).id===0)
      amount+=.16/(1+3*r);
  }
  return Math.min(.92,amount);
}
export function surfaceAir(a,lat,z,water,sx,sy,forest,gust){
  // The forecast already contains the latitude/season signal. Apply only
  // a small polar correction and the difference from the forecast terrain.
  const dz=z-a.z,polar=Math.pow(Math.sin(lat*rad),6);
  const lift=clamp(a.u*sx+a.v*sy,-5,5);
  const drag=(forest?.79:1)*clamp(1+.04*lift-.12*Math.hypot(sx,sy),.48,1.18);
  const u=(a.u-.48*lift*sx-a.v*gust*.16)*drag*(1+gust*.19);
  const v=(a.v-.48*lift*sy+a.u*gust*.16)*drag*(1+gust*.19);
  const temp=a.temp-.0065*dz-1.7*polar;
  const rh=clamp(a.rh+water*(100-a.rh)*.32+lift*1.7+(forest?2:0),1,100);
  return {z,u,v,speed:Math.hypot(u,v),w:lift*.45,temp,rh,cloud:a.cloud,
    pressure:a.pressure*Math.exp(-dz/8434),turb:clamp(a.turb+Math.abs(lift)*6+Math.abs(gust)*10,0,100)};
}

// Reuse the 5 m weather lattice and its terrain samples. Only visit cells
// inside the two projected wings. Always start from the clean forecast.
export function wingLayer(cells,offset,dimension=side,step=spacing){
  let base,cache,pressure;
  const mid=(dimension-1)/2,n=dimension*dimension;
  return (sources,refreshed)=>{
    if(!base&&!sources?.length)return false;
    if(!base){
      base=cells.ambient=cache??={u:new Float32Array(n),v:new Float32Array(n),w:new Float32Array(n)};
      cells.wash=pressure??=new Float32Array(n);
      refreshed=true;
    }
    for(const key of ['u','v','w']){
      if(refreshed)base[key].set(cells[key]);
      else cells[key].set(base[key]);
    }
    cells.wash.fill(0);
    if(!sources?.length){base=null;delete cells.wash;delete cells.ambient;return true}
    for(const {q,radius,dx,dy,strength,floor,outward} of sources){
      const [cx,cy]=offset(q.lon,q.lat);
      const left=Math.max(0,Math.ceil(mid+(cx-radius)/step));
      const right=Math.min(dimension-1,Math.floor(mid+(cx+radius)/step));
      const back=Math.max(0,Math.ceil(mid+(cy-radius)/step));
      const front=Math.min(dimension-1,Math.floor(mid+(cy+radius)/step));
      for(let j=back;j<=front;j++)for(let i=left;i<=right;i++){
        const x=((i-mid)*step-cx)/radius,y=((j-mid)*step-cy)/radius;
        const r2=x*x+y*y;
        if(r2>=1)continue;
        const at=j*dimension+i;
        const relief=cells.z?Math.max(0,1-Math.abs(cells.z[at]-floor)/radius):1;
        const fade=clamp((mid-Math.max(Math.abs(i-mid),Math.abs(j-mid)))/3,0,1);
        const load=strength*(outward?1-r2:(1-r2)**2)*relief*fade;
        const drive=outward?27:10;
        cells.u[at]+=load*(drive*dx+18*x);
        cells.v[at]+=load*(drive*dy+18*y);
        cells.w[at]-=load*6;
        cells.wash[at]=Math.min(1,cells.wash[at]+load);
      }
    }
    return true;
  };
}

// The texture is a moving cache of samples on a fixed geographic lattice.
// A one-cell halo keeps slopes identical at both edges after a recenter.
export function patch(data,ground,affect){
  const cells=grid(side*side),mid=(side-1)/2,span=side+2;
  const points=[],heights=new Float32Array(span*span);
  let longitude,latitude,cosine,last=-Infinity,forecast,forecastTime;
  function offset(lon,lat){
    return [wrap(lon-longitude)*cosine*111195,(lat-latitude)*111195];
  }
  function at(x,y){
    return read(cells,clamp(mid+x/spacing,0,side-1),clamp(mid+y/spacing,0,side-1),side,side,false);
  }
  function update(lon,lat,h,t,model,seconds){
    const [east,north]=offset(lon,lat);
    const rebuild=t-last>1600||Math.hypot(east,north)>30||Math.abs(h-cells.z[mid*side+mid])>20&&t-last>300;
    if(rebuild){
      last=t;
      const row=Math.round(lat*111195/spacing);
      latitude=row*spacing/111195;
      const columns=y=>Math.round(360*111195*Math.max(.001,Math.cos(y*rad))/spacing);
      cosine=columns(latitude)*spacing/(360*111195);
      longitude=Math.round(lon*columns(latitude)/360)*360/columns(latitude);
      for(let y=-1;y<=side;y++){
        const phi=clamp((row+y-mid)*spacing/111195,-89.99999,89.99999);
        const n=columns(phi),col=Math.round(longitude*n/360);
        for(let x=-1;x<=side;x++){
          const lng=wrap((col+x-mid)*360/n),land=sample(data,lng,phi);
          const value=ground(lng,phi);
          const z=Math.max(0,Number.isFinite(value)?value:land.height);
          heights[(y+1)*span+x+1]=z;
          if(x<0||x>=side||y<0||y>=side)continue;
          const i=y*side+x;
          let p=points[i];
          if(!p||p.lng!==lng||p.phi!==phi){
            p=points[i]={lng,phi,forest:land.id===1,
              eastPhase:(lng*132200+phi*93115)*rad,northPhase:(phi*100460-lng*63700)*rad};
          }
          p.z=z;
          p.water=z<.2?1:(p.exposure??=marine(data,lng,phi));
        }
      }
    }
    // Keep only the unmodified forecast between atmospheric steps. Wind
    // gusts and local spells still update on every tick, on a fresh object.
    const phase=seconds*1.3;
    const refresh=forecast!==model||model.time==null||forecastTime!==model.time;
    forecast=model;forecastTime=model.time;
    for(let i=0;i<points.length;i++){
      const p=points[i],{lng,phi,z,forest,water}=p;
      if(rebuild){
        const k=(Math.floor(i/side)+1)*span+i%side+1;
        p.sx=clamp((heights[k+1]-heights[k-1])/(2*spacing),-1,1);
        p.sy=clamp((heights[k+span]-heights[k-span])/(2*spacing),-1,1);
      }
      if(refresh||!p.base)p.base=model.at(lng,phi);
      const gust=.6*Math.sin(p.eastPhase-phase)+.4*Math.cos(p.northPhase+phase*.55);
      const a=surfaceAir(p.base,phi,z,water,p.sx,p.sy,forest,gust);
      affect?.(a,lng,phi);
      for(const key of keys)cells[key][i]=a[key];
    }
  }
  return {cells,update,at,offset,downwash:wingLayer(cells,offset)};
}
