const {sin,cos,exp,min,max,abs,atan2}=Math;
const signed=(x,m)=>max(-m,min(m,x));
export const locks=[15,16,17,18,27,28,29,30,31,32,34,35,36,37,38,39,40];
export function swivel(from,to,dt,rate=11){
 if(!Number.isFinite(from))return to;
 const d=atan2(sin(to-from),cos(to-from));
 return from+signed(d*(1-exp(-rate*dt)),dt*rate);
}
// The eye leads the cervical rotation. Only sustained eccentric targets
// recruit the spine. Compensate ocular direction as the head catches up.
export function attention(){
 let neck=0,nod=0,chest=0,age=0,previous=0,lastY=0,tracking=false;
 return (dt,look,tool,m,twist)=>{
   const x=signed(look?.x||0,1.65),y=signed(look?.y||0,1);
   if(!tracking||abs(y-lastY)>.52||abs(x-previous)>.55||previous*x<0)age=0;
   tracking=!!look;
   age+=dt;previous=x;lastY=y;
   const a=dt>0?1-exp(-9*dt):0;
   if(!look||age>.086){
     neck+=(signed(x*.81,1.08)-neck)*a;
     nod+=(signed(y*.47,.43)-nod)*a;
   }
   const free=!tool?.block&&(!tool||tool.id==='none');
   const engage=free&&age>.24?Math.sign(x)*max(0,abs(x)-.53)*.48:0;
   chest+=(engage-chest)*(1-exp(-5*dt));
   twist(m[3],1,chest);
   twist(m[4],1,neck-chest*.67);
   twist(m[4],0,-nod);
   twist(m[4],2,-neck*.075);
   return look?{x:x-.76*neck-.25*chest,y:y-nod*1.35}:null;
 };
}
// Tapered locks have pinned roots. Integrate tip displacement in head
// space, including wind, changes of speed and angular inertia.
export function tresses(){
 const strands=locks.map(()=>new Float64Array(6));
 let last,older,speed=0,time=0;
 return (m,head,dt,wind,body,facing)=>{
   const yaw=atan2(head[8],head[10])-facing;
   const rate=dt&&last!=null?signed(atan2(sin(yaw-last),cos(yaw-last))/dt,13):0;
   const v=body.speed||0,wet=body.swimming,step=min(.1,dt);
   const count=max(1,Math.ceil(step*100)),h=step/count;
   time+=step;
   for(let i=0;i<locks.length;i++){
     const p=strands[i],bone=m[locks[i]],fringe=i<5;
     const f=fringe?.36:i<11?1:.84;
     const k=(fringe?174:91)+i%4*13;
     const side=i<5?(i-2)/2:i<8||i>=11&&i<=13?-1:1;
     const spring=wet?21:12;
     const gust=sin(time*3.1+i*.63)*.16+1;
     const goal=[
       f*signed(wind[0]*.004*gust+rate*.006,.071),
       f*signed((v*.0018-(body.vy||0)*.003+side*rate*.0015),.045),
       f*signed(wind[2]*.0028*gust-v*.005+side*rate*.003,.068)
     ];
     if(dt>0){
       p[3]+=signed(rate-(older??rate),5)*f*.026;
       p[5]-=signed(v-speed,6)*f*.024;
     }
     for(let n=0;n<count;n++)for(let j=0;j<3;j++){
       p[3+j]+=((goal[j]-p[j])*k-spring*p[j+3])*h;
       p[j]=signed(p[j]+p[j+3]*h,.083);
     }
     bone[12]=p[0];bone[13]=p[1];bone[14]=p[2];
   }
   if(dt>0){last=yaw;older=rate;speed=v}
 };
}
