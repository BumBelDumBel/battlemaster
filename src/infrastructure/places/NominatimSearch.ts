import { z } from 'zod';
import type { FoundPlace, PlaceSearch } from '@/application/ports/places.ts';
import { simplify } from '@/domain/geo/shapes.ts';
import { placeSchema, type AreaTarget, type Corner } from '@/domain/geo/targets.ts';

/** The address also has to be allowed by the Content Security Policy. */
const ADDRESS = 'https://nominatim.openstreetmap.org/search';
const MAX_RESULTS = 8;
const TIMEOUT = 15_000;
/** The usage policy allows one request per second. */
const PAUSE = 1100;

const cornerSchema = z.array(z.number()).min(2);
const ringSchema = z.array(cornerSchema).min(4);
const outlineSchema = z.discriminatedUnion('type', [
    z.object({ type: z.literal('Polygon'), coordinates: z.array(ringSchema).min(1) }),
    z.object({ type: z.literal('MultiPolygon'), coordinates: z.array(z.array(ringSchema).min(1)).min(1) }),
]);

const resultsSchema = z.array(
    z.object({
        place_id: z.number(),
        lat: z.coerce.number().pipe(placeSchema.shape.lat),
        lon: z.coerce.number().pipe(placeSchema.shape.lng),
        name: z.string().optional(),
        display_name: z.string(),
        addresstype: z.string().optional(),
        /** Many places are only a point or a line. */
        geojson: outlineSchema.nullable().catch(null).optional(),
    }),
);

function polygonsOf(
    outline: z.infer<typeof outlineSchema> | null | undefined,
): AreaTarget['polygons'] | null {
    if (!outline) return null;
    const polygons = outline.type === 'Polygon' ? [outline.coordinates] : outline.coordinates;
    return simplify(
        polygons.map((rings) => rings.map((ring) => ring.map(([lng = 0, lat = 0]): Corner => [lng, lat]))),
    );
}

function toPlace(result: z.infer<typeof resultsSchema>[number]): FoundPlace {
    const { display_name: address, addresstype } = result;
    const [first = address, ...rest] = address.split(', ');
    return {
        id: String(result.place_id),
        name: result.name?.trim() ? result.name : first,
        detail: [addresstype?.replaceAll('_', ' '), rest.join(', ')].filter(Boolean).join(' · '),
        place: { lat: result.lat, lng: result.lon },
        polygons: polygonsOf(result.geojson),
    };
}

/**
 * Searches in OpenStreetMap. The rules of the service have to be respected, otherwise the app gets blocked:
 * https://operations.osmfoundation.org/policies/nominatim/
 */
export class NominatimSearch implements PlaceSearch {
    readonly #cache = new Map<string, FoundPlace[]>();
    #last: Promise<unknown> = Promise.resolve();

    async search(text: string): Promise<FoundPlace[]> {
        const wanted = text.trim().replace(/\s+/g, ' ');
        if (wanted === '') return [];
        const known = this.#cache.get(wanted);
        if (known) return known;
        // One after another, with a pause in between, no matter whether they succeed.
        const request = this.#last.then(() => this.#cache.get(wanted) ?? this.#request(wanted));
        this.#last = request
            .catch(() => undefined)
            .then(() => new Promise((resolve) => setTimeout(resolve, PAUSE)));
        const found = await request;
        this.#cache.set(wanted, found);
        return found;
    }

    async #request(text: string): Promise<FoundPlace[]> {
        const parameters = new URLSearchParams({
            q: text,
            format: 'jsonv2',
            limit: String(MAX_RESULTS),
            polygon_geojson: '1',
            polygon_threshold: '0.002',
            'accept-language': 'en',
        });
        const response = await fetch(`${ADDRESS}?${parameters.toString()}`, {
            signal: AbortSignal.timeout(TIMEOUT),
            credentials: 'omit',
        });
        if (!response.ok) throw new Error(`The search has failed with status ${response.status}`);
        return resultsSchema.parse(await response.json()).map(toPlace);
    }
}
