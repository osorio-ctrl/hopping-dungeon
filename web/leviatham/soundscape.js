import {foley} from '../audio/world.js';
// Continuous, gesture-unlocked Web Audio. All effects are driven by world
// state, so a wave, a dive and an attack can overlap without restarting.
export function soundscape(){
 const enabled=document.getElementById('seaSound'),picker=document.getElementById('scoreFile');
 let effects,ctx,master,filter,noise,score,track,last=-1,lastSong=-1,nextBreath=0,nextBubble=0;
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
 function sweep(f,to,duration,power,wait=0,type='sine',attack=.04){
   const t=ctx.currentTime+wait,g=ctx.createGain();
   const hiss=type==='noise';
   const s=hiss?ctx.createBufferSource():ctx.createOscillator(),b=hiss?ctx.createBiquadFilter():s;
   if(hiss){s.buffer=noise;b.type='bandpass';b.Q.value=1.25;s.connect(b)}
   else s.type=type;
   b.frequency.setValueAtTime(f,t);b.frequency.exponentialRampToValueAtTime(to,t+duration);
   g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(power,t+Math.min(attack,duration*.28));
   g.gain.exponentialRampToValueAtTime(.0001,t+duration);
   b.connect(g).connect(filter);s.start(t);s.stop(t+duration+.02);
 }
 function whale(p){
   for(const h of [1,2,3,5]){
     sweep(h*67,h*146,2.9,p*.41/h,0,'sine',.62);
     sweep(h*142,h*49,4,p*.26/h,1.12,'sine',.45);
   }
 }
 function event(sound,v){
   if(sound==='charge'){
     sweep(42,330,3,.35,0,'triangle',.7);sweep(260,5200,2.9,.5,0,'noise',.7);return;
   }
   if(sound==='cry'||sound==='legion')whale(1);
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
   if(e.events.length)for(const item of e.events)event(item.sound,item.power);
   if(t-last<.07)return;last=t;
   const sub=depth>.12,flight=!!state.free,wind=Math.min(1,Math.hypot(air.u||0,air.v||0)/26);
   if(world)effects.tick(world,wind,day,sub);
   const rain=Math.max(0,Math.min(1,((air.rh||0)-75)/22,((air.cloud||0)-59)/36));
   const sea=wet?(sub?.16:.48)*(.62+.31*Math.sin(t*.89)+.19*Math.cos(t*.27)):0;
   const intensity=a?.strength||0,battle=!!a||e.entities.length>0;
   const layersNow=[sea,.12+wind*.27,rain*.19,sub?.6:.03,0,
     flight?.07+wind*.12:0,a?.id==='beam'?intensity*.63:0,
     e.entities.some(v=>v.kind==='funnel')?.56:a?.id==='ram'?intensity*.44:0];
   layers.forEach((l,i)=>l.gain.setTargetAtTime(layersNow[i],t,.14));
   layers[0].f.setTargetAtTime(180+620*sea,t,.34);
   layers[6].f.setTargetAtTime(225+133*Math.sin(17*t),t,.05);
   filter.frequency.setTargetAtTime(sub?Math.max(460,1350-depth*12):15500,t,.13);
   score.gain.setTargetAtTime(battle?.63:0,t,.92);
   if(!flight&&t>nextBreath){
     const running=state.body?.speed>3;
     nextBreath=t+(sub?3.6:running?1.34:4.2);
     const v=sub?.29:running?.18:.046;
     sweep(630,1100,.92,v,0,'noise',.25);sweep(1300,430,1.31,v,.63,'noise',.34);
   }
   if(sub&&t>nextBubble){
     nextBubble=t+.15+Math.random()*.26;
     sweep(278+Math.random()*245,800+Math.random()*560,.21,.09);
   }
   if((boss.tracking||battle)&&t>lastSong){whale(.4);lastSong=t+16+Math.random()*11}
 }
 return {tick,cue(...args){
   if(ctx?.state==='running'&&enabled.checked&&!document.hidden)effects.cue(...args);
 }};
}
