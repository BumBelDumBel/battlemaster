/**
 * Builds the map data of the app from Natural Earth, which is in the public domain. Only needed if the data
 * should change, as the result is part of the repository. The relief has its own script.
 */
import { exec } from 'node:child_process';
import { copyFile, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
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

/**
 * Natural Earth shows who controls an area. Here, tiny areas that nobody would expect to be a country belong to
 * the one around them. Each one gets its new country, and the state it becomes a part of.
 */
const MERGED = {
    // Baikonur
    KAB: { country: 'KAZ', state: 'KZ-KZY' },
    // Guantanamo Bay
    USG: { country: 'CUB', state: 'CU-14' },
    // Dhekelia, Akrotiri, and the buffer zone of the United Nations
    ESB: { country: 'CYP', state: 'CY-03' },
    WSB: { country: 'CYP', state: 'CY-02' },
    CNM: { country: 'CYP' },
};

/** Crimea and Sevastopol. In the data, they are states of Russia, and part of its outline. */
const CRIMEA = ['UA-43', 'UA-40'];

/** For countries whose usual name is another one. */
const NAMES = {
    BHS: 'Bahamas',
    CHN: 'China',
    CNM: 'Cyprus',
    ESB: 'Cyprus',
    GMB: 'Gambia',
    KAB: 'Kazakhstan',
    // Wrong in the data, which has the name of another island.
    PGA: 'Spratly Islands',
    USG: 'Cuba',
    WSB: 'Cyprus',
};

/** With `-simplify`, the percentage is how many of the removable corners are kept. */
const FILES = {
    // Both are simplified together. Otherwise, the borders of states and countries would not match.
    'world.topojson': [
        `-i ${COUNTRIES}.geojson ${STATES}.geojson combine-files`,
        `-rename-layers countries,states`,
        // Crimea is cut out of Russia and added to Ukraine.
        `-filter target=states isCrimea + name=crimea`,
        `-erase target=countries source=crimea`,
        `-each target=crimea id='UKR'`,
        `-merge-layers target=countries,crimea force name=countries`,
        // Only the largest part of a shape is always kept. So every island is a shape of its own meanwhile.
        `-dissolve target=countries id copy-fields=name,iso2,iso3`,
        `-dissolve target=states key copy-fields=id,name,country`,
        `-explode target=countries,states`,
        `-simplify target=* 25% keep-shapes`,
        `-dissolve target=countries id copy-fields=name,iso2,iso3`,
        `-dissolve target=states key copy-fields=id,name,country`,
        `-filter-fields target=countries id,name,iso2,iso3`,
        `-filter-fields target=states id,name,country`,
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

/** Everything that depends on single countries. The outlines are changed by mapshaper afterwards. */
async function prepareWorld() {
    const change = async (name, toProperties) => {
        const path = join(folder, `${name}.geojson`);
        const data = JSON.parse(await readFile(path, 'utf8'));
        data.features = data.features
            .map((feature, index) => ({ ...feature, properties: toProperties(feature.properties, index) }))
            // The properties of the first part are used for all of it.
            .sort((a, b) => a.properties.isMerged - b.properties.isMerged);
        await writeFile(path, JSON.stringify(data));
    };
    const { features } = JSON.parse(await readFile(join(folder, `${COUNTRIES}.geojson`), 'utf8'));
    const codes = new Set(features.map(({ properties }) => properties.ADM0_A3));
    await change(COUNTRIES, ({ ADM0_A3, NAME_EN, ISO_A2_EH, ISO_A3_EH }) => {
        // Some small areas have the codes of the country they belong to, e.g. Clipperton Island those of France.
        const hasOwnCodes = ISO_A3_EH === ADM0_A3 || !codes.has(ISO_A3_EH);
        const codeOf = (code) => (hasOwnCodes && code !== '-99' ? code : null);
        return {
            id: MERGED[ADM0_A3]?.country ?? ADM0_A3,
            name: NAMES[ADM0_A3] ?? NAME_EN,
            iso2: codeOf(ISO_A2_EH),
            iso3: codeOf(ISO_A3_EH),
            isMerged: ADM0_A3 in MERGED,
        };
    });
    const states = new Set();
    await change(STATES, ({ iso_3166_2, name, name_en, adm0_a3 }, index) => {
        const merged = MERGED[adm0_a3];
        const isCrimea = CRIMEA.includes(iso_3166_2);
        states.add(iso_3166_2);
        return {
            // Some codes occur more than once, and those states must stay separate.
            key:
                merged?.state ??
                (Object.values(MERGED).some(({ state }) => state === iso_3166_2) ? iso_3166_2 : index),
            id: iso_3166_2,
            name: name_en || name,
            country: isCrimea ? 'UKR' : (merged?.country ?? adm0_a3),
            isCrimea,
            isMerged: merged !== undefined,
        };
    });
    const missing = [...CRIMEA, ...Object.values(MERGED).flatMap(({ state }) => state ?? [])].filter(
        (code) => !states.has(code),
    );
    if (missing.length > 0) throw new Error(`These states do not exist: ${missing.join(', ')}`);
}

async function mapshaper(args) {
    // The shell would otherwise treat characters like | as its own.
    const quoted = args.map((arg) => `"${arg}"`).join(' ');
    await promisify(exec)(`npx --yes ${MAPSHAPER} ${quoted}`, { cwd: folder });
}

try {
    await Promise.all([COUNTRIES, STATES, LAKES, RIVERS, REGIONS].map(download));
    await prepareWorld();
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
