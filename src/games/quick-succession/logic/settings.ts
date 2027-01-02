import { z } from 'zod';
import { buzzerPointsSchema, type BuzzerPoints } from '@/domain/battle/buzzerPoints.ts';
import type { Game, Kind, RoundOf } from './schema.ts';

/** What rounds can inherit from their game. Every kind of round has settings of its own. */

export const MIN_SECONDS = 3;
export const MAX_SECONDS = 30;
/** How long a question or item is shown. */
const secondsSchema = z.int().min(MIN_SECONDS).max(MAX_SECONDS);

/** What is missing is inherited. */
export const liarSettingsShape = {
    seconds: secondsSchema.optional(),
    points: buzzerPointsSchema.optional(),
};

export const inheritanceSchema = z.object({
    liar: z.object(liarSettingsShape).optional(),
});

export interface LiarSettings {
    seconds: number;
    points: BuzzerPoints;
}

export interface Settings {
    liar: LiarSettings;
}

export const STANDARD_SETTINGS: Settings = {
    liar: { seconds: 10, points: { correct: 1, wrongEffect: 'others', wrong: 1 } },
};

/** The names of all settings of a kind. */
export const settingsOf = <K extends Kind>(kind: K) =>
    Object.keys(STANDARD_SETTINGS[kind]) as (keyof Settings[K])[];

/** Only the settings, without everything that is missing. */
function ownSettings<K extends Kind>(kind: K, source: object): Partial<Settings[K]> {
    const keys: readonly PropertyKey[] = settingsOf(kind);
    return Object.fromEntries(
        Object.entries(source).filter(([key, value]) => keys.includes(key) && value !== undefined),
    ) as Partial<Settings[K]>;
}

/** What all rounds of this kind without own values have. */
export function inheritedSettings<K extends Kind>(game: Pick<Game, 'inheritance'>, kind: K): Settings[K] {
    return { ...STANDARD_SETTINGS[kind], ...ownSettings(kind, game.inheritance?.[kind] ?? {}) };
}

export function resolveSettings<K extends Kind>(
    game: Pick<Game, 'inheritance'>,
    round: RoundOf<K>,
): Settings[K] {
    const kind = round.kind;
    return { ...inheritedSettings(game, kind), ...ownSettings(kind, round) };
}
