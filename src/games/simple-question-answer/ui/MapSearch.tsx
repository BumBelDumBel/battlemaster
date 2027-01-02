import { useMemo, useState } from 'react';
import type { FoundPlace } from '@/application/ports/places.ts';
import type { AreaTarget, Place, Target } from '@/domain/geo/targets.ts';
import { useServices } from '@/presentation/state/services.ts';
import { Button } from '@/presentation/widgets/Button.tsx';
import { TextField } from '@/presentation/widgets/Fields.tsx';
import type { Region } from '@/presentation/widgets/WorldMap/mapData.ts';
import { areaOf, cornersOf, middleOf, searchRegions } from '@/presentation/widgets/WorldMap/regions.ts';
import styles from './Editor.module.css';
import { useGameTexts } from './texts.ts';

const MAX_LOCAL = 8;

interface MapSearchProps {
    regions: readonly Region[];
    /** Nobody could hit such an area, so a point is the better choice. */
    isTooSmall(area: AreaTarget): boolean;
    /** Shows a result on the map. Null if none is under the mouse anymore. */
    onPreview(target: Target | null): void;
    onChoose(target: Target): void;
}

interface Result {
    id: string;
    name: string;
    /** The other name by which it was found. */
    alias: string | null;
    detail: string;
    /** Calculated only if it is needed. */
    point(): Place;
    area: (() => AreaTarget['polygons']) | null;
    isTiny: boolean;
    isOnline: boolean;
}

type Online =
    | { status: 'idle' | 'searching' | 'failed' }
    /** The results only belong to this text. */
    | { status: 'found'; text: string; places: readonly FoundPlace[] };

/** What is part of the app is found while typing. Everything else needs a click, as it uses the internet. */
export function MapSearch({ regions, isTooSmall, onPreview, onChoose }: MapSearchProps) {
    const t = useGameTexts();
    const { places, logger } = useServices();
    const [text, setText] = useState('');
    const [online, setOnline] = useState<Online>({ status: 'idle' });
    const isFound = online.status === 'found' && online.text === text;

    const results = useMemo<Result[]>(() => {
        if (online.status === 'found' && online.text === text) {
            return online.places.map(({ id, name, detail, place, polygons }) => ({
                id,
                name,
                alias: null,
                detail,
                point: () => place,
                area: polygons && (() => polygons),
                isTiny: polygons !== null && isTooSmall({ type: 'area', polygons }),
                isOnline: true,
            }));
        }
        return searchRegions(regions, text, MAX_LOCAL).map(({ region, alias }, index) => ({
            id: `${region.kind}-${region.name}-${index}`,
            name: region.name,
            alias,
            detail:
                region.kind === 'natural'
                    ? region.detail
                    : [t(`map.kinds.${region.kind}`), region.detail].filter(Boolean).join(' · '),
            point: () => middleOf(areaOf(region)),
            area: () => areaOf(region),
            isTiny: isTooSmall({ type: 'area', polygons: cornersOf(region) }),
            isOnline: false,
        }));
    }, [regions, text, online, isTooSmall, t]);

    const targetOf = ({ name, point, area, isOnline }: Result, isArea: boolean): Target => {
        const details = { name, ...(isOnline && { source: 'osm' as const }) };
        return area && isArea
            ? { type: 'area', polygons: area(), ...details }
            : { type: 'point', ...point(), ...details };
    };
    const searchOnline = () => {
        setOnline({ status: 'searching' });
        places.search(text).then(
            (found) => setOnline({ status: 'found', text, places: found }),
            (error: unknown) => {
                logger.warn('The search for places has failed', error);
                setOnline({ status: 'failed' });
            },
        );
    };
    const choose = (result: Result, isArea: boolean) => {
        setText('');
        setOnline({ status: 'idle' });
        onChoose(targetOf(result, isArea));
    };

    return (
        <div className={styles.mapPart}>
            <div className={styles.searchRow}>
                <TextField
                    label={t('map.search')}
                    placeholder={t('map.searchExample')}
                    value={text}
                    onChange={(changed) => {
                        setText(changed);
                        onPreview(null);
                    }}
                    onKeyDown={(event) => {
                        // Would send the form around it.
                        if (event.key === 'Enter') event.preventDefault();
                    }}
                />
                <Button
                    icon="map"
                    disabled={text.trim() === '' || online.status === 'searching' || isFound}
                    onClick={searchOnline}
                >
                    {t(online.status === 'searching' ? 'map.searching' : 'map.searchOnline')}
                </Button>
            </div>
            {results.length > 0 && (
                <ul
                    className={styles.results}
                    aria-label={t('map.results')}
                    onMouseLeave={() => onPreview(null)}
                >
                    {results.map((result) => {
                        const { id, name, alias, detail, area, isTiny } = result;
                        const preview = () => onPreview(targetOf(result, true));
                        return (
                            <li key={id} className={styles.result} onMouseEnter={preview} onFocus={preview}>
                                <p title={`${name}, ${detail}`}>
                                    <strong>{alias === null ? name : `${name} (${alias})`}</strong>
                                    <span>{detail}</span>
                                </p>
                                <Button
                                    look={isTiny ? 'primary' : 'normal'}
                                    aria-label={t('map.usePointOf', { name })}
                                    onClick={() => choose(result, false)}
                                >
                                    {t('map.usePoint')}
                                </Button>
                                {area && (
                                    <Button
                                        look={isTiny ? 'normal' : 'primary'}
                                        aria-label={t('map.useAreaOf', { name })}
                                        onClick={() => choose(result, true)}
                                    >
                                        {t('map.useArea')}
                                    </Button>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
            <p className={styles.addHint} role="status">
                {online.status === 'failed'
                    ? t('map.searchFailed')
                    : isFound
                      ? results.length > 0
                          ? t('map.osmCredit')
                          : t('map.nothingFound')
                      : t('map.searchHint')}
            </p>
        </div>
    );
}
