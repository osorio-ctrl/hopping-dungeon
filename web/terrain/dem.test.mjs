import test from 'node:test';
import assert from 'node:assert/strict';
import { bbox, globeGrid, readGrid, sourceZoomForLevel } from './dem.js';

test('globe elevations are measured values, with optional ocean floor', () => {
  const values = Float32Array.of(-28, 0, 1850, 4790);
  assert.deepEqual([...globeGrid({values})], [0, 0, 1850, 4790]);
  assert.deepEqual([...globeGrid({values}, true)], [...values]);
});

test('resampled neighboring geographic tiles share exact edge heights', async () => {
  const tiles = new Map();
  const getPixels = async (z, x, y) => {
    const key = [z, x, y].join('/');
    if (!tiles.has(key)) {
      tiles.set(key, Float32Array.from({length: 256 * 256}, (_, i) => {
        const u = x * 256 + i % 256;
        const v = y * 256 + Math.floor(i / 256);
        return 1600 + Math.sin(u / 11) * Math.cos(v / 17) * 940;
      }));
    }
    return tiles.get(key);
  };
  const z = 9, x = 531, y = 125, source = sourceZoomForLevel(z);
  const [west, east, south] = await Promise.all([
    readGrid(bbox(z, x, y), source, 65, getPixels),
    readGrid(bbox(z, x+1, y), source, 65, getPixels),
    readGrid(bbox(z, x, y+1), source, 65, getPixels),
  ]);
  for (let i = 0; i < 65; i++) {
    assert.equal(west[i * 65 + 64], east[i * 65]);
    assert.equal(west[64 * 65 + i], south[i]);
  }
  assert.ok(Math.max(...west) - Math.min(...west) > 1200);
});
