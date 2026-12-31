// The first world retains the original unprefixed keys. Capture the slot
// once, so pagehide always flushes the old world into its own storage.
const slots='hd.worlds.v1';
export function worlds(){
 try{
   const data=JSON.parse(localStorage.getItem(slots));
   if(Number.isSafeInteger(data?.count)&&data.count>0&&Number.isInteger(data.active)&&data.active>=0&&data.active<data.count)return data;
 }catch{}
 return {active:0,count:1};
}
export const current=worlds().active;
export function chooseWorld(index){
 const data=worlds();
 if(index==null)index=data.count++;
 if(!Number.isInteger(index)||index<0||index>=data.count)return false;
 try{localStorage.setItem(slots,JSON.stringify({...data,active:index}));return true}catch{return false}
}
export const scope=(key,id=current)=>id?'hd.world.'+id+'.'+key:key;
export function gameStore(){
 const s=globalThis.localStorage;
 if(!s||!current)return s;
 return {
   getItem:key=>s.getItem(scope(key)),setItem:(key,v)=>s.setItem(scope(key),v),
   removeItem:key=>s.removeItem(scope(key))
 };
}
export function resumePoint(storage){
 try{
   const p=JSON.parse(storage?.getItem('hd.lastPlace'));
   if(Number.isFinite(p?.lon)&&Math.abs(p.lon)<=180&&Number.isFinite(p.lat)&&Math.abs(p.lat)<90)return {lon:p.lon,lat:p.lat};
 }catch{}
 return {};
}
