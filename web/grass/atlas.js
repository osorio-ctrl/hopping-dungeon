// Beyond the Last Dawn · original silhouette extraction and packing.
import {asset} from '../assets.js';
function smoothstep(x,a,b){
    const t=Math.min(1,Math.max(0,(x-a)/(b-a)));
    return t*t*(3-2*t);
}
export async function createGrassTextures() {

    const TILE_SIZE = 256;
    const TILE_COUNT = 4;
    const PADDING = 8;

    const INNER_SIZE = TILE_SIZE - PADDING * 2;

    const image = new Image();
    image.src = asset('grass/grass-atlas.png');
    await image.decode();

    // SOURCE IMAGE
    // ==========================================

    const sourceCanvas = document.createElement('canvas');

    sourceCanvas.width = image.width;
    sourceCanvas.height = image.height;

    const sourceContext = sourceCanvas.getContext(
        '2d',
        { willReadFrequently: true }
    );

    sourceContext.drawImage(image, 0, 0);

    // ==========================================
    // CREATE HIGH RESOLUTION ATLAS
    // ==========================================

    const atlasCanvas = document.createElement('canvas');

    atlasCanvas.width = TILE_SIZE * TILE_COUNT;
    atlasCanvas.height = TILE_SIZE;

    const atlasContext = atlasCanvas.getContext(
        '2d',
        { willReadFrequently: true }
    );

    atlasContext.clearRect(
        0,
        0,
        atlasCanvas.width,
        atlasCanvas.height
    );

    atlasContext.imageSmoothingEnabled = true;
    atlasContext.imageSmoothingQuality = 'high';

    // ==========================================
    // EXTRACT AND CLEAN EACH PLANT
    // ==========================================

    function extractPlant(index) {

        const startX = Math.floor(
            image.width * index / 3
        );

        const endX = Math.floor(
            image.width * (index + 1) / 3
        );

        const width = endX - startX;
        const height = image.height;

        const source = sourceContext.getImageData(
            startX,
            0,
            width,
            height
        );

        const pixels = source.data;

        // Identify the main silhouette

        let minX = width;
        let minY = height;

        let maxX = -1;
        let maxY = -1;

        const core = new Uint8Array(width * height);

        for (let i = 0; i < core.length; i++) {

            core[i] = pixels[i * 4 + 3] >= 180
                ? 1
                : 0;
        }

        // Remove disconnected particles and artifacts.
        // Keep the largest connected silhouette.

        const visited = new Uint8Array(core.length);
        const queue = new Int32Array(core.length);

        let largest = [];

        for (let start = 0; start < core.length; start++) {

            if (!core[start] || visited[start]) {
                continue;
            }

            let head = 0;
            let tail = 1;

            queue[0] = start;
            visited[start] = 1;

            while (head < tail) {

                const current = queue[head++];

                const x = current % width;
                const y = Math.floor(current / width);

                for (let dy = -1; dy <= 1; dy++) {

                    for (let dx = -1; dx <= 1; dx++) {

                        if (dx === 0 && dy === 0) {
                            continue;
                        }

                        const nx = x + dx;
                        const ny = y + dy;

                        if (
                            nx < 0 || nx >= width ||
                            ny < 0 || ny >= height
                        ) continue;

                        const next = ny * width + nx;

                        if (
                            !core[next] ||
                            visited[next]
                        ) continue;

                        visited[next] = 1;

                        queue[tail++] = next;
                    }
                }
            }

            if (tail > largest.length) {

                largest = queue.slice(0, tail);
            }
        }

        if (largest.length === 0) {

            throw new Error(
                `No grass silhouette found in tile ${index}`
            );
        }

        const mainMask = new Uint8Array(core.length);

        for (const i of largest) {

            mainMask[i] = 1;

            const x = i % width;
            const y = Math.floor(i / width);

            minX = Math.min(minX, x);
            minY = Math.min(minY, y);

            maxX = Math.max(maxX, x);
            maxY = Math.max(maxY, y);
        }

        // Preserve anti-aliased edge pixels

        const cleanCanvas = document.createElement('canvas');

        cleanCanvas.width = width;
        cleanCanvas.height = height;

        const cleanContext = cleanCanvas.getContext('2d');

        const cleanImage = cleanContext.createImageData(
            width,
            height
        );

        const output = cleanImage.data;

        for (let y = 0; y < height; y++) {

            for (let x = 0; x < width; x++) {

                const i = y * width + x;
                const p = i * 4;

                let connected = mainMask[i] === 1;

                // Retain soft edges adjacent to the plant

                if (!connected) {

                    for (let dy = -1; dy <= 1; dy++) {

                        for (let dx = -1; dx <= 1; dx++) {

                            const nx = x + dx;
                            const ny = y + dy;

                            if (
                                nx < 0 || nx >= width ||
                                ny < 0 || ny >= height
                            ) continue;

                            if (mainMask[ny * width + nx]) {

                                connected = true;
                            }
                        }
                    }
                }

                // Always use white RGB.
                // This removes baked dark colors.

                output[p] = 255;
                output[p + 1] = 255;
                output[p + 2] = 255;

                if (!connected) {

                    output[p + 3] = 0;

                    continue;
                }

                const alpha = pixels[p + 3] / 255;

                // Suppress weak transparent artifacts
                // without destroying the smooth edges.

                const cleanAlpha = smoothstep(
                    alpha,
                    0.22,
                    0.88
                );

                output[p + 3] = Math.round(
                    cleanAlpha * 255
                );
            }
        }

        cleanContext.putImageData(
            cleanImage,
            0,
            0
        );

        // ======================================
        // FIND THE ROOT OF THE PLANT
        // ======================================

        const plantHeight = maxY - minY + 1;

        const rootStartY = Math.max(
            minY,
            maxY - Math.ceil(plantHeight * 0.045)
        );

        let rootSum = 0;
        let rootCount = 0;

        for (let y = rootStartY; y <= maxY; y++) {

            for (let x = minX; x <= maxX; x++) {

                if (mainMask[y * width + x]) {

                    rootSum += x;
                    rootCount++;
                }
            }
        }

        const rootX = rootCount > 0

            ? rootSum / rootCount

            : (minX + maxX) / 2;

        // Add a small border around the silhouette

        minX = Math.max(0, minX - 3);
        minY = Math.max(0, minY - 3);

        maxX = Math.min(width - 1, maxX + 3);
        maxY = Math.min(height - 1, maxY + 3);

        const cropWidth = maxX - minX + 1;
        const cropHeight = maxY - minY + 1;

        // Preserve the original proportions.
        // Keep the root at the center of the tile.

        const leftExtent = rootX - minX;
        const rightExtent = maxX - rootX;

        const maximumExtent = Math.max(
            leftExtent,
            rightExtent,
            1
        );

        const scale = Math.min(

            INNER_SIZE / cropHeight,

            (INNER_SIZE / 2) / maximumExtent
        );

        const drawWidth = cropWidth * scale;
        const drawHeight = cropHeight * scale;

        const tileCenterX =
            index * TILE_SIZE + TILE_SIZE / 2;

        const drawX =
            tileCenterX - leftExtent * scale;

        const drawY =
            TILE_SIZE - PADDING - drawHeight;

        // Draw cleaned and smoothly rescaled sprite

        atlasContext.drawImage(

            cleanCanvas,

            minX,
            minY,
            cropWidth,
            cropHeight,

            drawX,
            drawY,
            drawWidth,
            drawHeight
        );

        console.log(
            `[Grass] Plant ${index + 1} extracted`
        );
    }

    extractPlant(0);
    extractPlant(1);
    extractPlant(2);

    // ==========================================
    // REMOVE DARK TRANSPARENT RGB
    // ==========================================

    const atlasImage = atlasContext.getImageData(

        0,
        0,

        atlasCanvas.width,
        atlasCanvas.height
    );

    const atlasPixels = new Uint8Array(
        atlasCanvas.width * atlasCanvas.height * 4
    );

    // DataTexture uses bottom-to-top UV coordinates.

    for (let y = 0; y < atlasCanvas.height; y++) {

        const sourceY = atlasCanvas.height - 1 - y;

        for (let x = 0; x < atlasCanvas.width; x++) {

            const sourceIndex = (
                sourceY * atlasCanvas.width + x
            ) * 4;

            const targetIndex = (
                y * atlasCanvas.width + x
            ) * 4;

            // Even fully transparent pixels are white.
            // This prevents dark mipmap halos.

            atlasPixels[targetIndex] = 255;

            atlasPixels[targetIndex + 1] = 255;

            atlasPixels[targetIndex + 2] = 255;

            atlasPixels[targetIndex + 3] =
                atlasImage.data[sourceIndex + 3];
        }
    }

    // ==========================================
    return {pixels:atlasPixels,width:atlasCanvas.width,height:atlasCanvas.height};
}
