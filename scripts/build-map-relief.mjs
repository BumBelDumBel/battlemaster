/**
 * Builds the relief of the physical map from Natural Earth, which is in the public domain. Only needed if it
 * should change, as the result is part of the repository.
 *
 * Usage: node scripts/build-map-relief.mjs [HYP_LR_SR_W.tif]
 * The picture is in https://naciscdn.org/naturalearth/10m/raster/HYP_LR_SR_W.zip
 */
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

/** In pixels, with the whole world in a single tile at zoom 0. */
const TILE = 512;
const MAX_ZOOM = 5;
const QUALITY = 72;

const [source] = process.argv.slice(2);
if (!source) throw new Error('The path of HYP_LR_SR_W.tif is missing');
const target = fileURLToPath(new URL('../src/presentation/widgets/WorldMap/relief.tiles', import.meta.url));

/** Converts the picture, in which all degrees are equally high, to the projection of the map. */
async function project(size) {
    const height = size / 2;
    const { data } = await sharp(source, { limitInputPixels: false })
        .removeAlpha()
        .resize(size, height, { fit: 'fill' })
        .raw()
        .toBuffer({ resolveWithObject: true });
    const rowLength = size * 3;
    const result = Buffer.allocUnsafe(rowLength * size);
    for (let y = 0; y < size; y++) {
        const latitude = Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 0.5)) / size)));
        const row = Math.min(Math.max((0.5 - latitude / Math.PI) * height - 0.5, 0), height - 1);
        const upper = Math.floor(row);
        const share = row - upper;
        const a = upper * rowLength;
        const b = Math.min(upper + 1, height - 1) * rowLength;
        const start = y * rowLength;
        for (let x = 0; x < rowLength; x++) {
            result[start + x] = data[a + x] * (1 - share) + data[b + x] * share + 0.5;
        }
    }
    return result;
}

/**
 * All tiles in one file: first the length of each one (4 bytes, little endian), then their content. They are
 * sorted by zoom, row and column, and none is missing, so that the position in the list is known.
 */
const tiles = [];
for (let zoom = 0; zoom <= MAX_ZOOM; zoom++) {
    const size = TILE * 2 ** zoom;
    const picture = await project(size);
    for (let row = 0; row < 2 ** zoom; row++) {
        const strip = picture.subarray(row * TILE * size * 3, (row + 1) * TILE * size * 3);
        const cuts = Array.from({ length: 2 ** zoom }, (_, column) =>
            sharp(strip, { raw: { width: size, height: TILE, channels: 3 }, limitInputPixels: false })
                .extract({ left: column * TILE, top: 0, width: TILE, height: TILE })
                .webp({ quality: QUALITY, effort: 5 })
                .toBuffer(),
        );
        tiles.push(...(await Promise.all(cuts)));
    }
}
const lengths = Buffer.alloc(tiles.length * 4);
tiles.forEach((tile, index) => lengths.writeUInt32LE(tile.length, index * 4));
const file = Buffer.concat([lengths, ...tiles]);
await writeFile(target, file);
console.log(`relief.tiles: ${tiles.length} tiles, ${(file.length / 1e6).toFixed(1)} MB`);
