// The same nearest-sampled RGBA painting drives Cesium and both inspector renderers.
// Local x is the character's left. Increasing y points up on the face.
export const W=72,H=54,plane=7.4375;
const {min,max,abs,round,sin,cos,exp}=Math;
const clamp=(n,a=0,b=1)=>max(a,min(b,n));
export function expression(){
 const s={x:0,y:0,joy:0,sad:0,startle:0,anger:0,effort:0,blink:0,air:0};
 let age=0,urge=0,shutting=false,blinkDelay=2.1,hit=0,lastWound,cheer=0;
 return (dt,input={})=>{
   const {mood='auto',strength=1,action,tool,danger,wound,parry,look}=input;
   dt=clamp(dt,0,.15);age+=dt;
   if(wound!=null&&wound!==lastWound)hit=1;
   lastWound=wound;hit=max(0,hit-dt*.56);
   if(parry)cheer=1;else cheer=max(0,cheer-dt*.95);
   const swing=tool?.id==='sword'?clamp(tool.force||0):0;
   const strain=clamp((tool?.pull||0)*.86+swing+(tool?.block ? .65 : 0)+(action==='Run'?.35:0));
   const shock=danger?clamp(1-danger.left*.42):action==='Fall'?.7:0;
   const follow=(key,target,response)=>s[key]+=(target-s[key])*(1-exp(-response*dt));
   function muscle(key,target){
     const goal=mood==='auto'?target:mood===key?strength:0;
     follow(key,goal,goal>s[key]?15:6);
   }
   muscle('joy',shock?0:max(cheer,input.companion?.perched?.78:action==='Sit'?.32:0));
   muscle('sad',max(hit,clamp((.6-(input.health??1))*1.35)));
   muscle('startle',shock);
   muscle('anger',max(swing,.67*strain)*(1-shock));
   muscle('effort',strain);
   const x=look?.x??.18*sin(age*1.57)*cos(age*.52),y=look?.y??.09*sin(age*1.38);
   follow('x',clamp(x,-1,1),21);follow('y',clamp(y,-1,1),19);
   follow('air',(.5+.5*sin(age*(2.9+strain*2)))*(.09+strain*.35),8);
   // Accumulated eye fatigue triggers closure. Opening is slower than closing.
   urge+=dt*(1-.58*s.startle+.32*s.effort);
   if(!input.closed&&s.blink===1){shutting=false;urge=0}
   if(input.closed||urge>blinkDelay)shutting=true;
   s.blink=clamp(s.blink+dt*(shutting?15:-9));
   if(s.blink>=1&&!input.closed){
     shutting=false;urge=0;blinkDelay=2.9+sin(2.7*age)+.64*cos(age*.73);
   }
   return s;
 };
}
export function paint(s,rgba=new Uint8Array(W*H*4)){
 const {x,y,blink,joy,sad,startle,anger,effort,air}=s;
 const dot=(i,j,c)=>{
   i=round(i);j=round(j);if(i<0||j<0||i>=W||j>=H)return;
   const p=4*(i+j*W);rgba[p]=c>>16;rgba[p+1]=c>>8;rgba[p+2]=c;rgba[p+3]=255;
 };
 const ink=0x302027;
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
   const r=abs(i-35.5),cheek=(r-24)**2+3*(j-15)**2;
   dot(i,j,j<2?0xf7d9bf:j>=48?0xf6ddc4:cheek<21+joy*28?0xffcfaf:cheek<54+joy*36?0xffdfc6:0xffedd7);
 }
 const openness=(1-blink)*clamp(.87+.34*startle-.35*joy-.24*sad-.2*anger-.12*effort,.18,1.2);
 for(const side of [-1,1]){
   const cx=35.5+side*19,iris=cx-side+6*x,mid=27+4*y;
   for(let i=0;i<W;i++){
     const t=(i-cx)*side/11.5;
     if(abs(t)>1.04)continue;
     const bend=t*(4.6*anger-3.3*sad+1.6*effort);
     const arch=(1-t*t);
     const lid=round(26+joy*3*arch+bend*.42+openness*(7.4+3*arch+bend*.55));
     const base=round(26+joy*3*arch+bend*.42-openness*(6.6+4*arch));
     for(let j=base;j<lid;j++){
       const u=i-iris,v=j-mid,r=(u/8.1)**2+(v/10.9)**2;
       let c=0xfffdf6;
       if(r<1)c=r>.79?0x583323:v>4?0x76432c:v>0?0x9e5931:v>-5?0xbc7439:0xe7a453;
       if(abs(u)<5.5-startle&&abs(v)<1.55&&r<.83)c=0x2d1b1c;
       if(abs(u+3.5)<1.25&&abs(v-4)<1.28)c=0xfff7d7;
       if(j===base&&abs(t)<.68)c=0xb27a5e;
       dot(i,j,c);
     }
     for(let k=0;k<(blink>.7?2:3);k++)dot(i,lid+k,ink);
     if(t>.87&&openness>.28)for(let k=1;k<=4;k++)dot(i,lid-k,ink);
     if(abs(t)<.81){
       const brow=round(41.2+4.3*startle+joy*1.7-2.8*anger-1.9*effort+bend*1.56+2*arch+side*x*.95);
       dot(i,brow,0x754838);dot(i,brow+1,0x754838);
     }
   }
 }
 dot(35,14,0xfffaf0);dot(36,14,0xfffaf0);
 const width=3+6.2*joy+2.5*sad+1.4*startle+4.6*anger+effort;
 const gap=air+7*startle+5.8*joy+2.8*anger+1.3*effort;
 for(let i=0;i<W;i++){
   const t=(i-35.5)/width;if(abs(t)>1)continue;
   const arch=1-t*t,edge=round(8+(joy*3.3-sad*2.9-anger*1.6)*t*t+gap*.33+anger*t);
   const bottom=round(edge-gap*Math.sqrt(arch));
   for(let j=bottom;j<=edge;j++)
     dot(i,j,j===edge||j===bottom?0x7e4238:anger+joy>.48&&j>=edge-2?0xfffcda:j<bottom+3&&abs(t)<.68?0xe78074:0x50222e);
 }
 return rgba;
}
export function gaze(state,actors,height,look){
 const tool=state.tool;
 if(tool?.id==='flute'&&!tool.perch&&!tool.block)return {x:0,y:-.1};
 if(tool?.assist?.locked){
   const [x,y,z]=tool.assist.point;
   return {x:sin(look-Math.atan2(x,y)),y:Math.atan2(z-2.55,Math.hypot(x,y))};
 }
 if(state.danger)return {x:-sin(state.danger.bearing-look)*1.6,y:.08};
 if(state.companion?.look)return state.companion.look;
 if(tool?.id==='bow')return {x:Number.isFinite(tool.yaw)?sin(look-tool.yaw):-(tool.x||0),y:tool.pitch??tool.y??0};
 if(tool?.id==='sword'&&tool.force>.06)return {x:tool.x||0,y:tool.y||0};
 let best=18,result;
 for(const a of actors||[]){
   if(a.dead||a.actor?.dead)continue;
   const dy=(a.lat-state.lat)*111320;
   if(abs(dy)>best)continue;
   const dx=(a.lon-state.lon)*111320*cos(state.lat*Math.PI/180);
   const forward=dx*sin(look)+dy*cos(look),d=Math.hypot(dx,dy);
   if(d>=best||d<.15||forward<d*.25)continue;
   best=d;
   result={x:1.75*(dy*sin(look)-dx*cos(look))/d,y:1.5*((a.z??height)+.6-height-2.55)/d};
 }
 return result;
}
