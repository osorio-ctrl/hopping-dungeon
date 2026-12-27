const mix = (a,b,t) => a+(b-a)*t;
export function measuredBand(classes,slope,index) {
  let i=0;
  while(i<classes.length-2 && slope>=classes[i+1].minGrade)i++;
  const a=classes[i],b=classes[i+1];
  const t=Math.max(0,Math.min(1,(slope-a.minGrade)/(b.minGrade-a.minGrade)));
  return [mix(a.bands[index][0],b.bands[index][0],t),mix(a.bands[index][1],b.bands[index][1],t)];
}

export function lithicBands(profile, spacing, smooth) {
  return profile.wavelengths.map((wave,index)=>({
    wave,index,fade:1-smooth(wave/6,wave/3,spacing)
  })).filter(band=>band.fade>.001);
}

// Convert detrended LiDAR statistics to a signed, directional displacement.
// Statistics describe scale and anisotropy; the field has its own spatial seed.
export function lithicOffset(profile,bands,noise,smooth,point,fallLine,slope,seed) {
  if (!bands.length) return 0;
  const [x,y,z]=point,[dx,dy,dz]=fallLine;
  const classes=profile.classes;
  const exposure=smooth(.11,.64,slope);
  const geology=.68+.64*noise(x,y,z,620,seed^0x624231);
  let displacement=0;
  for(const {wave,index,fade} of bands) {
    const [parallel,perpendicular]=measuredBand(classes,slope,index);
    const elongation=Math.max(.5,Math.min(1.65,perpendicular/Math.max(.08,parallel)));
    const shift=wave*(.16+.32*elongation)*exposure;
    const nseed=seed^Math.imul(index+23,0x51f2d);
    // A locally stretched field. Same-side samples round the top of a rib,
    // while the nonlinearity narrows its adjacent recess.
    const v=(noise(x-dx*shift,y-dy*shift,z-dz*shift,wave,nseed)+
      2*noise(x,y,z,wave,nseed)+
      noise(x+dx*shift,y+dy*shift,z+dz*shift,wave,nseed))*.25;
    const curved=2*v-1;
    const incision=(1-Math.abs(curved))**7;
    const section=curved-exposure*.46*(incision-.32);
    displacement+=section*(parallel+perpendicular)*2.8*fade;
  }
  return displacement*geology*(.13+.87*exposure);
}
