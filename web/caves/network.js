import {clamp,seed} from '../world.js';
import {offset,point} from '../magic/coordinates.js';

// Synthetic field stops in the same world as the ordinary regional sites.
// Width, length and elevation are in metres. The giant throat is 300 m wide.
export const stops={
  karst:{lon:22,lat:25},gruta:{lon:23,lat:25},barranco:{lon:24,lat:25},
  gigante:{lon:21,lat:26},marina:{lon:-38.606,lat:-3.5}
};
export const profiles={
  gruta:{step:1,width:4,run:14,rows:43,drop:.5,r:3,room:5},
  karst:{step:1.5,width:12,run:30,rows:167,drop:.75,r:5,room:18},
  barranco:{step:2,width:16,run:65,rows:184,drop:.75,r:4,room:15},
  gigante:{step:5,width:300,run:86,rows:207,drop:.75,r:17,room:39},
  marina:{step:1.5,width:15,run:17,rows:110,drop:.75,r:5,room:14}
};
const dist=(a,b)=>Math.hypot(...offset(a,b));
export function nearby(p,marine){
  for(const [kind,site] of Object.entries(stops)){
    if(dist(p,site)<(kind==='gigante'?1240:435))return {...site,kind,id:kind,featured:true};
  }
  // Avoid changing a site at chunk boundaries. One candidate per region.
  const spacing=1080,j=Math.round(p.lat*111195/spacing),lat=j*spacing/111195;
  const scale=111195*Math.max(.001,Math.cos(lat*Math.PI/180)),i=Math.round(p.lon*scale/spacing);
  const q=point({lat,lon:i*spacing/scale},(seed(i,j,71)-.5)*112,(seed(i,j,72)-.5)*112);
  if(dist(p,q)>426||seed(i,j,65)<.52)return;
  const v=seed(i,j,41),kind=marine?'marina':v<.32?'gruta':v<.76?'karst':'barranco';
  return {...q,kind,id:kind+'-'+i+'-'+j};
}

const key=(i,j)=>j*1024+i;
const neighbours=[1,-1,1024,-1024];
const smooth=x=>x*x*(3-2*x);
export function network(site,surface){
  const {kind}=site,{step,width,run,rows,drop,r,room}=profiles[kind];
  const marine=kind==='marina',giant=kind==='gigante',narrow=kind==='gruta';
  const salt=Math.imul(Math.round(site.lon*1e5),37)^Math.round(site.lat*1e5);
  const rand=(x,y,k=0)=>seed(x,y,salt+k);
  const phase=rand(0,0,1)*6.283,hand=rand(0,0,2)>.5?1:-1;
  const half=width/step/2,datum=surface(0,0);
  if(!Number.isFinite(datum)||(!marine&&datum<4)||marine&&(datum> -6||datum< -52))return;
  const cells=new Map(),centres=[],mouth=[-width/2,0,width/2,run*step];
  const windowRow=Math.floor(run+(rows-run)*.42);
  const sky=narrow?null:[-2*step,windowRow*step,2*step,(windowRow+4)*step];
  function carve(i,j,vault,core=false,side=false){
    const k=key(i,j),c=cells.get(k);
    if(c){c.vault=Math.max(c.vault,vault);c.core||=core;return}
    const x=(i+.5)*step,y=(j+.5)*step;
    const open=j<run||!!sky&&Math.abs(x)<2*step&&j>=windowRow&&j<windowRow+4;
    const ground=surface(x,y);
    if(!Number.isFinite(ground))return;
    const maturity=clamp((j-run)/14,0,1),water=rand(i>>2,j>>2,40);
    const flow=.55+.27*Math.sin(j*.13+phase)+.18*Math.cos(i*.4);
    const sediment=flow<.43?'silt':flow<.76?'sand':'gravel';
    const fill=core?0:Math.round(maturity*(1-flow)*rand(i,j,42)*5)*.25;
    const descent=drop*Math.min(run,j)+Math.max(0,j-run)*(giant?.32:.14);
    const floor=datum-Math.round(descent*4)/4+fill;
    const cover=Math.max(0,ground-floor);
    const fracture=rand(i>>1,j>>1,61);
    const risk=clamp(.58*fracture+.27*clamp(vault/Math.max(3,cover),0,1)+.15*water,0,1);
    cells.set(k,{i,j,x,y,ground,open,floor,vault,core,side,sediment,water,fracture,risk,
      light:open?1:0,dist:open?0:Infinity});
  }
  // A guaranteed sinuous route. Widen local sections into dissolution
  // chambers, then reunite narrow fracture paths with the main drain.
  const chamber=j=>Math.exp(-(((j-windowRow)/room)**2))+.68*Math.exp(-(((j-rows*.87)/(room*.76))**2));
  for(let j=0;j<rows;j++){
    const t=Math.max(0,j-run),blend=smooth(Math.min(1,t/18));
    const neck=Math.min(1,Math.abs(j-windowRow-2)/(room*.7));
    // Match portal.js on the 2 m grid. A fractured canyon tapers back
    // to the centreline where the first underground arch begins.
    const canyon=kind==='barranco'&&j<run;
    const bend=canyon?Math.round((2.8*Math.sin(j*.095)+1.3*Math.sin(j*.17))*Math.min(1,(run-j)/10)):0;
    const throat=canyon?half+Math.round(1.25*Math.sin(j*.27)):half;
    const center=bend+hand*blend*neck*r*(Math.sin(t*.104+phase)+.47*Math.sin(.217*t));
    centres.push(center);
    const widthAt=j<run?throat:Math.max(half*(1-blend),r*(.83+.23*Math.sin(t*.19+phase))+room*chamber(j));
    for(let i=-Math.ceil(widthAt+Math.abs(center)+2);i<=Math.ceil(widthAt+Math.abs(center)+2);i++){
      const lateral=Math.abs(i+.5-center);
      const previous=centres[j-1]??center;
      const core=lateral<=1.25||j>=run&&i+.5>=Math.min(center,previous)-.5&&i+.5<=Math.max(center,previous)+.5;
      const radius=j<run?throat:Math.max(2,widthAt+blend*(rand(i,j,3)-.5)*2);
      if(lateral>radius&&!core)continue;
      const arch=Math.sqrt(Math.max(0,1-(lateral/radius)**2));
      const height=(marine?6.4:3.7)+arch*(step*radius*(giant?.42:.63)+rand(i,j,4)*1.4);
      carve(i,j,height,core);
    }
  }
  if(!narrow){
    for(const side of [-1,1]){
      const begin=run+7+Math.floor(rand(side,2)*10),end=rows-10-Math.floor(rand(side,1)*9);
      for(let j=begin;j<=end;j++){
        const t=(j-begin)/(end-begin),envelope=Math.sin(Math.PI*t);
        const x=centres[j]+side*envelope*(room*1.6+4+2*Math.sin(.22*j+phase));
        const radius=2+2*Math.sin(t*6.28)**4;
        for(let i=Math.floor(x-radius);i<x+radius;i++)carve(i,j,3.65+rand(i,j,10)*2,false,true);
      }
    }
  }
  // Limit floor gradients through the whole graph, including junctions.
  // A descending envelope keeps the void beneath the existing relief.
  const queue=[...cells.values()];
  for(const c of queue)if(!c.open)c.floor=Math.min(c.floor,Math.floor((c.ground-5.8)*4)/4);
  for(let n=0;n<queue.length;n++){
    const c=queue[n];
    for(const d of neighbours){
      const b=cells.get(key(c.i,c.j)+d);
      if(b&&b.floor>c.floor+.75){b.floor=c.floor+.75;queue.push(b)}
    }
  }
  const sources=[];
  for(const c of cells.values()){
    c.ceiling=c.open?Infinity:Math.max(c.floor+3.55,Math.min(c.ground-1.35,c.floor+Math.round(c.vault*2)*.5));
    if(c.open)sources.push(c);
  }
  for(let n=0;n<sources.length;n++){
    const c=sources[n];
    for(const d of neighbours){
      const b=cells.get(key(c.i,c.j)+d);
      if(!b||b.dist<=c.dist+1)continue;
      b.dist=c.dist+1;
      b.light=c.light*Math.exp(-step/Math.max(4,b.ceiling-b.floor)*.66);
      sources.push(b);
    }
  }
  const sample=(x,y)=>Math.abs(x)>256*step||y<0||y>=rows*step?undefined:cells.get(key(Math.floor(x/step),Math.floor(y/step)));
  return {site,kind,marine,step,rows,run,width,datum,mouth,sky,cells,centres,rand,sample,
    neighbour:(c,d)=>cells.get(key(c.i,c.j)+d)};
}

// Collapse is local and bounded. Preserve the drainage path even when
// an adjacent fractured slab fails. Settlement leaves room to escape.
export function fracture(c,shock){
  if(!c||c.core||c.open||c.broken||c.risk<.6||shock*c.risk<6.5)return false;
  c.broken=true;
  c.floor+=Math.min(.65,.25+.4*c.risk);
  c.ceiling+=Math.min(.75,Math.max(0,c.ground-c.ceiling-.45));
  return true;
}
