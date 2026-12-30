import {point} from '../magic/coordinates.js';

// Approach the Mont Blanc massif from the west. Only the initial approach
// is prescribed. Contact, steering and the articulated body use live physics.
export function mountainPass(){
 const origin={lon:6.672,lat:45.844};
 const cruise=1080;
 return {age:0,contacts:0,blocked:0,deepest:0,slowest:cruise,
   approach(p,dt,ready){
     if(ready)this.age+=dt;
     const t=Math.max(0,this.age-2);
     Object.assign(p,point(origin,cruise*t,0),{z:3700,heading:Math.PI/2,pitch:0,
       speed:cruise,vertical:0,beat:this.age*1.55,bank:0,yaw:0,angular:0,
       stage:'Paso de montaña',next:'Mont Blanc',flightTime:undefined});
   },
   report(hit,delta){
     this.contacts++;
     if(hit.blocked)this.blocked++;
     this.deepest=Math.max(this.deepest,-delta);
     this.last=hit;
     if(!this.site||this.site.z<hit.z)this.site=hit;
   },
   camera(p,aspect){
     if(this.inspect&&this.site){
       const {q,z}=this.site;
       return {...point(q,0,-5),heading:0,altitude:Math.max(5850,z+2350),pitch:-1.569};
     }
     const heading=-.22,range=Math.max(15100,19900/aspect);
     const focus=point(p,1600,0);
     const eye=point(focus,-Math.sin(heading)*range,-Math.cos(heading)*range);
     return {...eye,heading,altitude:12700,pitch:Math.atan2((p.z+3700)*.5-12700,range)};
   }
 };
}
export function passDisplay(replay,exit){
 const node=document.createElement('div');
 node.style.cssText='position:fixed;left:50%;bottom:5%;transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:10px;width:max-content;padding:10px 16px;color:white;background:#0a182bcc;border:1px solid #ffffff42;border-radius:10px;z-index:15;font:600 14px system-ui;max-width:94vw;font-variant-numeric:tabular-nums';
 const label=document.createElement('span');
 const inspect=document.createElement('button');
 inspect.textContent='Ver corte';inspect.hidden=true;
 inspect.style.cssText='cursor:pointer;background:#d8f2ff;border:0;border-radius:5px;padding:6px;color:#12273f;font:inherit;white-space:nowrap';
 let trial;
 inspect.onclick=()=>{trial.inspect=!trial.inspect;inspect.textContent=trial.inspect?'Ver vuelo':'Ver corte'};
 node.append(label,inspect);
 for(const [title,run] of [['Repetir',replay],['Volver al juego',exit]]){
   const button=document.createElement('button');
   button.textContent=title;button.onclick=run;
   button.style.cssText='cursor:pointer;color:#b3eaff;background:none;border:0;padding:6px;font:inherit';
   node.append(button);
 }
 document.body.append(node);
 return boss=>{
   const t=boss.pass;
   if(!t){node.remove();return}
   trial=t;inspect.hidden=!t.site;
   const speed=Math.hypot(boss.pose.speed,boss.pose.vertical);
   t.slowest=Math.min(t.slowest,speed);
   const mode=t.inspect?'Huella del impacto':t.age<2?'Preparando vuelo':boss.arena.run?.impact?.turn?'Evasión':t.contacts?'Impacto registrado':'Aproximación';
   const value=mode+'  ·  '+(t.inspect?'':Math.round(speed)+' m/s  ·  ')+t.contacts+' impactos  ·  Corte máx. '+Math.round(t.deepest)+' m';
   if(label.textContent!==value)label.textContent=value;
 };
}
