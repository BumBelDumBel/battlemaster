/**
 * Builds the map data of the app from Natural Earth, which is in the public domain. Only needed if the data
 * should change, as the result is part of the repository.
 */
import { execFileSync } from 'node:child_process';
import { copyFile, mkdtemp, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const VERSION = 'v5.1.2';
const MAPSHAPER = 'mapshaper@0.8.37';
/** How many of the removable corners are kept. */
const DETAIL = '25%';

const target = fileURLToPath(new URL('../src/presentation/widgets/WorldMap/world.topojson', import.meta.url));
const folder = await mkdtemp(join(tmpdir(), 'battlemaster-map-'));

async function download(name) {
    const url = `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/${VERSION}/geojson/${name}.geojson`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    await writeFile(join(folder, `${name}.geojson`), Buffer.from(await response.arrayBuffer()));
}

const COUNTRIES = 'ne_10m_admin_0_countries';
const STATES = 'ne_10m_admin_1_states_provinces';

try {
    await Promise.all([COUNTRIES, STATES].map(download));
    // Both are simplified together. Otherwise, the borders of states and countries would not match.
    const steps = [
        `-i ${COUNTRIES}.geojson ${STATES}.geojson combine-files`,
        `-rename-layers countries,states`,
        `-each target=countries id=ADM0_A3,name=NAME_EN`,
        `-each target=states id=iso_3166_2,name=name_en||name,country=adm0_a3`,
        `-filter-fields target=countries id,name`,
        `-filter-fields target=states id,name,country`,
        `-simplify target=* ${DETAIL} keep-shapes`,
        `-o target=* world.topojson format=topojson quantization=100000`,
    ];
    execFileSync('npx', ['--yes', MAPSHAPER, ...steps.join(' ').split(' ')].map(quote), {
        cwd: folder,
        stdio: 'inherit',
        shell: true,
    });
    await copyFile(join(folder, 'world.topojson'), target);
    console.log(`Wrote ${((await stat(target)).size / 1e6).toFixed(1)} MB to ${target}`);
} finally {
    await rm(folder, { recursive: true, force: true });
}

/** The shell would otherwise treat characters like | as its own. */
function quote(argument) {
    return `"${argument}"`;
}
