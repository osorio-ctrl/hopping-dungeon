// Metres and seconds. Shared by the ellipsoid, spillways, magic and galleries.
// Keep the first 3 wavelengths in lockstep with the transported wind phases.
export const spectrum=[[.95,21,11.4],[.78,48,8.3],[.64,111,6.5],[.55,-24,5.1],
 [.33,160,4.4],[.32,69,3.6],[.24,-67,2.9],[.18,-7,2.16]];
// Same spectrum and horizontal displacement as the local GPU mesh.
// Invert the horizontal offset twice for buoyancy in world coordinates.
export const bands=spectrum.map(([a,d,l])=>{
 const k=2*Math.PI/l,r=d*Math.PI/180
 return [Math.sin(r),Math.cos(r),k,Math.sqrt(9.81*k),a/8]
})
export function surfaceLift(x,y,time,energy){
 if(!energy)return 0
 let a=x,b=y,z=0
 for(let j=0;j<3;j++){
   let dx=0,dy=0;z=0
   for(let i=0;i<bands.length;i++){
     const w=bands[i],p=(a*w[0]+b*w[1])*w[2]-time*w[3]
     const shift=.1875/w[2]*Math.cos(p)
     dx+=w[0]*shift;dy+=w[1]*shift;z+=w[4]*Math.sin(p)
   }
   a=x-dx*energy;b=y-dy*energy
 }
 return z*energy
}
// Analytic, tile-free lens patterns avoid an extra texture unit on mobile.
export const optics=`
vec2 coastBend(vec2 p,float t){
 vec2 r=sin(mat2(1.9,2.7,2.3,-1.85)*p+vec2(t,-1.36*t));
 return r+.51*sin(mat2(5.8,4.2,3.7,-6.3)*p+r-t*1.83);
}
float coastLens(vec2 p,float t){
 vec2 a=p*3.6+.49*coastBend(p*.74,t*.42);
 vec2 q=sin(a+vec2(.72,-.56)*t+cos(a.yx*1.52+t*.36));
 float f=abs(q.x+q.y+.58*sin(dot(a,vec2(.93,-1.04))+t*.8));
 return 1.-smoothstep(.015,.23,f);
}
vec3 coastTint(vec3 bed,float path,float foam,float spec,float fresnel,float shine){
 vec3 tr=exp(-max(0.,path)*vec3(.34,.39,.41));
 vec3 scatter=mix(vec3(.634,.916,.89),vec3(.102,.524,.575),smoothstep(3.7,15.,path));
 vec3 c=mix(scatter,bed+vec3(.265,.283,.284)*shine,tr);
 c=mix(c,vec3(.78,.928,.99),clamp(.066+fresnel,0.,.9));
 return mix(c,vec3(.965,.995,1.),clamp(foam,0.,1.)*.91)+vec3(1.,.95,.82)*spec;
}
vec3 coastSurface(vec2 p,float t,vec3 N,vec3 V,vec3 L,float path,vec3 bed,float foam,float detail){
 vec2 drift=sin(mat2(.53,-.32,.33,.76)*p+t*.42);
 vec2 r=coastBend(p+.42*drift,t)*detail;
 vec3 n=normalize(N+.095*vec3(r.x,0.,r.y));
 float f=.026+.84*pow(1.-clamp(dot(n,V),0.,1.),4.);
 float s=clamp(dot(n,normalize(V+L+vec3(.0001))),0.,1.);
 float spec=pow(s,220.)*.71+pow(s,38.)*.055;
 float shine=0.;
 if(detail>.01&&path<14.){
   vec2 q=p+min(path,2.5)*(.29*n.xz+.05*r);
   shine=(coastLens(q,t)+.62*coastLens(q*1.83,-t*.75))*detail;
 }
 return coastTint(bed,path,foam,spec,f,shine);
}
`;
export const waterFlags=(query=new URLSearchParams(globalThis.location?.search))=>({
 immersion:query.get('inmersion')!=='0',bubbles:query.get('burbujas')!=='0'
});
