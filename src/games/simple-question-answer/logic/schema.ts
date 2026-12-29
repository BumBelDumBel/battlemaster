import { z } from 'zod';
import { assetPathSchema, baseGameShape } from '@/domain/files/battleFile.ts';
import { mapSettingsShape } from '@/domain/geo/mapSettings.ts';
import { targetSchema, type Target } from '@/domain/geo/targets.ts';
import { normalizeColor } from '@/domain/numbers/colors.ts';
import { isDate } from '@/domain/numbers/dates.ts';
import { isMeasured, isUnitOf, UNIT_TYPES } from '@/domain/numbers/units.ts';
import { mediaSettingsSchema, playbackShapes } from './media.ts';
import {
    buzzerSettingsShape,
    choiceSettingsShape,
    distanceSettingsShape,
    inheritanceSchema,
} from './settings.ts';

/** Structure of the game.json, see docs/spec/file-formats.md. */

const questionPartSchema = z.discriminatedUnion('type', [
    z.object({ type: z.literal('text'), value: z.string() }),
    z.object({ type: z.literal('image'), value: assetPathSchema, ...playbackShapes.image }),
    z.object({ type: z.literal('video'), value: assetPathSchema, ...playbackShapes.video }),
    z.object({ type: z.literal('audio'), value: assetPathSchema, ...playbackShapes.audio }),
]);

export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 8;
/** With `exactly`, players have to choose at least this many. */
export const MIN_PICKS = 2;
export const MAX_DECIMALS = 10;

export const UNIT_FILTERS = ['answerUnit', 'metric', 'imperial', 'all'] as const;
export type UnitFilter = (typeof UNIT_FILTERS)[number];

const answerTypeUnion = z.discriminatedUnion('type', [
    z.object({
        type: z.literal('buzzer'),
        openAgain: z.boolean(),
        bannedAfterWrong: z.boolean(),
        ...buzzerSettingsShape,
    }),
    z.object({ type: z.literal('multibuzzer'), ...buzzerSettingsShape }),
    z.object({ type: z.literal('input'), ...choiceSettingsShape }),
    z
        .object({
            type: z.literal('estimation'),
            unitType: z.enum(UNIT_TYPES),
            unit: z.string().optional(),
            /** Which units players can choose from. All of them if it is missing. */
            allowedUnits: z.union([z.enum(UNIT_FILTERS), z.array(z.string())]).optional(),
            /** For the answers of players. No limit if it is missing. */
            maxDecimals: z.int().min(0).max(MAX_DECIMALS).optional(),
            ...distanceSettingsShape,
        })
        .refine(({ unitType, unit }) => !isMeasured(unitType) || isUnitOf(unitType, unit), {
            path: ['unit'],
        })
        .refine(
            ({ unitType, allowedUnits }) =>
                !Array.isArray(allowedUnits) || allowedUnits.every((unit) => isUnitOf(unitType, unit)),
            { path: ['allowedUnits'] },
        ),
    z.object({ type: z.literal('yesNo'), ...choiceSettingsShape }),
    z.object({
        type: z.literal('multipleChoice'),
        options: z
            .array(z.object({ text: z.string(), correct: z.boolean() }))
            .min(MIN_OPTIONS)
            .max(MAX_OPTIONS),
        pick: z.enum(['one', 'exactly', 'any']),
        /** Only for `exactly`. */
        pickCount: z.int().min(MIN_PICKS).max(MAX_OPTIONS).optional(),
        ...choiceSettingsShape,
    }),
    z.object({ type: z.literal('color'), ...distanceSettingsShape }),
    z.object({ type: z.literal('map'), ...mapSettingsShape, ...distanceSettingsShape }),
]);

/** Until version 2 of the file format, a timer could only be started automatically, for 5 seconds. */
function convertOldTimer(data: unknown): unknown {
    if (typeof data !== 'object' || data === null || !('autoStartTimer' in data)) return data;
    const { autoStartTimer, ...rest } = data;
    return autoStartTimer === true ? { ...rest, timer: { start: 'buzz', seconds: 5 } } : rest;
}

const answerTypeSchema = z.preprocess(convertOldTimer, answerTypeUnion);

/** Everything about the answer, for rounds as well as for the defaults. */
const answeringShape = {
    answerType: answerTypeSchema,
    /**
     * Missing as long as the round is unfinished. A list for `multibuzzer`. Never there for
     * `multipleChoice`, where it is part of the options. A place or an area for `map`.
     */
    answer: z.union([z.string(), z.number(), z.array(z.string()), targetSchema]).optional(),
    answerHint: z.string().optional(),
};
export type Answering = z.infer<z.ZodObject<typeof answeringShape>>;
export type Solution = NonNullable<Answering['answer']>;

/** What the solution looks like. */
export type AnswerKind = 'text' | 'number' | 'date' | 'yesNo' | 'color' | 'map' | 'list' | 'none';

export function answerKindOf(answerType: AnswerType): AnswerKind {
    switch (answerType.type) {
        case 'buzzer':
        case 'input':
            return 'text';
        case 'estimation':
            return answerType.unitType === 'date' ? 'date' : 'number';
        case 'multibuzzer':
            return 'list';
        case 'multipleChoice':
            return 'none';
        case 'yesNo':
        case 'color':
        case 'map':
            return answerType.type;
    }
}

export function isYesNo(text: string): text is 'yes' | 'no' {
    return text === 'yes' || text === 'no';
}

/** What players have to find on a map, if the answer is one. */
export function targetOf(answer: Solution | undefined): Target | null {
    return typeof answer === 'object' && !Array.isArray(answer) ? answer : null;
}

export function isAnswerOfKind(kind: AnswerKind, answer: Solution): boolean {
    if (kind === 'number') return typeof answer === 'number';
    if (kind === 'list') return Array.isArray(answer);
    if (kind === 'map') return targetOf(answer) !== null;
    if (typeof answer !== 'string') return false;
    switch (kind) {
        case 'text':
            return true;
        case 'date':
            return isDate(answer);
        case 'yesNo':
            return isYesNo(answer);
        case 'color':
            return normalizeColor(answer) !== null;
        case 'none':
            return false;
    }
}

function hasFittingAnswer({ answer, answerType }: Answering): boolean {
    return answer === undefined || isAnswerOfKind(answerKindOf(answerType), answer);
}

/** Shown together with the solution. They have no effects, and are never hidden. */
const answerMediaSchema = z.discriminatedUnion('type', [
    z.object({ type: z.literal('image'), value: assetPathSchema }),
    z.object({
        type: z.enum(['video', 'audio']),
        value: assetPathSchema,
        /** Together with the solution. */
        autoStart: z.boolean().optional(),
    }),
]);

const roundSchema = z
    .object({
        shortName: z.string().optional(),
        question: z.array(questionPartSchema),
        answerMedia: z.array(answerMediaSchema).optional(),
        ...answeringShape,
    })
    .refine(hasFittingAnswer, { path: ['answer'] });

const defaultsSchema = z
    .object({ question: z.string().optional(), ...answeringShape })
    .refine(hasFittingAnswer, { path: ['answer'] });

export const gameSchema = z.object({
    ...baseGameShape,
    inheritance: inheritanceSchema.optional(),
    /** What media files inherit. Not part of `inheritance`, which is about answer types. */
    media: mediaSettingsSchema.optional(),
    defaults: defaultsSchema,
    rounds: z.array(roundSchema),
});

export type QuestionPart = z.infer<typeof questionPartSchema>;
export type MediaPart = Exclude<QuestionPart, { type: 'text' }>;
export type AnswerMedia = z.infer<typeof answerMediaSchema>;
export type AnswerType = z.infer<typeof answerTypeUnion>;
/** Players answer aloud, one after another. */
export function hasBuzzer({ type }: AnswerType): boolean {
    return type === 'buzzer' || type === 'multibuzzer';
}

export type AnswerTypeOf<T extends AnswerType['type']> = Extract<AnswerType, { type: T }>;
export type EstimationType = AnswerTypeOf<'estimation'>;
export type MapType = AnswerTypeOf<'map'>;
export type MultipleChoiceType = AnswerTypeOf<'multipleChoice'>;
export type Round = z.infer<typeof roundSchema>;
export type Game = z.infer<typeof gameSchema>;
