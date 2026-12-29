import {offset} from '../magic/coordinates.js';

// Phase at the moving ENU origin, in radians. Transport it with the old
// direction before turning the wave. Avoid dotting a changing wind with
// millions of metres of absolute coordinates or elapsed wall clock time.
export const k1=2*Math.PI/12,k2=2*Math.PI/5.6,k3=2*Math.PI/84;
const tau=2*Math.PI;
export function waveAmplitude(speed,lake=false){
 return (lake?.50:1)*Math.min(.68,.016*speed+.0034*speed*speed);
}
export function windSea(){
 let last;
 const state={u:0,v:0,x:1,y:0,a:0,b:0,c:0,ox:0,oy:0,speed:0,height:0};
 function move(origin){
   if(last){
     const [dx,dy]=offset(last,origin);
     state.ox=(state.ox+dx)%8192;
     state.oy=(state.oy+dy)%8192;
     state.a=(state.a+k1*(dx*state.x+dy*state.y))%tau;
     state.c=(state.c+k3*(dx*(.98*state.x+.2*state.y)+dy*(.98*state.y-.2*state.x)))%tau;
     state.b=(state.b+k2*(dx*(.94*state.x-.342*state.y)+dy*(.94*state.y+.342*state.x)))%tau;
   }
   last={lon:origin.lon,lat:origin.lat};
 }
 function advance(dt,origin,wind,lake){
   const initial=!last;
   move(origin);
   const mix=initial?1:1-Math.exp(-dt*1.65);
   state.u+=mix*(wind.u-state.u);state.v+=mix*(wind.v-state.v);
   const s=state.speed=Math.hypot(state.u,state.v);
   if(s>.001){state.x=state.u/s;state.y=state.v/s}
   state.height=waveAmplitude(s,lake);
   const rate=.65+.55*Math.min(1,s/13);
   state.a=(state.a-Math.sqrt(9.81*k1)*rate*dt)%tau;
   state.c=(state.c-Math.sqrt(9.81*k3)*rate*dt)%tau;
   state.b=(state.b-Math.sqrt(9.81*k2)*rate*dt)%tau;
 }
 function sample(x,y){
   const along=state.x*x+state.y*y,across=state.x*y-state.y*x;
   return state.height*(Math.sin(k1*along+state.a)+.32*Math.sin(k2*(.94*along+.342*across)+state.b)
     +.38*Math.sin(k3*(.98*along-.2*across)+state.c));
 }
 return {state,advance,sample,move};
}
