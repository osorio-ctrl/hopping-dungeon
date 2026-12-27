// Beyond the Last Dawn · original periodic noise fields for the Cesium adapter.
const lerp=(a,b,t)=>a*(1-t)+b*t;
import { createGrassHash } from './grassGrid.js';

export function createGrassNoise(seed = 187) {

    const hash = createGrassHash(seed);

    function noise(x, z, salt = 0, period = 0) {

        const ix = Math.floor(x);
        const iz = Math.floor(z);

        let tx = x - ix;
        let tz = z - iz;

        tx = tx * tx * (3 - 2 * tx);
        tz = tz * tz * (3 - 2 * tz);

        function value(px, pz) {

            if (period > 0) {

                px = ((px % period) + period) % period;

                pz = ((pz % period) + period) % period;
            }

            return hash(px, pz, salt);
        }

        const a = value(ix, iz);

        const b = value(ix + 1, iz);

        const c = value(ix, iz + 1);

        const d = value(ix + 1, iz + 1);

        return lerp(

            lerp(a, b, tx),

            lerp(c, d, tx),

            tz
        );
    }

    // Periodic GPU noise texture

    const resolution = 128;

    const pixels = new Uint8Array(
        resolution * resolution * 4
    );

    for (let z = 0; z < resolution; z++) {

        for (let x = 0; x < resolution; x++) {

            const u = x / resolution;
            const v = z / resolution;

            const wind =

                noise(u * 4, v * 4, 1, 4) * 0.65 +

                noise(u * 8, v * 8, 2, 8) * 0.25 +

                noise(u * 16, v * 16, 3, 16) * 0.10;

            const clouds =

                noise(u * 4, v * 4, 17, 4) * 0.75 +

                noise(u * 8, v * 8, 18, 8) * 0.25;

            const detail =

                noise(u * 8, v * 8, 31, 8) * 0.60 +

                noise(u * 16, v * 16, 32, 16) * 0.40;

            const i =
                (z * resolution + x) * 4;

            pixels[i] = Math.round(wind * 255);

            pixels[i + 1] = Math.round(clouds * 255);

            pixels[i + 2] = Math.round(detail * 255);

            pixels[i + 3] = 255;
        }
    }

    return {pixels,resolution,hash,sample:noise};
}
