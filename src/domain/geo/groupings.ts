/**
 * Countries that are often named together, by the code of Natural Earth. A battle only contains the countries,
 * so these can be changed at any time.
 */
const SCANDINAVIA = ['DNK', 'NOR', 'SWE'];
const BALTIC_STATES = ['EST', 'LVA', 'LTU'];
const CAUCASUS = ['GEO', 'ARM', 'AZE'];

export const GROUPINGS = {
    ukAndIreland: ['GBR', 'IRL'],
    benelux: ['BEL', 'NLD', 'LUX'],
    dach: ['DEU', 'AUT', 'CHE'],
    scandinavia: SCANDINAVIA,
    nordicCountries: [...SCANDINAVIA, 'FIN', 'ISL', 'ALD', 'FRO'],
    balticStates: BALTIC_STATES,
    visegrad: ['POL', 'CZE', 'SVK', 'HUN'],
    balkans: ['ALB', 'BIH', 'BGR', 'HRV', 'GRC', 'KOS', 'MNE', 'MKD', 'SRB'],
    formerYugoslavia: ['SVN', 'HRV', 'BIH', 'SRB', 'MNE', 'KOS', 'MKD'],
    iberianPeninsula: ['ESP', 'PRT', 'AND', 'GIB'],
    europeanUnion: [
        ...['AUT', 'BEL', 'BGR', 'HRV', 'CYP', 'CZE', 'DNK', 'EST', 'FIN', 'FRA', 'DEU', 'GRC', 'HUN', 'IRL'],
        ...['ITA', 'LVA', 'LTU', 'LUX', 'MLT', 'NLD', 'POL', 'PRT', 'ROU', 'SVK', 'SVN', 'ESP', 'SWE'],
    ],
    caucasus: CAUCASUS,
    formerSovietUnion: [
        ...['RUS', 'UKR', 'BLR', 'MDA', 'KAZ', 'UZB', 'TKM', 'KGZ', 'TJK'],
        ...BALTIC_STATES,
        ...CAUCASUS,
    ],
    levant: ['ISR', 'PSX', 'LBN', 'SYR', 'JOR'],
    gulfStates: ['SAU', 'ARE', 'QAT', 'BHR', 'KWT', 'OMN'],
    maghreb: ['MAR', 'SAH', 'DZA', 'TUN', 'LBY', 'MRT'],
    hornOfAfrica: ['ETH', 'ERI', 'DJI', 'SOM', 'SOL'],
    korea: ['PRK', 'KOR'],
    indochina: ['VNM', 'LAO', 'KHM'],
    australiaAndNewZealand: ['AUS', 'NZL'],
} as const satisfies Record<string, readonly string[]>;
export type GroupingName = keyof typeof GROUPINGS;
export const GROUPING_NAMES = Object.keys(GROUPINGS) as GroupingName[];

/** The grouping with exactly these countries, in any order. */
export function findGrouping(codes: readonly string[]): GroupingName | null {
    const wanted = [...codes].sort().join();
    return GROUPING_NAMES.find((name) => [...GROUPINGS[name]].sort().join() === wanted) ?? null;
}
