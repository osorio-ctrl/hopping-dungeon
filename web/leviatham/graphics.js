// Cesium 1.127 skips the WebGL2 colour output declaration when it sees
// czm_out_FragColor. Both single-target OIT passes still write out_FragColor.
const repaired=new WeakSet();
export function repairTransparency(C){
  const proto=C?.ShaderSource?.prototype;
  if(C?.VERSION!=='1.127'||!proto||repaired.has(proto))return;
  const combine=proto.createCombinedFragmentShader;
  proto.createCombinedFragmentShader=function(context){
    const source=combine.call(this,context);
    if(!context.webgl2||!source.includes('czm_translucent_main')||
       !/\bout_FragColor\s*=/.test(source)||/\bout\s+(?:\w+\s+)?vec4\s+out_FragColor\b/.test(source))return source;
    return source.replace(/\bvec4\s+czm_out_FragColor\s*;/,
      'layout(location = 0) out vec4 out_FragColor;\n$&');
  };
  repaired.add(proto);
}

// The URL carries the retry flag across a fresh WebGL context. Keep the
// player's location and selected attack, even when entered via the menu.
export function attackRecovery(href,attack,zone){
  const url=new URL(href),q=url.searchParams;
  if(q.get('compat')==='1')return null;
  q.delete('colision');
  q.set('compat','1');
  q.set('leviatham','1');
  q.set('ataque',attack);
  q.set('entorno',zone);
  return url.href;
}

export function previewErrors({widget,boss,attack,zone,fail,navigate,href}){
  let restarting=false;
  return function onError(error,lost=false){
    if(restarting)return;
    const graphics=lost||/shader failed to compile|program failed to link/i.test(error.message);
    if(!graphics)return fail(error);
    if(!boss.previewing){
      const url=new URL(href());
      if(!boss.tracking&&url.searchParams.get('leviatham')!=='1')return fail(error);
      // The direct URL may fail before the first tick selects the attack.
      if(!boss.tracking&&url.searchParams.has('ataque')&&url.searchParams.get('compat')!=='1'){
        restarting=true;
        widget.useDefaultRenderLoop=false;
        navigate(attackRecovery(url.href,url.searchParams.get('ataque'),url.searchParams.get('entorno')||'actual'));
        return;
      }
      // Retry a failed shader with conventional alpha blending before
      // leaving the playable world. A lost device cannot keep rendering.
      const retry=!lost&&url.searchParams.get('compat')!=='1';
      if(boss.tracking)url.searchParams.delete('ataque');
      url.searchParams.delete('colision');
      url.searchParams.set('leviatham','1');
      url.searchParams.set(retry?'compat':'cpu','1');
      restarting=true;
      widget.useDefaultRenderLoop=false;
      navigate(url.href);
      return;
    }
    const retry=attackRecovery(href(),attack.value,zone.value);
    if(retry){
      restarting=true;
      console.warn('Leviathan',attack.value,error);
      widget.useDefaultRenderLoop=false;
      navigate(retry);
      return;
    }
    fail(new Error(lost?'Se perdió la conexión con la GPU durante el ataque.':
      'Falló el efecto de '+attack.selectedOptions[0].textContent+'. '+error.message),true);
  };
}

// A context refused during a GPU restart can become available again. Use
// the widget's actual canvas for each attempt, without a second probe context.
export class WorldContextError extends Error {}
export async function openWorld(create,cleanup,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))){
  for(const [ms,power] of [[0,'high-performance'],[450,'default'],[1500,'default']]){
    if(ms)await wait(ms);
    try{
      return create(power);
    }catch(error){
      if(!/browser supports WebGL, but initialization failed|browser does not support WebGL|failed to create (?:a )?WebGL2? context/i.test(error.message))throw error;
      cleanup();
      if(ms===1500)throw new WorldContextError('El navegador no pudo iniciar WebGL 2 tras tres intentos.',{cause:error});
    }
  }
}
