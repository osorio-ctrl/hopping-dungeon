// Same diagonal and miter offsets as the two top triangles in landMaterial.
export function spanRatio(along,lateral,start,end,left,right,lo,hi){
 const a=start+left*lateral,b=end+right*lateral;
 if(along<a-.00001||along>b+.00001)return;
 const f=(lateral-lo)/(hi-lo),far=end-start+(right-left)*hi;
 return along<a+far*f?(along-a)/far:1-(b-along)/(end-start+(right-left)*lo);
}
