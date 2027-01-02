import { z } from 'zod';
import { buzzerPointsSchema, pointsSchema, type BuzzerPoints } from '@/domain/battle/buzzerPoints.ts';
import { timerSecondsSchema } from '@/domain/timer.ts';
import {
    nothingLeftSchema,
    strikeCountSchema,
    type NothingLeft,
    type StrikeCount,
} from '@/domain/strikes.ts';
import type { Game, Kind, RoundOf } from './schema.ts';

/** What rounds can inherit from their game. Every kind of round has settings of its own. */

export const MIN_SECONDS = 3;
export const MAX_SECONDS = 30;
/** How long a question or item is shown. */
const secondsSchema = z.int().min(MIN_SECONDS).max(MAX_SECONDS);

export const MIN_REVEAL_SECONDS = 1;
export const MAX_REVEAL_SECONDS = 10;

/** Either the first choice counts, or the one at the end of the time. */
export const ANSWERING = ['immediately', 'untilTime'] as const;
export type Answering = (typeof ANSWERING)[number];

/** For all kinds in which the last one standing wins. What is missing is inherited. */
const strikeSettingsShape = {
    strikes: strikeCountSchema.optional(),
    nothingLeft: nothingLeftSchema.optional(),
    points: pointsSchema.optional(),
};

export const rapidSettingsShape = {
    seconds: secondsSchema.optional(),
    /** How long everyone sees what was right, until the next question follows. */
    revealSeconds: z.int().min(MIN_REVEAL_SECONDS).max(MAX_REVEAL_SECONDS).optional(),
    answering: z.enum(ANSWERING).optional(),
    ...strikeSettingsShape,
};

export const TIMER_STARTS = ['manual', 'item'] as const;

const choiceTimerSchema = z.object({
    /** Either only by the host, or with every new item. */
    start: z.enum(TIMER_STARTS),
    seconds: timerSecondsSchema,
    /** Logs everything in when the time is up. */
    autoLogin: z.boolean(),
});
export type ChoiceTimer = z.infer<typeof choiceTimerSchema>;

export const higherLowerSettingsShape = {
    ...strikeSettingsShape,
    timer: choiceTimerSchema.optional(),
};

export const liarSettingsShape = {
    seconds: secondsSchema.optional(),
    points: buzzerPointsSchema.optional(),
};

export const inheritanceSchema = z.object({
    rapid: z.object(rapidSettingsShape).optional(),
    liar: z.object(liarSettingsShape).optional(),
    higherLower: z.object(higherLowerSettingsShape).optional(),
});

/** For all kinds in which the last one standing wins. */
export interface StrikeSettings {
    strikes: StrikeCount;
    nothingLeft: NothingLeft;
    points: number;
}

export interface RapidSettings extends StrikeSettings {
    seconds: number;
    revealSeconds: number;
    answering: Answering;
}

export interface LiarSettings {
    seconds: number;
    points: BuzzerPoints;
}

export interface HigherLowerSettings extends StrikeSettings {
    timer: ChoiceTimer;
}

export interface Settings {
    rapid: RapidSettings;
    higherLower: HigherLowerSettings;
    liar: LiarSettings;
}

export const STANDARD_SETTINGS: Settings = {
    higherLower: {
        strikes: 1,
        nothingLeft: 'nobody',
        points: 1,
        timer: { start: 'manual', seconds: 30, autoLogin: true },
    },
    rapid: {
        seconds: 5,
        revealSeconds: 2,
        answering: 'immediately',
        strikes: 1,
        nothingLeft: 'nobody',
        points: 1,
    },
    liar: { seconds: 10, points: { correct: 1, wrongEffect: 'others', wrong: 1 } },
};

/** Only the settings, without everything that is missing. */
function ownSettings<K extends Kind>(kind: K, source: object): Partial<Settings[K]> {
    const keys = Object.keys(STANDARD_SETTINGS[kind]);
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
