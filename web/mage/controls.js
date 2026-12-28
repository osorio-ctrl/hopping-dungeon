// Independent pointer capture lets two thumbs steer and jump while the
// canvas handles the camera. Latch taps even between slow render frames.
export function controls(begin){
  const el=id=>document.getElementById(id);
  const stick=el('mageStick'),knob=stick.firstElementChild,run=el('sprint');
  const jump=el('jump'),dodge=el('dodge'),panel=el('movement');
  let dive=false,rise=false;
  let id,x=0,y=0,fast=false,leap=false,roll=false;
  function release(){
    id=undefined;x=y=0;knob.style.transform='';
  }
  function steer(e){
    if(e.pointerId!==id)return;
    const box=stick.getBoundingClientRect(),r=box.width*.335;
    const dx=e.clientX-box.left-box.width/2,dy=e.clientY-box.top-box.height/2;
    const length=Math.hypot(dx,dy),k=Math.min(1,r/(length||1));
    const f=Math.max(0,(Math.min(1,length/r)-.12)/.88)/(length||1);
    x=dx*f;y=-dy*f;
    knob.style.transform='translate('+dx*k+'px,'+dy*k+'px)';
  }
  stick.onpointerdown=e=>{
    if(id!==undefined||e.button!==0)return;
    e.preventDefault();begin();id=e.pointerId;stick.setPointerCapture(id);steer(e);
  };
  stick.onpointermove=steer;
  stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{
    if(e.pointerId===id)release();
  };
  function request(key){
    begin();
    if(key==='jump')leap=true;else roll=true;
  }
  for(const button of [jump,dodge]){
    button.onpointerdown=e=>{
      if(e.button)return;
      e.preventDefault();button.setPointerCapture(e.pointerId);
      if(button===dodge)dive=true;else rise=true;
      request(button.id);
    };
    button.onpointerup=button.onpointercancel=button.onlostpointercapture=()=>{
      if(button===dodge)dive=false;else rise=false;
    };
    button.onclick=e=>{if(!e.detail)request(button.id)};
  }
  run.onclick=()=>{fast=!fast;run.setAttribute('aria-pressed',fast);run.blur()};
  function reset(){
    release();dive=rise=leap=roll=fast=false;run.setAttribute('aria-pressed','false');
  }
  function display(on,body){
    if(on===panel.hidden){
      panel.hidden=!on;
      document.body.classList.toggle('playing',on);
      if(!on)reset();
    }
    if(!on)return;
    const water=body.swimming;
    if(water!==panel.classList.contains("swimming")){
      dodge.lastElementChild.textContent=water?'Bajar':'Esquivar';
      dodge.title=water?'Mantén para sumergirte (C)':'Esquivar hacia atrás (C)';
      jump.title=water?'Mantén para subir (Espacio)':'Saltar (Espacio)';
      jump.lastElementChild.textContent=water?'Subir':'Saltar';
      run.lastElementChild.textContent=water?'Rápido':'Correr';
      panel.classList.toggle('swimming',water);
    }
    jump.disabled=!water&&body.roll>0;
    dodge.disabled=!water&&(body.cooldown>0||body.lift>0);
  }
  function read(){
    const result={x,y,dive,rise,jump:leap,dodge:roll,run:fast};
    leap=roll=false;
    return result;
  }
  return {read,request,display,reset};
}
