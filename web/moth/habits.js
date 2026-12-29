import {plus,minus,solve,rotate} from './steps.js';
import {smooth,mix} from './pilot.js';

export function habits(mode,time){
 const sleep=mode===7?smooth(time/2.15):0;
 const t=mode===6?time%8.7:mode===4?(time%21)-8:-10;
 const pass=t<3.5?t:t-3.6;
 const side=t<3.5?1:-1;
 const wash=smooth(pass/.72)*smooth((3.32-pass)/.64);
 const stroke=.5-.5*Math.cos(Math.max(0,pass-.65)*5.4);
 const bend=wash*(.42+.54*stroke);
 const nod=-sleep*.20-wash*(.11+stroke*.14);
 return {sleep,side,wash,stroke,nod,bend,rest:mode===4||mode>=6};
}
export function clean(feet,body,h){
 if(!h.wash)return;
 const f=feet[h.side===1?5:2],s=h.side;
 const brush=plus(body,[s*(4.6+4*h.stroke),8.3-8*h.stroke,20.5+1.7*h.stroke]);
 const point=mix(f.foot,brush,h.wash);
 const answer=solve(f.hip,point,[s,.65-h.wash,.8]);
 Object.assign(f,answer,{n:[0,1,0],contact:false});
}
export function idleUniforms(h){
 return [h.nod,h.sleep*.88+(h.side<0?h.bend:0),h.sleep*.88+(h.side>0?h.bend:0)];
}
