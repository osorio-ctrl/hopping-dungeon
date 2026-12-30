import {lipHeight} from './body.js';
import {courseVector,streetFrame} from './footing.js';

const hingeX=2900,hingeY=48,maxAngle=.405;
const fadeStart=2320,fadeEnd=3100;
export const apertureX=468;

// Local coordinates are station from the rostrum, dorsal height and port.
// The paired condyles share the transverse axis. Ease the rear throat into
// the neck instead of splitting the ventral grooves behind the hinge.
export function jawPoint(x,y,open){
 const u=Math.min(1,Math.max(0,(x-fadeStart)/(fadeEnd-fadeStart)));
 const angle=maxAngle*open*(1-u*u*(3-2*u)),c=Math.cos(angle),s=Math.sin(angle);
 const dx=x-hingeX,dy=y-hingeY;
 return [hingeX+c*dx-s*dy,hingeY+s*dx+c*dy];
}

export const jawShader=`
 if(attach.x==-2. && combatGlow.x>0.){
   vec2 hinge=vec2(${hingeX}.,${hingeY}.);
   float angle=${maxAngle}*combatGlow.x*(1.-smoothstep(${fadeStart}.,${fadeEnd}.,p.x));
   float c=cos(angle),s=sin(angle);
   mat2 jawRotation=mat2(c,s,-s,c);
   p.xy=hinge+jawRotation*(p.xy-hinge);
   basis[0].xy=jawRotation*basis[0].xy;
   basis[1].xy=jawRotation*basis[1].xy;
   basis[2].xy=jawRotation*basis[2].xy;
 }`;

// Intersect the rotating lower lip with the upper lip's cross-section.
// Both bounds then ride exactly the same interpolated knot as the mesh.
function sectionAt(p,spine,open,stationX){
 const upper=lipHeight(stationX);
 let lower=upper;
 if(open>0){
   let left=0,right=stationX;
   for(let i=0;i<16;i++){
     const x=(left+right)*.5;
     const [station,y]=jawPoint(x,lipHeight(x),open);
     lower=y;
     if(station<stationX)left=x;else right=x;
   }
 }
 const frame=streetFrame(spine,stationX,(upper+lower)*.5,0);
 return {center:courseVector(p,frame.pos),direction:courseVector(p,frame.X).map(v=>-v),
   radius:Math.max(0,(upper-lower)*.5),upper,lower};
}
export function aperture(p,spine,open){
 const lip=sectionAt(p,spine,open,apertureX);
 // Anchor the inner flare to the throat even when the head banks.
 if(open>0)lip.throat=[2080,1650,1210,850].map(x=>sectionAt(p,spine,open,x));
 return lip;
}
