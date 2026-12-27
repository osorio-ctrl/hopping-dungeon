export async function decodeTerrarium(blob, makeCanvas) {
  const bitmap = await createImageBitmap(blob, {colorSpaceConversion: 'none', premultiplyAlpha: 'none'});
  try {
    if (bitmap.width !== 256 || bitmap.height !== 256) throw Error('Tamaño DEM inválido');
    const context = makeCanvas().getContext('2d', {willReadFrequently: true});
    context.drawImage(bitmap, 0, 0);
    const rgba = context.getImageData(0, 0, 256, 256).data;
    const heights = new Float32Array(65536);
    for (let i = 0; i < heights.length; ++i) {
      const j = i * 4;
      heights[i] = rgba[j] * 256 + rgba[j + 1] + rgba[j + 2] / 256 - 32768;
    }
    return heights;
  } finally {
    bitmap.close();
  }
}
