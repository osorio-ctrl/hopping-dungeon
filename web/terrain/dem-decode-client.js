import {workerURL} from '../assets.js';
import {decodeTerrarium} from './dem-decode.js';

let worker, disabled = false, sequence = 0;
const jobs = new Map();

function mainThread(blob) {
  return decodeTerrarium(blob, () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    return canvas;
  });
}

function fallback() {
  worker?.terminate();
  worker = null;
  disabled = true;
  for (const job of jobs.values()) mainThread(job.blob).then(job.resolve, job.reject);
  jobs.clear();
}

export function decodeDEM(blob) {
  if (disabled || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return mainThread(blob);
  if (!worker) {
    try {
      worker = new Worker(workerURL('dem-decode-worker.js'), {type: 'module'});
      worker.onmessage = ({data}) => {
        const job = jobs.get(data.id);
        if (!job) return;
        jobs.delete(data.id);
        if (data.error) mainThread(job.blob).then(job.resolve, job.reject);
        else job.resolve(data.heights);
      };
      worker.onerror = fallback;
      worker.onmessageerror = fallback;
    } catch {
      fallback();
      return mainThread(blob);
    }
  }
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    jobs.set(id, {resolve, reject, blob});
    try {worker.postMessage({id, blob});}
    catch {fallback();}
  });
}
