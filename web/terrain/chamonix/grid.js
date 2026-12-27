export function decodeHeightGrid(meta, buffer) {
  if (buffer.byteLength !== meta.width * meta.height * 2) throw Error('Tamaño del DEM inválido');
  const data = new DataView(buffer);
  return Float32Array.from({length:meta.width*meta.height}, (_,i) => data.getUint16(i*2,true)*meta.scale+meta.offset);
}

export function gridVertex(meta, row, col, elevation) {
  const u = (col + 0.5) / meta.width;
  const v = (row + 0.5) / meta.height;
  return {
    x:(u-0.5)*(meta.bbox[2]-meta.bbox[0]),
    y:elevation-1400,
    z:(v-0.5)*(meta.bbox[3]-meta.bbox[1]),
    u, v:1-v
  };
}
