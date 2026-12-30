export const trunkRadius=height=>Math.min(1.8,Math.max(.08,height*.044));
export const enteringTrunk=(distance,previous,radius)=>distance<radius+.23&&distance+.00001<previous;

// Excavations remove roots. Mechanical contact is integrated per plant in motion.js.
export const brushMap=scene=>Object.fromEntries([0,1,2].map(i=>['dig'+i,()=>scene.digTracks[i]]));
export const brushingSource=`
uniform vec4 dig0,dig1,dig2;
bool uprootedByCrab(vec2 p){
  return dig0.w>0. && (all(lessThan(abs(p-dig0.xy),vec2(dig0.w)))||
    all(lessThan(abs(p-dig1.xy),vec2(dig1.w)))||all(lessThan(abs(p-dig2.xy),vec2(dig2.w))));
}
`;
