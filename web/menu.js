// Reuse the game's live controls and Cesium's own credit display.
export function gameMenu(pause){
  const $=id=>document.getElementById(id),panel=$('gameMenu'),toggle=$('menuButton');
  for(const [host,items] of [
    ['menuTitle',['header','#inventory']],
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
      $('spellnote').hidden=true;
    }
    panel.hidden=!on;toggle.setAttribute('aria-expanded',String(on));
    document.body.classList.toggle('in-menu',on);
    if(on)$('resume').focus({preventScroll:true});
    else document.activeElement?.blur();
  }
  toggle.onclick=()=>show(panel.hidden);
  $('resume').onclick=()=>show(false);
  panel.onclick=e=>{if(e.target===panel)show(false)};
  const choices=$('bossChoices'),boss=$('bossView');
  boss.onclick=()=>{
    choices.hidden=!choices.hidden;
    boss.setAttribute('aria-expanded',String(!choices.hidden));
    if(!choices.hidden)choices.scrollIntoView({block:'nearest'});
  };
  $('openMagic').onclick=()=>$('grimoire').click();
  $('writeMode').onclick=()=>$('aim').click();
  $('closeClimate').onclick=()=>$('weather').click();
  for(const id of ['grimoire','writeMode','weather','cloud','inspect','seaView','birdView','whaleEntry','mothEntry','pickWhale','pickMoth','pickRabbit','rabbitEntry','leaves','freeCamera','help','near','far','travelHere'])
    $(id).addEventListener('click',()=>show(false));
  return {get open(){return !panel.hidden},toggle:toggle.onclick};
}
