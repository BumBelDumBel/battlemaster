import { useEffect, useEffectEvent, useMemo, useRef, type ReactNode } from 'react';
import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import type { MapSettings } from '@/domain/geo/mapSettings.ts';
import { circleAround } from '@/domain/geo/shapes.ts';
import { measureTo, type Corner, type Place, type Target } from '@/domain/geo/targets.ts';
import { avatarColor } from '@/presentation/widgets/avatarColor.ts';
import { Button } from '@/presentation/widgets/Button.tsx';
import type { MapContent, MapPin, MapView } from '@/presentation/widgets/WorldMap/MapView.ts';
import { WorldMap, type FreeSpace } from '@/presentation/widgets/WorldMap/WorldMap.tsx';
import type { Answers } from '../logic/judging.ts';
import type { MapType } from '../logic/schema.ts';
import styles from './MapScene.module.css';
import { useGameTexts } from './texts.ts';

/** Of everyone who has a pin. */
export function pinsOf(
    players: readonly PlayerInfo[],
    answers: Answers,
    options: { hasNames: boolean; isDraft: boolean },
): MapPin[] {
    return players.flatMap(({ id, name }, index) => {
        const answer = answers[id];
        if (!answer || !('lat' in answer)) return [];
        const pin = { id, place: answer, color: avatarColor(index), isDraft: options.isDraft };
        return [options.hasNames ? { ...pin, label: name } : pin];
    });
}

function cornersOf(target: Target): Corner[] {
    if (target.type === 'area') return target.polygons.flatMap(([outline = []]) => outline);
    return target.radius === undefined ? [[target.lng, target.lat]] : circleAround(target, target.radius);
}

/** The space between the players on the left and those on the right, which reaches further down. */
function findMiddle(playable: HTMLElement | null): DOMRect | null {
    const panel = document.querySelector('.bm-center form, .bm-center .bm-own-answer');
    if (!playable || !panel) return null;
    const [main, below] = [playable.getBoundingClientRect(), panel.getBoundingClientRect()];
    const space = 16;
    let { left, right } = main;
    for (const tile of document.querySelectorAll('.bm-player-tile')) {
        const { left: from, right: to, top, bottom } = tile.getBoundingClientRect();
        if (bottom <= main.bottom) continue;
        // In portrait format, the players are not next to the panel.
        if (top >= below.bottom || bottom <= below.top) return null;
        if (to <= below.left) left = Math.max(left, to + space);
        else right = Math.min(right, from - space);
    }
    return new DOMRect(left, main.top, right - left, below.top - space - main.top);
}

interface MapSceneProps {
    answerType: MapType;
    pins: readonly MapPin[];
    /** The pin that can be moved. */
    ownPin?: string | null;
    /** Whose pins everyone can see. The map moves if one of them is somewhere else. */
    shown: readonly string[];
    /** Null as long as it is not revealed. For the host, it is always there. */
    target: Target | null;
    isSolved: boolean;
    /** Null until the map is ready. Belongs to whoever shows the button for resetting it. */
    view: MapView | null;
    onReady(view: MapView): void;
    /** In the middle below the section, so that they do not cover it. */
    controls?: ReactNode;
    onPlace?: ((place: Place) => void) | undefined;
    /** Question and solution. */
    children: ReactNode;
}

interface ResetViewProps {
    answerType: MapType;
    isSolved: boolean;
    view: MapView | null;
}

/** Only if the map can be moved at all. */
export function ResetView({ answerType, isSolved, view }: ResetViewProps) {
    const t = useGameTexts();
    if (!answerType.canMove && !isSolved && answerType.shape !== 'globe') return null;
    return (
        <Button icon="restart" onClick={() => view?.reset(true)}>
            {t('play.resetMap')}
        </Button>
    );
}

/** A map that fills the whole screen, with everything else on top of it. */
export function MapScene(props: MapSceneProps) {
    const { answerType, pins, ownPin = null, shown, target, isSolved, view, onReady, onPlace } = props;
    const t = useGameTexts();
    const playable = useRef<HTMLDivElement>(null);
    const { shape, section, borders, look, canMove } = answerType;
    const settings = useMemo<MapSettings>(
        () => ({ shape, section, borders, look, canMove }),
        [shape, section, borders, look, canMove],
    );
    const content = useMemo<MapContent>(
        () => ({
            pins,
            ownPin,
            target,
            ways:
                isSolved && target
                    ? pins.flatMap(({ place }) => {
                          const { distance, closest } = measureTo(target, place);
                          return distance > 0 ? [{ from: place, to: closest }] : [];
                      })
                    : [],
            corners: [],
            isClosed: false,
        }),
        [pins, ownPin, target, isSolved],
    );

    const space = useMemo<FreeSpace>(
        () => ({ main: playable, findOther: () => findMiddle(playable.current), around: '.bm-center > *' }),
        [],
    );

    const cornerOf = ({ place }: MapPin): Corner => [place.lng, place.lat];
    const showRevealed = useEffectEvent((map: MapView) => {
        map.show(pins.filter(({ id }) => shown.includes(id)).map(cornerOf));
    });
    const showSolution = useEffectEvent((map: MapView) => {
        // Now there is nothing to give away anymore, so everyone can look around.
        map.setMovable(true);
        if (target) map.show([...pins.map(cornerOf), ...cornersOf(target)], true);
    });
    useEffect(() => {
        if (view && !isSolved && shown.length > 0) showRevealed(view);
    }, [view, isSolved, shown.length]);
    useEffect(() => {
        if (view && isSolved) showSolution(view);
    }, [view, isSolved]);

    return (
        <div className={`${styles.scene} bm-map-scene`}>
            <div className={styles.space}>
                <WorldMap
                    settings={settings}
                    space={space}
                    content={content}
                    label={t('play.map')}
                    onPlace={onPlace}
                    onReady={onReady}
                />
            </div>
            {props.children}
            <div className={styles.playable}>
                <div ref={playable} className={styles.free}>
                    {isSolved && target?.source === 'osm' && (
                        <span className={`${styles.credit} bm-map-credit`}>{t('play.osmCredit')}</span>
                    )}
                </div>
                {props.controls}
            </div>
        </div>
    );
}
