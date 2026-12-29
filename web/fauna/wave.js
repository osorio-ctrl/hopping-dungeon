// Absolute tangent deflection at a station. The reverse bend travels from
// the shoulder to the tip. FK uses differences, never accumulated angles.
export function whip(q,u){
 if(!q?.index||u<=0)return 0;
 const t=q.progress,delay=.39*u;
 const pulse=(c,w)=>Math.exp(-(((t-c-delay)/w)**2));
 return (q.side||1)*(.55+u)*Math.min(1,u*3)*
   (-.83*pulse(.19,.19)+1.31*pulse(.66,.185)-.39*pulse(.99,.24))*
   Math.min(1,5*t,4*(2-t));
}
export function propulsive(q,u){
 if(!q||q.index)return 0;
 const x=q.progress-.36*u;
 return (.43*Math.exp(-(((x-.56)/.2)**2))-.65*Math.exp(-(((x-.93)/.19)**2)))*
   Math.min(1,q.progress*5,4*(2-q.progress));
}
