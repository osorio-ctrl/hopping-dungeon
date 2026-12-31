import {beltIcon,highlight,sideRail} from './toolbelt.js';
const choices=[
 ['plain','Normal','#ffe3a0','M5 27 26 6m-9 1 10-2-2 10M5 21v6h6'],
 ['blast','Explosiva','#ff8969','M3 29 16 16M6 22v4h4M21 3v5l6-1-3 6 5 3-7 1 1 6-6-5-6 2 2-7-5-3 8-1z'],
 ['fire','Fuego','#ffb245','M4 28 16 16M4 22v6h6M13 18C5 10 19 10 18 2c6 3 4 10 7 8l2-3c4 11-3 17-11 13l5-7-8 5Z'],
 ['seek','Guiada','#8fffee','M3 27Q19 30 20 11m-5 2 5-7 4 8M10 9a10 10 0 1 1 14 12M20 2v4m6 4h5M9 10h4'],
 ['taser','Táser','#7cdcff','M3 29 12 20m-8 0v8h8M21 2 9 16h9l-3 13 14-18h-9z'],
 ['rope','Cuerda','#f4d09f','M4 28 26 6m-9 1 10-2-2 10M9 22c-6-5-8 9 5 6s5-16-1-13-4 9 3 8 6-8 0-10']
];
export const arrowColors=Object.fromEntries(choices.map(([id,,color])=>[id,parseInt(color.slice(1),16)]));
export function quiver(tool,command,input){
 const box=document.createElement('div'),rail=document.createElement('div'),label=document.createElement('span'),help=document.createElement('div');
 const glyphs={
   rope:'M5 24 24 5m-11 0h11v11M8 11C-3 25 8 35 21 24l-6-6',
   pin:'M18 3 5 18h10l-1 11 13-16H17Z',
   cancel:'M7 7 25 25M7 25 25 7',jump:'M6 25 16 15 26 25M6 15 16 5 26 15',
   q:'M21 6 11 16 21 26',e:'M11 6 21 16 11 26'
 };
 box.className='hd-quiver hd-icons side';box.role='toolbar';box.ariaLabel='Tipo de flecha';
 help.oncontextmenu=e=>e.preventDefault();
 help.className='hd-lines';box.hidden=help.hidden=true;
 box.append(rail,label);document.body.append(box,help);
 let index=0,mode;
 function select(i){
   index=((i%choices.length)+choices.length)%choices.length;
   const [type,name]=choices[index];tool.ammo=type;
   highlight(rail,index,true);label.textContent=name;
 }
 choices.forEach(([type,name,,path],i)=>{
   const b=document.createElement('button');b.title=name;b.ariaLabel=name;b.dataset.ammo=type;
   b.innerHTML=beltIcon('<path d="'+path+'"/>');
   b.onclick=()=>select(i);
   rail.append(b);
 });
 select(0);
 sideRail(box,rail,n=>select(index+n));
 function show(visible,x,y,next,posture){
   box.hidden=!visible||tool.id!=='bow';
   box.classList.toggle('saddle',!!tool.air);
   if(tool.air){box.style.left='';box.style.top=''}
   else if(!box.hidden){
     box.style.left=Math.max(0,Math.min(innerWidth-124,x+Math.min(133,innerWidth*.18)))+'px';
     box.style.top=Math.max(97,Math.min(innerHeight-97,y))+'px';
   }
   const screen=next==='cross'?posture||'balance':next;
   if(mode===screen)return;
   mode=screen;help.replaceChildren();help.hidden=!mode||mode==='bridge';
   if(help.hidden)return;
   const jump=['jump','Saltar','Espacio'];
   const pose={balance:'Equilibrio',crawl:'A ras de cuerda',hang:'Colgado'}[mode];
   const cancel=['cancel','Cancelar','Clic derecho'];
   const actions=pose?[['q','Q'],[null,pose],['e','E'],[null,'Girar','A/D'],jump]:
     mode==='taser'?[['pin','Descarga','Clic'],jump]:
     mode==='reel'?[cancel,jump]:[['rope','Arrastrarte','Clic'],cancel,jump];
   for(const [key,text,hint] of actions){
     const b=document.createElement(key?'button':'span');
     const cue=(path,caption,shortcut)=>(path?beltIcon('<path d="'+path+'"/>'):'')+
       '<span>'+caption+(shortcut?'<small>'+shortcut+'</small>':'')+'</span>';
     b.innerHTML=cue(glyphs[key],text,hint);
     if(key==='rope')b.innerHTML+=cue('M16 3a4 4 0 1 0 .01 8A4 4 0 1 0 16 3M16 11v17M9 15h14M4 19q2 9 12 9t12-9M4 23v-4h4m16 0h4v4','Anclar','Mantén pulsado');
     if(key==='rope'){
       b.onpointerdown=input.down;b.onpointerup=input.up;b.onpointermove=input.move;
       b.onlostpointercapture=b.onpointercancel=input.lost;
       b.onclick=e=>{if(!e.detail&&next==='held')command('reel')};
     }else if(key){
       b.onclick=()=>command(key);
       if(key==='cancel')b.onpointerdown=e=>{if(e.button===2)input.down(e)};
     }
     help.append(b);
   }
 }
 return {show,select};
}
