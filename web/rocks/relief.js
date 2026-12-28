import {bytes} from '../assets.js';
import {seed,wrap,sample,clamp} from '../world.js';

export const bedFiles = [0,1,2,3,4].map(i=>'rocks/bed'+i+'.bin');
const massifStep=3400;
const metre=111195,rad=Math.PI/180;
const smooth=x=>{const t=clamp(x,0,1);return t*t*(3-2*t);};

export function levels(field){
  if(field.length!==513*513)throw Error('Atlas de relieve incompleto');
  const list=[field];
  for(let n=512;n>16;n/=2){
    const next=new Uint16Array((n/2+1)**2);
    for(let y=2;y<n;y+=2)for(let x=2;x<n;x+=2){
      const p=y*(n+1)+x,d=n+1;
      next[(y/2)*(n/2+1)+x/2]=(4*field[p]+2*(field[p-1]+field[p+1]+field[p-d]+field[p+d])+
        field[p-d-1]+field[p-d+1]+field[p+d-1]+field[p+d+1])/16;
    }
    list.push(next);field=next;
  }
  return list;
}

export async function rockFields(){
  return Promise.all(bedFiles.map(async path=>{
    const stream=new Blob([await bytes(path)]).stream().pipeThrough(new DecompressionStream('gzip'));
    return levels(new Uint16Array(await new Response(stream).arrayBuffer()));
  }));
}

// Lake bounds deliberately reserve a little extra shore for the wave solver.
export function lakeIndex(polygons){
  const rows=new Map();
  for(const lake of polygons)for(let j=Math.floor(lake.s);j<=Math.floor(lake.n);j++){
    if(!rows.has(j))rows.set(j,[]);
    rows.get(j).push(lake);
  }
  return (x,y,w,h)=>{
    for(let j=Math.floor(y-h);j<=Math.floor(y+h);j++)
      if(rows.get(j)?.some(l=>l.s<=y+h&&l.n>=y-h&&l.w<=x+w&&l.e>=x-w))return true;
    return false;
  };
}

// The same outcrop is evaluated by every tile that intersects it. Neither
// zoom, mesh ownership nor the current camera selects its seed or position.
export function* deposits(bounds,base,lake,step){
  const [w,s,e,n]=bounds,mid=(w+e)/2;
  const first=Math.floor(s*metre/step)-1,last=Math.floor(n*metre/step)+1;
  for(let j=first;j<=last;j++){
    const y0=(j+.5)*step/metre;
    if(Math.abs(y0)>77)continue;
    const count=Math.round(360*metre*Math.cos(y0*rad)/step),dx=360/count;
    for(let k=Math.floor((w+180)/dx)-1;k<=Math.floor((e+180)/dx)+1;k++){
      const i=(k+count)%count,rand=q=>seed(i,j,step+q);
      const lon=wrap(-180+(i+.16+.68*rand(1))*dx),lat=(j+.16+.68*rand(2))*step/metre;
      const cx=lon+360*Math.round((mid-lon)/360),mx=metre*Math.cos(lat*rad);
      const radius=step*(.29+.35*rand(3));
      if(cx+radius/mx<w||cx-radius/mx>e||lat+radius/metre<s||lat-radius/metre>n)continue;
      const land=sample(base,lon,lat);
      if(!land.id||land.height<40||land.id===5&&land.height<900)continue;
      const exposure=land.id===4||land.id===3?.94:land.height>740?.74:land.id===1?.14:.29;
      if(rand(4)>exposure||lake(lon,lat,radius/mx,radius/metre))continue;
      const angle=rand(5)*2*Math.PI;
      // Keep all four geographical families and their seeds. Only the
      // large needle clusters use the stepped silhouette at every zoom.
      const family=Math.floor(4*rand(6));
      const kind=family===2&&step===massifStep?4:family;
      const rise=radius*(.19+.25*rand(7))*(.45+.55*smooth(land.height/650));
      yield {lon,lat,cx,mx,radius,angle,kind,rise,aspect:.67+.33*rand(8),flip:rand(9)>.5?1:-1};
    }
  }
}

export function uplift(values,bounds,side,base,fields,lake){
  const [w,s,e,n]=bounds,spacing=(n-s)*metre/(side-1);
  if(spacing>=280)return values;
  let out;
  for(const step of [massifStep,480]){
    if(spacing>=step*.0824)continue;
    for(const rock of deposits(bounds,base,lake,step)){
      const {cx,lat,mx,radius,rise,kind,angle,aspect,flip}=rock;
      const lod=clamp(Math.round(Math.log2(spacing*128/radius)),0,5);
      const field=fields[kind][lod],N=512>>lod;
      const strength=rise/40000*smooth((.165-spacing/radius)/.101);
      if(!strength)continue;
      const dx=(e-w)*mx/(side-1),x0=(cx-w)*mx/dx,y0=(n-lat)*metre/spacing;
      const ca=Math.cos(angle)/radius,sa=Math.sin(angle)/radius;
      const endX=Math.min(side-1,x0+radius/dx),endY=Math.min(side-1,y0+radius/spacing);
      for(let j=Math.max(0,Math.ceil(y0-radius/spacing));j<=endY;j++){
        const north=(y0-j)*spacing;
        for(let i=Math.max(0,Math.ceil(x0-radius/dx));i<=endX;i++){
          const at=j*side+i,h=values[at];
          if(h<=7)continue;
          const east=(i-x0)*dx;
          const u=(1+flip*(east*ca+north*sa))*N*.5,v=(1+(north*ca-east*sa)/aspect)*N*.5;
          if(u<0||u>=N||v<0||v>=N)continue;
          const z=bedSample(field,N,u,v);
          if(z===0)continue;
          out??=values.slice();
          out[at]=Math.max(out[at],h+z*strength*smooth((h-7)/65));
        }
      }
    }
  }
  return out??values;
}

// A triangle pair on a nearly vertical scarp can have radically different
// normals. Share one area-weighted gradient and blend across nearby cells.
// Reuse the existing border texture, reserving blue=2 for steep ground.
export function slopeField(bounds,h,out){
  const [w,s,e,n]=bounds,dy=(n-s)*metre/64,dx=(e-w)*metre*Math.cos((s+n)*rad/2)/64;
  let count=0;
  for(let j=0;j<64;j++)for(let i=0;i<64;i++){
    const k=j*65+i;
    if(h[k]<7)continue;
    const a=(h[k+1]+h[k+66]-h[k]-h[k+65])/(2*dx);
    const b=(h[k]+h[k+1]-h[k+65]-h[k+66])/(2*dy);
    // Adjacent steep faces interpolate these gradients even on gentle ground.
    out[4*k]=a;out[4*k+1]=b;
    if(a*a+b*b<.12)continue;
    count++;out[4*k+2]=2;
  }
  return count;
}

// Also sampled by local spell edits. Same interpolation across both scales.
export function bedSample(field,N,u,v){
  if(u<0||v<0||u>=N||v>=N)return 0;
  const x=Math.floor(u),y=Math.floor(v),p=y*(N+1)+x,a=u-x,b=v-y;
  return ((1-a)*field[p]+a*field[p+1])*(1-b)+((1-a)*field[p+N+1]+a*field[p+N+2])*b;
}
