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
