/**
 * Builds the map data of the app from Natural Earth, which is in the public domain. Only needed if the data
 * should change, as the result is part of the repository. The relief has its own script.
 */
import { exec } from 'node:child_process';
import { copyFile, mkdtemp, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const VERSION = 'v5.1.2';
const MAPSHAPER = 'mapshaper@0.8.37';

const COUNTRIES = 'ne_10m_admin_0_countries';
const STATES = 'ne_10m_admin_1_states_provinces';
const LAKES = 'ne_10m_lakes';
const RIVERS = 'ne_10m_rivers_lake_centerlines';
const REGIONS = 'ne_10m_geography_regions_polys';

/** With `-simplify`, the percentage is how many of the removable corners are kept. */
const FILES = {
    // Both are simplified together. Otherwise, the borders of states and countries would not match.
    'world.topojson': [
        `-i ${COUNTRIES}.geojson ${STATES}.geojson combine-files`,
        `-rename-layers countries,states`,
        `-each target=countries id=ADM0_A3,name=NAME_EN`,
        `-each target=states id=iso_3166_2,name=name_en||name,country=adm0_a3`,
        `-filter-fields target=countries id,name`,
        `-filter-fields target=states id,name,country`,
        `-simplify target=* 25% keep-shapes`,
    ],
    'waters.topojson': [
        `-i ${LAKES}.geojson ${RIVERS}.geojson combine-files`,
        `-rename-layers lakes,rivers`,
        `-each target=* rank=scalerank`,
        `-filter-fields target=* rank`,
        `-simplify target=* 25% keep-shapes`,
    ],
    // Only for finding places in the Creator.
    'regions.topojson': [
        `-i ${REGIONS}.geojson`,
        `-rename-layers regions`,
        `-each name=NAME_EN||NAME,kind=FEATURECLA`,
        `-filter kind!='Dragons-be-here'`,
        `-filter-fields name,kind`,
        `-simplify 15% keep-shapes`,
    ],
};

const target = fileURLToPath(new URL('../src/presentation/widgets/WorldMap/', import.meta.url));
const folder = await mkdtemp(join(tmpdir(), 'battlemaster-map-'));

async function download(name) {
    const url = `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/${VERSION}/geojson/${name}.geojson`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    await writeFile(join(folder, `${name}.geojson`), Buffer.from(await response.arrayBuffer()));
}

async function mapshaper(args) {
    // The shell would otherwise treat characters like | as its own.
    const quoted = args.map((arg) => `"${arg}"`).join(' ');
    await promisify(exec)(`npx --yes ${MAPSHAPER} ${quoted}`, { cwd: folder });
}

try {
    await Promise.all([COUNTRIES, STATES, LAKES, RIVERS, REGIONS].map(download));
    // Installs it once, before several of them start at the same time.
    await mapshaper(['--version']);
    await Promise.all(
        Object.entries(FILES).map(async ([name, steps]) => {
            const output = `-o target=* ${name} format=topojson quantization=100000`;
            await mapshaper([...steps, output].join(' ').split(' '));
            await copyFile(join(folder, name), join(target, name));
            console.log(`${name}: ${((await stat(join(target, name))).size / 1e6).toFixed(1)} MB`);
        }),
    );
} finally {
    await rm(folder, { recursive: true, force: true });
}
