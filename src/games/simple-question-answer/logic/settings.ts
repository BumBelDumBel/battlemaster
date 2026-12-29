import { z } from 'zod';

/** Points and timers, which rounds can inherit from their game. */

export const MAX_POINTS = 100;
export const TIMER_SECONDS = [5, 10, 15, 20, 30, 60] as const;
export type TimerSeconds = (typeof TIMER_SECONDS)[number];

const pointsSchema = z.int().min(0).max(MAX_POINTS);
export const timerSecondsSchema = z.literal(TIMER_SECONDS);

export const WRONG_EFFECTS = ['none', 'lose', 'others'] as const;
export const STRATEGIES = ['closest', 'ranked'] as const;
export const BUZZER_STARTS = ['manual', 'buzz'] as const;
export const LOGIN_STARTS = ['manual', 'first', 'last'] as const;

const buzzerPointsSchema = z.object({
    correct: pointsSchema,
    /** Whether whoever is wrong loses points, or all others get them. */
    wrongEffect: z.enum(WRONG_EFFECTS),
    wrong: pointsSchema,
});
const correctPointsSchema = z.object({ correct: pointsSchema });
const distancePointsSchema = z.object({
    strategy: z.enum(STRATEGIES),
    /** Only for the strategy `closest`. */
    closest: pointsSchema,
    /** In addition, for whoever is exactly right. */
    bonus: pointsSchema,
});
const buzzerTimerSchema = z.object({ start: z.enum(BUZZER_STARTS), seconds: timerSecondsSchema });
const loginTimerSchema = z.object({
    /** When the first player has logged in, or when only the last one is missing. */
    start: z.enum(LOGIN_STARTS),
    seconds: timerSecondsSchema,
    /** Whether answering is closed at the end. */
    autoLogin: z.boolean(),
});

export type BuzzerPoints = z.infer<typeof buzzerPointsSchema>;
export type CorrectPoints = z.infer<typeof correctPointsSchema>;
export type DistancePoints = z.infer<typeof distancePointsSchema>;
export type BuzzerTimer = z.infer<typeof buzzerTimerSchema>;
export type LoginTimer = z.infer<typeof loginTimerSchema>;
export type AnyPoints = BuzzerPoints | CorrectPoints | DistancePoints;
export type AnyTimer = BuzzerTimer | LoginTimer;

/** Both are missing if they are inherited. */
export const buzzerSettingsShape = {
    points: buzzerPointsSchema.optional(),
    timer: buzzerTimerSchema.optional(),
};
export const choiceSettingsShape = {
    points: correctPointsSchema.optional(),
    timer: loginTimerSchema.optional(),
};
export const distanceSettingsShape = {
    points: distancePointsSchema.optional(),
    timer: loginTimerSchema.optional(),
};

const buzzerSettings = z.object(buzzerSettingsShape).optional();
const choiceSettings = z.object(choiceSettingsShape).optional();
const distanceSettings = z.object(distanceSettingsShape).optional();

export const inheritanceSchema = z.object({
    buzzer: buzzerSettings,
    multibuzzer: buzzerSettings,
    input: choiceSettings,
    estimation: distanceSettings,
    yesNo: choiceSettings,
    multipleChoice: choiceSettings,
    color: distanceSettings,
    map: distanceSettings,
});
export type Inheritance = z.infer<typeof inheritanceSchema>;
export type AnswerTypeName = keyof Inheritance;

export interface Settings {
    points: AnyPoints;
    timer: AnyTimer;
}

const BUZZER = {
    points: { correct: 1, wrongEffect: 'none', wrong: 1 },
    timer: { start: 'manual', seconds: 5 },
} as const satisfies { points: BuzzerPoints; timer: BuzzerTimer };
const LOGIN_TIMER = { start: 'manual', seconds: 30, autoLogin: true } as const satisfies LoginTimer;
const CHOICE = { points: { correct: 1 }, timer: LOGIN_TIMER } as const;
const DISTANCE = {
    points: { strategy: 'closest', closest: 1, bonus: 0 },
    timer: LOGIN_TIMER,
} as const satisfies { points: DistancePoints; timer: LoginTimer };

export const STANDARD_SETTINGS = {
    buzzer: BUZZER,
    multibuzzer: BUZZER,
    input: CHOICE,
    estimation: DISTANCE,
    yesNo: CHOICE,
    multipleChoice: CHOICE,
    color: DISTANCE,
    map: DISTANCE,
} as const satisfies Record<AnswerTypeName, Settings>;

interface WithInheritance {
    inheritance?: Inheritance | undefined;
}

/** What rounds of the given type inherit. */
export function inheritedSettings({ inheritance }: WithInheritance, type: AnswerTypeName): Settings {
    const own = inheritance?.[type];
    const standard = STANDARD_SETTINGS[type];
    return { points: own?.points ?? standard.points, timer: own?.timer ?? standard.timer };
}

/** An answer type with the settings that are used when playing. */
type Resolved<T> = T & { [Key in 'points' | 'timer']: NonNullable<T[Key & keyof T]> };
interface Resolvable {
    type: AnswerTypeName;
    points?: AnyPoints | undefined;
    timer?: AnyTimer | undefined;
}

/** Looks up everything that is inherited. */
export function resolveSettings<T extends Resolvable>(
    game: WithInheritance,
    answerType: T,
): T extends unknown ? Resolved<T> : never {
    const inherited = inheritedSettings(game, answerType.type);
    return {
        ...answerType,
        points: answerType.points ?? inherited.points,
        timer: answerType.timer ?? inherited.timer,
    } as T extends unknown ? Resolved<T> : never;
}
