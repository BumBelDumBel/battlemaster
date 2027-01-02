import { z } from 'zod';
import { PRESET_NAMES, PRESETS, type Bounds } from './bounds.ts';

/** How a map looks, and which part of the world it shows. */

export const MAP_SHAPES = ['flat', 'globe'] as const;
export const MAP_BORDERS = ['none', 'countries', 'states'] as const;
export const MAP_LOOKS = ['basic', 'physical'] as const;

const latitude = z.number().min(-85).max(85);

export const mapSectionSchema = z.discriminatedUnion('type', [
    z.object({ type: z.literal('preset'), name: z.enum(PRESET_NAMES) }),
    z
        .object({
            type: z.literal('bounds'),
            west: z.number().min(-180).max(180),
            south: latitude,
            /** More than 180 if the section crosses the date line. */
            east: z.number().max(540),
            north: latitude,
        })
        .refine(({ west, east }) => west < east && east - west <= 360, { path: ['east'] })
        .refine(({ south, north }) => south < north, { path: ['north'] }),
    z.object({
        type: z.literal('countries'),
        /** Those of Natural Earth, which are mostly the ones of ISO 3166 with three letters. */
        codes: z.array(z.string().min(1)).min(1),
        /** Leaves out everything that is far away from the largest part of each country. */
        mainland: z.boolean().optional(),
    }),
]);

export const mapSettingsShape = {
    shape: z.enum(MAP_SHAPES),
    section: mapSectionSchema,
    borders: z.enum(MAP_BORDERS),
    look: z.enum(MAP_LOOKS),
    /** Whether players can move and zoom. A globe can always be turned. */
    canMove: z.boolean(),
};

export type MapShape = (typeof MAP_SHAPES)[number];
export type MapBorders = (typeof MAP_BORDERS)[number];
export type MapLook = (typeof MAP_LOOKS)[number];
export type MapSection = z.infer<typeof mapSectionSchema>;
export type MapSettings = z.infer<z.ZodObject<typeof mapSettingsShape>>;

/** Null for countries, as their outline is only known by the map. */
export function boundsOfSection(section: MapSection): Bounds | null {
    switch (section.type) {
        case 'preset':
            return PRESETS[section.name];
        case 'bounds':
            return section;
        case 'countries':
            return null;
    }
}
