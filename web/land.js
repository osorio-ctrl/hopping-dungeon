// The palette encodes the climate of a whole 0.1° cell. Never assign ocean
// paint to a dry fragment. Elevation, normal and latitude resolve the local
// rock, snow and beach in the shader. Alpha carries smooth grass suitability.
export function landPixels(rgba,data,width=3600,height=1800){
  for(let y=0;y<height;y++){
    const polar=Math.abs(1-2*(y+.5)/height);
    for(let x=0;x<width;x++){
      const i=4*(y*width+x),id=data[i+2];
      let r=rgba[i],g=rgba[i+1],b=rgba[i+2],cover=255;
      if(id===0){
        r=102;g=141;b=87;
      }else if(id===4||id===5){
        // Avoid baking winter satellite shadows into the light on real ridges.
        const value=(r+g+b)/3;
        r=70+.18*value;g=98+.20*value;b=63+.14*value;
        if(id===5&&polar>.70)cover=0;
      }else if(id===3){
        cover=0;
      }
      rgba[i]=r;rgba[i+1]=g;rgba[i+2]=b;rgba[i+3]=cover;
    }
  }
  return rgba;
}
