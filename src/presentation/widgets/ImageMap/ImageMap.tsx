import {
    useEffect,
    useEffectEvent,
    useRef,
    useState,
    type CSSProperties,
    type KeyboardEvent,
    type PointerEvent,
    type ReactNode,
    type RefObject,
} from 'react';
import { measureToSpot, sidesOf, type Spot, type SpotTarget } from '@/domain/geo/flat.ts';
import type { AssetSource } from '../../gameModules/gameUi.ts';
import { useAssetUrl } from '../../state/useAssetUrl.ts';
import { observeFreeSpace, type Covered, type FreeSpace } from '../freeSpace.ts';
import { AssetError } from '../Question.tsx';
import styles from './ImageMap.module.css';
import {
    isOnPicture,
    limitView,
    pictureSize,
    roundSpot,
    spotAt,
    WHOLE_IMAGE,
    zoomAt,
    type ImageView,
} from './imageView.ts';

export interface ImagePin {
    id: string;
    spot: Spot;
    /** As in CSS. */
    color: string;
    /** Shown below. */
    label?: string;
    /** Not logged in yet. */
    isDraft?: boolean;
}

/** Shapes that are being edited. */
export interface ShapeCorners {
    outlines: readonly (readonly Spot[])[];
    /** The last one is not finished yet. */
    isOpen: boolean;
}

interface ImageMapProps {
    path: string;
    /** Drawn on top, with the same size. */
    topPath?: string | undefined;
    /** Width divided by height. */
    ratio: number;
    assets: AssetSource;
    label: string;
    /** Where the whole picture is shown. If it is enlarged, it also uses everything around it. */
    space?: FreeSpace | undefined;
    view: ImageView;
    onView(view: ImageView): void;
    pins?: readonly ImagePin[];
    /** The one of the player, which can be moved. */
    ownPin?: string | null;
    target?: SpotTarget | null;
    /** Whether there is a line from each pin to the target. */
    hasWays?: boolean;
    shapes?: ShapeCorners | null;
    /** Without it, nothing can be placed. */
    onPlace?: ((spot: Spot) => void) | undefined;
    /** Only for a point. */
    onMoveTarget?: ((spot: Spot) => void) | undefined;
    onMoveCorner?: (outline: number, index: number, spot: Spot) => void;
    onClickCorner?: (outline: number, index: number) => void;
}

/** In pixels. Everything below is a click. */
const MIN_DRAG = 4;
/** In shares of the longer side. */
const KEY_STEP = 0.005;
const ARROWS: Record<string, [number, number] | undefined> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
};

interface Drag {
    pointerId: number;
    startX: number;
    startY: number;
    hasMoved: boolean;
    view: ImageView;
    /** Moves something on the picture, and not the picture itself. */
    onMove: ((spot: Spot) => void) | null;
    onClick: ((spot: Spot) => void) | null;
}

const NOTHING: Covered = { top: 0, right: 0, bottom: 0, left: 0 };

/** What is around the part where the picture is the largest. Null until it is measured. */
function useLargestPart(
    space: FreeSpace | undefined,
    frame: RefObject<HTMLElement | null>,
    ratio: number,
): Covered | null {
    const [covered, setCovered] = useState<Covered | null>(null);
    useEffect(() => {
        if (!space) return;
        return observeFreeSpace(space, frame.current, (parts, { width, height }) => {
            const widthIn = ({ top, right, bottom, left }: Covered) =>
                pictureSize({ width: width - left - right, height: height - top - bottom }, ratio, 1).width;
            const largest = parts.reduce((a, b) => (widthIn(b) > widthIn(a) ? b : a), parts[0] ?? NOTHING);
            setCovered((old) => (JSON.stringify(old) === JSON.stringify(largest) ? old : largest));
        });
    }, [space, frame, ratio]);
    return space ? covered : NOTHING;
}

/** A picture that can be enlarged and moved, with pins and shapes on top of it. It fills its parent. */
export function ImageMap(props: ImageMapProps) {
    const {
        path,
        topPath,
        ratio,
        assets,
        label,
        space,
        view,
        onView,
        pins = [],
        ownPin = null,
        target = null,
    } = props;
    const { hasWays = false, shapes = null, onPlace, onMoveTarget, onMoveCorner, onClickCorner } = props;
    const frame = useRef<HTMLDivElement>(null);
    /** The part of the frame that the view belongs to. */
    const part = useRef<HTMLDivElement>(null);
    const covered = useLargestPart(space, frame, ratio);
    const drag = useRef<Drag | null>(null);

    const sizeOfFrame = () => {
        const { width = 1, height = 1 } = part.current?.getBoundingClientRect() ?? {};
        return { width, height };
    };
    const offsetOf = ({ clientX, clientY }: { clientX: number; clientY: number }) => {
        const { left = 0, top = 0, width = 0, height = 0 } = part.current?.getBoundingClientRect() ?? {};
        return { x: clientX - left - width / 2, y: clientY - top - height / 2 };
    };
    const spotOf = (event: { clientX: number; clientY: number }) =>
        spotAt(view, sizeOfFrame(), ratio, offsetOf(event));

    const zoomWithWheel = useEffectEvent((event: WheelEvent) => {
        event.preventDefault();
        // Firefox counts in lines.
        const distance = event.deltaY * (event.deltaMode === 0 ? 1 : 30);
        onView(zoomAt(view, sizeOfFrame(), ratio, offsetOf(event), 2 ** (-distance / 300)));
    });
    useEffect(() => {
        const element = frame.current;
        if (!element) return;
        // React only adds listeners that cannot prevent scrolling.
        const listen = (event: WheelEvent) => zoomWithWheel(event);
        element.addEventListener('wheel', listen, { passive: false });
        return () => element.removeEventListener('wheel', listen);
    }, []);

    const start = (event: PointerEvent, onMove: Drag['onMove'], onClick: Drag['onClick']) => {
        if (event.button !== 0 || drag.current) return;
        event.stopPropagation();
        frame.current?.setPointerCapture(event.pointerId);
        const { pointerId, clientX: startX, clientY: startY } = event;
        drag.current = { pointerId, startX, startY, hasMoved: false, view, onMove, onClick };
    };
    const move = (event: PointerEvent) => {
        const current = drag.current;
        if (current?.pointerId !== event.pointerId) return;
        const [dx, dy] = [event.clientX - current.startX, event.clientY - current.startY];
        if (!current.hasMoved && Math.hypot(dx, dy) < MIN_DRAG) return;
        current.hasMoved = true;
        if (current.onMove) {
            current.onMove(roundSpot(spotOf(event)));
            return;
        }
        const size = sizeOfFrame();
        const picture = pictureSize(size, ratio, current.view.zoom);
        const { x, y } = current.view.center;
        onView(
            limitView(
                {
                    zoom: current.view.zoom,
                    center: { x: x - dx / picture.width, y: y - dy / picture.height },
                },
                size,
                ratio,
            ),
        );
    };
    const finish = (event: PointerEvent) => {
        const current = drag.current;
        if (current?.pointerId !== event.pointerId) return;
        drag.current = null;
        if (current.hasMoved || event.type === 'pointercancel') return;
        const spot = spotOf(event);
        if (isOnPicture(spot)) current.onClick?.(roundSpot(spot));
    };

    const pressKey = (event: KeyboardEvent) => {
        const direction = ARROWS[event.key];
        const movable =
            pins.find(({ id }) => id === ownPin)?.spot ??
            (onMoveTarget && target?.type === 'point' ? target : undefined);
        const place = onMoveTarget ?? onPlace;
        if (!direction || !place || event.target !== event.currentTarget) return;
        event.preventDefault();
        const { width, height } = sidesOf(ratio);
        const step = KEY_STEP * (event.shiftKey ? 10 : 1);
        const old = movable ?? view.center;
        // The first press only places it.
        const factor = movable ? step : 0;
        const spot = roundSpot({
            x: old.x + (direction[0] * factor) / width,
            y: old.y + (direction[1] * factor) / height,
        });
        place(spot);
        if (view.zoom > 1) onView(limitView({ zoom: view.zoom, center: spot }, sizeOfFrame(), ratio));
    };

    const ways =
        hasWays && target
            ? pins.map(({ id, spot }) => ({ id, spot, ...measureToSpot(target, spot, ratio) }))
            : [];
    const { width, height } = sidesOf(ratio);
    const d = (spots: readonly Spot[], isClosed: boolean) =>
        spots.map(({ x, y }, index) => `${index === 0 ? 'M' : 'L'}${x} ${y}`).join('') +
        (isClosed ? 'z' : '');
    const outlines = shapes?.outlines ?? (target?.type === 'area' ? target.outlines : []);

    return (
        <div
            ref={frame}
            className={`${styles.frame} bm-image-map`}
            role="group"
            aria-label={label}
            tabIndex={0}
            data-can-place={onPlace !== undefined || undefined}
            onPointerDown={(event) => start(event, null, onPlace ?? null)}
            onPointerMove={move}
            onPointerUp={finish}
            onPointerCancel={finish}
            onKeyDown={pressKey}
        >
            <div ref={part} className={styles.part} style={covered ?? NOTHING} hidden={!covered}>
                <div
                    className={styles.picture}
                    style={
                        {
                            '--ratio': ratio,
                            '--zoom': view.zoom,
                            '--x': view.center.x,
                            '--y': view.center.y,
                        } as CSSProperties
                    }
                >
                    <Layer path={path} assets={assets} />
                    {topPath !== undefined && <Layer key={topPath} path={topPath} assets={assets} />}
                    <svg
                        className={styles.shapes}
                        viewBox="0 0 1 1"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                    >
                        {outlines.map((outline, index) => {
                            const isClosed = !shapes?.isOpen || index < outlines.length - 1;
                            return (
                                <path
                                    key={index}
                                    className={styles.area}
                                    data-open={!isClosed || undefined}
                                    d={d(outline, isClosed)}
                                />
                            );
                        })}
                        {target?.type === 'point' && target.radius !== undefined && (
                            <ellipse
                                className={styles.area}
                                cx={target.x}
                                cy={target.y}
                                rx={target.radius / width}
                                ry={target.radius / height}
                            />
                        )}
                        {ways.map(
                            ({ id, spot, closest, distance }) =>
                                distance > 0 && (
                                    <path key={id} className={styles.way} d={d([spot, closest], false)} />
                                ),
                        )}
                    </svg>
                    {target?.type === 'point' && (
                        <Marker
                            spot={target}
                            className={`${styles.target} bm-image-target`}
                            onPointerDown={onMoveTarget && ((event) => start(event, onMoveTarget, null))}
                        >
                            <svg viewBox="0 0 24 24">
                                <circle cx="12" cy="12" r="7" />
                            </svg>
                        </Marker>
                    )}
                    {pins.map(({ id, spot, color, label: name, isDraft }) => (
                        <Marker
                            key={id}
                            spot={spot}
                            className={`${styles.pin} bm-image-pin`}
                            color={color}
                            isDraft={isDraft}
                            onPointerDown={
                                id === ownPin && onPlace ? (event) => start(event, onPlace, null) : undefined
                            }
                        >
                            <svg viewBox="0 0 24 24">
                                <path d="M12 24C6.500 16.500 4 12.500 4 8.500a8 8 0 0 1 16 0c0 4-2.500 8-8 15.500zM12 5.500a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
                            </svg>
                            {name !== undefined && <span>{name}</span>}
                        </Marker>
                    ))}
                    {shapes?.outlines.map((outline, position) =>
                        outline.map((spot, index) => (
                            <Marker
                                key={`${position}-${index}`}
                                spot={spot}
                                className={`${styles.corner} bm-image-corner`}
                                isFirst={
                                    index === 0 && shapes.isOpen && position === shapes.outlines.length - 1
                                }
                                onPointerDown={(event) =>
                                    start(
                                        event,
                                        (moved) => onMoveCorner?.(position, index, moved),
                                        () => onClickCorner?.(position, index),
                                    )
                                }
                            />
                        )),
                    )}
                </div>
            </div>
        </div>
    );
}

function Layer({ path, assets }: { path: string; assets: AssetSource }) {
    const asset = useAssetUrl(assets, path);
    if (asset.status === 'failed') return <AssetError path={path} />;
    return asset.status === 'loaded' ? <img src={asset.url} alt="" draggable={false} /> : null;
}

interface MarkerProps {
    spot: Spot;
    className: string | undefined;
    color?: string;
    isDraft?: boolean | undefined;
    isFirst?: boolean;
    /** Only if it can be moved. */
    onPointerDown?: ((event: PointerEvent) => void) | undefined;
    children?: ReactNode;
}

/** Keeps its size, no matter how large the picture is. */
function Marker({ spot, className, color, isDraft, isFirst, onPointerDown, children }: MarkerProps) {
    return (
        <div
            className={className}
            style={
                { left: `${spot.x * 100}%`, top: `${spot.y * 100}%`, '--pin-color': color } as CSSProperties
            }
            data-draft={isDraft === true || undefined}
            data-first={isFirst === true || undefined}
            data-own={onPointerDown !== undefined || undefined}
            onPointerDown={onPointerDown}
        >
            {children}
        </div>
    );
}

/** What a picture looks like at first. */
export { WHOLE_IMAGE, type ImageView };
