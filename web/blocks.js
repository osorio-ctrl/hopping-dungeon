// East, north, up. The winding is outward on all six faces.
export const faces=[
  [0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]
];
export function corners(x,y,z,w,d,h){
  const a=x-w/2,b=x+w/2,c=y-d/2,e=y+d/2,f=z-h/2,g=z+h/2;
  return [[a,c,f],[b,c,f],[b,e,f],[a,e,f],[a,c,g],[b,c,g],[b,e,g],[a,e,g]];
}
export function quad(out,v,[a,b,c,d],rest=[]){
  for(const k of [a,b,c,a,c,d])out.push(...v[k],...rest);
}
