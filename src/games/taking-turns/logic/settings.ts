import { z } from 'zod';
import { pointsSchema } from '@/domain/battle/buzzerPoints.ts';
import {
    nothingLeftSchema,
    strikeCountSchema,
    type NothingLeft,
    type StrikeCount,
} from '@/domain/strikes.ts';

/** What rounds can inherit from their game. */

/** The host only needs a timer to force a move, so it is short. */
export const TURN_SECONDS = [5, 10, 15, 20, 30, 60] as const;
export type TurnSeconds = (typeof TURN_SECONDS)[number];

/** What is missing is inherited. */
export const roundSettingsShape = {
    strikes: strikeCountSchema.optional(),
    points: pointsSchema.optional(),
    nothingLeft: nothingLeftSchema.optional(),
};

export const inheritanceSchema = z.object({
    ...roundSettingsShape,
    timerSeconds: z.literal(TURN_SECONDS).optional(),
});
export type Inheritance = z.infer<typeof inheritanceSchema>;

export interface RoundSettings {
    strikes: StrikeCount;
    points: number;
    nothingLeft: NothingLeft;
}

export interface Settings extends RoundSettings {
    timerSeconds: TurnSeconds;
}

export const STANDARD_SETTINGS: Settings = {
    strikes: 1,
    points: 1,
    nothingLeft: 'nobody',
    timerSeconds: 15,
};

interface WithInheritance {
    inheritance?: Inheritance | undefined;
}

/** What all rounds without own values have. */
export function inheritedSettings({ inheritance }: WithInheritance): Settings {
    return {
        strikes: inheritance?.strikes ?? STANDARD_SETTINGS.strikes,
        points: inheritance?.points ?? STANDARD_SETTINGS.points,
        nothingLeft: inheritance?.nothingLeft ?? STANDARD_SETTINGS.nothingLeft,
        timerSeconds: inheritance?.timerSeconds ?? STANDARD_SETTINGS.timerSeconds,
    };
}

type OwnSettings = { [Key in keyof RoundSettings]?: RoundSettings[Key] | undefined };

export function resolveSettings(game: WithInheritance, own: OwnSettings): Settings {
    const inherited = inheritedSettings(game);
    return {
        ...inherited,
        strikes: own.strikes ?? inherited.strikes,
        points: own.points ?? inherited.points,
        nothingLeft: own.nothingLeft ?? inherited.nothingLeft,
    };
}
