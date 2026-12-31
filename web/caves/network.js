import {descend} from '../items/geology.js';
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
// Each latitude strip has a whole number of sectors around the planet.
// Search the neighbouring sectors too, including across the date line.
export function sitesNear(p,marine=false){
  for(const [kind,site] of Object.entries(stops)){
    if(dist(p,site)<(kind==='gigante'?1240:435))return [{...site,kind,id:kind,featured:true}];
  }
  const list=[];
  function band(spacing,giant){
    const rows=Math.round(180*111195/spacing);
    const row=Math.floor((p.lat+90)*rows/180);
    for(let j=Math.max(0,row-1);j<=Math.min(rows-1,row+1);j++){
      const lat=(j+.5)*180/rows-90;
      const n=Math.max(1,Math.round(360*111195*Math.cos(lat*Math.PI/180)/spacing));
      const i=Math.floor((p.lon+180)*n/360);
      for(let k=i-1;k<=i+1;k++){
        const x=(k%n+n)%n;
        if(seed(x,j,giant?506:65)<(giant?.74:.14))continue;
        const v=seed(x,j,41);
        const kind=giant?'gigante':marine?'marina':v<.43?'gruta':v<.79?'karst':'barranco';
        const site={lon:(x+.17+.66*seed(x,j,71))*360/n-180,
          lat:(j+.17+.66*seed(x,j,72))*180/rows-90,kind,id:kind+'-'+x+'-'+j};
        const distance=dist(p,site);
        if(distance>(giant?1280:335)||list.some(s=>s.id===site.id))continue;
        list.push({...site,distance});
      }
    }
  }
  if(!marine)band(3820,true);
  band(marine?410:345,false);
  return list.sort((a,b)=>a.distance-b.distance||a.id.localeCompare(b.id));
}
export const nearby=(p,marine)=>sitesNear(p,marine)[0];

const key=(i,j)=>j*1024+i;
const neighbours=[1,-1,1024,-1024];
const smooth=x=>x*x*(3-2*x);
export function profileFor(site){
  const {kind}=site,{step}=profiles[kind];
  const profile=profiles[kind],demo=site.featured||Object.values(stops).some(p=>p.lon===site.lon&&p.lat===site.lat);
  const vary=(k,spread)=>1+spread*(2*seed(Math.round(site.lon*1e5),Math.round(site.lat*1e5),k)-1);
  const width=demo?profile.width:Math.max(4,Math.round(profile.width*vary(611,.28)/step)*step);
  const rows=demo?profile.rows:Math.min(245,Math.round(profile.rows*vary(613,.19)));
  const run=demo?profile.run:Math.min(rows-16,Math.round(profile.run*vary(615,.22)));
  const deep=kind==='gigante'||(kind==='karst'||kind==='barranco')&&(demo||vary(617,1)<.88);
  return {...profile,width,run,deep,rows:deep?Math.min(rows,207):rows};
}
export function network(site,surface){
  const {kind}=site,{step,width,run,rows,drop,r,room,deep}=profileFor(site);
  const marine=kind==='marina',giant=kind==='gigante',narrow=kind==='gruta';
  const salt=Math.imul(Math.round(site.lon*1e5),37)^Math.round(site.lat*1e5);
  const rand=(x,y,k=0)=>seed(x,y,salt+k);
  const phase=rand(0,0,1)*6.283,hand=rand(0,0,2)>.5?1:-1;
  const ravine=kind==='barranco';
  const half=width/step/2,datum=surface(0,0);
  if(!Number.isFinite(datum)||(!marine&&datum<4)||marine&&(datum> -6||datum< -52))return;
  const cells=new Map(),centres=[],chambers=[],routes=[],shafts=[];
  const wet=marine||!narrow&&(rand(17,19,4)>.34||giant&&site.featured);
  const mouth=[-width/2,0,width/2,run*step];
  const between=(v,a,b)=>smooth(clamp((v-a)/(b-a),0,1));
  const n=narrow?1:2+Math.floor(rand(11,9)*4);
  const useful=rows-run;
  for(let m=0;m<n;m++){
    const y=run+useful*(.11+.79*(m+.16+rand(m,5)*.65)/n);
    chambers.push({y,rx:room*(.53+.74*rand(m,1)),ry:useful*(.44+.62*rand(m,4))/n,
      height:.55+rand(m,6),hole:!narrow&&(m===0||rand(m,7)>.56)});
  }
  const wave=(j,f,k)=>Math.sin(j*f+phase+k);
  const bend=.055+.046*rand(3,19),angle=rand(1,1)*5;
  const portal=(giant?12:ravine?9:narrow?2:5);
  const raised=!marine&&(giant||!ravine&&rand(8,4)<.78);
  const outer=giant?64:narrow?2.4:ravine?6:10;
  const grade=surface(0,step*run)-datum;
  const cliff=!marine&&!ravine&&grade>Math.max(6,width*.06);
  const descent=cliff?-Math.min(run*.26,grade*.24):ravine?drop*run*.92:marine?drop*run:narrow?6:giant?26:raised?3:12;
  const bridge=ravine?Math.floor(run*(.38+rand(8,22)*.29)):0;
  const base=j=>{
    const u=j/run,t=(j-run)/useful;
    const entry=between(u,0,1.13)*descent;
    const hill=(giant?3.8:narrow?.4:1.45)*Math.sin(u*Math.PI*2)*Math.min(1,u*3);
    if(j<=run)return datum-entry+hill;
    const slide=Math.min(1,(j-run)/13);
    const undulation=(giant?13:narrow?1.5:5.5)*Math.sin(t*(8+rand(9,2)*5)+phase);
    return datum-entry-slide*(undulation+t*(giant?21:narrow?3:8));
  };
  function carve(i,j,vault,core=false,side=false,level=base(j),open=false,cap=0,lower=false){
    if(i< -126||i>125||j<0||j>=(lower?256:rows))return;
    const k=key(i,j),c=cells.get(k);
    if(c){c.vault=Math.max(c.vault,vault);c.core||=core;return c}
    const x=(i+.5)*step,y=(j+.5)*step;
    let land=surface(x,y);
    if(lower&&!Number.isFinite(land))land=datum;
    if(!Number.isFinite(land))return;
    const ground=land+cap;
    const water=rand(i>>2,j>>2,40);
    const flow=.52+.24*Math.sin(j*.13+phase+i*.09)+.16*Math.cos(i*.4+j*.25)+.22*(water-.5);
    const sediment=flow<.43?'silt':flow<.76?'sand':'gravel';
    const fill=core?0:Math.round((1-flow)*rand(i,j,42)*4)*.25;
    const floor=Math.round(level*4)/4+fill;
    const cover=Math.max(0,ground-floor),fracture=rand(i>>1,j>>1,61);
    const risk=clamp(.58*fracture+.27*clamp(vault/Math.max(3,cover),0,1)+.15*water,0,1);
    const cell={i,j,x,y,ground,land,cap,open,floor,vault,core,side,sediment,water,fracture,risk};
    cells.set(k,cell);return cell;
  }
  for(let j=0;j<rows;j++){
    const t=Math.max(0,j-run),blend=between(t,0,19);
    let center=hand*blend*r*(wave(t,bend,0)+.51*wave(t,.166,angle));
    const canyon=ravine&&j<run;
    if(canyon)center=Math.round((3.3*Math.sin(j*.099)+1.9*Math.sin(j*.18))*Math.min(1,(run-j)/11));
    if(!canyon&&j<run&&!narrow)center=Math.sin(j*Math.PI/run)*half*.23*wave(j,.13,1);
    centres.push(center);
    let add=0,roof=1;
    for(const m of chambers){
      const w=Math.max(0,1-((j-m.y)/m.ry)**2);
      if(w*m.rx>add){add=w*m.rx;roof=m.height}
    }
    let radius=j<run?half*(1+.19*Math.sin(j*.23)+.12*Math.sin(j*.41)):Math.max(half*(1-blend),r*(.88+.24*wave(t,.14,1))+add);
    if(narrow||marine)radius=j<run?half:radius;
    if(canyon)radius*=1.14+.33*wave(j,.078,0);
    if(!j)radius=half;
    const prev=centres[j-1]??center;
    for(let i=Math.floor(center-radius-3);i<=center+radius+3;i++){
      const dx=i+.5-center,lateral=Math.abs(dx);
      const core=lateral<=1.26||i+.5>=Math.min(center,prev)-.6&&i+.5<=Math.max(center,prev)+.6;
      const span=Math.max(1.5,radius+(!j||j<run&&(marine||narrow)?0:(rand(i,j,3)-.5)*1.85));
      if(lateral>span&&!core)continue;
      const f=lateral/span;
      const arch=Math.sqrt(Math.max(0,1-f*f));
      const lip=run+Math.round(portal*(.18-.68*f*f+.18*wave(i,.38,2)+.2*(rand(i,0,87)-.5)));
      const crossing=canyon&&Math.abs(j-bridge-wave(i,.54,7)*1.6)<1.9+f*f*3;
      const open=j<lip&&!crossing;
      const rise=raised?outer*Math.max(0,1-((j-run-2)/(portal*1.9))**2)*Math.max(0,1-f**3):0;
      const cap=open?0:Math.round(rise*(.94+.093*wave(i,.5,0)+.08*rand(i>>1,j>>1,90))*2)/2;
      const rib=.96+.09*wave(i,.56,j*.11)+.075*wave(j,.38,i*.12);
      const ceiling=crossing?Math.max(5,datum-base(j)-4-4*f*f):
        (marine?6.4:3.7)+arch*(step*span*(giant?.37:.81)*roof*rib+rand(i,j,4)*1.3);
      const cross=core?0:Math.max(0,f-.32)**2*(giant?28:ravine?9:2.5);
      const riffle=between(j,1,10)*(giant?2.7:ravine?1.1:.42)*wave(i,.24,j*.089)*wave(j,.14,i*.061);
      const a=carve(i,j,ceiling,core,false,base(j)+cross+riffle,open,cap);
      if(!a)continue;
      if(open){
        const toe=between(j,0,3+portal*(1+.35*wave(i,.4,2)));
        a.floor=Math.min(a.land-.04,(a.land-.04)*(1-toe)+a.floor*toe);
      }
      if(cap)a.mantle=Math.max(1.35,cap*(.18+.4*f*f+.06*wave(i,.64,1)));
      if(crossing)a.bridge=true;
    }
  }
  // Independently seeded tributaries. Each joins the trunk at its first
  // station and then reconnects, terminates or climbs out of the hillside.
  if(!narrow){
    const arms=3+Math.floor(rand(7,42)*4);
    for(let a=0;a<arms;a++){
      const side=(a%2?1:-1)*hand;
      const start=Math.floor(run+useful*(.08+.61*rand(a,48)));
      const exit=a===0&&!marine||rand(a,50)>.85;
      const loop=!exit&&(a===1||rand(a,47)>.4);
      const end=Math.min(rows-3,start+Math.floor(useful*(.18+.39*rand(a,46))));
      const reach=room*(1.4+.8*rand(a,45))+(exit?22:5);
      const length=Math.ceil(2*(end-start+reach));
      const path=[];
      for(let k=0;k<=length;k++){
        const t=k/length,u=loop?Math.sin(t*Math.PI):t;
        const y=Math.round(start+(end-start)*t+Math.sin(t*Math.PI*3)*3.1);
        const j=clamp(y,1,rows-2);
        const x=clamp(centres[j]+side*u*(reach+wave(j,.23,a)*4),-118,118);
        const r=2.1+rand(a,3)*1.6+(loop?2:4)*Math.sin(t*6.28)**4;
        const h=exit?between(t,.48,1):0;
        const z=base(j)+(loop?Math.sin(t*6.28):Math.sin(t*4.4))*(3+rand(a,23)*9);
        for(let b=-Math.ceil(r);b<=r;b++)for(let i=Math.floor(x-r);i<=x+r;i++){
          if((i+.5-x)**2+b*b>r*r)continue;
          const c=carve(i,j+b,4+step*r*(.33+rand(i,j+b,9)*.29),false,true,z);
          if(!c||!c.side||!exit)continue;
          if(t>.78)c.open=true;
          c.floor=Math.min(c.land-.06,Math.max(c.floor,z+(c.land-z)*h-.09));
        }
        if(k%5===0)path.push([x,j]);
      }
      routes.push({start,end,loop,exit,path});
    }
    // Natural skylights are eccentric, often offset from the main path.
    for(const m of chambers)if(m.hole){
      const y=Math.round(m.y),x=centres[y]+m.rx*(rand(y,8)-.5);
      const rx=Math.max(1.3,m.rx*(.12+.16*rand(y,33))),ry=rx*(.72+.89*rand(y,11));
      shafts.push({x,y,rx,ry});
      for(const c of cells.values()){
        const d=((c.i+.5-x)/rx)**2+((c.j+.5-y)/ry)**2;
        if(d<.86+.26*rand(c.i,c.j,86)){
          c.open=true;c.cap=0;c.ground=c.land;
        }else if(giant&&!c.open&&d<3.2){
          // A broken rim above the skylight continues the limestone
          // facade around the opening, tapering back into the hillside.
          const rim=(1-between(d,1,3.2))*(9+6*wave(c.i,.54,c.j*.13)+4*rand(c.i,c.j,87));
          c.cap=Math.max(c.cap,Math.round(rim*2)/2);
          c.ground=c.land+c.cap;
          c.mantle=Math.max(c.mantle||0,c.cap*.57);
        }
      }
    }
  }
  const extent=deep?descend({rows,centres,rand,carve,cells}):rows;
  // Rounding the perimeter can leave diagonal, isolated voxels. Only
  // keep the air reachable by crossing a face from the entrance.
  const connected=new Set([key(0,0)]);
  if(!cells.has(0))return;
  for(const k of connected)for(const d of neighbours)if(cells.has(k+d))connected.add(k+d);
  for(const k of cells.keys())if(!connected.has(k))cells.delete(k);
  // An exit cannot also own a roof. The globe is clipped only inside the
  // footprint, so exposed side walls end at the adjoining surface sample.
  for(const c of cells.values())if(c.open){
    c.cap=0;c.ground=c.land;
    for(const d of neighbours)if(!cells.has(key(c.i,c.j)+d)){
      const z=surface(c.x+(d%1024)*step,c.y+Math.trunc(d/1024)*step);
      if(Number.isFinite(z))(c.rim??={})[d]=z;
    }
  }
  // Local grade propagation keeps the route walkable in both directions.
  const queue=[...cells.values()];
  for(const c of queue)if(!c.open){
    // Two adjacent roof slabs must overlap vertically, including at the
    // steep back of a raised portal. Otherwise the horizon shines through.
    let limit=c.ground-(c.mantle??1.35);
    for(const d of neighbours){
      const b=cells.get(key(c.i,c.j)+d);
      if(b&&!b.open)limit=Math.min(limit,b.ground-1.35);
    }
    c.limit=limit;
    c.floor=Math.min(c.floor,Math.floor((limit-4.45)*4)/4);
  }
  for(let n=0;n<queue.length;n++){
    const c=queue[n];
    for(const d of neighbours){
      const b=cells.get(key(c.i,c.j)+d);
      if(b&&b.floor>c.floor+.75){b.floor=c.floor+.75;queue.push(b)}
    }
  }
  const sources=[];
  for(const c of cells.values()){
    c.ceiling=c.open?Infinity:Math.max(c.floor+3.55,Math.min(c.limit,c.floor+Math.round(c.vault*2)*.5));
    c.dist=c.open?0:Infinity;c.light=c.open?1:0;
    if(c.open)sources.push(c);
  }
  // A common water table across connected low pockets; dry sites stay dry.
  if(wet&&!marine){
    const low=Math.min(...queue.slice(0,cells.size).filter(c=>!c.open&&!c.deep).map(c=>c.floor));
    const table=low+1.35+rand(5,14)*2.8;
    for(const c of cells.values())if(!c.deep&&c.floor<table&&c.ceiling>table+1.6&&(!c.open||table<c.land))c.pool=table;
  }
  // A band of tougher rock can survive across a deep shaft. It carries
  // an upper route, with air and a second traversable floor beneath it.
  const shelves=[];
  if(giant||ravine)for(const shaft of shafts){
    const {x,y,rx,ry}=shaft;
    const band=[];
    const mid=i=>y+ry*(.16+.28*Math.sin((i-x)*.24+phase));
    const span=Math.max(1.1,ry*.24);
    for(const c of cells.values()){
      const dx=Math.abs(c.i-x);
      if(dx>rx*1.65+2||Math.abs(c.j-mid(c.i))>span+Math.max(0,dx-rx)*.32)continue;
      band.push(c);
    }
    const z=Math.ceil(Math.max(...band.map(c=>Math.max(c.floor+6,(c.pool??-Infinity)+3))));
    const thickness=giant?3:1.5;
    if(!band.length||band.some(c=>c.ceiling<z+thickness+4||c.land<z+thickness||c.shelf))continue;
    const pillars=band.filter(c=>!c.core&&!c.open).sort((a,b)=>a.i-b.i);
    if(!pillars.length||pillars.at(-1).i-pillars[0].i<rx*1.25)continue;
    for(const c of pillars)if(c.i<=pillars[0].i+1||c.i>=pillars.at(-1).i-1)c.pier=true;
    const shelf={bottom:z,top:z+thickness};
    for(const c of band)c.shelf=shelf;
    shelves.push(shelf);
  }
  for(let n=0;n<sources.length;n++){
    const c=sources[n];
    for(const d of neighbours){
      const b=cells.get(key(c.i,c.j)+d);
      if(!b||b.dist<=c.dist+1)continue;
      b.dist=c.dist+1;
      b.light=c.light*Math.exp(-step/Math.max(4,b.ceiling-b.floor)*.83);
      sources.push(b);
    }
  }
  const sample=(x,y)=>Math.abs(x)>126*step||y<0||y>=extent*step?undefined:cells.get(key(Math.floor(x/step),Math.floor(y/step)));
  return {site,kind,marine,step,rows:extent,deep,run,width,datum,mouth,cells,centres,rand,sample,chambers,routes,shafts,shelves,wet,
    neighbour:(c,d)=>cells.get(key(c.i,c.j)+d)};
}

// Collapse is local and bounded. Preserve the drainage path even when
// an adjacent fractured slab fails. Settlement leaves room to escape.
export function fracture(c,shock){
  if(!c||c.core||c.open||c.shelf||c.broken||c.risk<.6||shock*c.risk<6.5)return false;
  c.broken=true;
  c.floor+=Math.min(.65,.25+.4*c.risk);
  c.ceiling+=Math.min(.75,Math.max(0,c.limit+.9-c.ceiling));
  return true;
}
