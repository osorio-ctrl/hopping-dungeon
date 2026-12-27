// Both the HTTP build and the self-contained build use the same resource names.
export const asset = name => globalThis.HD_FILES?.[name] ?? './'+name;
export const workerURL = name => globalThis.HD_WORKERS?.[name] ?? './terrain/'+name;
export async function bytes(name){
  const response=await fetch(asset(name));
  if(!response.ok)throw Error(name+' HTTP '+response.status);
  return response.arrayBuffer();
}
