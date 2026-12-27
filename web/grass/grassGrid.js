export const CHUNK_SIZE = 16;
export const GRASS_SPACING = 0.24;
export const CELLS = Math.ceil(CHUNK_SIZE / GRASS_SPACING / 4) * 4;
export const CELL_SIZE = CHUNK_SIZE / CELLS;

// Shared by the original plant sampler and the settlement occupancy grid.
export function createGrassHash(seed = 187) {
    seed = Number(seed) >>> 0;
    return function hash(x, z, salt = 0) {
        let h = seed;
        h ^= Math.imul(x, 374761393);
        h ^= Math.imul(z, 668265263);
        h ^= Math.imul(salt, 1274126177);
        h = Math.imul(h ^ (h >>> 13), 1274126177);
        return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };
}
