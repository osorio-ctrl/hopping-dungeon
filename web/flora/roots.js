export function uprooted(field,q,surface){
  const dz=field.delta(q);
  if(dz<-.09)return true;
  return !!field.caves?.locate(q,surface+dz)?.cell.open;
}
