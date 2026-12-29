import { useEffect, useEffectEvent, useRef } from 'react';
import type { MapSettings } from '@/domain/geo/mapSettings.ts';
import type { MapData } from './mapData.ts';
import { MapView, type Covered } from './MapView.ts';
import type { Place } from '@/domain/geo/targets.ts';
import styles from './WorldMap.module.css';

interface WorldMapProps {
    data: MapData;
    /** Changing them builds a new map. */
    settings: MapSettings;
    covered: Covered;
    pin: Place | null;
    pinColor: string;
    onPlace(place: Place): void;
    onReady?(view: MapView): void;
}

/** A map that fills its parent. The section is centered in the part that is not covered. */
export function WorldMap({ data, settings, covered, pin, pinColor, onPlace, onReady }: WorldMapProps) {
    const container = useRef<HTMLDivElement>(null);
    const view = useRef<MapView | null>(null);
    const place = useEffectEvent(onPlace);
    const create = useEffectEvent((element: HTMLElement) => {
        const created = new MapView(element, data, settings, covered, place);
        created.showPin(pin, pinColor);
        onReady?.(created);
        return created;
    });

    useEffect(() => {
        if (!container.current) return;
        const created = create(container.current);
        view.current = created;
        return () => {
            view.current = null;
            created.destroy();
        };
    }, [data, settings]);

    useEffect(() => view.current?.setCovered(covered), [covered]);
    useEffect(() => view.current?.showPin(pin, pinColor), [pin, pinColor]);

    return <div ref={container} className={`${styles.map} bm-map`} data-shape={settings.shape} />;
}
