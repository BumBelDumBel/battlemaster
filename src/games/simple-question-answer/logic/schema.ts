import { z } from 'zod';
import { assetPathSchema, baseGameShape } from '@/domain/files/battleFile.ts';
import { mapSettingsShape } from '@/domain/geo/mapSettings.ts';
import { spotTargetSchema, type SpotTarget } from '@/domain/geo/flat.ts';
import { targetSchema, type Target } from '@/domain/geo/targets.ts';
import { normalizeColor } from '@/domain/numbers/colors.ts';
import { isDate } from '@/domain/numbers/dates.ts';
import { isGrowing } from '@/domain/numbers/tolerance.ts';
import { isMeasured, isUnitOf, UNIT_TYPES, type UnitType } from '@/domain/numbers/units.ts';
import { mediaSettingsSchema, playbackShapes } from './media.ts';
import {
    buzzerSettingsShape,
    choiceSettingsShape,
    distanceSettingsShape,
    fieldSettingsShape,
    hintSettingsShape,
    inheritanceSchema,
    listSettingsShape,
    orderSettingsShape,
    stepSettingsShape,
} from './settings.ts';

/** Structure of the game.json, see docs/spec/file-formats.md. */

const questionPartSchema = z.discriminatedUnion('type', [
    z.object({ type: z.literal('text'), value: z.string() }),
    z.object({ type: z.literal('image'), value: assetPathSchema, ...playbackShapes.image }),
    z.object({ type: z.literal('video'), value: assetPathSchema, ...playbackShapes.video }),
    z.object({ type: z.literal('audio'), value: assetPathSchema, ...playbackShapes.audio }),
]);

/** A text, a picture, or both. Empty as long as the round is unfinished. */
const itemShape = { text: z.string().optional(), image: assetPathSchema.optional() };
export type Item = z.infer<z.ZodObject<typeof itemShape>>;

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

export const MIN_HINTS = 2;
export const MAX_HINTS = 20;

export const MIN_ITEMS = 3;
export const MAX_ITEMS = 8;

export const MIN_CELLS = 2;
export const MAX_CELLS = 30;
export const MIN_COLUMNS = 2;
export const MAX_COLUMNS = 8;

export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 8;
/** With `exactly`, players have to choose at least this many. */
export const MIN_PICKS = 2;
export const MAX_DECIMALS = 10;

export const UNIT_FILTERS = ['answerUnit', 'metric', 'imperial', 'all'] as const;
export type UnitFilter = (typeof UNIT_FILTERS)[number];

/** Players say the number, which is not possible for a complete date in a simple way. */
export type ToleranceUnitType = Exclude<UnitType, 'date'>;
export const TOLERANCE_UNIT_TYPES = UNIT_TYPES.filter((type) => type !== 'date');
export const MAX_TOLERANCES = 20;

/** When someone who was wrong can buzz again. */
export const BUZZ_AGAIN = ['now', 'nextStep', 'never', 'endRound'] as const;
export type BuzzAgain = (typeof BUZZ_AGAIN)[number];
export const STEP_STARTS = ['manual', 'round'] as const;

const hasFittingUnit = ({ unitType, unit }: { unitType: UnitType; unit?: string | undefined }) =>
    !isMeasured(unitType) || isUnitOf(unitType, unit);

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
        .refine(hasFittingUnit, { path: ['unit'] })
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
    z.object({
        type: z.literal('imagePin'),
        /** Missing as long as the round is unfinished. */
        image: assetPathSchema.optional(),
        /** Width of the picture divided by its height, so that distances can be measured without loading it. */
        ratio: z.number().positive().optional(),
        /** Drawn on top of the other one with the solution, with the same size. */
        solutionImage: assetPathSchema.optional(),
        ...distanceSettingsShape,
    }),
    z
        .object({
            type: z.literal('tolerance'),
            unitType: z.enum(TOLERANCE_UNIT_TYPES),
            unit: z.string().optional(),
            /** How far an answer can be off, in the unit of the solution. It grows from one to the next. */
            steps: z.array(z.number().min(0)).min(1).max(MAX_TOLERANCES).refine(isGrowing),
            /** Whether the host starts the growth, or it starts together with the round. */
            start: z.enum(STEP_STARTS),
            buzzAgain: z.enum(BUZZ_AGAIN),
            ...stepSettingsShape,
        })
        .refine(hasFittingUnit, { path: ['unit'] }),
    z.object({
        type: z.literal('hints'),
        /** From the hardest to the easiest. The first one is there from the beginning. */
        hints: z.array(z.object(itemShape)).min(MIN_HINTS).max(MAX_HINTS),
        /** Whether the host starts the time for the next hint, or it starts together with the round. */
        start: z.enum(STEP_STARTS).default('manual'),
        buzzAgain: z.enum(BUZZ_AGAIN),
        ...hintSettingsShape,
    }),
    z.object({
        type: z.literal('order'),
        /** In the correct order. */
        items: z
            .array(
                z.object({
                    ...itemShape,
                    /** Only shown with the solution, e.g. a year. */
                    detail: z.string().optional(),
                }),
            )
            .min(MIN_ITEMS)
            .max(MAX_ITEMS),
        /** What the ends of the order mean, e.g. "oldest" and "newest". */
        startLabel: z.string().optional(),
        endLabel: z.string().optional(),
        ...orderSettingsShape,
    }),
    z.object({
        type: z.literal('nameMany'),
        /** Otherwise, answers can also be right if they are not in the list. It can even be empty then. */
        isComplete: z.boolean(),
        ...listSettingsShape,
    }),
    z.object({
        type: z.literal('field'),
        columns: z.int().min(MIN_COLUMNS).max(MAX_COLUMNS),
        cells: z
            .array(
                z.object({
                    ...itemShape,
                    /** Other spellings are separated by `|`. Empty as long as the round is unfinished. */
                    answer: z.string(),
                    /** Shown when the cell is revealed. */
                    answerMedia: z.array(answerMediaSchema).optional(),
                }),
            )
            .min(MIN_CELLS)
            .max(MAX_CELLS),
        ...fieldSettingsShape,
    }),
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
     * Missing as long as the round is unfinished. A list for `multibuzzer` and `nameMany`. Never there for
     * `multipleChoice`, `order` and `field`, where it is part of the type. A place or an area for `map` and
     * `imagePin`.
     */
    answer: z.union([z.string(), z.number(), z.array(z.string()), targetSchema, spotTargetSchema]).optional(),
    answerHint: z.string().optional(),
};
export type Answering = z.infer<z.ZodObject<typeof answeringShape>>;
export type Solution = NonNullable<Answering['answer']>;

/** What the solution looks like. */
export type AnswerKind = 'text' | 'number' | 'date' | 'yesNo' | 'color' | 'map' | 'spot' | 'list' | 'none';

export function answerKindOf(answerType: AnswerType): AnswerKind {
    switch (answerType.type) {
        case 'buzzer':
        case 'input':
        case 'hints':
            return 'text';
        case 'estimation':
            return answerType.unitType === 'date' ? 'date' : 'number';
        case 'tolerance':
            return 'number';
        case 'imagePin':
            return 'spot';
        case 'multibuzzer':
        case 'nameMany':
            return 'list';
        case 'multipleChoice':
        case 'order':
        case 'field':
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
    const isPlace =
        typeof answer === 'object' && !Array.isArray(answer) && ('lat' in answer || 'polygons' in answer);
    return isPlace ? answer : null;
}

/** What players have to find on a picture, if the answer is that. */
export function spotTargetOf(answer: Solution | undefined): SpotTarget | null {
    const isSpot =
        typeof answer === 'object' && !Array.isArray(answer) && ('x' in answer || 'outlines' in answer);
    return isSpot ? answer : null;
}

export function isAnswerOfKind(kind: AnswerKind, answer: Solution): boolean {
    if (kind === 'number') return typeof answer === 'number';
    if (kind === 'list') return Array.isArray(answer);
    if (kind === 'map') return targetOf(answer) !== null;
    if (kind === 'spot') return spotTargetOf(answer) !== null;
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
    return type === 'buzzer' || type === 'multibuzzer' || type === 'tolerance' || type === 'hints';
}

/** Everyone types until the time is up, so nobody logs in an answer. */
export function isCollected({ type }: AnswerType): boolean {
    return type === 'nameMany' || type === 'field';
}

/** More are not accepted, for the answers of players as well as for the solution. */
export function maxDecimalsOf(answerType: AnswerType): number {
    if (isYear(answerType)) return 0;
    return answerType.type === 'estimation' ? (answerType.maxDecimals ?? Infinity) : Infinity;
}

export function isYear(answerType: AnswerType): boolean {
    return 'unitType' in answerType && answerType.unitType === 'year';
}

export type AnswerTypeOf<T extends AnswerType['type']> = Extract<AnswerType, { type: T }>;
export type EstimationType = AnswerTypeOf<'estimation'>;
export type ToleranceType = AnswerTypeOf<'tolerance'>;
export type HintsType = AnswerTypeOf<'hints'>;
export type ImagePinType = AnswerTypeOf<'imagePin'>;
export type OrderType = AnswerTypeOf<'order'>;
export type OrderItem = OrderType['items'][number];
export type NameManyType = AnswerTypeOf<'nameMany'>;
export type FieldType = AnswerTypeOf<'field'>;
export type FieldCell = FieldType['cells'][number];
export type MapType = AnswerTypeOf<'map'>;
export type MultipleChoiceType = AnswerTypeOf<'multipleChoice'>;
export type Round = z.infer<typeof roundSchema>;
export type Game = z.infer<typeof gameSchema>;
