// Premultiplied surface + emission. Only the nearest shell is blended,
// so neither overlapping voxels nor the internal organs multiply the glow.
export const ghostLight=`
vec4 ghostSurface(vec4 skin,float rim,float pulse,float submerged){
 float veil=skin.a*(.88+.34*rim);
 vec3 glow=mix(vec3(.05,.91,.97),vec3(.53,1.,.93),rim);
 float flux=(.84+.18*pulse)*(.49+.88*rim+.35*submerged);
 return vec4(skin.rgb*veil*.73+glow*skin.a*flux,min(.85,veil));
}
`;
