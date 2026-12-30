import {pathFor} from '../audio/distance.js';
import {foley} from '../audio/world.js';
// Continuous, gesture-unlocked Web Audio. All effects are driven by world
// state, so a wave, a dive and an attack can overlap without restarting.
export function soundscape(){
 const enabled=document.getElementById('seaSound'),picker=document.getElementById('scoreFile');
 let effort=0,previous=-1,effects,ctx,master,filter,noise,score,track,last=-1,lastSong=-1,nextBreath=0,nextBubble=0;
 const layers=[];
 function channel(frequency,q){
   const source=ctx.createBufferSource(),band=ctx.createBiquadFilter(),gain=ctx.createGain();
   source.buffer=noise;source.loop=true;band.type='bandpass';band.frequency.value=frequency;band.Q.value=q;
   gain.gain.value=0;source.connect(band).connect(gain).connect(filter);
   source.start(0,Math.random()*4);layers.push({gain:gain.gain,f:band.frequency});
 }
 function unlock(){
   if(!window.AudioContext||!enabled.checked)return;
   if(!ctx){
     ctx=new AudioContext();
     filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=16900;
     master=ctx.createGain();master.gain.value=.46;
     score=ctx.createGain();score.gain.value=0;
     const limiter=ctx.createDynamicsCompressor();
     filter.connect(master);score.connect(master);master.connect(limiter).connect(ctx.destination);
     noise=ctx.createBuffer(1,ctx.sampleRate*6,ctx.sampleRate);
     const data=noise.getChannelData(0);
     for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
     effects=foley(ctx,filter,noise);
     for(const key of ['grass','hard','water','sand','snow','wood','splash','bow'])effects.bank.preload(key);
     for(const [f,q] of [[362,.67],[170,.5],[4400,.54],[80,.8],[3200,14],[780,.42],[210,6],[510,.9]])channel(f,q);
   }
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
 }
 window.addEventListener('pointerdown',unlock,{capture:true});
 window.addEventListener('keydown',unlock);
 function volume(){
   if(ctx)master.gain.setTargetAtTime(enabled.checked&&!document.hidden?.46:0,ctx.currentTime,.04);
 }
 document.addEventListener('visibilitychange',volume);
 enabled.onchange=()=>{unlock();volume()};
 picker.onchange=async()=>{
   const file=picker.files[0];if(!file)return;
   unlock();if(!ctx)return;
   try{
     const data=await ctx.decodeAudioData(await file.arrayBuffer());
     track?.stop();track=ctx.createBufferSource();track.buffer=data;track.loop=true;track.connect(score);track.start();
     picker.setCustomValidity('');
   }catch{picker.setCustomValidity('No se pudo reproducir este archivo de audio');picker.reportValidity()}
 };
 function sweeps(bank){
   return (f,to,duration,power,wait=0,type='sine',attack=.04)=>
     bank.tone(f,to,duration,power,0,wait,type,attack,1.25);
 }
 function whale(p,sweep){
   for(const h of [1,2,3,5]){
     sweep(h*67,h*146,2.9,p*.41/h,0,'sine',.62);
     sweep(h*142,h*49,4,p*.26/h,1.12,'sine',.45);
   }
 }
 function event(sound,v,sweep){
   if(sound==='charge'){
     sweep(42,330,3,.35,0,'triangle',.7);sweep(260,5200,2.9,.5,0,'noise',.7);return;
   }
   if(sound==='cry'||sound==='legion')whale(1,sweep);
   if(sound==='legion'||sound==='veil'||sound==='dragons'){
     for(let i=0;i<6;i++)sweep(720+i*41,164+i*18,3,.067,i*.17,'sine',.46);
   }
   if(sound==='beam'||sound==='pillars'){
     for(let i=0;i<5;i++)sweep(1660+i*132,64+i*11,.84,.087,i*.03,'sawtooth');
   }
   sweep(152,27,1.47,.69*v);sweep(3400,85,1.93,.94*v,0,'noise');
   if(sound==='ram'||sound==='vortex')sweep(150,1800,3.68,.79,0,'noise',.74);
 }
 function tick(dt,boss,state,air,day,wet,depth,world){
   if(!ctx||ctx.state!=='running'||!enabled.checked||document.hidden)return;
   const a=boss.battle,e=boss.arena,t=ctx.currentTime;
   const sub=depth>.12,wind=Math.min(1,Math.hypot(air.u||0,air.v||0)/26);
   if(!world)return;
   const active=!world.paused&&!boss.frozen&&!state.map;
   effects.frame(world,t-previous>.24?0:dt,sub);previous=t;
   const giant=source=>sweeps(effects.at(source||boss.pose,32000,3600));
   if(active)for(const item of e.events)event(item.sound,item.power,giant(item.at));
   if(t-last<.07)return;
   const elapsed=Math.min(.25,t-last);last=t;
   const flight=!!state.free;
   effects.tick(world,wind,day,sub);
   const rain=Math.max(0,Math.min(1,((air.rh||0)-75)/22,((air.cloud||0)-59)/36));
   const sea=wet?(sub?.16:.48)*(.62+.31*Math.sin(t*.89)+.19*Math.cos(t*.27)):0;
   const intensity=a?.strength||0,battle=!!a||e.entities.length>0;
   const gain=source=>active&&source?pathFor(world,source,32000,3600).gain:0;
   const funnel=e.entities.find(v=>v.kind==='funnel');
   const layersNow=[sea,.12+wind*.27,rain*.19,sub?.6:.03,0,
     flight?.07+wind*.12:0,a?.id==='beam'?intensity*.63*gain(a.mouth??boss.pose):0,
     funnel?.56*gain(funnel.at??boss.pose):a?.id==='ram'?intensity*.44*gain(boss.pose):0];
   layers.forEach((l,i)=>l.gain.setTargetAtTime(layersNow[i],t,.14));
   layers[0].f.setTargetAtTime(180+620*sea,t,.34);
   layers[6].f.setTargetAtTime(225+133*Math.sin(17*t),t,.05);
   filter.frequency.setTargetAtTime(sub?Math.max(460,1350-depth*12):15500,t,.13);
   score.gain.setTargetAtTime(battle?.63:0,t,.92);
   if(!active)return;
   const b=state.body;
   const load=Math.min(1,(b.speed||0)/(b.swimming?4:7)+((b.roll||b.stroke)?.35:0)+Math.abs(b.vy||0)*.024);
   effort+=(load-effort)*(1-Math.exp(-elapsed*(load>effort?1.2:.37)));
   const sweep=sweeps(effects.at({local:[0,0,1.8]},35,7));
   if(!flight&&!state.dead&&!b.swimming&&t>nextBreath){
     nextBreath=t+4.2-2.93*effort;
     const v=.042+.15*effort;
     sweep(630,1100,.92,v,0,'noise',.25);sweep(1300,430,1.31,v,.63,'noise',.34);
   }
   if(sub&&b.swimming&&!flight&&!state.dead&&t>nextBubble){
     nextBubble=t+.32-.17*effort+Math.random()*.26;
     sweep(278+Math.random()*245,800+Math.random()*560,.21,.09);
   }
   if((boss.tracking||battle)&&t>lastSong){whale(.4,giant(boss.pose));lastSong=t+16+Math.random()*11}
 }
 return {tick,cue(...args){
   if(ctx?.state==='running'&&enabled.checked&&!document.hidden)effects.cue(...args);
 }};
}
