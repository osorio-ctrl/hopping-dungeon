// Body axis is +Y. Stations run from snout (0) to tail (1).
// Shoulder station, half chest, vertical offset, relative tempo and stroke.
export const marine={
 'blue-whale':[.302,.083,-.030,.24,.81],
 orca:[.279,.106,-.038,.43,1.12],
 'sperm-whale':[.344,.081,-.034,.28,.79],
 'bottlenose-dolphin':[.304,.094,-.034,.74,1.26],
 narwhal:[.288,.103,-.038,.48,.95],
 walrus:[.334,.139,-.082,.61,1.02],
 manatee:[.246,.121,-.039,.34,.88],
 'whale-shark':[.304,.107,-.022,.36,.92],
 'great-white-shark':[.327,.089,-.042,.53,1.18],
 'hammerhead-shark':[.278,.060,-.023,.67,1.31]
};
// Hinge station, bite line, maximum gape, first mobile station, oral structure.
// The angles are animation limits in radians, not measured maximum gapes.
export const mouths={
 'blue-whale':[.226,-.013,.80,0,'baleen'],
 orca:[.145,-.021,.52,0,'cone'],
 'sperm-whale':[.268,-.055,.59,.027,'lower'],
 'bottlenose-dolphin':[.145,-.027,.45,0,'fine'],
 narwhal:[.096,-.025,.25,0,'suction'],
 walrus:[.116,.069,.28,.016,'suction'],
 manatee:[.119,-.068,.28,0,'pad'],
 'whale-shark':[.129,-.006,.57,0,'filter'],
 'great-white-shark':[.158,-.034,.71,.052,'blade'],
 'hammerhead-shark':[.135,-.027,.44,.061,'cusps']
};
export const tusk=1.95;
export const mageHeight=1.697;
export function marineRig(s,base){
 const [shoulder,width,z]=marine[s.id],fish=s.body==='fish',seal=s.id==='walrus';
 const joints=[];
 function link(name,parent,x,u,h,axis){
   joints.push({name,parent,x,y:.5-u,z:h-base,axis});
 }
 link('thorax',-1,0,.32,0,1);
 const spine=[.38,.47,.555,.64,.72,.794,.855];
 spine.forEach((u,i)=>link(i===6?'caudal':'spine.'+(i+1),i,0,u,
   seal?[-.004,-.009,-.022,-.047,-.074,-.104,-.14][i]:0,fish?2:0));
 const neck=s.id==='sperm-whale'?.313:seal?.225:.201;
 link('cranium',0,0,neck,seal?.052:0,0);
 const [hinge,line]=mouths[s.id];
 link('mandible',8,0,hinge,line,0);
 for(const side of [-1,1]){
   const id=side<0?'L':'R';
   link('shoulder.'+id,0,width*side,shoulder,z,1);
   link('flipper.'+id,joints.length-1,(width+.065)*side,shoulder+.086,z-.053,2);
 }
 for(const side of [-1,1]){
   const id=side<0?'L':'R';
   if(fish)link('pelvic.'+id,3,side*.046,.59,-.038,1);
   else link((seal?'hind.':'fluke.')+id,7,side*.035,.867,seal?-.15:0,1);
 }
 return {joints,marine:true};
}

// A spring at each joint carries momentum between beats. Turbulence, thrust
// and angular error are inputs to the solver, never sampled from a clip.
export function driveMarine(s,a,dt){
 const [, , ,tempo,stroke]=marine[s.id],fish=s.body==='fish',seal=s.id==='walrus';
 const {sin,cos,PI}=Math;
 const clamp=(x,m=1)=>Math.max(-m,Math.min(m,x));
 const state=a.swim??={osc:a.phase||0,time:(a.variation||0)*10,wet:seal&&a.dry?0:1,
   angle:new Float64Array(16),rate:new Float64Array(16),bend:new Float64Array(16),yaw:new Float64Array(16),
   jump:0,launch:0,lift:0,thrust:0};
 const speed=clamp(Math.max(0,a.speed||0)/(seal&&a.dry?1.18:Math.min(4,s.size*1.26)));
 const turn=clamp(a.turn||0),pitch=clamp(a.pitch||0);
 const n=Math.max(1,Math.ceil(dt*120)),h=Math.min(.25,dt)/n;
 for(let step=0;step<n;step++){
   state.time+=h;
   state.wet+=((seal&&a.dry?0:1)-state.wet)*(1-Math.exp(-h*8));
   state.thrust+=(speed-state.thrust)*(1-Math.exp(-h*4));
   const dry=1-state.wet,t=state.time,v=state.thrust;
   if(seal){
     state.launch=Math.max(0,state.launch-h);
     if(a.dry&&v>.12&&!state.launch&&state.lift<=0){
       state.jump=1.42+v*.83;
       state.launch=.84-v*.24;
     }
     state.jump-=h*9.81;
     state.lift=Math.max(0,state.lift+state.jump*h);
     if(!state.lift)state.jump=0;
   }
   const air=state.lift/.26;
   const force=clamp(v*.89+.15*Math.abs(turn)+.21*Math.abs(pitch));
   state.osc+=h*PI*2*tempo*(.27+1.07*force+.044*sin(t*1.32));
   const p=state.osc;
   for(let i=0;i<16;i++){
     let target=0,yaw=0;
     if(i===0)target=-.26*turn*state.wet+.032*sin(p)*v;
     else if(i<=7){
       const f=i/7;
       const beat=sin(p-f*2.7);
       const flex=stroke*(.021+force*.13)*(.24+.87*f)*beat;
       const arc=state.wet*turn*(.052+.077*f);
       target=fish?flex+arc:state.wet*(flex+.075*pitch)+dry*(i<4?.088:-.089)*air;
       if(!fish)yaw=arc;
     }else if(i===8){
       target=.038*sin(p+.39)+pitch*.24+dry*(.14+.16*air);
       yaw=-.21*turn;
     }else if(i===9){
       const [, ,gape,,type]=mouths[s.id];
       const active=a.action==='alimentación'||a.biting;
       const pump=.55+.45*cos(t*(type==='pad'?5:3.4));
       const opening=a.openMouth?1:active?
         type==='filter'?.9:type==='baleen'?.5+.49*sin(t*1.6):.18+.82*pump:
         fish?.05+.055*pump:0;
       target=-gape*opening;
     }else if(i<14){
       const side=i<12?-1:1;
       const paddle=sin(p+.47*side);
       target=i%2===0?side*(state.wet*((seal?.38:.14)*paddle*(.4+v)+.31*pitch)+dry*(.17-.65*air))+.18*turn:
           side*(state.wet*(seal?.32:.111)*cos(p)+dry*(.34-.86*air));
     }else{
       const side=i===14?-1:1;
       target=side*(fish?.11*sin(p-.7):seal?.41*sin(2*p)*state.wet+.16*dry: .135*sin(p-2.7)*force);
     }
     const w=i===9?23:i>9?14:i===0?8:20;
     state.rate[i]+=h*(w*w*(target-state.angle[i])-1.68*w*state.rate[i]);
     state.angle[i]+=h*state.rate[i];
     state.bend[i]+=h*(110*(yaw-state.yaw[i])-18*state.bend[i]);
     state.yaw[i]+=h*state.bend[i];
   }
 }
 return state;
}
