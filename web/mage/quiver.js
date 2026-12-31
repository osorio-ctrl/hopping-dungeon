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
 const css=document.createElement('style');
 css.textContent=`
 .hd-lines{position:fixed;z-index:15;touch-action:none;user-select:none;display:flex;align-items:center;font:600 12px system-ui;color:white;text-shadow:0 1px 4px #0b111d}
 .hd-lines[hidden]{display:none}
 .hd-lines button{all:unset;cursor:pointer;display:grid;place-items:center}
 .hd-lines{left:50%;bottom:12%;transform:translateX(-50%);justify-content:center;gap:5px;width:max-content;max-width:94vw;flex-wrap:wrap}
 .hd-lines button{padding:6px 9px;border-radius:8px;background:#101927b8;box-shadow:inset 0 0 0 1px #fff3}
 .hd-lines span{padding:6px;background:#101927ac;border-radius:6px}
 .hd-lines button:hover,.hd-lines button:focus-visible{background:#485164}
 `;
 document.head.append(css);
 box.className='hd-quiver hd-icons side';box.role='toolbar';box.ariaLabel='Tipo de flecha';
 help.oncontextmenu=e=>e.preventDefault();
 help.className='hd-lines';box.hidden=help.hidden=true;
 box.append(rail,label);document.body.append(box,help);
 let index=0,mode;
 function select(i){
   index=(i+choices.length)%choices.length;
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
   if(!box.hidden){
     box.style.left=Math.max(0,Math.min(innerWidth-124,x+Math.min(133,innerWidth*.18)))+'px';
     box.style.top=Math.max(97,Math.min(innerHeight-97,y))+'px';
   }
   const screen=next==='cross'?posture||'balance':next;
   if(mode===screen)return;
   mode=screen;help.replaceChildren();help.hidden=!mode||mode==='bridge';
   if(help.hidden)return;
   const jump=['jump','Espacio · Saltar'];
   const pose={balance:'Equilibrio',crawl:'A ras de cuerda',hang:'Colgado'}[mode];
   const actions=pose?[['q','Q  ‹'],[null,pose],['e','›  E'],[null,'A/D · Girar'],jump]:
     mode==='taser'?[['pin','Clic · Descarga'],jump]:
     mode==='reel'?[['cancel','Clic derecho · Cancelar'],jump]:
     [['rope','Clic · Arrastrarte  /  Mantén · Anclar'],['cancel','Clic derecho · Cancelar'],jump];
   for(const [key,text] of actions){
     const b=document.createElement(key?'button':'span');b.textContent=text;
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
