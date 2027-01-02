import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PRESET_NAMES, type Bounds, type PresetName } from '@/domain/geo/bounds.ts';
import { findGrouping, GROUPING_NAMES, GROUPINGS } from '@/domain/geo/groupings.ts';
import {
    MAP_BORDERS,
    MAP_LOOKS,
    MAP_SHAPES,
    type MapSection,
    type MapSettings,
} from '@/domain/geo/mapSettings.ts';
import {
    areaOfDrawn,
    drawnCorners,
    hasCrossingEdges,
    insertCorner,
    MIN_DRAWN,
    outlineOf,
    turnTo,
} from '@/domain/geo/shapes.ts';
import type { Corner, Place, Target } from '@/domain/geo/targets.ts';
import { Button } from '@/presentation/widgets/Button.tsx';
import { FieldRow } from '@/presentation/widgets/Card.tsx';
import { ChoiceField, Switch } from '@/presentation/widgets/Choices.tsx';
import { Dropdown, Field } from '@/presentation/widgets/Fields.tsx';
import { Notice } from '@/presentation/widgets/Notice.tsx';
import { SearchDropdown } from '@/presentation/widgets/SearchDropdown.tsx';
import { loadRegions, type Region } from '@/presentation/widgets/WorldMap/mapData.ts';
import type { MapContent, MapView } from '@/presentation/widgets/WorldMap/MapView.ts';
import { middleOf, regionAt, toggleRegion } from '@/presentation/widgets/WorldMap/regions.ts';
import { mainlandOf } from '@/presentation/widgets/WorldMap/sections.ts';
import type { FreeSpace } from '@/presentation/widgets/freeSpace.ts';
import { WorldMap } from '@/presentation/widgets/WorldMap/WorldMap.tsx';
import { isTooSmall } from '../logic/editing.ts';
import type { MapType } from '../logic/schema.ts';
import { common } from '@/presentation/widgets/commonValue.ts';
import styles from './Editor.module.css';
import { MapSearch } from './MapSearch.tsx';
import { TargetFields } from './TargetFields.tsx';
import { useGameTexts } from './texts.ts';

export interface MapAnswer {
    /** Null if there is none yet. */
    target: Target | null;
    /** The rounds have different ones. */
    isMixed: boolean;
    /** Null removes the answer. */
    onChange(target: Target | null): void;
}

interface MapEditorProps {
    /** More than one if several rounds are edited together. */
    values: readonly MapType[];
    onChange(change: (value: MapType) => MapType): void;
    /** Missing if there is only a map so far. */
    answer?: MapAnswer | undefined;
}

const NO_REGIONS: readonly Region[] = [];

function useRegions(): readonly Region[] {
    const [regions, setRegions] = useState(NO_REGIONS);
    useEffect(() => {
        let isCurrent = true;
        loadRegions().then(
            (loaded) => {
                if (isCurrent) setRegions(loaded);
            },
            // The map has the same data, and already says that it could not be loaded.
            () => undefined,
        );
        return () => {
            isCurrent = false;
        };
    }, []);
    return regions;
}

/** The map of a round, and the place that has to be found on it. */
export function MapEditor({ values, onChange, answer }: MapEditorProps) {
    const t = useGameTexts();
    const regions = useRegions();
    const [view, setView] = useState<MapView | null>(null);
    const [first] = values;
    if (!first) return null;
    const settings = <Key extends keyof MapSettings>(key: Key) => common(values, (value) => value[key]);
    const canMove = settings('canMove');
    return (
        <div className={styles.mapPart}>
            <FieldRow>
                <ChoiceField
                    label={t('map.shape')}
                    {...settings('shape')}
                    options={MAP_SHAPES.map((value) => ({ value, label: t(`map.shapes.${value}`) }))}
                    onChange={(shape) => onChange((value) => ({ ...value, shape }))}
                />
                <ChoiceField
                    label={t('map.borders')}
                    {...settings('borders')}
                    options={MAP_BORDERS.map((value) => ({ value, label: t(`map.borderOptions.${value}`) }))}
                    onChange={(borders) => onChange((value) => ({ ...value, borders }))}
                />
                <ChoiceField
                    label={t('map.look')}
                    {...settings('look')}
                    options={MAP_LOOKS.map((value) => ({ value, label: t(`map.looks.${value}`) }))}
                    onChange={(look) => onChange((value) => ({ ...value, look }))}
                />
            </FieldRow>
            <Switch
                label={t('map.canMove')}
                hints={{ on: t('map.canMoveOn'), off: t('map.canMoveOff') }}
                checked={canMove.value}
                isMixed={canMove.isMixed}
                onChange={(checked) => onChange((value) => ({ ...value, canMove: checked }))}
            />
            <SectionFields
                {...settings('section')}
                regions={regions}
                view={view}
                onChange={(section) => onChange((value) => ({ ...value, section }))}
            />
            <MapTools settings={first} regions={regions} view={view} onReady={setView} answer={answer} />
        </div>
    );
}

interface SectionFieldsProps {
    value: MapSection;
    isMixed: boolean;
    regions: readonly Region[];
    view: MapView | null;
    onChange(section: MapSection): void;
}

type SectionChoice = PresetName | 'bounds' | 'country' | 'grouping';
type CountriesSection = Extract<MapSection, { type: 'countries' }>;

/** Two decimals are about a kilometer. */
const roundBounds = ({ west, south, east, north }: Bounds): Bounds => {
    const round = (value: number) => Math.round(value * 100) / 100;
    return { west: round(west), south: round(south), east: round(east), north: round(north) };
};

function SectionFields({ value, isMixed, regions, view, onChange }: SectionFieldsProps) {
    const t = useGameTexts();
    // A grouping stays one, even if there is only a single country left.
    const [grouped, setGrouped] = useState<MapSection | null>(null);
    const isGrouping = value.type === 'countries' && (value.codes.length > 1 || value === grouped);
    const choice: SectionChoice =
        value.type === 'preset'
            ? value.name
            : value.type === 'bounds'
              ? 'bounds'
              : isGrouping
                ? 'grouping'
                : 'country';
    const [world, ...parts] = PRESET_NAMES;
    const choices: { value: SectionChoice; startsGroup?: boolean }[] = [
        { value: world },
        { value: 'country' },
        { value: 'grouping' },
        ...parts.map((name, index) => ({ value: name, startsGroup: index === 0 })),
        // An own section is only chosen with the button.
        ...(value.type === 'bounds' ? [{ value: 'bounds' as const, startsGroup: true }] : []),
    ];
    const useVisible = () => {
        if (view) onChange({ type: 'bounds', ...roundBounds(view.visibleBounds()) });
    };
    const changeGrouping = (section: CountriesSection) => {
        setGrouped(section);
        onChange(section);
    };
    const choose = (chosen: SectionChoice) => {
        const old = value.type === 'countries' ? value : null;
        if (chosen === 'country') {
            setGrouped(null);
            onChange({ type: 'countries', codes: [old?.codes[0] ?? 'DEU'] });
        } else if (chosen === 'grouping') {
            changeGrouping({ type: 'countries', codes: old ? [...old.codes] : [...GROUPINGS.benelux] });
        } else if (chosen !== 'bounds') onChange({ type: 'preset', name: chosen });
    };
    return (
        <>
            <FieldRow>
                <Dropdown
                    label={t('map.section')}
                    value={choice}
                    isMixed={isMixed}
                    options={choices.map((option) => ({
                        ...option,
                        label: t(`map.sections.${option.value}`),
                    }))}
                    onChange={choose}
                />
                {!isMixed && value.type === 'countries' && !isGrouping && (
                    <CountryChoice value={value} regions={regions} onChange={onChange} />
                )}
                <div className={styles.besideField}>
                    <Button icon="image" disabled={!view} onClick={useVisible}>
                        {t('map.useSection')}
                    </Button>
                </div>
            </FieldRow>
            {!isMixed && value.type === 'countries' && isGrouping && (
                <>
                    <CountryChoice value={value} regions={regions} isGrouping onChange={changeGrouping} />
                    <ChoiceField
                        look="chips"
                        label={t('map.grouping')}
                        hint={t('map.groupingHint')}
                        value={findGrouping(value.codes)}
                        options={GROUPING_NAMES.map((name) => ({
                            value: name,
                            label: t(`map.groupings.${name}`),
                        }))}
                        onChange={(name) => changeGrouping({ ...value, codes: [...GROUPINGS[name]] })}
                    />
                </>
            )}
            {!isMixed && value.type === 'countries' && (
                <MainlandSwitch
                    value={value}
                    regions={regions}
                    onChange={isGrouping ? changeGrouping : onChange}
                />
            )}
            <p className={styles.addHint}>{t('map.useSectionHint')}</p>
        </>
    );
}

interface CountriesProps {
    value: CountriesSection;
    regions: readonly Region[];
    onChange(section: CountriesSection): void;
}

/** One or several countries, which can be found by typing. */
function CountryChoice({
    value,
    regions,
    isGrouping = false,
    onChange,
}: CountriesProps & { isGrouping?: boolean }) {
    const t = useGameTexts();
    const countries = useMemo(
        () =>
            regions
                .flatMap(({ kind, code, name, aliases, codes }) =>
                    kind === 'country' && code ? [{ value: code, name, aliases, codes }] : [],
                )
                .sort((a, b) => a.name.localeCompare(b.name)),
        [regions],
    );
    return (
        <SearchDropdown
            label={t(isGrouping ? 'map.countries' : 'map.country')}
            options={countries}
            selected={value.codes}
            isMulti={isGrouping}
            onChange={(codes) => onChange({ ...value, codes })}
        />
    );
}

/** Only if it makes a difference. */
function MainlandSwitch({ value, regions, onChange }: CountriesProps) {
    const t = useGameTexts();
    const { codes, mainland = false } = value;
    const hasDistantParts = useMemo(
        () =>
            regions.some(
                ({ kind, code, shape }) =>
                    kind === 'country' &&
                    code !== undefined &&
                    codes.includes(code) &&
                    shape.type === 'MultiPolygon' &&
                    mainlandOf(shape).length < shape.coordinates.length,
            ),
        [regions, codes],
    );
    if (!hasDistantParts) return null;
    return (
        <Switch
            label={t('map.mainland')}
            hints={{ on: t('map.mainlandOn'), off: t('map.mainlandOff') }}
            checked={mainland}
            onChange={(checked) => onChange({ type: 'countries', codes, ...(checked && { mainland: true }) })}
        />
    );
}

const TOOLS = ['point', 'country', 'state', 'draw'] as const;
type Tool = (typeof TOOLS)[number];

function toolFor(target: Target | null): Tool {
    if (target?.type !== 'area') return 'point';
    return drawnCorners(target) ? 'draw' : 'country';
}

/** A shape that is not finished yet, or has crossing edges. */
interface Drawing {
    corners: readonly Corner[];
    isClosed: boolean;
}

interface MapToolsProps {
    settings: MapType;
    regions: readonly Region[];
    view: MapView | null;
    onReady(view: MapView): void;
    answer: MapAnswer | undefined;
}

/** The map, and all ways to choose something on it. */
function MapTools({ settings, regions, view, onReady, answer }: MapToolsProps) {
    const t = useGameTexts();
    const target = answer?.target ?? null;
    const space = useRef<HTMLDivElement>(null);
    const [tool, setTool] = useState(() => toolFor(target));
    const [drawing, setDrawing] = useState<Drawing | null>(null);
    const [preview, setPreview] = useState<Target | null>(null);
    const [hovered, setHovered] = useState('');
    const { shape, section, borders, look } = settings;
    const mapSettings = useMemo<MapSettings>(
        () => ({ shape, section, borders, look, canMove: true }),
        [shape, section, borders, look],
    );
    const freeSpace = useMemo<FreeSpace>(() => ({ main: space }), []);

    const saved = useMemo(
        () => (tool === 'draw' && target?.type === 'area' ? drawnCorners(target) : null),
        [tool, target],
    );
    const drawn = drawing ?? (saved ? { corners: saved, isClosed: true } : null);
    const isCrossing = drawing?.isClosed === true && hasCrossingEdges(drawing.corners);
    const content = useMemo<MapContent>(
        () => ({
            pins: [],
            ownPin: null,
            target: preview ?? (drawing ? null : target),
            ways: [],
            corners: tool === 'draw' && !preview ? (drawn?.corners ?? []) : [],
            isClosed: drawn?.isClosed ?? false,
        }),
        // eslint-disable-next-line react-hooks/exhaustive-deps -- `drawn` consists of `drawing` and `saved`
        [preview, target, tool, drawing, saved],
    );

    const change = (changed: Target | null) => {
        setDrawing(null);
        answer?.onChange(changed);
    };
    /** Only shapes without crossing edges are saved. */
    const changeShape = (corners: readonly Corner[], isClosed: boolean) => {
        if (!isClosed || hasCrossingEdges(corners)) {
            setDrawing({ corners, isClosed });
            return;
        }
        const name = target?.type === 'area' && saved ? target.name : undefined;
        change({ type: 'area', polygons: areaOfDrawn(corners), ...(name && { name }) });
    };
    /** Keeps the radius. A new place gets a new name. */
    const changePlace = (place: Place, keepsName: boolean) => {
        const old = target?.type === 'point' ? target : null;
        change({
            type: 'point',
            ...place,
            ...(old?.radius !== undefined && { radius: old.radius }),
            ...(keepsName && old?.name && { name: old.name }),
        });
    };
    const isTiny = useCallback((area: Target) => isTooSmall(area, settings), [settings]);
    const turnIntoPoint = () => {
        if (!target) return;
        const { name, source } = target;
        const { lat, lng } = target.type === 'point' ? target : middleOf(target.polygons);
        setTool('point');
        change({ type: 'point', lat, lng, ...(name && { name }), ...(source && { source }) });
    };
    const clickMap = (place: Place) => {
        if (!answer) return;
        if (tool === 'point') changePlace(place, false);
        else if (tool === 'draw') {
            const corners = drawn?.corners ?? [];
            const corner: Corner = [turnTo(place.lng, corners.at(-1)?.[0] ?? place.lng), place.lat];
            if (drawn?.isClosed) changeShape(insertCorner(corners, corner), true);
            else changeShape([...corners, corner], false);
        } else {
            const region = regionAt(regions, tool, place);
            if (region) change(toggleRegion(target, region, regions));
        }
    };
    const clickCorner = (index: number) => {
        if (!drawn) return;
        const { corners, isClosed } = drawn;
        if (!isClosed && index === 0) {
            if (corners.length >= MIN_DRAWN) changeShape(corners, true);
        } else if (!isClosed || corners.length > MIN_DRAWN) {
            changeShape(corners.toSpliced(index, 1), isClosed);
        }
    };
    const moveCorner = (index: number, { lng, lat }: Place) => {
        const old = drawn?.corners[index];
        if (drawn && old) changeShape(drawn.corners.with(index, [turnTo(lng, old[0]), lat]), drawn.isClosed);
    };
    const hover = (place: Place | null) => {
        const names = place
            ? (['state', 'country'] as const).map((kind) => regionAt(regions, kind, place)?.name)
            : [];
        setHovered([...new Set(names.filter(Boolean))].join(', '));
    };
    const show = (shown: Target) =>
        view?.show(
            shown.type === 'point' && shown.radius === undefined
                ? [[shown.lng, shown.lat]]
                : outlineOf(shown).flatMap(([outline = []]) => outline),
        );
    const choose = (chosen: Target) => {
        setPreview(null);
        if (chosen.type === 'point') setTool('point');
        else if (tool === 'point' || tool === 'draw') setTool('country');
        change(chosen);
        show(chosen);
    };

    const map = (
        <div className={styles.map}>
            <WorldMap
                settings={mapSettings}
                space={freeSpace}
                content={content}
                label={t('play.map')}
                isFree
                onReady={onReady}
                onPlace={clickMap}
                onHover={hover}
                onMoveTarget={(place) => changePlace(place, true)}
                onMoveCorner={moveCorner}
                onClickCorner={clickCorner}
            />
            <div ref={space} className={styles.mapSpace} />
            {hovered && <span className={styles.mapHover}>{hovered}</span>}
        </div>
    );
    if (!answer) {
        return (
            <Field label={t('map.preview')} hint={t('map.answersLater')} isGroup>
                {() => map}
            </Field>
        );
    }
    // Sections are checked together with all other problems, but the outlines of countries are only known here.
    const isOutside = section.type === 'countries' && target !== null && view?.isOutside(target) === true;
    const toolHint = tool === 'draw' && drawn?.isClosed ? t('map.drawnHint') : t(`map.toolHints.${tool}`);
    return (
        <>
            <MapSearch regions={regions} isTooSmall={isTiny} onPreview={setPreview} onChoose={choose} />
            <Field name="answer" label={t('editor.answer')} hint={toolHint} isGroup>
                {() => (
                    <>
                        <FieldRow>
                            <ChoiceField
                                label={t('map.tool')}
                                hidesLabel
                                value={tool}
                                options={TOOLS.map((value) => ({ value, label: t(`map.tools.${value}`) }))}
                                onChange={(chosen) => {
                                    setTool(chosen);
                                    setDrawing(null);
                                }}
                            />
                            {target && !answer.isMixed && isTiny(target) && (
                                <Button icon="map" onClick={turnIntoPoint}>
                                    {t('map.useAsPoint')}
                                </Button>
                            )}
                        </FieldRow>
                        {map}
                    </>
                )}
            </Field>
            {isCrossing && <Notice tone="error">{t('map.crossing')}</Notice>}
            {isOutside && <Notice tone="error">{t('map.outside')}</Notice>}
            {drawing && (
                <div>
                    <Button icon="restart" onClick={() => setDrawing(null)}>
                        {t('map.startOver')}
                    </Button>
                </div>
            )}
            <TargetFields
                target={target}
                isMixed={answer.isMixed}
                onChange={change}
                onPlace={(place) => {
                    setTool('point');
                    changePlace(place, false);
                    show({ type: 'point', ...place });
                }}
            />
        </>
    );
}
