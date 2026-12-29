/** Only for trying out the map, see docs/features6.md. Not part of the built app. */
import '@fontsource/barlow/500.css';
import '@/presentation/styles/variables.css';
import '@/presentation/styles/base.css';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { PRESETS, type PresetName } from '@/domain/geo/bounds.ts';
import type { MapBorders, MapLook, MapSettings, MapShape } from '@/domain/geo/mapSettings.ts';
import { loadMapData, type MapData } from '@/presentation/widgets/WorldMap/mapData.ts';
import type { Place } from '@/domain/geo/targets.ts';
import type { Covered, MapView } from '@/presentation/widgets/WorldMap/MapView.ts';
import { WorldMap } from '@/presentation/widgets/WorldMap/WorldMap.tsx';
import styles from './mapPrototype.module.css';

declare global {
    interface Window {
        mapView?: MapView;
    }
}

const query = new URLSearchParams(location.search);

function Prototype() {
    const [data, setData] = useState<MapData | null>(null);
    const [shape, setShape] = useState<MapShape>(query.get('shape') === 'globe' ? 'globe' : 'flat');
    const [section, setSection] = useState(query.get('section') ?? 'world');
    const [borders, setBorders] = useState((query.get('borders') ?? 'countries') as MapBorders);
    const [look, setLook] = useState((query.get('look') ?? 'basic') as MapLook);
    const [loadedLook, setLoadedLook] = useState<MapLook | null>(null);
    const [canMove, setCanMove] = useState(query.get('move') !== 'off');
    const [isHost, setIsHost] = useState(query.get('host') === 'on');
    const [pin, setPin] = useState<Place | null>(null);
    const [covered, setCovered] = useState<Covered | null>(null);
    const playable = useRef<HTMLDivElement>(null);

    useEffect(() => {
        void loadMapData(look).then((loaded) => {
            setData(loaded);
            setLoadedLook(look);
        });
    }, [look]);

    // The free space is a normal part of the layout, so it only has to be measured.
    useLayoutEffect(() => {
        const element = playable.current;
        if (!element) return;
        const measure = () => {
            const { left, top, right, bottom } = element.getBoundingClientRect();
            setCovered({ left, top, right: innerWidth - right, bottom: innerHeight - bottom });
        };
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        observer.observe(document.body);
        return () => observer.disconnect();
    }, []);

    const settings = useMemo<MapSettings>(
        () => ({
            shape,
            section:
                section in PRESETS
                    ? { type: 'preset', name: section as PresetName }
                    : { type: 'country', code: section },
            borders,
            look,
            canMove,
        }),
        [shape, section, borders, look, canMove],
    );
    const countries = data?.countries.features
        .map(({ properties }) => properties)
        .sort((a, b) => a.name.localeCompare(b.name));

    return (
        <>
            {data && covered && loadedLook === look && (
                <WorldMap
                    data={data}
                    settings={settings}
                    covered={covered}
                    pin={pin}
                    pinColor="#ffc53d"
                    onPlace={setPin}
                    onReady={(view) => (window.mapView = view)}
                />
            )}
            <div className={styles.stage} data-host={isHost}>
                <div className={styles.question}>Where is the place that everyone is looking for?</div>
                <div className={styles.host}>Host</div>
                <div className={styles.playable} ref={playable} />
                <div className={styles.players}>
                    {['Alice', 'Bob', 'Carol', 'Dave'].map((name) => (
                        <div key={name}>{name}</div>
                    ))}
                </div>
                <div className={styles.controls}>
                    <select value={shape} onChange={({ target }) => setShape(target.value as MapShape)}>
                        <option>flat</option>
                        <option>globe</option>
                    </select>
                    <select value={section} onChange={({ target }) => setSection(target.value)}>
                        {Object.keys(PRESETS).map((name) => (
                            <option key={name}>{name}</option>
                        ))}
                        {countries?.map(({ id, name }) => (
                            <option key={id} value={id}>
                                {name}
                            </option>
                        ))}
                    </select>
                    <select value={borders} onChange={({ target }) => setBorders(target.value as MapBorders)}>
                        <option>none</option>
                        <option>countries</option>
                        <option>states</option>
                    </select>
                    <select value={look} onChange={({ target }) => setLook(target.value as MapLook)}>
                        <option>basic</option>
                        <option>physical</option>
                    </select>
                    <label>
                        <input type="checkbox" checked={canMove} onChange={() => setCanMove(!canMove)} />
                        move
                    </label>
                    <label>
                        <input type="checkbox" checked={isHost} onChange={() => setIsHost(!isHost)} />
                        host
                    </label>
                    <button type="button" onClick={() => window.mapView?.reset(true)}>
                        Back to start
                    </button>
                    <span>{pin ? `${pin.lat.toFixed(3)}, ${pin.lng.toFixed(3)}` : 'no pin'}</span>
                </div>
            </div>
        </>
    );
}

const root = document.getElementById('root');
if (root) createRoot(root).render(<Prototype />);
