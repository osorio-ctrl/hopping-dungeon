import {decodeTerrarium} from './dem-decode.js';

const canvas = new OffscreenCanvas(256, 256);
self.onmessage = async ({data: {id, blob}}) => {
  try {
    const heights = await decodeTerrarium(blob, () => canvas);
    self.postMessage({id, heights}, [heights.buffer]);
  } catch (error) {
    self.postMessage({id, error: String(error)});
  }
};
