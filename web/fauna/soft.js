export const reefNames={
 'giant-manta-ray':'Mobula birostris','sea-star':'Asterias rubens','sea-nettle':'Chrysaora fuscescens',
 cuttlefish:'Sepia officinalis','longfin-squid':'Doryteuthis pealeii','common-octopus':'Octopus vulgaris',
 'yellowfin-tuna':'Thunnus albacares','leafy-seadragon':'Phycodurus eques',seahorse:'Hippocampus erectus',clownfish:'Amphiprion ocellaris'
};
const {sin,cos,PI,exp,min,max}=Math;
// HDW3 keeps a compact voxel stream on disk. Expand once on cache entry.
export function unpackReef(bytes){
 const n=new DataView(bytes).getUint32(4,true);
 const {joints,boxes}=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,8,n)));
 let bottom=Infinity,top=-Infinity;
 for(const b of boxes[0]){
   bottom=min(bottom,(b[2]-b[5]/2)/10000);top=max(top,(b[2]+b[5]/2)/10000);
 }
 for(const j of joints)j.z-=bottom;
 const levels=boxes.map(list=>{
   const vertices=new Float32Array(list.length*24*11),indices=new Uint16Array(list.length*36);
   if(list.length*24>65535)throw Error('HDW3: vertex limit');
   let i=0,k=0;
   for(const b of list)for(let d=0;d<3;d++)for(const sign of [-1,1]){
     const first=i/11,c=b[6];
     for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
       for(let j=0;j<3;j++){
         const s=j===d?sign:j===(d+1)%3?u*sign:v;
         vertices[i+j]=(b[j]+s*b[j+3]*.5)/10000-(j===2?bottom:0);
       }
       vertices[i+3+d]=sign;
       vertices[i+6]=((c%8)+.5)/8;vertices[i+7]=((c>>3)+.5)/8;
       vertices[i+8]=vertices[i+9]=b[7];i+=11;
     }
     for(const x of [0,1,2,2,3,0])indices[k++]=first+x;
   }
   return {vertices,indices};
 });
 return {levels,rig:{joints,soft:true},height:top-bottom,texture:new Uint8Array(bytes,8+n)};
}
export function softPose(s,rig,a,dt){
 const state=a.soft??={time:2*(a.variation||0),angle:new Float64Array(rig.joints.length),
   rate:new Float64Array(rig.joints.length),yaw:new Float64Array(rig.joints.length),strands:[]};
 const v=min(1,(a.speed||0)/max(.03,s.size)),turn=a.turn||0;
 const horse=s.id==='seahorse',dragon=s.id==='leafy-seadragon',jelly=s.id==='sea-nettle';
 const meal=a.action==='alimentación'||!!a.biting;
 const t=state.time+=dt;
 const p=state.beat=(state.beat??0)+dt*(s.id==='clownfish'?8+7*v:2+4*v);
 const flutter=state.flutter=(state.flutter??0)+dt*2*PI*(horse?32+4*v:13+4*v);
 const pulse=.5-.5*cos(t*4.1);
 const snap=max(0,sin(5.8*t))**10;
 const gape=a.openMouth?1:meal?(horse||dragon?snap:.65+.35*sin(t*5)):s.body==='fish'?.11+.09*sin(4*t):0;
 state.gape=gape;state.pulse=pulse;
 // One rapid projection followed by a slower retraction on prey contact.
 if(meal&&!state.feeding)state.strike=0;
 state.feeding=!!meal;
 state.strike=(state.strike??1)+dt;
 const u=state.strike;
 state.reach=a.openMouth?1:u<.08?sin(u*PI/.16):exp(-8*(u-.08));
 const steps=max(1,Math.ceil(dt*100)),h=min(.2,dt)/steps;
 for(const [i,j] of rig.joints.entries()){
   const {name,slot:q,index:k}=j;
   let target=0,yaw=0;
   switch(name){
     case 'body':target=horse?.034*sin(t):dragon?.09*sin(t*1.36)+.045*(a.flowX||0):jelly?0:.023*sin(t*2);break;
     case 'jaw':target=-gape*(s.body==='fin'?.63:.44);break;
     case 'beak':target=gape*(s.id==='common-octopus'?-1.08:-.81);break;
     case 'tube':target=-gape*.48;break;
     case 'snout':target=.04*sin(t*1.3)+.26*gape;break;
     case 'stomach':case 'oral':target=0;break;
     case 'tail':case 'fan':target=(name==='tail'?.16:.32)*sin(p-(name==='tail'?0:.86))*(.38+v)+turn*.31;break;
     case 'wing':target=-q*(.16+.088*v)*sin(p*.66-k*.53)+turn*.08;break;
     case 'lobe':target=q*(.46-.71*gape);break;
     case 'pectoral':target=q*.27*sin(p+.24*q);break;
     case 'steer':target=q*.34*sin(t*52)+turn*.4;break;
     case 'flutter':target=.64*sin(flutter-k*.98);break;
     case 'coil':target=horse?(a.action==='sujeción'?.046:-.025*v)+.01*sin(t-k*.5):.034*sin(t*1.42-k*.36);break;
     case 'leaf':target=.18*sin(t*1.45+q*.86)-turn*.14+.12*(a.flowY||0);break;
     case 'ray':target=.033*sin(t+q);break;
     case 'feet':target=.06*sin(t*5+q*2.5);break;
     case 'skirt':target=q*(.32+.23*v)*sin(t*10-k*1.29);break;
     case 'crawl':{
       const wave=t*(2.4+2*v)+q*2.4-k*.97;
       yaw=.16*sin(wave)+.16*sin(q*2.7)+.08*turn+(k>2?.29*sin(q*4+t*.64):0);
       target=cos(q*PI/4)*(.12*max(0,sin(wave))+.29*(k/5)**3-.045*gape);
       break;
     }
     case 'arm':case 'club':{
       const club=name==='club',wave=t*4+q*.84-k*.67;
       target=(club?.045:.095)*sin(wave)+(club?0:cos(q*PI/4)*gape*(k===0?.36:.04));
       yaw=(club?(q===8?1:-1)*((1-state.reach)*(k<3?.22:-.22)+(k===0?.17*gape:0)):
         .075*sin(wave+.6)-sin(q*PI/4)*gape*(k===0?.36:.04))+.065*turn;
       break;
     }
   }
   // A travelling bend with damped feedback. Each child inherits the
   // displaced hinge, so bending cannot pull the segments apart.
   if(name==='flutter'||name==='steer')state.angle[i]=target;
   else for(let n=0;n<steps;n++){
     const w=name==='snout'||name==='tube'?46:name==='leaf'?6:19;
     state.rate[i]+=h*(w*w*(target-state.angle[i])-1.68*w*state.rate[i]);
     state.angle[i]+=h*state.rate[i];
   }
   state.yaw[i]+=(yaw-state.yaw[i])*(1-exp(-dt*13));
 }
 return state;
}
// Damped Verlet with a root pinned to the contracting bell. Project each
// link to its rest length after integration. Three threads share a guide.
export function softTransform(s,rig,a,state,j,i,buf,base,dt){
 const k=base+i*12;
 if(j.name==='stomach'||j.name==='oral'){
   buf[k+11]-=state.gape*(j.name==='stomach'?.035:.018);
   const f=1+state.gape*.52;
   buf[k]*=f;buf[k+5]*=f;
 }
 // Translate each link by its parent's extension, then scale only
 // this link about its own hinge. The club itself stays full sized.
 if(j.name==='club'){
   const stretch=(s.id==='cuttlefish'?.37:.52)+state.reach*1.08;
   const prev=base+j.parent*12;
   for(let r=0;r<12;r+=4){
     const at=k+r;
     if(j.index){
       // Remove the inherited axial scale before applying local stretch.
       const d=buf[prev+r+1]*(1-1/stretch);
       const c=cos(state.angle[i]),sn=sin(state.angle[i]),y=state.yaw[i];
       const x1=d*c*sin(y),y1=d*c*cos(y),z1=-d*sn;
       buf[at]-=x1;buf[at+1]-=y1;buf[at+2]-=z1;
       buf[at+3]+=x1*j.x+y1*j.y+z1*j.z;
     }
     if(j.index<5){
       buf[at+3]+=buf[at+1]*(1-stretch)*j.y;
       buf[at+1]*=stretch;
     }
   }
 }
 if(s.id!=='sea-nettle')return;
 if(!i){
   buf[k]=buf[k+5]=1-.17*state.pulse;
   buf[k+10]=1+.09*state.pulse;buf[k+11]=j.z*(1-buf[k+10]);
   return;
 }
 if(j.name!=='thread'&&j.name!=='frill')return;
 const parent=rig.joints[j.parent],root=state.strands[j.parent];
 const x=root?root.x:j.x*buf[base],y=root?root.y:j.y*buf[base+5],z=root?root.z:j.z*buf[base+10]+buf[base+11];
 const len=j.index?parent.z-j.z:j.z-rig.joints[i+1].z;
 const pt=state.strands[i]??={x,y,z:z-len,px:x,py:y,pz:z-len};
 const h=min(dt,.06),d=exp(-h*4.6)*min(2,h/(pt.h||h||1));
 const f=h*h,t=state.time,oral=j.name==='frill';
 const c=cos(a.heading||0),sn=sin(a.heading||0);
 const east=a.flowX||0,north=a.flowY||0;
 const lateral=east*c-north*sn,along=east*sn+north*c;
 let dx=pt.x+(pt.x-pt.px)*d+f*(.45*sin(t*2+j.slot)+.7*(a.turn||0)+lateral)-x;
 let dy=pt.y+(pt.y-pt.py)*d+f*(.36*cos(t*1.6+j.slot)-(a.speed||0)*.43+along)-y;
 let dz=pt.z+(pt.z-pt.pz)*d-f*(oral?2.8:1.6)-z;
 dz=min(dz,-len*.32);
 const r=len/max(.00001,Math.hypot(dx,dy,dz));
 dx*=r;dy*=r;dz*=r;
 if(h){pt.px=pt.x;pt.py=pt.y;pt.pz=pt.z;pt.h=h;}
 pt.x=x+dx;pt.y=y+dy;pt.z=z+dz;
 // Map local -Z along the solved link, keeping cross sections horizontal.
 buf[k]=buf[k+5]=buf[base];buf[k+1]=buf[k+4]=buf[k+8]=buf[k+9]=0;
 buf[k+2]=-dx/len;buf[k+6]=-dy/len;buf[k+10]=-dz/len;
 buf[k+3]=x-j.x*buf[base]-buf[k+2]*j.z;buf[k+7]=y-j.y*buf[base]-buf[k+6]*j.z;buf[k+11]=z-buf[k+10]*j.z;
}
