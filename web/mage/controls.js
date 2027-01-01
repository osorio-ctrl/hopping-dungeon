// Keyboard boost is momentary. A touch double tap latches the same control.
export const boosted=(scout,keys)=>!!scout&&(keys.has('shift')||!!scout.turbo);
export function stickDoubleTap(state,belt){
 if(state.deck?.escort)return;
 if(state.scout)state.scout.turbo=!state.scout.turbo;
 else belt.doubleTap();
}

// Stick velocity is measured in radii per second, independent of screen DPI.
export function steering(dx,dy,r,elapsed,wasFast){
 const length=Math.hypot(dx,dy),reach=Math.min(1,length/r);
 const run=reach>=.86||reach>.32&&(wasFast||elapsed>0&&elapsed<115&&reach/elapsed>.005);
 const k=Math.max(0,(reach-.08)/.92)/(length||1);
 return {x:dx*k,y:-dy*k,run};
}
// Take one camera reference per continuous WASD/stick gesture in water.
// The orbit can then move freely, including while changing the stick angle.
export function movementBearing(state,x,y){
 const {body,heading,tool}=state;
 const wet=body.swimming||body.onBed;
 const aim=tool?.focused;
 if(!wet||aim||(!x&&!y))body.swimFrame=undefined;
 else body.swimFrame??=heading;
 if(wet&&!x&&!y)return state.travel??body.direction;
 return (aim?tool.aimBearing:body.swimFrame??heading)+Math.atan2(x,y);
}

export function controls(begin,doubleTap,urgent){
 const el=id=>document.getElementById(id);
 const stick=el('mageStick'),knob=stick.firstElementChild;
 const jump=el('jump'),sink=el('sink'),panel=el('movement');
 let hanging=false,flank=false,moth=false,gesture,trick;
 const moves=[['right','Derecha'],['bankR','Inclinar D'],['dive','Picada'],['bankL','Inclinar I'],
   ['left','Izquierda'],['invert','Invertir'],['loop','Loop'],['roll','Tonel']];
 function selectMove(e){
   if(!gesture||gesture.id!==e.pointerId)return;
   const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
   const [name,label]=Math.hypot(dx,dy)<16?['level','Nivelar']:
     moves[(Math.round(Math.atan2(dy,dx)*4/Math.PI)+8)%8];
   gesture.name=name;sink.lastElementChild.textContent=label;
 }
 sink.onpointermove=selectMove;
 let id,start,previous=-Infinity,tapStart,fast=false,leap=false,roll=false,x=0,y=0,dive=false,rise=false;
 function release(){
   id=undefined;x=y=0;fast=false;knob.style.transform='';stick.classList.remove('fast');
 }
 function steer(e){
   if(e.pointerId!==id)return;
   if(tapStart&&Math.hypot(e.clientX-tapStart.x,e.clientY-tapStart.y)>12){tapStart=null;previous=-Infinity}
   const box=stick.getBoundingClientRect(),r=box.width*.335;
   const dx=e.clientX-box.left-box.width/2,dy=e.clientY-box.top-box.height/2;
   const a=steering(dx,dy,r,e.timeStamp-start,fast);
   x=a.x;y=a.y;fast=a.run;stick.classList.toggle('fast',fast);
   const k=Math.min(1,r/(Math.hypot(dx,dy)||1));
   knob.style.transform='translate('+dx*k+'px,'+dy*k+'px)';
 }
 stick.onpointerdown=e=>{
   if(id!==undefined||e.button!==0)return;
   e.preventDefault();begin();id=e.pointerId;start=e.timeStamp;
   tapStart={x:e.clientX,y:e.clientY};
   stick.setPointerCapture(id);steer(e);
 };
 stick.onpointermove=steer;
 stick.onpointerup=e=>{
   if(e.pointerId!==id)return;
   if(tapStart&&e.timeStamp-start<=250&&Math.hypot(e.clientX-tapStart.x,e.clientY-tapStart.y)<=12){
     if(start-previous<315){doubleTap();previous=-Infinity}else previous=e.timeStamp;
   }else previous=-Infinity;
   tapStart=null;release();
 };
 stick.onpointercancel=stick.onlostpointercapture=e=>{if(e.pointerId===id){tapStart=null;previous=-Infinity;release()}};
 function request(key){
   begin();
   if(hanging){if(key==='dodge')roll=true;return}
   if(urgent()&&!moth)roll=true;
   else if(key==='jump')leap=true;
 }
 for(const b of [jump,sink]){
   b.onpointerdown=e=>{
     if(e.button)return;
     e.preventDefault();b.setPointerCapture(e.pointerId);
     if(moth&&b===sink){
       gesture={id:e.pointerId,x:e.clientX,y:e.clientY};
       selectMove(e);return;
     }
     if(b===sink&&hanging&&!flank)request('dodge');
     else if(b===sink)dive=true;
     else{rise=true;request('jump')}
   };
   b.onpointerup=e=>{
     if(b===sink&&gesture&&gesture.id===e.pointerId){
       selectMove(e);trick=gesture.name;gesture=null;
     }
     if(b===sink)dive=false;else rise=false;
   };
   b.onpointercancel=b.onlostpointercapture=e=>{
     if(b===sink){if(gesture?.id===e.pointerId)gesture=null;dive=false}else rise=false;
   };
   if(b===jump)b.onclick=e=>{if(!e.detail)request('jump')};
 }
 function reset(){
   release();tapStart=null;gesture=trick=null;dive=rise=leap=roll=false;previous=-Infinity;
 }
 function display(on,body,flying=false,guard=false,moving=false,walking=false,rabbit=false,isMoth=false,landing=false){
   moth=isMoth;
   if(!moth||walking)gesture=null;
   if(on===panel.hidden){
     panel.hidden=!on;document.body.classList.toggle('playing',on);
     if(!on)reset();
   }
   if(!on)return;
   hanging=!!body.ledge&&!flying;flank=hanging&&!!body.ledge.flank;
   const water=body.swimming&&!flying;
   panel.classList.toggle('swimming',!!water);panel.classList.toggle('soaring',flying);
   stick.classList.toggle('guarding',guard);sink.hidden=walking||(!water&&!flying&&!hanging);
   jump.hidden=hanging&&!body.ledge.climbing;
   const label=moth?(walking?'Despegar':landing?'Remontar':'Posarse'):rabbit?'Saltar':hanging&&body.ledge.climbing?'Subir':walking?'Despegar':urgent()?'Esquivar':flying||water?'Subir':'Saltar';
   const down=moth?(gesture?sink.lastElementChild.textContent:'Maniobra'):hanging&&!flank?'Soltar':'Bajar';
   if(sink.lastElementChild.textContent!==down)sink.lastElementChild.textContent=down;
   const title=moth?'Desliza para elegir una maniobra · Toca para nivelar':down+(flying?' (Q)':' (C)');
   if(sink.title!==title)sink.title=title;
   if(jump.lastElementChild.textContent!==label)jump.lastElementChild.textContent=label;
   const upTitle=moth?label+' (Espacio)':rabbit?'Saltar (Espacio)':flying&&!walking?'Subir (E)':label;
   if(jump.title!==upTitle)jump.title=upTitle;
   jump.ariaLabel=label;
   jump.disabled=!water&&!flying&&body.roll>0;
 }
 function read(){
   const result={x,y,dive,rise,jump:leap,dodge:roll,run:fast};
   if(trick){result.trick=trick;trick=null}
   leap=roll=false;
   return result;
 }
 return {read,request,display,reset};
}
