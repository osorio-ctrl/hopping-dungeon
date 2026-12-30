import {birdSamples} from './birds.js';
import {asset} from '../assets.js';
// Shared by the game and the two bestiaries. No fetch before a gesture.
const pair=key=>[1,2].map(i=>'default_'+key+'.'+i);
// Same order as fleet in leviatham/vehicles.js. One field recording per type.
export const motors=['motor_compact','motor_sedan','motor_suv','motor_sport','motor_bus',
 'motor_police','motor_van','motor_fire','motor_refuse'];
export const samples={
 ...Object.fromEntries(motors.map(k=>[k,[k]])),
 tyres:['tyresound'],window:['highway_window'],horn:['horn'],crash:['car_impact'],
 grass:pair('grass_footstep'),sand:pair('sand_footstep'),hard:pair('hard_footstep'),
 snow:pair('snow_footstep'),water:pair('water_footstep'),wood:pair('wood_footstep'),
 rubble:['building_collapse_large_01'],pebble:['sling_stone_05','sling_stone_07','mine_stone_03'],
 stone:pair('dig_cracky'),chop:pair('dig_choppy'),grit:pair('gravel_dig'),
 leaf:['default_dig_snappy'],skin:['fleshstab_01','fleshimp_10'],
 bow:['bow_attack_01','bow_attack_02'],arrowWood:['arrow_wood_01'],arrowRock:['arrow_stone_01'],
 shield:['shield_metal_01'],block:['shield_wood_01'],open:['doors_door_open'],close:['doors_door_close'],
 leaves:['windleaves_10'],gust:['windgust_11'],crickets:['Crickets_At_NightCombo'],splash:['Splash'],
 ...birdSamples,beluga:['animalworld_beluga','animalworld_beluga2'],seal:['animalworld_leopardseal'],
 pain:['male_death_31','male_death_07'],anger:['male_death_36'],sad:['male_death_56'],joy:['male_death_45']
};
const level={horn:.16,crash:1.12,tyres:1.5,window:.79,grass:3.1,sand:.29,snow:.44,open:.28,close:.14,leaves:13,gust:.19,crickets:1.5,
 splash:1.35,stone:.82,chop:.59,leaf:1.5,water:.48,skin:.56,seal:2,beluga:2.6};
export const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));

export function sampler(ctx,bus,noise,embedded){
 const buffers=new Map(),last={},gates=new Map(),loops=new Map();
 let voices=0;
 const moving=new Set();
 function read(name){
   if(!buffers.has(name)){
     const url=embedded?.[name]??asset('audio/samples/'+name+'.ogg');
     const pending=fetch(url).then(r=>{
       if(!r.ok)throw Error(name);
       return r.arrayBuffer();
     }).then(b=>ctx.decodeAudioData(b)).catch(()=>null);
     buffers.set(name,pending);
   }
   return buffers.get(name);
 }
 function ready(key,seconds){
   const now=ctx.currentTime;
   if((gates.get(key)||0)>now)return false;
   gates.set(key,now+seconds);return true;
 }
 function route(pan,path,track){
   let target=bus;
   if(path?.echo&&ctx.createDelay){
     target=ctx.createGain();target.connect(bus);
     const tap=ctx.createDelay(),level=ctx.createGain();
     tap.delayTime.value=path.echo;level.gain.value=.16;
     target.connect(tap).connect(level).connect(bus);
   }
   if(path?.cutoff<15000){
     const filter=ctx.createBiquadFilter();filter.type="lowpass";
     filter.frequency.value=path.cutoff;filter.Q.value=-3;filter.connect(target);target=filter;
     if(track)track.filter=filter;
   }
   if((pan||track)&&ctx.createStereoPanner){
     const p=ctx.createStereoPanner();p.pan.value=clamp(pan,-1,1);p.connect(target);target=p;
     if(track)track.pan=p.pan;
   }
   if(track){
     const follow=ctx.createGain();follow.gain.value=path.initial;
     follow.connect(target);track.level=follow.gain;target=follow;
   }
   return target;
 }
 // Follow sustained sources after onset without restarting the recording.
 // Recompute once per source even when a call has several harmonics.
 function follow(resolve){
   const cache=new Map(),t=ctx.currentTime;
   for(const track of moving){
     const p=track.path;
     if(!cache.has(p))cache.set(p,resolve(p.source,p.range,p.reference));
     const next=cache.get(p);
     track.level.setTargetAtTime(next.gain,t,.05);
     if(!next.gain)continue;
     track.pan?.setTargetAtTime(clamp(next.pan+track.offset,-1,1),t,.055);
     track.filter?.frequency.setTargetAtTime(next.cutoff,t,.09);
   }
 }
 function voice(s,output,power,pan,start,duration,attack,release,path){
   const env=ctx.createGain(),end=start+duration;
   const track=path?.initial&&end-ctx.currentTime>.42?{path,offset:pan-path.pan}:null;
   if(track){power/=path.initial;moving.add(track)}
   env.gain.setValueAtTime(0,start);
   env.gain.linearRampToValueAtTime(power,start+Math.min(attack,duration*.35));
   env.gain.setValueAtTime(power,end-Math.min(release,duration*.6));
   env.gain.linearRampToValueAtTime(0,end);
   output.connect(env).connect(route(pan,path,track));
   voices++;s.onended=()=>{voices--;if(track)moving.delete(track)};
   s.stop(end+.005);
 }
 async function clip(key,power=1,rate=1,pan=0,wait=0,offset=0,length=Infinity,attack=.005,maxDelay=.65,path){
   if(!samples[key]||voices>=34||power<.001)return false;
   const list=samples[key],i=last[key]=((last[key]??-1)+1)%list.length;
   const t=ctx.currentTime,buffer=await read(list[i]);
   if(!buffer||ctx.currentTime-t>maxDelay||voices>=34||buffer.duration<=offset)return false;
   const s=ctx.createBufferSource(),start=Math.max(ctx.currentTime,t+wait);
   s.buffer=buffer;s.playbackRate.value=rate;
   const d=Math.min(length,(buffer.duration-offset)/rate);
   s.start(start,offset);
   voice(s,s,power*(level[key]||1),pan,start,d,attack,.055,path);
   return true;
 }
 // Each audible car owns a loop even if another uses the same recording.
 // Keep the most recent mix while the source decodes.
 function bed(key,volume,rate=1,pan=0,owner=key){
   let entry=loops.get(owner);
   if(volume<.001){
     if(!entry)return;
     loops.delete(owner);
     if(entry.s){
       entry.g.gain.setTargetAtTime(0,ctx.currentTime,.072);
       entry.s.stop(ctx.currentTime+.46);
     }
     return;
   }
   if(!entry){
     entry={};loops.set(owner,entry);
     read(samples[key][0]).then(buf=>{
       if(!buf||loops.get(owner)!==entry)return;
       const s=ctx.createBufferSource(),g=ctx.createGain();
       s.loop=true;s.buffer=buf;g.gain.value=0;
       if(ctx.createStereoPanner){
         entry.p=ctx.createStereoPanner();s.connect(g).connect(entry.p).connect(bus);
       }else s.connect(g).connect(bus);
       entry.s=s;entry.g=g;
       s.playbackRate.value=entry.rate;
       if(entry.p)entry.p.pan.value=entry.pan;
       s.start(0,owner===key?0:Math.random()*buf.duration);
       g.gain.setTargetAtTime(entry.volume,ctx.currentTime,.085);
     });
   }
   entry.volume=volume*(level[key]||1);entry.pan=clamp(pan,-1,1);entry.rate=rate;
   if(!entry.s)return;
   const t=ctx.currentTime;
   entry.g.gain.setTargetAtTime(entry.volume,t,owner===key?.21:.09);
   entry.p?.pan.setTargetAtTime(entry.pan,t,.09);
   entry.s.playbackRate.setTargetAtTime(rate,t,owner===key?.18:.092);
 }
 function tone(f,to,d,power,pan=0,wait=0,type='sine',attack=.012,q=1.7,path){
   if(voices>=38||power<.0001)return;
   const start=ctx.currentTime+wait,hiss=type==='noise';
   const s=hiss?ctx.createBufferSource():ctx.createOscillator();
   const out=hiss?ctx.createBiquadFilter():s;
   if(hiss){
     s.buffer=noise;s.loop=true;out.type='bandpass';out.Q.value=q;s.connect(out);
   }else s.type=type;
   out.frequency.setValueAtTime(clamp(f,20,16000),start);
   out.frequency.exponentialRampToValueAtTime(clamp(to,20,16000),start+d);
   if(hiss)s.start(start,Math.random()*noise.duration);else s.start(start);
   voice(s,out,power,pan,start,d,attack,d*.54,path);
 }
 return {clip,tone,bed,ready,follow,preload:key=>Promise.all(samples[key].map(read))};
}

export function preview(create=sampler,embedded){
 let ctx,bank;
 return ()=>{
   if(!globalThis.AudioContext)return;
   if(!ctx){
     ctx=new AudioContext();
     const master=ctx.createGain();master.gain.value=.48;
     master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
     const noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),a=noise.getChannelData(0);
     for(let i=0;i<a.length;i++)a[i]=2*Math.random()-1;
     bank=create(ctx,master,noise,embedded);
     document.addEventListener('visibilitychange',()=>{master.gain.setTargetAtTime(document.hidden?0:.48,ctx.currentTime,.04)});
   }
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
   return bank;
 };
}
