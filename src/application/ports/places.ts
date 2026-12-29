import type { AreaTarget, Place } from '@/domain/geo/targets.ts';

/** Finding places that are not part of the app. Only used while creating battles. */

export interface FoundPlace {
    id: string;
    name: string;
    /** What it is and where, to tell places with the same name apart. */
    detail: string;
    place: Place;
    /** Null if only the position is known. */
    polygons: AreaTarget['polygons'] | null;
}

export interface PlaceSearch {
    /** Sends the text to another service, so it must only be called when the user asks for it. */
    search(text: string): Promise<FoundPlace[]>;
}
