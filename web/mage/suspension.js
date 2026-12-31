// Vertical vibration of a taut string with fixed ends. The rider adds
// a moving point mass to the rope's distributed mass. Resolve the first
// eight sine modes implicitly, then evaluate them at every pixel node.
const modes=8,{sin,cos,PI,sqrt,max,min,abs}=Math;
export function suspension(count,length){
 const shape=new Float32Array((count+1)*modes);
 const vector=()=>new Float64Array(modes);
 const pos=vector(),vel=vector(),contact=vector(),inverse=vector(),rhs=vector();
 const displacement=new Float32Array(count+1);
 for(let i=1;i<count;i++)for(let n=0;n<modes;n++)shape[i*modes+n]=sin(PI*(n+1)*i/count);
 let weight=0,energy=0;
 // Apply an impulse at a point by projecting onto the same vibration
 // modes as the moving load. The two fixed supports absorb the reaction.
 function impact(t,down,kg,rider){
   const L=max(1,length),mass=1.7*L/2;
   let norm=0,speed=0;
   for(let n=0;n<modes;n++){
     const w=PI*(n+1),c=sin(w*t)*cos(w*min(.14,.16/L));
     contact[n]=c;norm+=c*c;speed+=vel[n]*c;
   }
   const dv=kg*(down-speed)/(mass+kg*norm);
   for(let n=0;n<modes;n++)vel[n]+=dv*contact[n];
   energy+=abs(dv);
   if(rider)weight=1;
 }
 function update(dt,span,t,actor){
   if(t<0&&weight===0&&energy<.00001)return;
   const grounded=t>=0,steps=Math.ceil(dt*120),h=dt/steps;
   const L=max(1,length),mass=1.7*L/2;
   let strain=0;
   for(let n=0;n<modes;n++)strain+=((n+1)*PI*pos[n]/(2*L))**2;
   const tension=1900+L*39+max(0,span/L-1)*9000+min(65000,23000*strain);
   const phase=actor?.phase||0,pace=min(1,abs(actor?.speed||0)/3);
   const stride=actor?.pose==='crawl'?.57:actor?.pose==='hang'?.28:.16;
   const shift=pace*sin(phase)*stride*.38;
   const centre=max(0,min(1,t+shift/L));
   for(let n=0;n<modes;n++){
     const w=PI*(n+1);
     contact[n]=sin(w*centre)*cos(w*min(.14,stride/L));
   }
   for(let step=0;step<steps;step++){
     weight+=((grounded?1:0)-weight)*(1-Math.exp(-h*14));
     if(!grounded&&weight<.003)weight=0;
     const rider=weight*(actor?.mass||67);
     const g=9.81*(1+.09*pace*cos(2*phase)+.045*abs(actor?.spin||0));
     let speed=0,denom=1,dot=0;
     for(let n=0;n<modes;n++)speed+=contact[n]*vel[n];
     for(let n=0;n<modes;n++){
       const stiffness=tension*(PI*(n+1))**2/(2*L);
       const damping=.39*sqrt(mass*stiffness)+.8*mass;
       inverse[n]=1/(mass+h*damping+h*h*stiffness);
       rhs[n]=mass*vel[n]-h*stiffness*pos[n]+rider*contact[n]*(speed+h*g);
       denom+=rider*contact[n]**2*inverse[n];
       dot+=contact[n]*rhs[n]*inverse[n];
     }
     // Rank-one correction couples all modes through the same moving rider.
     energy=0;
     for(let n=0;n<modes;n++){
       vel[n]=(rhs[n]-rider*contact[n]*dot/denom)*inverse[n];
       pos[n]+=h*vel[n];
       energy+=abs(pos[n])+abs(vel[n]);
     }
   }
   for(let i=1;i<count;i++){
     let z=0;for(let n=0;n<modes;n++)z+=shape[i*modes+n]*pos[n];
     displacement[i]=z;
   }
   return displacement;
 }
 return {update,impact};
}
