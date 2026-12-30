// Same origin for the embedded bestiary, standalone viewer and Cesium.
const key='hopping.leviatham.london.v1',listeners=new Set();
export let townEnabled=true;
function restore(){
 try{townEnabled=localStorage.getItem(key)!=='off'}catch{}
}
function apply(on){
 if(townEnabled===on)return;
 townEnabled=on;
 for(const update of listeners)update(on);
}
export function setTown(on){
 apply(!!on);
 try{localStorage.setItem(key,on?'on':'off')}catch{}
 if(typeof window!=='undefined'&&parent!==window)parent.postMessage({leviathamTown:!!on},location.origin);
}
export function watchTown(fn){listeners.add(fn);fn(townEnabled);return ()=>listeners.delete(fn)}
if(typeof window!=='undefined'){
 restore();
 window.addEventListener('storage',e=>{if(e.key===key||e.key===null)apply(e.newValue!=='off')});
 window.addEventListener('message',e=>{
   if(e.origin===location.origin&&typeof e.data?.leviathamTown==='boolean'&&
     [...document.querySelectorAll('iframe')].some(f=>f.contentWindow===e.source))apply(e.data.leviathamTown);
 });
}
