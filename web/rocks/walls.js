import {noise} from '../terrain/procedural-terrain.js';

const rad=Math.PI/180,radius=6371008.8;
function fade(a,b,x){
  const u=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return u*u*(3-2*u);
}

// Trial only. The outer ring belongs to the same model (including outcrops)
// as the returned samples. Shared edges never take a one-sided derivative.
export function carveWalls(ground,bounds,side){
  const [w,s,e,n]=bounds,step=(n-s)*rad/(side-1),dy=step*radius;
  const width=side-2,out=new Float32Array(width*width);
  const scale=1-fade(6,25,dy),fine=1-fade(1.6,6,dy);
  for(let row=1;row<side-1;row++){
    const lat=n*rad-row*step,cos=Math.cos(lat),z=radius*Math.sin(lat);
    const dx=(e-w)*rad*radius*cos/(side-1);
    for(let col=1;col<side-1;col++){
      const i=row*side+col,j=(row-1)*width+col-1,h=ground[i];
      out[j]=h;
      if(h<=35||dx<.01)continue;
      const grade=Math.hypot((ground[i+1]-ground[i-1])/(2*dx),
        (ground[i+side]-ground[i-side])/(2*dy));
      const amount=scale*fade(.73,1.65,grade)*fade(35,135,h);
      if(!amount)continue;
      const lon=(w+col*(e-w)/(side-1))*rad;
      const x=radius*cos*Math.cos(lon),y=radius*cos*Math.sin(lon);
      // Oblique buttresses with long vertical joints and shorter recesses.
      // The dip changes slowly across a massif. No tile-local seed or UV.
      const dip=noise(x,y,z,85,925)-.5;
      const u=x+.07*h,v=y-.115*h;
      const rib=noise(u,v,z+.06*h,26,415)-.5;
      const split=noise(u,v,z-.18*h,10,51)-.5;
      const seam=1-fade(.012,.115,Math.abs(rib+.08*split));
      const bed=Math.sin(h*.147+dip*5+rib*1.7);
      const relief=12*buttress(rib)-4.8*seam+1.8*bed+fine*3.6*split;
      out[j]=h+amount*relief;
    }
  }
  return out;
}

// Flatten the exposed portions, keeping the two sides of a fracture distinct.
function buttress(v){return v/(.54+Math.abs(v));}

export const wallSource=`
vec3 hdWall(vec3 color,vec3 p,vec3 up,float h,float px,float steep){
  float weight=smoothstep(.16,.44,steep)*(1.-smoothstep(3.,14.,px));
  if(weight<=0.)return color;
  // Remove most of the radial component. The remaining oblique field cuts
  // through the bedding and stretches down a face without planar UV seams.
  vec3 q=p-up*(h*.87)+h*vec3(.083,-.096,.04);
  float broad=hdDetail(q,128u,px);
  float block=hdDetail(q+vec3(16.*broad),512u,px);
  float chip=hdDetail(p,2048u,px);
  float wear=hdDetail(p,128u,px);
  float stratum=h*.023+1.1*broad+.23*block+.032*chip+.51*wear;
  float edge=abs(fract(stratum+.5)-.5);
  float ledge=(1.-smoothstep(.004,.047,edge))*(1.-smoothstep(.35,.63,wear))
    *(1.-smoothstep(.65,3.,px));
  float r=block-.49+.31*(broad-.5)+.074*(chip-.5);
  float joint=(1.-smoothstep(.002,.038,abs(r)))*(1.-smoothstep(.18,1.45,px));
  float facet=smoothstep(-.065,.024,r);
  float bevel=smoothstep(.0,.028,r)*(1.-smoothstep(.028,.067,r));
  float shade=.81+.25*facet+.26*(broad-.5)+.13*bevel-.35*joint-.16*ledge+.17*(wear-.5);
  vec3 stone=color*shade+vec3(.015,.026,.055)*(1.-facet);
  float snow=hdIce(up,h,steep,chip);
  return mix(color,stone,weight*(1.-snow));
}
`;
