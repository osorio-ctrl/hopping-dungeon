// Reuse the game's live controls and Cesium's own credit display.
export function gameMenu(pause){
  const $=id=>document.getElementById(id),panel=$('gameMenu'),toggle=$('menuButton');
  for(const [host,items] of [
    ['menuTitle',['header']],
    ['worldTools',['#weather','#cloud','#meadow','#grid','#spin','#help']],
    ['cameraTools',['#freeCamera','#tilt','#plus','#minus']],
    ['mapTools',['.travel','#stats']],
    ['characterTools',['#mageTools']]
  ])for(const selector of items)$(host).append(document.querySelector(selector));
  document.querySelector('.tools').remove();
  document.querySelector('.zoom').remove();
  function show(on){
    if(on){
      pause();
      if(!$('skyPanel').hidden)$('closeSky').click();
      if(document.body.classList.contains('clean'))$('restoreSky').click();
    }
    panel.hidden=!on;toggle.setAttribute('aria-expanded',String(on));
    document.body.classList.toggle('in-menu',on);
    if(on)$('resume').focus({preventScroll:true});
    else document.activeElement?.blur();
  }
  const toggleDev=()=>{
    if(panel.hidden)panel.dataset.page='dev';
    show(panel.hidden);
  };
  toggle.onclick=toggleDev;
  $('resume').onclick=()=>show(false);
  panel.onclick=e=>{if(e.target===panel)show(false)};
  const choices=$('bossChoices'),boss=$('bossView');
  boss.onclick=()=>{
    choices.hidden=!choices.hidden;
    boss.setAttribute('aria-expanded',String(!choices.hidden));
    if(!choices.hidden)choices.scrollIntoView({block:'nearest'});
  };
  $('closeClimate').onclick=()=>$('weather').click();
  for(const id of ['weather','cloud','inspect','seaView','birdView','whaleEntry','mothEntry','pickWhale','pickMoth','pickRabbit','rabbitEntry','leaves','freeCamera','help','near','far','travelHere'])
    $(id).addEventListener('click',()=>show(false));
  return {
    get open(){return !panel.hidden},
    get dev(){return panel.dataset.page==='dev'&&!panel.hidden},
    show,toggle:toggleDev
  };
}
