import type { Feature, FeatureCollection, GeoJSON, MultiPolygon, Polygon } from 'geojson';
import {
    addProtocol,
    LngLat,
    Map as LibraryMap,
    Marker,
    prewarm,
    setWorkerUrl,
    type ExpressionSpecification,
    type GeoJSONSource,
    type PaddingOptions,
    type StyleSpecification,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { isInside, isWholeWorld, PRESETS, unwrap, type Bounds } from '@/domain/geo/bounds.ts';
import { boundsOfSection, type MapSettings } from '@/domain/geo/mapSettings.ts';
import { kilometersPerPixelAt, WORLD_SIZE } from '@/domain/geo/scale.ts';
import { boundsAround, outlineOf, turnTo, wayBetween } from '@/domain/geo/shapes.ts';
import { isInArea, type Corner, type Place, type Target } from '@/domain/geo/targets.ts';
import { dotsFor, partsOf } from './dots.ts';
import { RELIEF_MAX_ZOOM, RELIEF_TILE_SIZE, reliefTile, type MapData } from './mapData.ts';
import {
    fitSection,
    isInShape,
    limitCamera,
    MAX_LATITUDE,
    outsideOf,
    type Camera,
    type Size,
} from './sections.ts';
import styles from './WorldMap.module.css';

setWorkerUrl(workerUrl);
// Every map uses the same workers, so that they are not loaded again in the middle of a battle.
prewarm();
addProtocol('relief', ({ url }) => Promise.resolve({ data: reliefTile(url) }));

/** What is covered by other components at each side, in pixels. */
export type Covered = Required<PaddingOptions>;

export interface MapPin {
    id: string;
    place: Place;
    /** As in CSS. */
    color: string;
    /** Shown below. */
    label?: string;
    /** Not logged in yet. */
    isDraft?: boolean;
}

export interface MapActions {
    onPlace?: ((place: Place) => void) | undefined;
    /** Null if the mouse is not on the map. */
    onHover?: ((place: Place | null) => void) | undefined;
    /** Only for a point. */
    onMoveTarget?: ((place: Place) => void) | undefined;
    /** Only for corners. */
    onMoveCorner?: ((index: number, place: Place) => void) | undefined;
    onClickCorner?: ((index: number) => void) | undefined;
}

export interface MapContent {
    pins: readonly MapPin[];
    /** The one of the player, which can be dragged. */
    ownPin: string | null;
    target: Target | null;
    /** From each pin to the target. */
    ways: readonly { from: Place; to: Place }[];
    /** Of a shape that is being drawn. */
    corners: readonly Corner[];
    isClosed: boolean;
}

export const EMPTY_CONTENT: MapContent = {
    pins: [],
    ownPin: null,
    target: null,
    ways: [],
    corners: [],
    isClosed: false,
};

const NOTHING: FeatureCollection = { type: 'FeatureCollection', features: [] };
const line = (coordinates: Corner[]): Feature => ({
    type: 'Feature',
    properties: {},
    geometry: { type: 'LineString', coordinates },
});

/** Closer, nobody would recognize where it is. */
const MAX_OVERVIEW_ZOOM = 5.5;
const MOVE_MS = 900;

/** The map without React. The only code that knows the map library. */
export class MapView {
    readonly map: LibraryMap;
    readonly bounds: Bounds;
    readonly #container: HTMLElement;
    readonly #settings: MapSettings;
    /** Null if the section is a rectangle. */
    readonly #countries: MultiPolygon | null;
    /** In the Creator, everything can be reached. */
    readonly #isFree: boolean;
    /** The same world again and again at the sides, without an end. */
    readonly #isEndless: boolean;
    readonly #actions: MapActions;
    readonly #markers = new Map<string, Marker>();
    /** The parts that are free, of which the best one is used. */
    #spaces: readonly Covered[];
    #covered: Covered = { top: 0, right: 0, bottom: 0, left: 0 };
    #hasMoved = false;
    #isDestroyed = false;
    #content = EMPTY_CONTENT;
    #drawn: { target: Target | null; lines: string } | null = null;
    #parts: ReturnType<typeof partsOf> = [];
    /** The zoom for which the dots were calculated. */
    #dotZoom: number | null = null;
    /** How often markers are repeated at each side. */
    #repetitions = 0;

    constructor(
        container: HTMLElement,
        data: MapData,
        settings: MapSettings,
        spaces: readonly Covered[],
        actions: MapActions,
        isFree: boolean,
    ) {
        const { section, look } = settings;
        this.#container = container;
        this.#settings = settings;
        this.#spaces = spaces;
        this.#actions = actions;
        this.#isFree = isFree;
        const countries =
            section.type === 'countries'
                ? data.joinCountries(section.codes, section.mainland ?? false)
                : null;
        this.#countries = countries?.shape ?? null;
        this.bounds = countries?.section ?? boundsOfSection(section) ?? PRESETS.world;

        this.#isEndless = settings.shape === 'flat' && (isFree || isWholeWorld(this.bounds));

        // The surroundings of the map have to fit to the picture of the relief.
        if (look === 'physical') container.style.setProperty('--bm-map-water', RELIEF_SEA);
        else container.style.removeProperty('--bm-map-water');
        // The library draws nothing beyond the poles of the flat map.
        container.toggleAttribute('data-limited', outsideOf(this.bounds, this.#countries) !== null);
        const start = this.#fit(this.bounds);
        this.map = new LibraryMap({
            container,
            style: this.#style(data),
            center: [start.longitude, start.latitude],
            zoom: start.zoom,
            minZoom: -2,
            maxPitch: 0,
            attributionControl: false,
            // Without it, coasts look like stairs.
            canvasContextAttributes: { antialias: true },
            dragRotate: false,
            pitchWithRotate: false,
            touchPitch: false,
            doubleClickZoom: false,
            boxZoom: false,
            // Otherwise, there would be several Europes next to each other.
            renderWorldCopies: isFree || this.#isEndless || this.bounds.west < -180 || this.bounds.east > 180,
            // By default, the world cannot be smaller than the screen.
            transformConstrain: (center, zoom) => {
                const limited = this.#limit({ longitude: center.lng, latitude: center.lat, zoom });
                return { center: new LngLat(limited.longitude, limited.latitude), zoom: limited.zoom };
            },
        });
        const { map } = this;
        map.touchZoomRotate.disableRotation();
        // The arrow keys move the pin instead.
        map.keyboard.disable();
        this.setMovable(settings.canMove);
        map.on('movestart', (event) => {
            if (event.originalEvent) this.#hasMoved = true;
        });
        map.on('click', ({ point }) => {
            const place = this.#placeAt(point.x, point.y);
            if (place && this.canPlace(place)) this.#actions.onPlace?.(place);
        });
        if (actions.onHover) {
            map.on('mousemove', ({ point }) => this.#actions.onHover?.(this.#placeAt(point.x, point.y)));
            map.on('mouseout', () => this.#actions.onHover?.(null));
        }
        // Also while the map moves by itself.
        map.on('move', () => {
            this.#repeatMarkers();
            this.#updateDots();
        });
        map.on('resize', () => this.#repeatMarkers());
        map.getCanvas().addEventListener('keydown', (event) => this.#onKey(event));
        this.reset(false);
    }

    /** Whether a pin is possible here. */
    canPlace({ lat, lng }: Place): boolean {
        if (this.#isFree) return true;
        return this.#isInSection({ lat, lng });
    }

    #isInSection({ lat, lng }: Place): boolean {
        return this.#countries ? isInShape(lng, lat, this.#countries) : isInside(lng, lat, this.bounds);
    }

    /** Only for the Creator, where places outside of the section are possible. */
    isOutside(target: Target): boolean {
        if (target.type === 'point') return !this.#isInSection(target);
        const corners = target.polygons.flat(2);
        if (corners.some(([lng, lat]) => this.#isInSection({ lat, lng: new LngLat(lng, lat).wrap().lng }))) {
            return false;
        }
        // The section can also be completely inside of the target.
        const { west, south, east, north } = this.bounds;
        return !isInArea({ lat: (south + north) / 2, lng: (west + east) / 2 }, target);
    }

    setMovable(canMove: boolean) {
        const { map } = this;
        for (const handler of [map.scrollZoom, map.touchZoomRotate]) {
            if (canMove) handler.enable();
            else handler.disable();
        }
        map.touchZoomRotate.disableRotation();
        // Half of the globe could not be reached otherwise.
        if (canMove || this.#settings.shape === 'globe') map.dragPan.enable();
        else map.dragPan.disable();
    }

    setSpaces(spaces: readonly Covered[]) {
        this.#spaces = spaces;
        this.map.resize();
        if (this.#hasMoved) {
            this.#fit(this.bounds);
            this.map.setPadding(this.#covered);
        } else this.reset(false);
    }

    /** Back to the start. */
    reset(isAnimated: boolean) {
        this.#moveTo(this.#fit(this.bounds), isAnimated);
        this.#hasMoved = false;
    }

    /** Moves the map so that everything is visible, but only if it is not yet, unless this is forced. */
    show(corners: readonly Corner[], isForced = false) {
        if (corners.length === 0 || (!isForced && corners.every((corner) => this.#isVisible(corner)))) return;
        const { west, south, east, north } = boundsAround(corners);
        // Some space for names, and for what is at the edge.
        const marginX = Math.max((east - west) * 0.12, 1);
        const marginY = Math.max((north - south) * 0.12, 1);
        const around = {
            west: west - marginX,
            east: Math.min(east + marginX, west - marginX + 360),
            south: Math.max(south - marginY, -MAX_LATITUDE),
            north: Math.min(north + marginY, MAX_LATITUDE),
        };
        const camera = this.#fit(around);
        this.#moveTo({ ...camera, zoom: Math.min(camera.zoom, MAX_OVERVIEW_ZOOM) }, true);
        this.#hasMoved = true;
    }

    /** What can currently be seen in the part that is not covered. */
    visibleBounds(): Bounds {
        const { width, height } = this.#playableSize();
        // The same places are visible several times.
        const isAllVisible = this.#isEndless && width >= this.#worldSize();
        const steps = 12;
        const corners: Corner[] = [];
        for (let i = 0; i <= steps; i++) {
            for (let j = 0; j <= steps; j++) {
                const place = this.#placeAt(
                    this.#covered.left + (width * i) / steps,
                    this.#covered.top + (height * j) / steps,
                );
                if (place) corners.push([place.lng, place.lat]);
            }
        }
        if (corners.length === 0) return this.bounds;
        const center = this.map.getCenter().lng;
        const around = { west: center - 180, east: center + 180, south: -90, north: 90 };
        const lngs = corners.map(([lng]) => unwrap(lng, around));
        const lats = corners.map(([, lat]) => lat);
        const [first, last] = [Math.min(...lngs), Math.max(...lngs)];
        // Always starts between -180 and 180.
        const west = new LngLat(first, 0).wrap().lng;
        const limit = (lat: number) => Math.min(Math.max(lat, -MAX_LATITUDE), MAX_LATITUDE);
        return {
            west: isAllVisible ? -180 : west,
            east: isAllVisible ? 180 : west + Math.min(last - first, 360),
            south: limit(Math.min(...lats)),
            north: limit(Math.max(...lats)),
        };
    }

    setContent(content: MapContent) {
        this.#content = content;
        this.#updateMarkers();
        // The style is only ready after the first frame.
        if (this.map.isStyleLoaded() || this.map.getSource('target')) this.#updateShapes();
        else {
            this.map.once('load', () => {
                if (!this.#isDestroyed) this.#updateShapes();
            });
        }
    }

    destroy() {
        this.#isDestroyed = true;
        this.map.remove();
    }

    // ---- Content ----

    #updateShapes() {
        const { target, ways, corners, isClosed } = this.#content;
        const lines = JSON.stringify([ways, corners, isClosed]);
        if (this.#drawn?.target === target && this.#drawn.lines === lines) return;
        this.#drawn = { target, lines };
        const set = (name: string, data: GeoJSON) =>
            void this.map.getSource<GeoJSONSource>(name)?.setData(data);
        const polygons = target ? outlineOf(target) : [];
        this.#parts = partsOf(target);
        this.#dotZoom = null;
        this.#updateDots();
        set('target', { type: 'MultiPolygon', coordinates: polygons });
        set('ways', {
            type: 'FeatureCollection',
            features: ways.map(({ from, to }) => line(wayBetween(from, to))),
        });
        const [first] = corners;
        const drawn = first && isClosed ? [...corners, first] : [...corners];
        set('drawing', drawn.length > 1 ? line(drawn) : NOTHING);
        const filled: Polygon = { type: 'Polygon', coordinates: [drawn] };
        set('drawnArea', first && isClosed ? filled : NOTHING);
    }

    /** Tiny parts of the solution would be invisible. Which ones these are depends on the zoom. */
    #updateDots() {
        const source = this.map.getSource<GeoJSONSource>('dots');
        if (!source) return;
        const isGlobe = this.#settings.shape === 'globe';
        const center = this.map.getCenter().lat;
        // On the globe, the same zoom is closer towards the poles.
        const zoom = this.map.getZoom() - (isGlobe ? Math.log2(Math.cos((center * Math.PI) / 180)) : 0);
        const rounded = Math.round(zoom * 10) / 10;
        if (rounded === this.#dotZoom) return;
        this.#dotZoom = rounded;
        const scale = (latitude: number) => kilometersPerPixelAt(rounded, isGlobe ? 0 : latitude);
        void source.setData({ type: 'MultiPoint', coordinates: dotsFor(this.#parts, scale) });
    }

    /** Width of the whole flat world, in pixels. */
    #worldSize(): number {
        return WORLD_SIZE * 2 ** this.map.getZoom();
    }

    /**
     * The library shows every marker only once. So each of them contains copies of itself, which are moved by the
     * width of the world.
     */
    #repeatMarkers() {
        if (!this.#isEndless) return;
        const size = this.#worldSize();
        this.#container.style.setProperty('--map-world-size', `${size}px`);
        // The library keeps a marker on the screen, or at most half a world away from the center.
        const repetitions = Math.ceil(this.#container.clientWidth / size + 0.5);
        if (repetitions === this.#repetitions) return;
        this.#repetitions = repetitions;
        for (const marker of this.#markers.values()) this.#repeat(marker.getElement());
    }

    #repeat(element: HTMLElement) {
        for (const old of element.querySelectorAll(':scope > [data-copy]')) old.remove();
        const picture = element.querySelector(':scope > svg');
        // Not as text, as it would be read several times.
        const label = element.querySelector(':scope > span')?.textContent;
        for (let offset = -this.#repetitions; offset <= this.#repetitions; offset++) {
            if (offset === 0) continue;
            const copy = document.createElement('i');
            copy.dataset.copy = '';
            copy.style.setProperty('--offset', String(offset));
            if (picture) copy.append(picture.cloneNode(true));
            if (label) copy.dataset.label = label;
            element.append(copy);
        }
    }

    /** Everything that should look like other components, and not like the map. */
    #updateMarkers() {
        const { pins, ownPin, target, corners } = this.#content;
        const wanted = new Map<string, () => Marker>();
        for (const { id, place, color, label, isDraft = false } of pins) {
            const isOwn = id === ownPin;
            wanted.set(`pin:${JSON.stringify([id, place, color, label, isDraft, isOwn])}`, () => {
                const marker = this.#marker(`${styles.pin ?? ''} bm-map-pin`, PIN, label, 'bottom');
                const element = marker.getElement();
                element.style.setProperty('--pin-color', color);
                element.toggleAttribute('data-draft', isDraft);
                element.toggleAttribute('data-own', isOwn);
                return isOwn ? this.#draggable(marker, place) : marker.setLngLat(place);
            });
        }
        if (target?.type === 'point') {
            wanted.set(`target:${JSON.stringify(target)}`, () => {
                const marker = this.#marker(
                    `${styles.target ?? ''} bm-map-target`,
                    STAR,
                    target.name,
                    'center',
                ).setLngLat([target.lng, target.lat]);
                if (!this.#actions.onMoveTarget) return marker;
                marker.getElement().toggleAttribute('data-own', true);
                marker.on('dragend', () => this.#actions.onMoveTarget?.(this.#round(marker.getLngLat())));
                return marker.setDraggable(true);
            });
        }
        corners.forEach((corner, index) => {
            wanted.set(`corner:${JSON.stringify([corner, index])}`, () => this.#corner(corner, index));
        });
        for (const [key, marker] of this.#markers) {
            if (wanted.has(key)) continue;
            marker.remove();
            this.#markers.delete(key);
        }
        for (const [key, create] of wanted) {
            if (this.#markers.has(key)) continue;
            const marker = create().addTo(this.map);
            this.#repeat(marker.getElement());
            this.#markers.set(key, marker);
        }
    }

    #marker(className: string, icon: string, label: string | undefined, anchor: 'bottom' | 'center') {
        const element = document.createElement('div');
        element.className = className;
        const picture = document.createElementNS(SVG, 'svg');
        picture.setAttribute('viewBox', '0 0 24 24');
        const path = document.createElementNS(SVG, 'path');
        path.setAttribute('d', icon);
        picture.append(path);
        element.append(picture);
        if (label) {
            const name = document.createElement('span');
            name.textContent = label;
            element.append(name);
        }
        return new Marker({ element, anchor });
    }

    #draggable(marker: Marker, place: Place): Marker {
        marker.setLngLat(place).setDraggable(true);
        marker.on('dragend', () => {
            const moved = this.#round(marker.getLngLat());
            if (this.canPlace(moved)) this.#actions.onPlace?.(moved);
            else marker.setLngLat(place);
        });
        return marker;
    }

    #corner(corner: Corner, index: number): Marker {
        const element = document.createElement('button');
        element.type = 'button';
        element.className = `${styles.corner ?? ''} bm-map-corner`;
        element.setAttribute('aria-label', String(index + 1));
        element.toggleAttribute('data-first', index === 0);
        const marker = new Marker({ element, draggable: true }).setLngLat(corner);
        let wasDragged = false;
        marker.on('dragstart', () => (wasDragged = true));
        marker.on('dragend', () => this.#actions.onMoveCorner?.(index, this.#round(marker.getLngLat())));
        element.addEventListener('click', (event) => {
            // The map must not get another corner at the same place.
            event.stopPropagation();
            if (!wasDragged) this.#actions.onClickCorner?.(index);
            wasDragged = false;
        });
        return marker;
    }

    // ---- Camera ----

    /** Uses the part of the screen in which the section is as large as possible. */
    #fit(bounds: Bounds): Camera {
        const [best] = this.#spaces
            .map((covered) => ({
                covered,
                camera: fitSection(this.#settings.shape, bounds, this.#playableSize(covered)),
            }))
            .sort((a, b) => b.camera.zoom - a.camera.zoom);
        if (!best) return fitSection(this.#settings.shape, bounds, this.#playableSize());
        this.#covered = best.covered;
        return best.camera;
    }

    #moveTo({ longitude, latitude, zoom }: Camera, isAnimated: boolean) {
        const camera = {
            center: [longitude, latitude] as [number, number],
            zoom,
            padding: this.#covered,
        };
        if (isAnimated) this.map.easeTo({ ...camera, duration: MOVE_MS });
        else this.map.jumpTo(camera);
    }

    #isVisible([lng, lat]: Corner): boolean {
        const closest = this.#isEndless ? turnTo(lng, this.map.getCenter().lng) : unwrap(lng, this.bounds);
        const { x, y } = this.map.project([closest, lat]);
        const { width, height } = this.#playableSize();
        const { left, top } = this.#covered;
        if (x < left || x > left + width || y < top || y > top + height) return false;
        // On the other side of the globe, it is not found again.
        const back = this.#placeAt(x, y);
        return back !== null && Math.abs(back.lat - lat) < 1;
    }

    /** Five decimals are about a meter. */
    #round(lngLat: LngLat): Place {
        const { lng, lat } = lngLat.wrap();
        return { lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)) };
    }

    /** Null next to the globe, where the library returns the closest point of its edge. */
    #placeAt(x: number, y: number): Place | null {
        const lngLat = this.map.unproject([x, y]);
        if (Math.abs(lngLat.lat) > 90) return null;
        // Next to the world, there is nothing that would be somewhere else on the map.
        if (!this.map.getRenderWorldCopies() && Math.abs(lngLat.lng) > 180) return null;
        const back = this.map.project(lngLat);
        return Math.hypot(back.x - x, back.y - y) > 2 ? null : this.#round(lngLat);
    }

    #onKey(event: KeyboardEvent) {
        const [dx, dy] = KEYS[event.key] ?? [0, 0];
        const { onPlace } = this.#actions;
        if ((!dx && !dy) || !onPlace || this.#content.corners.length > 0) return;
        event.preventDefault();
        const own = this.#content.pins.find(({ id }) => id === this.#content.ownPin);
        const center = this.map.getCenter();
        const { x, y } = this.map.project(own ? [own.place.lng, own.place.lat] : center);
        const step = event.shiftKey ? 25 : 4;
        // The first key only shows where the pin is.
        const place = own ? this.#placeAt(x + dx * step, y + dy * step) : this.#round(center);
        if (place && this.canPlace(place)) onPlace(place);
    }

    #playableSize({ top, right, bottom, left } = this.#covered): Size {
        const { clientWidth, clientHeight } = this.#container;
        return {
            width: Math.max(clientWidth - left - right, 100),
            height: Math.max(clientHeight - top - bottom, 100),
            // Belongs to the standard field of view of the library.
            cameraDistance: 1.5 * clientHeight,
        };
    }

    #limit(camera: Camera): Camera {
        const bounds = this.#isFree ? PRESETS.world : this.bounds;
        return limitCamera(this.#settings.shape, bounds, this.#playableSize(), camera);
    }

    // ---- Look ----

    #style({ countries, countryBorders, stateBorders, lakes, rivers }: MapData): StyleSpecification {
        const { shape, borders, look } = this.#settings;
        const isPhysical = look === 'physical';
        const variables = getComputedStyle(this.#container);
        const color = (name: string) => readColor(variables.getPropertyValue(`--bm-${name}`));
        // The closer, the more of them. The largest ones have the lowest rank.
        const byRank: ExpressionSpecification = ['<=', ['get', 'rank'], ['+', ['zoom'], 2]];
        const outside = outsideOf(this.bounds, this.#countries);
        const source = (data: GeoJSON) => ({ type: 'geojson' as const, data, maxzoom: MAX_TILE_ZOOM });
        const target = color('map-target');
        return {
            version: 8,
            projection: { type: shape === 'globe' ? 'globe' : 'mercator' },
            sources: {
                land: source(countries),
                countryBorders: source(borders === 'none' ? NOTHING : countryBorders),
                stateBorders: source(borders === 'states' ? stateBorders : NOTHING),
                outside: source(outside ?? NOTHING),
                lakes: source(lakes),
                target: source(NOTHING),
                dots: source(NOTHING),
                ways: source(NOTHING),
                drawing: source(NOTHING),
                drawnArea: source(NOTHING),
                ...(isPhysical && {
                    rivers: source(rivers),
                    relief: {
                        type: 'raster',
                        tiles: ['relief://{z}/{x}/{y}'],
                        tileSize: RELIEF_TILE_SIZE,
                        maxzoom: RELIEF_MAX_ZOOM,
                    },
                }),
            },
            layers: [
                { id: 'water', type: 'background', paint: { 'background-color': color('map-water') } },
                ...(isPhysical
                    ? [
                          {
                              id: 'relief',
                              type: 'raster' as const,
                              source: 'relief',
                              paint: { 'raster-fade-duration': 0 },
                          },
                          {
                              id: 'rivers',
                              type: 'line' as const,
                              source: 'rivers',
                              filter: byRank,
                              paint: { 'line-color': RELIEF_RIVER, 'line-width': 1.1 },
                          },
                      ]
                    : [
                          {
                              id: 'land',
                              type: 'fill' as const,
                              source: 'land',
                              paint: { 'fill-color': color('map-land') },
                          },
                      ]),
                {
                    id: 'lakes',
                    type: 'fill',
                    source: 'lakes',
                    filter: byRank,
                    paint: { 'fill-color': color('map-water') },
                },
                {
                    id: 'stateBorders',
                    type: 'line',
                    source: 'stateBorders',
                    paint: {
                        'line-color': color(isPhysical ? 'map-border' : 'map-state-border'),
                        'line-width': 0.7,
                        'line-opacity': isPhysical ? 0.5 : 1,
                    },
                },
                {
                    id: 'countryBorders',
                    type: 'line',
                    source: 'countryBorders',
                    paint: { 'line-color': color('map-border'), 'line-width': 1.3 },
                },
                {
                    id: 'outside',
                    type: 'fill',
                    source: 'outside',
                    paint: { 'fill-color': color('map-outside'), 'fill-opacity': 0.72 },
                },
                ...['target', 'drawnArea'].map((name) => ({
                    id: name,
                    type: 'fill' as const,
                    source: name,
                    paint: { 'fill-color': target, 'fill-opacity': 0.4 },
                })),
                ...['target', 'drawing'].map((name) => ({
                    id: `${name}Outline`,
                    type: 'line' as const,
                    source: name,
                    paint: { 'line-color': target, 'line-width': 2.5 },
                })),
                {
                    id: 'dots',
                    type: 'circle',
                    source: 'dots',
                    paint: {
                        'circle-radius': 5,
                        'circle-color': target,
                        'circle-stroke-color': color('color-background'),
                        'circle-stroke-width': 1.5,
                    },
                },
                {
                    id: 'ways',
                    type: 'line',
                    source: 'ways',
                    paint: {
                        'line-color': color('map-way'),
                        'line-width': 2,
                        'line-dasharray': [2, 1.5],
                    },
                },
            ],
        };
    }
}

/** Closer views use the same tiles, as they already contain every detail. */
const MAX_TILE_ZOOM = 6;

/** The relief is a picture, so its colors cannot be changed. This is the one of its sea. */
const RELIEF_SEA = '#78a6cd';
const RELIEF_RIVER = '#4a7fae';

const SVG = 'http://www.w3.org/2000/svg';
const PIN =
    'M12 23C6.500 16.500 4 13 4 9a8 8 0 0 1 16 0c0 4-2.500 7.500-8 14zM12 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6z';
const STAR =
    'M12 2.500l2.900 6.200 6.800.800-5 4.700 1.300 6.700-6-3.300-6 3.300 1.300-6.700-5-4.700 6.800-.800z';

const KEYS: Record<string, [number, number]> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
};

/** Skins can use any way of writing a color, but the map library only knows the common ones. */
function readColor(css: string): string {
    const context = new OffscreenCanvas(1, 1).getContext('2d');
    if (!context) return css.trim();
    context.fillStyle = css.trim();
    context.fillRect(0, 0, 1, 1);
    const [red = 0, green = 0, blue = 0, alpha = 0] = context.getImageData(0, 0, 1, 1).data;
    return `rgba(${red}, ${green}, ${blue}, ${alpha / 255})`;
}
