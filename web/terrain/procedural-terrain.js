import {montenversProfile} from './montenvers-profile.js';
import {lithicBands,lithicOffset} from './lithic-relief.js';
const RADIUS = 6371008.8;
const RAD = Math.PI / 180;
const mix = (a,b,t) => a+(b-a)*t;
const unit = x => Math.max(0,Math.min(1,x));
function smooth(a,b,x) {
  const t=unit((x-a)/(b-a));
  return t*t*(3-2*t);
}
function hash(x,y,z,seed) {
  let h=Math.imul(x,1597334677)^Math.imul(y,3812015801)^Math.imul(z,2798796415)^seed;
  h=Math.imul(h^(h>>>16),2246822507);
  return ((h^(h>>>13))>>>0)/4294967295;
}
export function noise(x,y,z,scale,seed) {
  x/=scale;y/=scale;z/=scale;
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);
  const f=smooth(0,1,x-i),g=smooth(0,1,y-j),h=smooth(0,1,z-k);
  const plane=n=>mix(mix(hash(i,j,n,seed),hash(i+1,j,n,seed),f),
    mix(hash(i,j+1,n,seed),hash(i+1,j+1,n,seed),f),g);
  return mix(plane(k),plane(k+1),h);
}

// The DEM neighborhood determines landform class and the direction of the fall line.
// Modelling only starts when the current mesh can resolve the feature wavelength.
export function guidedGrid(grid, {strength=.65,bathy=false,seed=31947,calibrated=true}={}) {
  const {values,bounds,halo,side}=grid;
  const [w,s,e,n]=bounds;
  if(!Number.isFinite(strength))strength=0;
  strength=unit(strength);
  if(!halo||!strength)return Float32Array.from(values,h=>bathy?h:Math.max(0,h));

  const stride=side+2,dy=(n-s)/(side-1),dx=(e-w)/(side-1);
  const spacing=dy*RAD*RADIUS;
  const reliefFade=1-smooth(700,2300,spacing), wallFade=1-smooth(135,580,spacing);
  const detailFade=1-smooth(42,125,spacing);
  const lithic=calibrated?lithicBands(montenversProfile,spacing,smooth):[];
  return Float32Array.from(values,(h,k)=>{
    if(h<=0)return bathy?h:0;
    if(!reliefFade)return h;
    const col=k%side,row=Math.floor(k/side),lon=(w+col*dx)*RAD,lat=(n-row*dy)*RAD;
    const p=(row+1)*stride+col+1;
    const left=halo[p-1],right=halo[p+1],up=halo[p-stride],down=halo[p+stride];
    // Avoid changing low coastal ground and taper inference over the low-resolution poles.
    const mask=smooth(20,180,Math.min(h,left,right,up,down))*(1-smooth(80,85,Math.abs(lat/RAD)));
    if(mask===0)return h;
    const cosLat=Math.cos(lat),sinLat=Math.sin(lat),cosLon=Math.cos(lon),sinLon=Math.sin(lon);
    const east=(right-left)/(2*spacing*Math.max(.087,cosLat)),north=(up-down)/(2*spacing);
    const slope=Math.hypot(east,north);
    const mountain=smooth(.12,.62,slope);
    const mean=(left+right+up+down)*.25;
    const shoulder=Math.max(-40,Math.min(40,(mean-h)*.22));
    const x=RADIUS*cosLat*cosLon,y=RADIUS*cosLat*sinLon,z=RADIUS*sinLat;
    const terrain=noise(x,y,z,9500,seed^533);
    const macro=(noise(x,y,z,2100,seed^87)-.5)*mix(14,180,mountain);
    const warp=(noise(x,y,z,720,seed^91)-.5)*220;
    // Average the field along the local fall line to create connected gullies
    // and ribs. In low-gradient terrain the field remains round and much lower.
    const direction=1/Math.max(.12,slope);
    const a=east*direction,b=north*direction;
    const fx=-a*sinLon-b*sinLat*cosLon,fy=a*cosLon-b*sinLat*sinLon,fz=b*cosLat;
    const ribs=(noise(x+warp-145*fx,y-145*fy,z-145*fz,315,seed)+
      noise(x+warp+145*fx,y+145*fy,z+145*fz,315,seed))*.5;
    const channels=Math.pow(1-Math.abs(2*ribs-1),3)-.42;
    const rock=(noise(x,y,z,155,seed^620)-.5)*mix(1.8,23,mountain);
    const fracture=lithicOffset(montenversProfile,lithic,noise,smooth,[x,y,z],[fx,fy,fz],slope,seed);
    const shape=(macro+shoulder)*reliefFade+channels*mix(4,82,mountain)*wallFade+rock*detailFade+fracture;
    return Math.max(0,h+Math.max(-145,Math.min(145,shape*mix(.7,1.24,terrain)))*mask*strength);
  });
}
