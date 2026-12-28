// SpaceTime native/catalog.cpp, rotation.hpp and shepherds.hpp. Units are AU
// and days from JD 2461041.5 TDB. Preserve the original double coefficients.
import {catalog} from './catalog.js';
import {clamp} from '../world.js';

export const AU=149597870.7,epoch=Date.UTC(2026,0),day=86400000,rad=Math.PI/180;
const tau=2*Math.PI;
export const periodYear=ms=>clamp(Math.floor(new Date(ms).getUTCFullYear()/4)*4,2000,2048);
export const add=(a,b)=>a.map((v,i)=>v+b[i]);
export const sub=(a,b)=>a.map((v,i)=>v-b[i]);
export const mul=(a,s)=>a.map(v=>v*s);
export const unit=a=>mul(a,1/(Math.hypot(...a)||1));
export const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const moons=[
  ['Metis',5,128000,.294778904342313,.8634622157073293,21.5,.00250],
  ['Pan',6,133600,.575050724820401,-.2589099030593024,14,.00028],
  ['Prometeo',6,139400,.612985357818695,-1.682920951091319,43.1,.01071],
  ['Cordelia',7,49755,.335036132671963,2.22688906424529,13,0],
  ['Galatea',8,62000,.428744253890675,-.770710505282716,79,.18990]
];
const poles=[[-.01460214,.99925182,.03581310],[.08547883,.88251972,-.46244168],
  [.21199958,-.1343632,-.967989],[.35588326,.88273130,.30681030]];
export const bodies=catalog.concat(moons.map(([name,parent,,,,r,gm])=>({
  name,parent,radius:r/AU,mass:gm?gm/6.6743e-20:2*tau/3*13000**3*1000
})));
export function ephemeris(buffer){
  const data=new DataView(buffer);
  let p=0;
  const paths=Array.from({length:15},()=>{
    const start=data.getFloat64(p,true),step=data.getFloat64(p+8,true);
    const count=data.getUint32(p+16,true),order=data.getUint32(p+20,true);
    p+=24;
    const stride=3*(order||2),v=new Float64Array(buffer,p,count*stride);
    p+=v.byteLength;
    return d=>{
      const f=(d-start)/step,i=Math.min(Math.floor(f),count-(order?1:2)),a=i*stride;
      const t=f-i,x=t*2-1;
      if(i<0||t>1.000001)throw Error('Fecha fuera del bloque de SpaceTime');
      return [0,1,2].map(k=>{
        const j=a+k;
        if(order){
          let prev=1,b=x,q=v[j];
          for(let n=1;n<order;n++){
            q+=v[j+n*3]*b;
            const next=2*x*b-prev;prev=b;b=next;
          }
          return q;
        }
        const m=v[j+3]*step,n=v[j+9]*step,delta=v[j+6]-v[j];
        return v[j]+t*(m+t*(3*delta-2*m-n+t*(m+n-2*delta)));
      });
    };
  });
  return days=>{
    const d=clamp(days,-9497,9131);
    const sun=paths[9](d),pos=[[0,0,0]];
    for(let i=1;i<=9;i++)pos[i===9?10:i]=sub(paths[i-1](d),sun);
    pos[9]=add(pos[3],paths[10](d));
    pos[3]=add(pos[3],paths[11](d));
    for(let i=11;i<=13;i++)pos[i]=paths[i+1](d);
    for(const [,parent,r,period,phase] of moons){
      const pole=unit(poles[parent-5]),e=unit(cross(pole,[0,0,1])),b=cross(pole,e);
      const a=phase+tau*(d%period)/period;
      pos.push(add(pos[parent],mul(add(mul(e,Math.cos(a)),mul(b,Math.sin(a))),r/AU)));
    }
    return pos;
  };
}
// Invert tools/catalog.py's Y-up frame, then rotate around the celestial
// pole for the observer. UTC approximates UT1 and TDB−UTC is held at 69.184 s.
export function heavens(sample,ms,eye){
  const days=(ms-epoch)/day,tdb=days+69.184/86400;
  const pos=sample(tdb);
  const theta=((280.46061837+360.98564736629*(days+9496.5))%360)*rad;
  const c=Math.cos(theta),s=Math.sin(theta);
  const obliquity=23.439291111*rad,C=Math.cos(obliquity),S=Math.sin(obliquity);
  function fixed([x,y,z]){
    const a=-S*y-C*z;
    return [c*x+s*a,-s*x+c*a,C*y-S*z];
  }
  const apparent=pos.map((p,i)=>{
    const offset=sub(fixed(sub(p,pos[3])),mul(eye,1/(AU*1000)));
    const distance=Math.hypot(...offset);
    return {direction:unit(offset),angle:bodies[i].radius/distance,distance,light:unit(fixed(mul(p,-1)))};
  });
  return {apparent,theta,pos,spin:2.81181460332186+tau*tdb/25.37999492400101,
    moonPole:fixed([.008239412092,.999649826985,-.025146281993]),
    solarPole:fixed([.122353493472,.992001145788,.031037870247])};
}
export function bearing(v,lon,lat){
  const a=lon*rad,b=lat*rad,east=[-Math.sin(a),Math.cos(a),0];
  const up=[Math.cos(a)*Math.cos(b),Math.sin(a)*Math.cos(b),Math.sin(b)];
  return {heading:Math.atan2(dot(v,east),dot(v,cross(up,east))),alt:Math.asin(clamp(dot(v,up),-1,1))};
}
