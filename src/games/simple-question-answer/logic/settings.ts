import { z } from 'zod';
import { MAX_STEP_SECONDS, MIN_STEP_SECONDS } from '@/domain/steps.ts';

/** Points and timers, which rounds can inherit from their game. */

export const MAX_POINTS = 100;
export const TIMER_SECONDS = [5, 10, 15, 20, 30, 60, 90, 120, 180] as const;
export type TimerSeconds = (typeof TIMER_SECONDS)[number];

const pointsSchema = z.int().min(0).max(MAX_POINTS);
export const timerSecondsSchema = z.literal(TIMER_SECONDS);

export const WRONG_EFFECTS = ['none', 'lose', 'others'] as const;
export const STRATEGIES = ['closest', 'ranked'] as const;
/** For answers that consist of several parts. */
export const ORDER_STRATEGIES = ['all', 'most', 'each'] as const;
/** For as many answers as possible. Wrong ones only matter with the last two. */
export const LIST_STRATEGIES = ['most', 'ranked', 'each', 'risky', 'full'] as const;
export const BUZZER_STARTS = ['manual', 'buzz'] as const;
/** A wrong answer in a field has no consequence. */
export const FIELD_STRATEGIES = ['most', 'ranked', 'each'] as const;
export const LOGIN_STARTS = ['manual', 'round', 'first', 'last'] as const;
/** Everyone answers until the time is up. With `host`, nobody can answer before the host has started the timer. */
export const COLLECT_STARTS = ['host', 'round', 'none'] as const;

const buzzerPointsSchema = z.object({
    correct: pointsSchema,
    /** Whether whoever is wrong loses points, or all others get them. */
    wrongEffect: z.enum(WRONG_EFFECTS),
    wrong: pointsSchema,
});
/** What a correct answer is worth depends on how many hints are still hidden. */
const hintPointsSchema = buzzerPointsSchema.omit({ correct: true });
const correctPointsSchema = z.object({ correct: pointsSchema });
const distancePointsSchema = z.object({
    strategy: z.enum(STRATEGIES),
    /** Only for the strategy `closest`. */
    closest: pointsSchema,
    /** In addition, for whoever is exactly right. */
    bonus: pointsSchema,
});
const orderPointsSchema = z.object({ strategy: z.enum(ORDER_STRATEGIES), correct: pointsSchema });
const listPointsSchema = z.object({ strategy: z.enum(LIST_STRATEGIES), correct: pointsSchema });
const fieldPointsSchema = z.object({ strategy: z.enum(FIELD_STRATEGIES), correct: pointsSchema });
const buzzerTimerSchema = z.object({ start: z.enum(BUZZER_STARTS), seconds: timerSecondsSchema });
const loginTimerSchema = z.object({
    /** Together with the round, when the first player has logged in, or when only the last one is missing. */
    start: z.enum(LOGIN_STARTS),
    seconds: timerSecondsSchema,
    /** Whether answering is closed at the end. */
    autoLogin: z.boolean(),
});

/** It always closes answering at the end. Without a timer, players log in. */
const collectTimerSchema = z.object({ start: z.enum(COLLECT_STARTS), seconds: timerSecondsSchema });

export type BuzzerPoints = z.infer<typeof buzzerPointsSchema>;
export type HintPoints = z.infer<typeof hintPointsSchema>;
export type CorrectPoints = z.infer<typeof correctPointsSchema>;
export type DistancePoints = z.infer<typeof distancePointsSchema>;
export type OrderPoints = z.infer<typeof orderPointsSchema>;
export type ListPoints = z.infer<typeof listPointsSchema>;
export type FieldPoints = z.infer<typeof fieldPointsSchema>;
export interface CountPoints {
    strategy: OrderPoints['strategy'] | ListPoints['strategy'];
    /** What it is for depends on the strategy. */
    correct: number;
}
export type BuzzerTimer = z.infer<typeof buzzerTimerSchema>;
export type LoginTimer = z.infer<typeof loginTimerSchema>;
export type CollectTimer = z.infer<typeof collectTimerSchema>;
export type AnyPoints = BuzzerPoints | HintPoints | CorrectPoints | DistancePoints | CountPoints;
export type AnyTimer = BuzzerTimer | LoginTimer | CollectTimer;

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
export const orderSettingsShape = {
    points: orderPointsSchema.optional(),
    timer: loginTimerSchema.optional(),
};

export const listSettingsShape = {
    points: listPointsSchema.optional(),
    timer: collectTimerSchema.optional(),
};

export const fieldSettingsShape = { ...listSettingsShape, points: fieldPointsSchema.optional() };

/** Null if only the host goes on. */
const stepSecondsSchema = z.int().min(MIN_STEP_SECONDS).max(MAX_STEP_SECONDS).nullable();
/** For everything that goes on step by step. */
export const stepSettingsShape = {
    ...buzzerSettingsShape,
    stepSeconds: stepSecondsSchema.optional(),
};
export const hintSettingsShape = { ...stepSettingsShape, points: hintPointsSchema.optional() };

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
    imagePin: distanceSettings,
    tolerance: z.object(stepSettingsShape).optional(),
    hints: z.object(hintSettingsShape).optional(),
    order: z.object(orderSettingsShape).optional(),
    nameMany: z.object(listSettingsShape).optional(),
    field: z.object(fieldSettingsShape).optional(),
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
    imagePin: DISTANCE,
    tolerance: { ...BUZZER, points: { correct: 1, wrongEffect: 'others', wrong: 1 } },
    hints: { ...BUZZER, points: { wrongEffect: 'others', wrong: 1 } },
    order: { points: { strategy: 'all', correct: 1 }, timer: LOGIN_TIMER },
    nameMany: { points: { strategy: 'most', correct: 1 }, timer: { start: 'host', seconds: 60 } },
    field: { points: { strategy: 'most', correct: 1 }, timer: { start: 'host', seconds: 120 } },
} as const satisfies Record<AnswerTypeName, Settings>;

/** The answer types that go on step by step, with the seconds for each step. */
export const STANDARD_STEP_SECONDS = { tolerance: 5, hints: 10 } as const satisfies Partial<
    Record<AnswerTypeName, number>
>;
export type StepTypeName = keyof typeof STANDARD_STEP_SECONDS;

export function isStepType(type: AnswerTypeName): type is StepTypeName {
    return type in STANDARD_STEP_SECONDS;
}

/** Whether the timer belongs to the answer type, so that there is nothing to log in. */
export function collectsAnswers(timer: AnyTimer): boolean {
    return timer.start === 'host' || (timer.start === 'round' && !('autoLogin' in timer));
}

interface WithInheritance {
    inheritance?: Inheritance | undefined;
}

/** What rounds of the given type inherit. */
export function inheritedSettings({ inheritance }: WithInheritance, type: AnswerTypeName): Settings {
    const own = inheritance?.[type];
    const standard = STANDARD_SETTINGS[type];
    return { points: own?.points ?? standard.points, timer: own?.timer ?? standard.timer };
}

/** How long each step takes for rounds of the given type that do not have their own value. */
export function inheritedStepSeconds({ inheritance }: WithInheritance, type: StepTypeName): number | null {
    const own = inheritance?.[type]?.stepSeconds;
    return own === undefined ? STANDARD_STEP_SECONDS[type] : own;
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
