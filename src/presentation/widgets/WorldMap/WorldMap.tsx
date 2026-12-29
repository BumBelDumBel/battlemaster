import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react';
import type { MapLook, MapSettings } from '@/domain/geo/mapSettings.ts';
import { useTexts } from '../../i18n/texts.ts';
import { Notice } from '../Notice.tsx';
import { canShowMaps, loadMapData, type MapData } from './mapData.ts';
import type { Covered, MapActions, MapContent, MapView } from './MapView.ts';
import styles from './WorldMap.module.css';

interface LoadedMap {
    /** Large, so it is only loaded if there is a map. */
    View: typeof MapView;
    data: MapData;
}

const loaded = new Map<MapLook, LoadedMap>();

/**
 * Loads everything for a map. Afterwards, it is shown right away and without any request.
 *
 * Fails if the browser cannot show maps, or if something could not be loaded.
 */
export async function prepareMap(look: MapLook): Promise<LoadedMap> {
    const known = loaded.get(look);
    if (known) return known;
    if (!canShowMaps()) throw new Error('This browser does not support WebGL 2');
    const [{ MapView: View }, data] = await Promise.all([import('./MapView.ts'), loadMapData(look)]);
    const map = { View, data };
    loaded.set(look, map);
    return map;
}

type Loading = { look: MapLook; map: LoadedMap | null } | null;

function useMap(look: MapLook): { map: LoadedMap | null; hasFailed: boolean } {
    const [state, setState] = useState<Loading>(null);
    useEffect(() => {
        let isCurrent = true;
        const finish = (map: LoadedMap | null) => {
            if (isCurrent) setState({ look, map });
        };
        prepareMap(look).then(finish, () => finish(null));
        return () => {
            isCurrent = false;
        };
    }, [look]);
    const map = loaded.get(look) ?? null;
    return { map, hasFailed: !map && state?.look === look };
}

export interface FreeSpace {
    /** Has the size of the part that is not covered by anything else. */
    main: RefObject<HTMLElement | null>;
    /** Another part, which is used if the section is larger there. */
    findOther?: (() => DOMRect | null) | undefined;
    /** Whatever decides about the size of the other part. */
    around?: string | undefined;
}

function useCovered(
    { main, findOther, around }: FreeSpace,
    container: RefObject<HTMLElement | null>,
): Covered[] | null {
    const [covered, setCovered] = useState<Covered[] | null>(null);
    const findOtherPart = useEffectEvent(() => findOther?.() ?? null);
    // Not a layout effect, as the other element can come later in the page.
    useEffect(() => {
        const [inner, outer] = [main.current, container.current];
        if (!inner || !outer) return;
        const measure = () => {
            const a = outer.getBoundingClientRect();
            const side = (value: number) => Math.max(Math.round(value), 0);
            const next = [inner.getBoundingClientRect(), findOtherPart()].flatMap((b) =>
                b
                    ? [
                          {
                              top: side(b.top - a.top),
                              right: side(a.right - b.right),
                              bottom: side(a.bottom - b.bottom),
                              left: side(b.left - a.left),
                          },
                      ]
                    : [],
            );
            setCovered((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(inner);
        observer.observe(outer);
        if (around) {
            for (const element of document.querySelectorAll(around)) observer.observe(element);
        }
        return () => observer.disconnect();
    }, [main, around, container]);
    return covered;
}

interface WorldMapProps extends MapActions {
    /** Changing them builds a new map. */
    settings: MapSettings;
    /** Where the section is centered. */
    space: FreeSpace;
    content: MapContent;
    label: string;
    /** Also shows what is outside of the section, and allows to place something there. */
    isFree?: boolean;
    /** For moving the map from outside. Called again for every new map. */
    onReady?(view: MapView): void;
}

/** A map that fills its parent. */
export function WorldMap(props: WorldMapProps) {
    const t = useTexts();
    const { settings, space, content, label, isFree = false, onReady } = props;
    const container = useRef<HTMLDivElement>(null);
    const view = useRef<MapView | null>(null);
    const covered = useCovered(space, container);
    const { map, hasFailed } = useMap(settings.look);
    // Also the same if someone creates equal settings again.
    const settingsKey = JSON.stringify(settings);
    const isMeasured = covered !== null;

    const place: MapActions['onPlace'] = useEffectEvent((chosen) => props.onPlace?.(chosen));
    const hover: MapActions['onHover'] = useEffectEvent((hovered) => props.onHover?.(hovered));
    const moveTarget: MapActions['onMoveTarget'] = useEffectEvent((moved) => props.onMoveTarget?.(moved));
    const moveCorner: MapActions['onMoveCorner'] = useEffectEvent((index, moved) =>
        props.onMoveCorner?.(index, moved),
    );
    const clickCorner: MapActions['onClickCorner'] = useEffectEvent((index) => props.onClickCorner?.(index));
    const create = useEffectEvent((element: HTMLElement, { View, data }: LoadedMap) => {
        if (!covered) return null;
        const actions: MapActions = {
            onPlace: (chosen) => place(chosen),
            onHover: props.onHover && ((hovered) => hover(hovered)),
            onMoveTarget: props.onMoveTarget && ((moved) => moveTarget(moved)),
            onMoveCorner: (index, moved) => moveCorner(index, moved),
            onClickCorner: (index) => clickCorner(index),
        };
        const created = new View(element, data, settings, covered, actions, isFree);
        const canvas = created.map.getCanvas();
        canvas.setAttribute('aria-label', label);
        created.setContent(content);
        onReady?.(created);
        return created;
    });

    useEffect(() => {
        if (!container.current || !map || !isMeasured) return;
        const created = create(container.current, map);
        view.current = created;
        return () => {
            view.current = null;
            created?.destroy();
        };
    }, [map, settingsKey, isMeasured]);

    useEffect(() => {
        if (covered) view.current?.setSpaces(covered);
    }, [covered]);
    useEffect(() => view.current?.setContent(content), [content]);

    return (
        <>
            <div ref={container} className={`${styles.map} bm-map`} data-shape={settings.shape} />
            {hasFailed && (
                <div className={styles.failed}>
                    <Notice tone="error">{t(canShowMaps() ? 'map.failed' : 'map.unsupported')}</Notice>
                </div>
            )}
        </>
    );
}
