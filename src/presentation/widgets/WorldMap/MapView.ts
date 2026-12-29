import {
    addProtocol,
    LngLat,
    Map as LibraryMap,
    Marker,
    setWorkerUrl,
    type ExpressionSpecification,
    type PaddingOptions,
    type StyleSpecification,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { isInside, PRESETS, type Bounds } from '@/domain/geo/bounds.ts';
import { boundsOfSection, type MapSettings } from '@/domain/geo/mapSettings.ts';
import type { Place } from '@/domain/geo/targets.ts';
import { RELIEF_MAX_ZOOM, RELIEF_TILE_SIZE, reliefTile, type MapData } from './mapData.ts';
import {
    fitSection,
    isInCountry,
    limitCamera,
    outsideOf,
    sectionOfCountry,
    type Camera,
} from './sections.ts';

setWorkerUrl(workerUrl);
addProtocol('relief', ({ url }) => Promise.resolve({ data: reliefTile(url) }));

/** What is covered by other components at each side, in pixels. */
export type Covered = Required<PaddingOptions>;

/** The map without React. The only code that knows the map library. */
export class MapView {
    readonly map: LibraryMap;
    readonly bounds: Bounds;
    readonly #container: HTMLElement;
    readonly #settings: MapSettings;
    readonly #country: MapData['countries']['features'][number]['geometry'] | null;
    #covered: Covered;
    #hasMoved = false;
    #pin: Marker | null = null;

    constructor(
        container: HTMLElement,
        data: MapData,
        settings: MapSettings,
        covered: Covered,
        onPlace: (place: Place) => void,
    ) {
        const { shape, section, canMove } = settings;
        this.#container = container;
        this.#settings = settings;
        this.#covered = covered;
        this.#country =
            section.type === 'country'
                ? (data.countries.features.find(({ properties }) => properties.id === section.code)
                      ?.geometry ?? null)
                : null;
        this.bounds = this.#country
            ? sectionOfCountry(this.#country)
            : (boundsOfSection(section) ?? PRESETS.world);

        // The library draws nothing beyond the poles of the flat map.
        // The surroundings of the map have to fit to the picture of the relief.
        if (settings.look === 'physical') container.style.setProperty('--bm-map-water', RELIEF_SEA);
        else container.style.removeProperty('--bm-map-water');
        container.toggleAttribute('data-limited', outsideOf(this.bounds, this.#country) !== null);
        const start = fitSection(shape, this.bounds, this.#playableSize());
        this.map = new LibraryMap({
            container,
            style: this.#style(data),
            center: [start.longitude, start.latitude],
            zoom: start.zoom,
            minZoom: -2,
            maxPitch: 0,
            attributionControl: false,
            dragRotate: false,
            pitchWithRotate: false,
            touchPitch: false,
            doubleClickZoom: false,
            boxZoom: false,
            // Otherwise, there would be several Europes next to each other.
            renderWorldCopies: this.bounds.west < -180 || this.bounds.east > 180,
            // By default, the world cannot be smaller than the screen.
            transformConstrain: (center, zoom) => {
                const limited = this.#limit({
                    longitude: center.lng,
                    latitude: center.lat,
                    zoom,
                });
                return { center: new LngLat(limited.longitude, limited.latitude), zoom: limited.zoom };
            },
        });
        const { map } = this;
        map.touchZoomRotate.disableRotation();
        map.keyboard.disable();
        if (!canMove) {
            map.scrollZoom.disable();
            map.touchZoomRotate.disable();
            // Half of the globe could not be reached otherwise.
            if (shape === 'flat') map.dragPan.disable();
        }
        map.on('movestart', (event) => {
            if (event.originalEvent) this.#hasMoved = true;
        });
        map.on('click', ({ point, lngLat }) => {
            // Next to the globe, the library returns the closest point of its edge.
            if (map.project(lngLat).dist(point) > 2) return;
            const place = lngLat.wrap();
            if (this.canPlace(place)) onPlace(place);
        });
        this.reset(false);
    }

    /** Whether a pin is possible here. */
    canPlace({ lat, lng }: Place): boolean {
        return this.#country ? isInCountry(lng, lat, this.#country) : isInside(lng, lat, this.bounds);
    }

    setCovered(covered: Covered) {
        this.#covered = covered;
        this.map.resize();
        if (this.#hasMoved) this.map.setPadding(covered);
        else this.reset(false);
    }

    /** Back to the start. */
    reset(isAnimated: boolean) {
        const { longitude, latitude, zoom } = fitSection(
            this.#settings.shape,
            this.bounds,
            this.#playableSize(),
        );
        this.#hasMoved = false;
        const camera = {
            center: [longitude, latitude] as [number, number],
            zoom,
            padding: this.#covered,
        };
        if (isAnimated) this.map.easeTo({ ...camera, duration: 600 });
        else this.map.jumpTo(camera);
    }

    showPin(place: Place | null, color: string) {
        this.#pin?.remove();
        this.#pin = place && new Marker({ color }).setLngLat(place).addTo(this.map);
    }

    destroy() {
        this.map.remove();
    }

    #playableSize() {
        const { clientWidth, clientHeight } = this.#container;
        const { top, right, bottom, left } = this.#covered;
        return {
            width: Math.max(clientWidth - left - right, 100),
            height: Math.max(clientHeight - top - bottom, 100),
            // Belongs to the standard field of view of the library.
            cameraDistance: 1.5 * clientHeight,
        };
    }

    #limit(camera: Camera): Camera {
        return limitCamera(this.#settings.shape, this.bounds, this.#playableSize(), camera);
    }

    #style({ countries, countryBorders, stateBorders, lakes, rivers }: MapData): StyleSpecification {
        const { shape, borders, look } = this.#settings;
        const isPhysical = look === 'physical';
        const variables = getComputedStyle(this.#container);
        const color = (name: string) => variables.getPropertyValue(`--bm-map-${name}`).trim();
        // The closer, the more of them. The largest ones have the lowest rank.
        const byRank: ExpressionSpecification = ['<=', ['get', 'rank'], ['+', ['zoom'], 2]];
        const outside = outsideOf(this.bounds, this.#country);
        const empty = { type: 'FeatureCollection' as const, features: [] };
        const source = (data: GeoJSON.GeoJSON) => ({
            type: 'geojson' as const,
            data,
            maxzoom: MAX_TILE_ZOOM,
        });
        return {
            version: 8,
            projection: { type: shape === 'globe' ? 'globe' : 'mercator' },
            sources: {
                land: source(countries),
                countryBorders: source(borders === 'none' ? empty : countryBorders),
                stateBorders: source(borders === 'states' ? stateBorders : empty),
                outside: source(outside ?? empty),
                lakes: source(lakes),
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
                {
                    id: 'water',
                    type: 'background',
                    paint: { 'background-color': color('water') },
                },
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
                              paint: { 'fill-color': color('land') },
                          },
                      ]),
                {
                    id: 'lakes',
                    type: 'fill',
                    source: 'lakes',
                    filter: byRank,
                    paint: { 'fill-color': color('water') },
                },
                {
                    id: 'stateBorders',
                    type: 'line',
                    source: 'stateBorders',
                    paint: {
                        'line-color': color(isPhysical ? 'border' : 'state-border'),
                        'line-width': 0.7,
                        'line-opacity': isPhysical ? 0.5 : 1,
                    },
                },
                {
                    id: 'countryBorders',
                    type: 'line',
                    source: 'countryBorders',
                    paint: { 'line-color': color('border'), 'line-width': 1.3 },
                },
                {
                    id: 'outside',
                    type: 'fill',
                    source: 'outside',
                    paint: { 'fill-color': color('outside'), 'fill-opacity': 0.72 },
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
